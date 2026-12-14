/**
 * 전략 레지스트리 — config/strategies.ts 의 id → 구현체.
 * 실행 중 strategyConfig 가 바뀌면(디버그 패널) 다음 호출부터 반영.
 */
import { strategyConfig } from '../config/strategies';
import { CheckpointRespawn, RespawnStrategy, RestartRespawn } from './respawn/RespawnStrategy';
import { FixedStageProvider } from './floor/FixedStageProvider';
import { InfiniteProvider } from './floor/InfiniteProvider';
import { RandomStageProvider } from './floor/RandomStageProvider';
import type { FloorProvider } from './floor/FloorProvider';
import { FixedFloorVillainSpawn, RandomVillainSpawn, VillainSpawnStrategy } from './villain-spawn/VillainSpawnStrategy';
import { FailPenaltyStrategy, StressAndBlockPenalty, StressAndPassPenalty } from './fail-penalty/FailPenaltyStrategy';

export function getRespawnStrategy(): RespawnStrategy {
  return strategyConfig.respawn === 'checkpoint' ? new CheckpointRespawn() : new RestartRespawn();
}

/** 층 생성은 런 시작 시 결정 (도중 교체 시 다음 판부터) */
export function createFloorProvider(seed: number): FloorProvider {
  if (strategyConfig.floor === 'infinite') return new InfiniteProvider(seed);
  if (strategyConfig.floor === 'random-stage') return new RandomStageProvider(seed);
  return new FixedStageProvider();
}

export function createVillainSpawn(seed: number): VillainSpawnStrategy {
  return strategyConfig.villainSpawn === 'random' ? new RandomVillainSpawn(seed) : new FixedFloorVillainSpawn();
}

export function getFailPenalty(): FailPenaltyStrategy {
  return strategyConfig.failPenalty === 'stress-block' ? new StressAndBlockPenalty() : new StressAndPassPenalty();
}
