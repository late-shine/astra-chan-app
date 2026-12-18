import { useSyncExternalStore } from 'react';
import { entranceVideoStore, type VideoReadinessSnapshot, type VideoVariant } from './videoPrefetch';

/**
 * Subscribe a small leaf component to the room-video readiness. Snapshots are replaced only when something
 * changes, so progress ticks re-render just the component that calls this, never Practice or the menu.
 */
export function useVideoReadiness(variant: VideoVariant): VideoReadinessSnapshot {
  const get = () => entranceVideoStore.getSnapshot(variant);
  return useSyncExternalStore(entranceVideoStore.subscribe, get, get);
}
