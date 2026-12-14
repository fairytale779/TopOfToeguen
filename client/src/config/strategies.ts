/**
 * 미결 사항(기획안 §11)은 전략 id 한 줄로 교체한다.
 * 기본값은 전부 MVP 동작용 임시값(TEMP). 디버그 패널(?debug=1)에서 실시간 전환 가능.
 */

export type RespawnId = 'restart' | 'checkpoint';
export type FloorProviderId = 'fixed' | 'random-stage' | 'infinite';
export type VillainSpawnId = 'fixed' | 'random';
export type FailPenaltyId = 'stress-pass' | 'stress-block';
export type AwakenModeId = 'invincible' | 'destroy' | 'both';
export type VillainEncounterId = 'floor-enter' | 'contact';
export type InputSchemeId = 'drag-release' | 'tap-side' | 'tilt';

export interface StrategyConfig {
  respawn: RespawnId;
  floor: FloorProviderId;
  villainSpawn: VillainSpawnId;
  failPenalty: FailPenaltyId;
  awakenMode: AwakenModeId;
  villainEncounter: VillainEncounterId;
}

export const STRATEGY_DEFAULTS: StrategyConfig = {
  // TBD: 기획 확정 필요 — 추락 시 처음부터(restart) vs 체크포인트(checkpoint)
  respawn: 'restart', // TEMP_RESPAWN
  // 맵은 판마다 랜덤 (기획 결정 2026-12-14). 층수 제한 있음(random-stage) vs 무한(infinite)은 TBD: 기획 확정 필요
  // fixed = data/stage-fixed.json 수제 레이아웃
  floor: 'random-stage', // TEMP_FLOOR_PROVIDER
  // 빌런은 랜덤 등장 (기획 결정 2026-12-14). 확률·간격은 balance.ts VILLAIN.TEMP_*
  villainSpawn: 'random',
  // TBD: 기획 확정 필요 — 미니게임 실패 페널티. MVP = 스트레스 +20 후 통과
  failPenalty: 'stress-pass', // TEMP_FAIL_PENALTY
  // TBD: 기획 확정 필요 — 각성 효과: 무적 / 장애물 파괴 / 둘 다
  awakenMode: 'both', // TEMP_AWAKEN_MODE
  // TBD: 기획 확정 필요 — 빌런 대화: 그 층에 오면 무조건(floor-enter) vs 닿을 때만, 피해 갈 수 있음(contact)
  villainEncounter: 'floor-enter', // TEMP_VILLAIN_ENCOUNTER
};

/** 조작 방식 기본값 — 설정 화면에서 교체, 플레이 테스트로 최종 결정 */
export const DEFAULT_INPUT_SCHEME: InputSchemeId = 'drag-release';

const DEBUG_KEY = 'tg_debug_strategies';

/** 현재 적용 중인 전략 (디버그 패널이 변경) */
export const strategyConfig: StrategyConfig = { ...STRATEGY_DEFAULTS };

export function loadDebugStrategies(): void {
  try {
    const raw = localStorage.getItem(DEBUG_KEY);
    if (raw) Object.assign(strategyConfig, JSON.parse(raw));
  } catch {
    /* ignore */
  }
}

export function setStrategy<K extends keyof StrategyConfig>(key: K, value: StrategyConfig[K]): void {
  strategyConfig[key] = value;
  try {
    localStorage.setItem(DEBUG_KEY, JSON.stringify(strategyConfig));
  } catch {
    /* ignore */
  }
}

export function resetDebugStrategies(): void {
  Object.assign(strategyConfig, STRATEGY_DEFAULTS);
  localStorage.removeItem(DEBUG_KEY);
}
