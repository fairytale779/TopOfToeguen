import { BALANCE } from '../../config/balance';
import { FloorLayout, FloorProvider, rowY } from './FloorProvider';
import { InfiniteProvider } from './InfiniteProvider';

/**
 * 랜덤 스테이지형: 층수는 정해져 있고(대표실 = 마지막 층),
 * 발판·장애물·아이템 배치는 판마다 새로 생성 (런 시드 기반).
 * 생성 규칙은 InfiniteProvider 와 같고, 마지막 층에 목표(대표실 문)만 추가.
 */
export class RandomStageProvider implements FloorProvider {
  readonly id = 'random-stage';
  readonly totalFloors = BALANCE.WORLD.TEMP_STAGE_FLOORS;
  private readonly gen: InfiniteProvider;

  constructor(seed: number) {
    this.gen = new InfiniteProvider(seed);
  }

  getFloor(floor: number): FloorLayout | null {
    if (floor < 1 || floor > this.totalFloors) return null;
    const layout = this.gen.getFloor(floor);
    if (!layout || floor !== this.totalFloors) return layout;

    // 마지막 층: 맨 윗줄의 가장 넓은 발판에 대표실 문. 그 줄엔 장애물·빌런 없음
    const topY = rowY(BALANCE.WORLD.ROWS_PER_FLOOR - 1);
    const top = layout.platforms.filter((p) => p.y === topY).sort((a, b) => b.w - a.w)[0];
    if (!top) return layout;
    return {
      ...layout,
      obstacles: layout.obstacles.filter((o) => o.y !== topY),
      villainSlots: [],
      goal: { x: Math.round(top.x + top.w / 2), y: topY },
    };
  }
}
