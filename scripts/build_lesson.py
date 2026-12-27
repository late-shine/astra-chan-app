#!/usr/bin/env python3
"""Join TTS recordings into lesson audio + caption timings. Needs ffmpeg and numpy.

  python scripts/build_lesson.py phrases <recording.mp3>            list numbered phrases
  python scripts/build_lesson.py build <spec.json> <recordings_dir>  write public/lessons/*
See docs/LESSON_GUIDE.md for the spec format.
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "lessons"

def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(RATE), "-ac", "1", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def soft_limit(data, knee=0.7, ceiling=0.97):
    """Round off only the peaks above the knee, so a raised quiet voice does not clip."""
    size, room = np.abs(data), ceiling - knee
    return np.where(size > knee, np.sign(data) * (knee + room * np.tanh((size - knee) / room)), data).astype(np.float32)

def phrases(path, length):
    """Spoken stretches between pauses of at least 0.35 s."""
    log = subprocess.run(["ffmpeg", "-nostats", "-i", str(path), "-af", "silencedetect=noise=-40dB:d=0.35", "-f", "null", "-"],
                         capture_output=True, text=True, encoding="utf-8", errors="replace", check=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    found, at = [], 0.0
    for start, end in zip(starts, ends):
        if start - at > 0.1:
            found.append((at, start))
        at = end
    if length - at > 0.2:
        found.append((at, length))
    return found

def build(spec_path, folder):
    spec = json.loads(Path(spec_path).read_text(encoding="utf-8"))
    audio, segments = {}, {}
    for key, source in spec["sources"].items():
        path = Path(folder) / source["file"]
        audio[key] = load(path) * 10 ** (source.get("gain_db", 0) / 20)
        if source.get("limit"):
            audio[key] = soft_limit(audio[key])
        segments[key] = phrases(path, len(audio[key]) / RATE)

    def track(name, order):
        parts, cues, marks, clock = [], [], {}, 0.0
        for number, clip_id in enumerate(order):
            clip = spec["clips"][clip_id]
            key, (first, last) = clip["source"], clip["phrases"]
            seg, data = segments[key], audio[key]
            start = 0 if first == 0 else seg[first][0] - min(0.25, (seg[first][0] - seg[first - 1][1]) / 2)
            end = len(data) / RATE if last == len(seg) - 1 else seg[last][1] + min(0.25, (seg[last + 1][0] - seg[last][1]) / 2)
            cut = data[int(start * RATE):int(end * RATE)].copy()
            # "remove": [[from, to]] in recording seconds drops a stray sound inside a phrase
            removed = sorted(clip.get("remove", []))
            if removed:
                edges = [0] + [int((t - start) * RATE) for pair in removed for t in pair] + [len(cut)]
                pieces = [cut[a:b].copy() for a, b in zip(edges[::2], edges[1::2])]
                for piece in pieces:
                    piece[:220] *= np.linspace(0, 1, 220)
                    piece[-220:] *= np.linspace(1, 0, 220)
                cut = np.concatenate(pieces)
            else:
                cut[:220] *= np.linspace(0, 1, 220)
                cut[-220:] *= np.linspace(1, 0, 220)
            marks[clip_id] = (round(clock, 2), round(clock + len(cut) / RATE, 2))
            for caption in clip["captions"]:
                a, _, text = caption[:3]
                dropped = sum(t1 - t0 for t0, t1 in removed if t1 <= seg[a][0])
                cues.append({"start": round(clock + max(0, seg[a][0] - start - dropped), 2), "text": text,
                             "sub": caption[3] if len(caption) > 3 else ""})
            gap = 0 if number == len(order) - 1 else clip["silence_after"]
            parts += [cut, np.zeros(int(gap * RATE), np.float32)]
            clock += len(cut) / RATE + gap
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "96k",
                        str(OUT / f"{name}.mp3")], input=np.concatenate(parts).astype(np.float32).tobytes(), check=True)
        return {"file": f"{name}.mp3", "duration": round(clock, 2), "cues": cues}, marks

    OUT.mkdir(parents=True, exist_ok=True)
    main, marks = track(spec["id"], spec["main"])
    hint, hint_marks = track(spec["id"] + "-hint", spec["hint"])
    # "challenge": [first clip, last clip] keeps meanings hidden for the whole challenge
    if "challenge" in spec:
        first, last = spec["challenge"]
        for part, at in ((main, marks), (hint, hint_marks)):
            part["challengeRanges"] = [[at[first][0], at[last][1]]]
    main["challengePauseAt"] = marks[spec["pause_after"]][1]
    main["answerAt"] = marks[spec["answer_at"]][0]
    lesson = {"title": spec["title"], "main": main, "hint": hint}
    (OUT / f'{spec["id"]}.json').write_text(json.dumps(lesson, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f'{spec["id"]}: main {main["duration"]} s, hint {hint["duration"]} s')

if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "phrases":
        for i, (a, b) in enumerate(phrases(sys.argv[2], len(load(sys.argv[2])) / RATE)):
            print(f"{i:3}  {a:7.2f} - {b:7.2f}")
    elif len(sys.argv) == 4 and sys.argv[1] == "build":
        build(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
