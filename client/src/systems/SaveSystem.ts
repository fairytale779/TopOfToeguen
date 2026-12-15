/**
 * 로컬 우선 저장 (localStorage). 오프라인에서도 플레이·저장 가능.
 */
import { DEFAULT_INPUT_SCHEME, InputSchemeId } from '../config/strategies';

export interface RunSummary {
  maxFloor: number;
  /** 미클리어 시 null */
  clearTimeMs: number | null;
  durationMs: number;
  minigameWins: number;
  villainWins: number;
  falls: number;
  maxStress: number;
  /** 점수 (중간에 떨어져도 매겨짐). 예전 저장 데이터엔 없을 수 있음 */
  score?: number;
  coffee: number;
  cleared: boolean;
  /** 이번 판에 새로 얻은 칭호 id */
  newAchievements: string[];
  endReason: 'fall' | 'quit' | 'clear';
  playedAt: number;
}

export interface Profile {
  playerId: string;
  nickname: string;
  createdAt: number;
}

export interface LifetimeStats {
  plays: number;
  bestFloor: number;
  bestScore: number;
  bestClearMs: number | null;
  minigameWins: number;
  villainWins: number;
  coffee: number;
  exp: number;
  lastPlayedAt: number | null;
  /** 한 판 적정 플레이 시간 판단용 측정 로그 (기획안 §11) */
  totalPlayMs: number;
}

export interface Settings {
  inputScheme: InputSchemeId;
  /** 조작 방식별 튜토리얼 완료 여부 */
  tutorialSeen: Partial<Record<InputSchemeId, boolean>>;
  /** 효과음 켜기/끄기 */
  sound: boolean;
}

interface SaveData {
  version: 1;
  profile: Profile | null;
  stats: LifetimeStats;
  achievements: Record<string, number>;
  runs: RunSummary[];
  settings: Settings;
}

const KEY = 'tg_save_v1';
const MAX_RUNS = 30;

function defaults(): SaveData {
  return {
    version: 1,
    profile: null,
    stats: {
      plays: 0,
      bestFloor: 0,
      bestScore: 0,
      bestClearMs: null,
      minigameWins: 0,
      villainWins: 0,
      coffee: 0,
      exp: 0,
      lastPlayedAt: null,
      totalPlayMs: 0,
    },
    achievements: {},
    runs: [],
    settings: { inputScheme: DEFAULT_INPUT_SCHEME, tutorialSeen: {}, sound: true },
  };
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

class SaveSystemImpl {
  private data: SaveData = defaults();

  load(): void {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        const d = defaults();
        this.data = {
          ...d,
          ...parsed,
          stats: { ...d.stats, ...(parsed.stats ?? {}) },
          settings: { ...d.settings, ...(parsed.settings ?? {}) },
        } as SaveData;
      }
    } catch {
      this.data = defaults();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* 저장 공간 부족 등 — 무시 */
    }
  }

  get profile(): Profile | null {
    return this.data.profile;
  }
  get stats(): LifetimeStats {
    return this.data.stats;
  }
  get achievements(): Record<string, number> {
    return this.data.achievements;
  }
  get runs(): RunSummary[] {
    return this.data.runs;
  }
  get settings(): Settings {
    return this.data.settings;
  }

  createProfile(nickname: string): Profile {
    const p: Profile = { playerId: uuid(), nickname, createdAt: Date.now() };
    this.data.profile = p;
    this.persist();
    return p;
  }

  setNickname(nickname: string): void {
    if (!this.data.profile) return;
    this.data.profile.nickname = nickname;
    this.persist();
  }

  setSettings(patch: Partial<Settings>): void {
    Object.assign(this.data.settings, patch);
    this.persist();
  }

  hasAchievement(id: string): boolean {
    return id in this.data.achievements;
  }

  unlockAchievement(id: string): boolean {
    if (this.hasAchievement(id)) return false;
    this.data.achievements[id] = Date.now();
    this.persist();
    return true;
  }

  /** 즉시 반영해야 하는 누적 수치 (업적 조건 체크용) */
  addLifetime(patch: Partial<Pick<LifetimeStats, 'coffee' | 'villainWins' | 'minigameWins' | 'exp'>>): void {
    const s = this.data.stats;
    s.coffee += patch.coffee ?? 0;
    s.villainWins += patch.villainWins ?? 0;
    s.minigameWins += patch.minigameWins ?? 0;
    s.exp += patch.exp ?? 0;
    this.persist();
  }

  /** 한 판 종료 기록. 최고 기록 갱신 여부 반환 */
  recordRun(run: RunSummary): { newBestFloor: boolean; newBestClear: boolean; newBestScore: boolean } {
    const s = this.data.stats;
    const newBestFloor = run.maxFloor > s.bestFloor;
    const newBestScore = (run.score ?? 0) > (s.bestScore ?? 0);
    if (newBestScore) s.bestScore = run.score ?? 0;
    const newBestClear = run.clearTimeMs !== null && (s.bestClearMs === null || run.clearTimeMs < s.bestClearMs);
    s.plays += 1;
    s.lastPlayedAt = run.playedAt;
    s.totalPlayMs += run.durationMs;
    if (newBestFloor) s.bestFloor = run.maxFloor;
    if (newBestClear) s.bestClearMs = run.clearTimeMs;
    this.data.runs.unshift(run);
    if (this.data.runs.length > MAX_RUNS) this.data.runs.length = MAX_RUNS;
    this.persist();
    return { newBestFloor, newBestClear, newBestScore };
  }

  averagePlayMs(): number {
    return this.data.stats.plays ? this.data.stats.totalPlayMs / this.data.stats.plays : 0;
  }
}

export const SaveSystem = new SaveSystemImpl();
