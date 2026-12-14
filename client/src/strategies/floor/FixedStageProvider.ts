import { BALANCE } from '../../config/balance';
import { STAGE_FIXED } from '../../data/registry';
import { FloorLayout, FloorProvider, PlatformSpec, isCheckpointFloor, rowY } from './FloorProvider';

/** 정해진 층수, 수제 레이아웃(JSON: data/stage-fixed.json) */
export class FixedStageProvider implements FloorProvider {
  readonly id = 'fixed';
  readonly totalFloors = STAGE_FIXED.floors.length;

  getFloor(floor: number): FloorLayout | null {
    const def = STAGE_FIXED.floors[floor - 1];
    if (!def) return null;
    const W = BALANCE.VIEW.W;
    const wall = BALANCE.WORLD.WALL;
    const platforms: PlatformSpec[] = [];
    def.rows.forEach((row, r) => {
      if (row === 'full') platforms.push({ x: wall, y: rowY(r), w: W - wall * 2, lobby: true });
      else row.forEach(([x, w]) => platforms.push({ x, y: rowY(r), w }));
    });
    return {
      floor,
      platforms,
      obstacles: (def.obstacles ?? []).map((o) => ({ type: o.type, x: o.x, y: rowY(o.row) })),
      items: (def.items ?? []).map((o) => ({ type: o.type, x: o.x, y: rowY(o.row) })),
      villainSlots: (def.villainSlots ?? []).map((o) => ({ x: o.x, y: rowY(o.row) })),
      goal: def.goal ? { x: def.goal.x, y: rowY(def.goal.row) } : undefined,
      isCheckpoint: isCheckpointFloor(floor),
    };
  }
}
