import type { UserProgress } from '../types/map';

const STORAGE_KEY = 'korea-map-explorer-progress-v1';

export const DEFAULT_PROGRESS: UserProgress = {
  stampedIds: [],
  collectedStickers: [],
  wrongCounts: {},
  travelLog: {},
  bestTimeAttack: 0,
  puzzlesCompleted: [],
};

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      stampedIds: Array.isArray(parsed.stampedIds) ? parsed.stampedIds : [],
      collectedStickers: Array.isArray(parsed.collectedStickers) ? parsed.collectedStickers : [],
      wrongCounts: parsed.wrongCounts && typeof parsed.wrongCounts === 'object' ? parsed.wrongCounts : {},
      travelLog: parsed.travelLog && typeof parsed.travelLog === 'object' ? parsed.travelLog : {},
      bestTimeAttack: typeof parsed.bestTimeAttack === 'number' ? parsed.bestTimeAttack : 0,
      puzzlesCompleted: Array.isArray(parsed.puzzlesCompleted) ? parsed.puzzlesCompleted : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
