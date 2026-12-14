/**
 * 빌런 등장 전략 (미결: 층 고정 vs 랜덤)
 */
import { BALANCE } from '../../config/balance';
import { VILLAIN_SCHEDULE, playableZoneForFloor, villainById } from '../../data/registry';
import { seeded } from '../floor/FloorProvider';

export interface VillainSpawnStrategy {
  readonly id: string;
  /** 해당 층에 등장할 빌런 id (없으면 null). 같은 층엔 항상 같은 결과 */
  villainFor(floor: number): string | null;
}

const isPlayable = (id: string | undefined | null): id is string => !!id && !!villainById(id)?.mvp;

/** data/villain-schedule.json 의 고정 층 */
export class FixedFloorVillainSpawn implements VillainSpawnStrategy {
  readonly id = 'fixed';
  villainFor(floor: number): string | null {
    const id = VILLAIN_SCHEDULE[String(floor)];
    return isPlayable(id) ? id : null;
  }
}

/** 구역 빌런 풀에서 확률 등장 (최소 간격 보장) */
export class RandomVillainSpawn implements VillainSpawnStrategy {
  readonly id = 'random';
  private cache = new Map<number, string | null>();
  constructor(private readonly seed: number) {}

  villainFor(floor: number): string | null {
    if (this.cache.has(floor)) return this.cache.get(floor)!;
    let result: string | null = null;
    if (floor >= BALANCE.VILLAIN.MIN_FLOOR) {
      let recent = false;
      for (let f = floor - 1; f >= Math.max(1, floor - BALANCE.VILLAIN.TEMP_RANDOM_MIN_GAP); f--) {
        if (this.villainFor(f)) recent = true;
      }
      const rnd = seeded(this.seed * 31 + floor * 7477);
      // 이번 판에서 지금까지 각 빌런이 나온 횟수
      const counts = new Map<string, number>();
      for (let f = BALANCE.VILLAIN.MIN_FLOOR; f < floor; f++) {
        const v = this.villainFor(f);
        if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      const seen = (v: string) => counts.get(v) ?? 0;
      // 한 판 최대 등장 횟수(maxPerRun) 다 채운 빌런은 제외
      let pool = playableZoneForFloor(floor).villainPool.filter((v) => {
        const max = villainById(v)?.maxPerRun;
        return isPlayable(v) && (max === undefined || seen(v) < max);
      });
      // 다양하게: 직전에 나온 빌런은 (다른 선택지가 있으면) 연달아 나오지 않음
      const prev = this.previousVillain(floor);
      if (prev && pool.length > 1) pool = pool.filter((v) => v !== prev);
      // 골고루: 아직 덜 나온 빌런만 후보로 → 모두 한 번씩 나온 뒤에야 두 번째 등장
      const fewest = Math.min(...pool.map(seen));
      pool = pool.filter((v) => seen(v) === fewest);
      if (!recent && pool.length && rnd() < BALANCE.VILLAIN.TEMP_RANDOM_CHANCE) {
        result = pool[Math.floor(rnd() * pool.length)];
      }
    }
    this.cache.set(floor, result);
    return result;
  }

  private previousVillain(floor: number): string | null {
    for (let f = floor - 1; f >= BALANCE.VILLAIN.MIN_FLOOR; f--) {
      const v = this.villainFor(f);
      if (v) return v;
    }
    return null;
  }
}
