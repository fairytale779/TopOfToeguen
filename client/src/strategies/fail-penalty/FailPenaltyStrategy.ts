/**
 * 미니게임 실패 페널티 전략 (미결)
 */
import { BALANCE } from '../../config/balance';

export interface FailPenaltyResult {
  /** 스트레스 증감 */
  stressDelta: number;
  /** true = 빌런 제거하고 통과, false = 빌런이 길을 막고 플레이어를 밀어냄(재도전) */
  pass: boolean;
}

export interface FailPenaltyStrategy {
  readonly id: string;
  readonly label: string;
  apply(villainId: string): FailPenaltyResult;
}

// TBD: 기획 확정 필요 — MVP 임시 동작: 스트레스 +20 후 통과 (TEMP_FAIL_PENALTY)
export class StressAndPassPenalty implements FailPenaltyStrategy {
  readonly id = 'stress-pass';
  readonly label = '스트레스+20 후 통과';
  apply(): FailPenaltyResult {
    return { stressDelta: BALANCE.STRESS.MINIGAME_FAIL, pass: true };
  }
}

/** 대안: 스트레스 +20, 빌런은 남아 재도전해야 함 */
export class StressAndBlockPenalty implements FailPenaltyStrategy {
  readonly id = 'stress-block';
  readonly label = '스트레스+20 후 재도전';
  apply(): FailPenaltyResult {
    return { stressDelta: BALANCE.STRESS.MINIGAME_FAIL, pass: false };
  }
}
