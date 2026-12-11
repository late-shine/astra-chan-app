import test from 'node:test';
import assert from 'node:assert/strict';
import { getPassageText, readingVocabulary, SEED_READING_PASSAGES } from './readingData';
import { paragraphsOf } from './bookmark';
import { sentencesIn } from './margins';

test('all stories have unique ids and valid sentence/paragraph boundaries', () => {
  const ids = new Set<string>();
  for (const story of SEED_READING_PASSAGES) {
    assert.equal(ids.has(story.id), false, `Duplicate story id: ${story.id}`);
    ids.add(story.id);
    assert.ok(!(story.easy && story.hard), `Story ${story.id} cannot be both easy and hard`);

    const paragraphs = paragraphsOf(story);
    assert.ok(paragraphs.length >= 1);
    assert.ok(paragraphs.every((p) => p.at(-1)?.surface === '。'));
    assert.equal(paragraphs.flat().map((t) => t.surface).join(''), getPassageText(story));

    for (const p of paragraphs) {
      const sentences = sentencesIn(p);
      assert.deepEqual(sentences.flatMap((s) => s.tokens), p);
    }
  }
});

test('easy stories use hiragana and katakana with zero kanji', () => {
  const easy = SEED_READING_PASSAGES.filter((s) => s.easy);
  assert.ok(easy.length >= 7);

  for (const story of easy) {
    const text = getPassageText(story);
    assert.doesNotMatch(text, /\p{Script=Han}/u, `Easy story ${story.id} must not contain kanji`);
    assert.doesNotMatch(story.titleJa, /\p{Script=Han}/u, `Easy title ${story.id} must not contain kanji`);
    assert.match(text, /[\u3040-\u309f]/, `Easy story ${story.id} should include hiragana`);
  }

  const longerEasy = easy.filter((s) => s.tokens.filter((t) => t.surface === '。').length >= 6);
  assert.ok(longerEasy.length >= 4, 'Expected at least 4 expanded easy stories with 6+ sentences');
  for (const story of longerEasy) {
    assert.match(getPassageText(story), /[\u30a0-\u30ff]/, `Expanded easy story ${story.id} should include katakana`);
  }
});

test('hard stories include basic kanji and vocabulary entries', () => {
  const hard = SEED_READING_PASSAGES.filter((s) => s.hard);
  assert.ok(hard.length >= 3);

  for (const story of hard) {
    const text = getPassageText(story);
    assert.match(text, /\p{Script=Han}/u, `Hard story ${story.id} should include kanji`);
    assert.ok(story.tokens.filter((t) => t.surface === '。').length >= 6);
    for (const token of story.tokens.filter((t) => t.addToSrs)) {
      const entry = readingVocabulary.get(token.dictKey!);
      assert.ok(entry?.word && entry.hiragana && entry.english, `Missing readingVocabulary for ${token.dictKey}`);
    }
  }
});
