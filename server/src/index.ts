/**
 * 죽기 아니면 퇴근하기 — Workers API (Cloudflare Workers + D1)
 *
 * POST  /api/players               닉네임 등록 { id, nickname }
 * PATCH /api/players/:id           닉네임 변경 { nickname }
 * POST  /api/runs                  한 판 결과 저장
 * GET   /api/players/:id/summary   내 최고 기록·업적
 * POST  /api/achievements          업적 해금 동기화 { playerId, achievements: [{id, unlockedAt}] }
 * GET   /api/leaderboard?playerId=   랭킹 상위 50 + 내 순위. 층수↓ → 시간↑ (FEATURE_LEADERBOARD=false 면 404)
 */

export interface Env {
  DB: D1Database;
  FEATURE_LEADERBOARD?: string;
  ALLOWED_ORIGIN?: string;
}

// ───────────────────────── 검증 규칙
const NICK_MIN = 2;
const NICK_MAX = 10;
const BANNED = ['씨발', '시발', 'ㅅㅂ', '병신', 'ㅂㅅ', '개새', '좆', '존나', '애미', '느금', 'fuck', 'shit', 'admin', '운영자', '관리자'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACH_RE = /^[a-z0-9-]{1,40}$/;
const MAX_FLOOR = 1000;
const LEADERBOARD_SIZE = 50;
/** 시간 기록이 없는 옛 판은 같은 층에서 맨 뒤로 */
const NO_TIME_MS = 86_400_000;
/** 층당 최소 소요 시간 — 이보다 빠른 클리어는 비정상으로 거부 (TEMP: 기획 확정 필요) */
const TEMP_MIN_MS_PER_FLOOR = 800;

/**
 * 점수 — 클라이언트 값은 믿지 않고 서버에서 다시 계산한다.
 * TBD: 기획 확정 필요 — client/src/config/balance.ts TEMP_SCORE 와 같은 값으로 맞출 것
 */
const TEMP_SCORE = { PER_FLOOR: 100, PER_MINIGAME_WIN: 50, CLEAR_BONUS: 2000, PAR_SEC: 600, TIME_BONUS_PER_SEC: 5 };
function computeScore(maxFloor: number, minigameWins: number, clearTimeMs: number | null): number {
  const S = TEMP_SCORE;
  let v = maxFloor * S.PER_FLOOR + minigameWins * S.PER_MINIGAME_WIN;
  if (clearTimeMs !== null) v += S.CLEAR_BONUS + Math.max(0, Math.floor(S.PAR_SEC - clearTimeMs / 1000)) * S.TIME_BONUS_PER_SEC;
  return v;
}

function validNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().replace(/\s+/g, ' ');
  const len = [...v].length;
  if (len < NICK_MIN || len > NICK_MAX) return null;
  if (/[<>"'`\\]/.test(v)) return null;
  const lower = v.toLowerCase().replace(/\s/g, '');
  if (BANNED.some((b) => lower.includes(b))) return null;
  return v;
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

// ───────────────────────── 요청 빈도 제한 (isolate 메모리 기반, 최선 노력)
const WINDOW_MS = 60_000;
const LIMIT_PER_IP = 60;
const LIMIT_PER_PLAYER = 30;
const hits = new Map<string, number[]>();

function rateLimited(key: string, limit: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > WINDOW_MS) hits.delete(k);
  }
  return arr.length > limit;
}

// ───────────────────────── 응답 헬퍼
function cors(env: Env): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}
const json = (env: Env, data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(env) } });
const bad = (env: Env, msg: string, status = 400) => json(env, { error: msg }, status);

async function body<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

async function playerExists(env: Env, id: string): Promise<boolean> {
  const r = await env.DB.prepare('SELECT 1 FROM players WHERE id = ?').bind(id).first();
  return !!r;
}

