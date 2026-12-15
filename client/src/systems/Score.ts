/**
 * 점수 계산 — 클리어 여부와 상관없이 한 판이 끝나면 매겨진다.
 * 배점은 balance.ts TEMP_SCORE (TBD: 기획 확정 필요).
 */
import { BALANCE } from '../config/balance';
import type { RunSummary } from './SaveSystem';

export interface ScoreBreakdown {
  floor: number;
  minigame: number;
  clear: number;
  time: number;
  total: number;
}

export function scoreBreakdown(run: Pick<RunSummary, 'maxFloor' | 'minigameWins' | 'cleared' | 'clearTimeMs'>): ScoreBreakdown {
  const S = BALANCE.TEMP_SCORE;
  const floor = Math.max(0, run.maxFloor) * S.PER_FLOOR;
  const minigame = run.minigameWins * S.PER_MINIGAME_WIN;
  const clear = run.cleared ? S.CLEAR_BONUS : 0;
  const time = run.cleared && run.clearTimeMs !== null ? Math.max(0, Math.floor(S.PAR_SEC - run.clearTimeMs / 1000)) * S.TIME_BONUS_PER_SEC : 0;
  return { floor, minigame, clear, time, total: floor + minigame + clear + time };
}

export const computeScore = (run: Parameters<typeof scoreBreakdown>[0]) => scoreBreakdown(run).total;
