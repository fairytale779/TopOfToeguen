/**
 * 추락 처리 전략 (미결: 처음부터 vs 체크포인트)
 */
export type RespawnDecision =
  | { type: 'game-over' }
  | { type: 'respawn'; floor: number };

export interface RespawnContext {
  /** 현재까지 도달한 최고 층 */
  maxFloor: number;
  /** 마지막으로 밟은 체크포인트(로비) 층 */
  lastCheckpointFloor: number;
}

export interface RespawnStrategy {
  readonly id: string;
  readonly label: string;
  onFall(ctx: RespawnContext): RespawnDecision;
}

/** 처음부터: 추락 = 그날 근무 끝 (결과 화면) */
export class RestartRespawn implements RespawnStrategy {
  readonly id = 'restart';
  readonly label = '처음부터(게임오버)';
  onFall(): RespawnDecision {
    return { type: 'game-over' };
  }
}

/** 체크포인트: 마지막 로비 층에서 재시작 (추락 스트레스 +10) */
export class CheckpointRespawn implements RespawnStrategy {
  readonly id = 'checkpoint';
  readonly label = '체크포인트';
  onFall(ctx: RespawnContext): RespawnDecision {
    return { type: 'respawn', floor: ctx.lastCheckpointFloor };
  }
}