// ───────────────────────── 핸들러
async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';

  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(env) });
  if (rateLimited(`ip:${ip}`, LIMIT_PER_IP)) return bad(env, 'too many requests', 429);

  // POST /api/players
  if (req.method === 'POST' && path === '/api/players') {
    const b = await body<{ id?: string; nickname?: string }>(req);
    if (!b || typeof b.id !== 'string' || !UUID_RE.test(b.id)) return bad(env, 'invalid id');
    const nick = validNickname(b.nickname);
    if (!nick) return bad(env, 'invalid nickname');
    if (rateLimited(`p:${b.id}`, LIMIT_PER_PLAYER)) return bad(env, 'too many requests', 429);
    await env.DB.prepare('INSERT INTO players (id, nickname, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET nickname = excluded.nickname')
      .bind(b.id, nick, Date.now())
      .run();
    return json(env, { ok: true });
  }

  // PATCH /api/players/:id
  let m = path.match(/^\/api\/players\/([^/]+)$/);
  if (req.method === 'PATCH' && m) {
    const id = decodeURIComponent(m[1]);
    if (!UUID_RE.test(id)) return bad(env, 'invalid id');
    const b = await body<{ nickname?: string }>(req);
    const nick = validNickname(b?.nickname);
    if (!nick) return bad(env, 'invalid nickname');
    if (rateLimited(`p:${id}`, LIMIT_PER_PLAYER)) return bad(env, 'too many requests', 429);
    const r = await env.DB.prepare('UPDATE players SET nickname = ? WHERE id = ?').bind(nick, id).run();
    if (!r.meta.changes) return bad(env, 'player not found', 404);
    return json(env, { ok: true });
  }

  // GET /api/players/:id/summary
  m = path.match(/^\/api\/players\/([^/]+)\/summary$/);
  if (req.method === 'GET' && m) {
    const id = decodeURIComponent(m[1]);
    if (!UUID_RE.test(id)) return bad(env, 'invalid id');
    const player = await env.DB.prepare('SELECT id, nickname, created_at FROM players WHERE id = ?').bind(id).first();
    if (!player) return bad(env, 'player not found', 404);
    const stats = await env.DB.prepare(
      `SELECT COUNT(*) AS plays, MAX(max_floor) AS best_floor, MIN(clear_time_ms) AS best_clear_ms,
              SUM(minigame_wins) AS minigame_wins, MAX(score) AS best_score, MAX(played_at) AS last_played_at, AVG(duration_ms) AS avg_duration_ms
         FROM runs WHERE player_id = ?`,
    )
      .bind(id)
      .first();
    const ach = await env.DB.prepare('SELECT achievement_id, unlocked_at FROM achievements WHERE player_id = ?').bind(id).all();
    return json(env, { player, stats, achievements: ach.results });
  }

  // POST /api/runs
  if (req.method === 'POST' && path === '/api/runs') {
    const b = await body<{
      playerId?: string;
      maxFloor?: number;
      clearTimeMs?: number | null;
      minigameWins?: number;
      falls?: number;
      durationMs?: number;
      playedAt?: number;
    }>(req);
    if (!b || typeof b.playerId !== 'string' || !UUID_RE.test(b.playerId)) return bad(env, 'invalid playerId');
    if (rateLimited(`p:${b.playerId}`, LIMIT_PER_PLAYER)) return bad(env, 'too many requests', 429);
    if (!isInt(b.maxFloor, 1, MAX_FLOOR)) return bad(env, 'invalid maxFloor');
    if (!isInt(b.minigameWins, 0, 500)) return bad(env, 'invalid minigameWins');
    if (!isInt(b.falls, 0, 10_000)) return bad(env, 'invalid falls');
    const clear = b.clearTimeMs ?? null;
    if (clear !== null) {
      if (!isInt(clear, 0, 24 * 3600_000)) return bad(env, 'invalid clearTimeMs');
      if (clear < b.maxFloor * TEMP_MIN_MS_PER_FLOOR) return bad(env, 'clear time too short');
    }
    const duration = b.durationMs ?? null;
    if (duration !== null && !isInt(duration, 0, 24 * 3600_000)) return bad(env, 'invalid durationMs');
    const now = Date.now();
    const playedAt = isInt(b.playedAt, now - 30 * 24 * 3600_000, now + 60_000) ? b.playedAt : now;
    if (!(await playerExists(env, b.playerId))) return bad(env, 'player not found', 409);
    await env.DB.prepare(
      'INSERT INTO runs (player_id, max_floor, clear_time_ms, minigame_wins, falls, duration_ms, played_at, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(b.playerId, b.maxFloor, clear, b.minigameWins, b.falls, duration, playedAt, computeScore(b.maxFloor, b.minigameWins, clear))
      .run();
    return json(env, { ok: true });
  }

  // POST /api/achievements
  if (req.method === 'POST' && path === '/api/achievements') {
    const b = await body<{ playerId?: string; achievements?: { id?: string; unlockedAt?: number }[] }>(req);
    if (!b || typeof b.playerId !== 'string' || !UUID_RE.test(b.playerId)) return bad(env, 'invalid playerId');
    if (!Array.isArray(b.achievements) || b.achievements.length > 50) return bad(env, 'invalid achievements');
    if (rateLimited(`p:${b.playerId}`, LIMIT_PER_PLAYER)) return bad(env, 'too many requests', 429);
    if (!(await playerExists(env, b.playerId))) return bad(env, 'player not found', 409);
    const now = Date.now();
    const stmts = b.achievements
      .filter((a) => typeof a.id === 'string' && ACH_RE.test(a.id))
      .map((a) =>
        env.DB.prepare('INSERT OR IGNORE INTO achievements (player_id, achievement_id, unlocked_at) VALUES (?, ?, ?)').bind(
          b.playerId!,
          a.id!,
          isInt(a.unlockedAt, 0, now + 60_000) ? a.unlockedAt : now,
        ),
      );
    if (stmts.length) await env.DB.batch(stmts);
    return json(env, { ok: true, count: stmts.length });
  }

  // GET /api/leaderboard?playerId=
  // 순위: 최고 도달 층 높은 순 → 같은 층이면 걸린 시간 짧은 순 (2026-12-15 결정)
  // 시간 = 클리어했으면 클리어 시간, 아니면 그 판 플레이 시간
  if (req.method === 'GET' && path === '/api/leaderboard') {
    if (env.FEATURE_LEADERBOARD !== 'true') return bad(env, 'not found', 404);
    // 플레이어별 가장 좋은 판 1개
    const best = `SELECT player_id, floor, t FROM (
        SELECT player_id, max_floor AS floor, COALESCE(clear_time_ms, duration_ms, ${NO_TIME_MS}) AS t,
               ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY max_floor DESC, COALESCE(clear_time_ms, duration_ms, ${NO_TIME_MS}) ASC) AS rn
          FROM runs) WHERE rn = 1`;
    const rows = await env.DB.prepare(
      `SELECT p.id AS id, p.nickname AS nickname, b.floor AS floor, b.t AS t FROM (${best}) b JOIN players p ON p.id = b.player_id
         ORDER BY b.floor DESC, b.t ASC, p.created_at ASC LIMIT ${LEADERBOARD_SIZE}`,
    ).all<{ id: string; nickname: string; floor: number; t: number }>();
    const total = await env.DB.prepare(`SELECT COUNT(*) AS n FROM (${best})`).first<{ n: number }>();
    const me = url.searchParams.get('playerId');
    let mine: { rank: number; floor: number; timeMs: number | null } | null = null;
    if (me && UUID_RE.test(me)) {
      const v = await env.DB.prepare(`SELECT floor, t FROM (${best}) WHERE player_id = ?`).bind(me).first<{ floor: number; t: number }>();
      if (v) {
        const ahead = await env.DB.prepare(`SELECT COUNT(*) AS n FROM (${best}) WHERE floor > ? OR (floor = ? AND t < ?)`)
          .bind(v.floor, v.floor, v.t)
          .first<{ n: number }>();
        mine = { rank: (ahead?.n ?? 0) + 1, floor: v.floor, timeMs: v.t >= NO_TIME_MS ? null : v.t };
      }
    }
    // 다른 사람의 playerId 는 내려보내지 않는다. 층·시간 모두 같으면 같은 순위
    let rank = 0;
    let prev = '';
    const list = rows.results.map((r, i) => {
      const key = `${r.floor}:${r.t}`;
      if (key !== prev) rank = i + 1;
      prev = key;
      return { rank, nickname: r.nickname, floor: r.floor, timeMs: r.t >= NO_TIME_MS ? null : r.t, isMe: r.id === me };
    });
    return json(env, { total: total?.n ?? 0, rows: list, me: mine });
  }

  return bad(env, 'not found', 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      return await handle(req, env);
    } catch (e) {
      // D1/무료 한도 초과 등 → 503 (클라이언트는 큐에 보관 후 재전송, 로컬 저장으로 계속 플레이)
      return json(env, { error: 'server error' }, 503);
    }
  },
};
