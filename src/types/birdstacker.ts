export type FlockSize = '群れ' | '小群' | '中群' | '大群';

export type FeatureKey =
  | 'male'
  | 'female'
  | 'pair'
  | 'juvenile'
  | 'parentChild'
  | 'voiceOnly'
  | 'uncertain'
  | 'photo';

export type FeaturesMap = Partial<Record<FeatureKey, boolean>>;

export interface BirdEntry {
  id: string;
  type: 'bird';
  time: string;
  name: string;
  count: number | null;
  flockSize: FlockSize | null;
  features: FeaturesMap;
  memo: string;
}

export interface MemoEntry {
  id: string;
  type: 'memo';
  time: string;
  text: string;
}

export type TimelineEntry = BirdEntry | MemoEntry;

export interface BirdingSession {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  weather: string;
  location: string;
  summaryMemo: string;
  entries: TimelineEntry[];
  photos: string[];
}

export interface SessionStats {
  speciesCount: number;
  uniqueSpeciesOrder: string[];
  numericBirdsSum: number;
  birdRecordsCount: number;
  flockRecordsCount: number;
  memoCount: number;
  photoCount: number;
}

export interface BirdPrediction {
  name: string;
  freq: number;
  starts?: boolean;
}

export interface RestorePayload {
  sessions: BirdingSession[];
  locations: string[];
  customBirds: string[];
}
