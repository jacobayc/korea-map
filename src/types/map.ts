export type DifficultyMode = 'kids' | 'explorer' | 'master';
export type AppTab = 'explore' | 'quiz' | 'puzzle' | 'passport' | 'family';
export type MapVisualTheme = 'color' | 'blank';
export type MapFilterTheme = 'all' | 'sea' | 'inland' | 'mountain' | 'history' | 'food' | 'island';

export type QuizType = 'location' | 'name' | 'clue' | 'timeattack' | 'wrong-review';

export interface SpecialtyItem {
  name: string;
  icon: string;
  note: string;
}

export interface LandmarkItem {
  name: string;
  summary: string;
}

export interface DialectGreeting {
  phrase: string;
  meaning: string;
}

export interface ProvincePathData {
  id: string;
  name: string;
  shortName: string;
  macro: string;
  color: string;
  d: string;
  cx: number;
  cy: number;
  bbox: [number, number, number, number];
}

export interface RegionPathData {
  id: string;
  name: string;
  fullName: string;
  displayName: string;
  provinceId: string;
  provinceName: string;
  provinceShort: string;
  macro: string;
  isJejuInset: boolean;
  d: string;
  cx: number;
  cy: number;
  bbox: [number, number, number, number];
}

export interface KoreaMapData {
  viewBox: { width: number; height: number };
  jejuInsetBox: { x: number; y: number; width: number; height: number };
  capitalBbox: [number, number, number, number];
  provinces: ProvincePathData[];
  regions: RegionPathData[];
}

export interface KnowledgeEntry {
  kidsDesc: string;
  generalDesc: string;
  specialties: SpecialtyItem[];
  landmarks: LandmarkItem[];
  funFact: string;
  greeting?: DialectGreeting;
  tags: Exclude<MapFilterTheme, 'all'>[];
}

export interface TravelRecord {
  visited: boolean;
  count: number;
  memo: string;
  lastDate?: string;
}

export interface UserProgress {
  stampedIds: string[]; // explored or quiz-mastered region/province IDs
  collectedStickers: string[]; // specialty sticker IDs: `${id}:${specialtyName}`
  wrongCounts: Record<string, number>; // id -> count of wrong answers
  travelLog: Record<string, TravelRecord>; // id -> travel record
  bestTimeAttack: number;
  puzzlesCompleted: string[]; // 'provinces' or provinceId
}
