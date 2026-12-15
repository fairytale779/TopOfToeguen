/**
 * Workers API 클라이언트 + 전송 큐.
 * 모든 요청은 큐에 먼저 쌓이고 순서대로 전송된다. 네트워크 실패/5xx/429 → 큐에 남겨 재전송.
 * 4xx(검증 실패) → 버림. 서버가 없어도 게임은 로컬 저장으로 정상 동작한다.
 */
import { API_BASE, FEATURE_SERVER_SYNC } from '../config/features';
import type { RunSummary } from './SaveSystem';

/** 랭킹: 최고 도달 층 높은 순 → 같은 층이면 시간 짧은 순. timeMs = 클리어 시간 또는 그 판 플레이 시간 */
export interface LeaderboardRow {
  rank: number;
  nickname: string;
  floor: number;
  timeMs: number | null;
  isMe: boolean;
}
export interface LeaderboardData {
  total: number;
  rows: LeaderboardRow[];
  me: { rank: number; floor: number; timeMs: number | null } | null;
}

interface QueuedRequest {
  method: 'POST' | 'PATCH';
  path: string;
  body: unknown;
  ts: number;
}

const QUEUE_KEY = 'tg_api_queue_v1';
const MAX_QUEUE = 200;

class ApiClientImpl {
  private queue: QueuedRequest[] = [];
  private flushing = false;

  constructor() {
    try {
      this.queue = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]');
    } catch {
      this.queue = [];
    }
    window.addEventListener('online', () => void this.flush());
  }

  get pending(): number {
    return this.queue.length;
  }

  private save(): void {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue));
    } catch {
      /* ignore */
    }
  }

  private enqueue(req: Omit<QueuedRequest, 'ts'>): void {
    if (!FEATURE_SERVER_SYNC) return;
    this.queue.push({ ...req, ts: Date.now() });
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    this.save();
    void this.flush();
  }

  registerPlayer(playerId: string, nickname: string): void {
    this.enqueue({ method: 'POST', path: '/players', body: { id: playerId, nickname } });
  }

  /**
   * 서버에 내 닉네임이 꼭 등록돼 있게 한다 (앱 시작마다). 서버는 같은 id 면 닉네임만 갱신.
   * 서버가 없던 시절에 등록 요청이 사라졌어도 기록·랭킹이 이어지도록 큐 맨 앞에 넣는다.
   */
  ensureRegistered(playerId: string, nickname: string): void {
    if (!FEATURE_SERVER_SYNC) return;
    const head = this.queue[0];
    if (!(head && head.path === '/players' && head.method === 'POST')) {
      this.queue.unshift({ method: 'POST', path: '/players', body: { id: playerId, nickname }, ts: Date.now() });
      this.save();
    }
    void this.flush();
  }

  /** 랭킹 조회. 밀린 기록을 먼저 보내서 방금 판도 반영되게 한다. 실패 시 null */
  async getLeaderboard(playerId?: string): Promise<LeaderboardData | null> {
    await Promise.race([this.flush(), new Promise((r) => setTimeout(r, 3000))]);
    try {
      const q = new URLSearchParams();
      if (playerId) q.set('playerId', playerId);
      const res = await fetch(`${API_BASE}/leaderboard?${q}`);
      if (!res.ok) return null;
      const data = (await res.json()) as LeaderboardData;
      return Array.isArray(data.rows) ? data : null;
    } catch {
      return null;
    }
  }

  renamePlayer(playerId: string, nickname: string): void {
    this.enqueue({ method: 'PATCH', path: `/players/${encodeURIComponent(playerId)}`, body: { nickname } });
  }

  submitRun(playerId: string, run: RunSummary): void {
    this.enqueue({
      method: 'POST',
      path: '/runs',
      body: {
        playerId,
        maxFloor: run.maxFloor,
        clearTimeMs: run.clearTimeMs,
        minigameWins: run.minigameWins,
        falls: run.falls,
        durationMs: run.durationMs,
        playedAt: run.playedAt,
      },
    });
  }

  syncAchievements(playerId: string, list: { id: string; unlockedAt: number }[]): void {
    if (!list.length) return;
    this.enqueue({ method: 'POST', path: '/achievements', body: { playerId, achievements: list } });
  }

  async getSummary(playerId: string): Promise<unknown | null> {
    try {
      const res = await fetch(`${API_BASE}/players/${encodeURIComponent(playerId)}/summary`);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  async flush(): Promise<void> {
    if (this.flushing || !FEATURE_SERVER_SYNC || !this.queue.length) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this.flushing = true;
    try {
      while (this.queue.length) {
        const req = this.queue[0];
        let res: Response;
        try {
          res = await fetch(`${API_BASE}${req.path}`, {
            method: req.method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body),
          });
        } catch {
          break; // 네트워크 실패 → 나중에 재전송
        }
        if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 404)) {
          // 성공 or 검증 실패(재전송 무의미) → 제거
          this.queue.shift();
          this.save();
        } else {
          break; // 5xx / 429 / 404(서버 미배포) → 보관
        }
      }
    } finally {
      this.flushing = false;
    }
  }
}

export const ApiClient = new ApiClientImpl();
