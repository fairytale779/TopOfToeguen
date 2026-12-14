import { BALANCE } from '../../config/balance';
import { playableZoneForFloor } from '../../data/registry';
import { FloorLayout, FloorProvider, PlatformSpec, SpawnSpec, isCheckpointFloor, rowY, seeded } from './FloorProvider';

/**
 * 규칙 기반 절차 생성. 런 시드 + 층 번호로 결정적.
 * 구역 데이터(발판 폭, 장애물/아이템 풀)를 사용. 플레이 불가 구역은 마지막 플레이 가능 구역 규칙으로 대체.
 */
export class InfiniteProvider implements FloorProvider {
  readonly id = 'infinite';
  readonly totalFloors = null;

  constructor(private readonly seed: number) {}

  getFloor(floor: number): FloorLayout | null {
    if (floor < 1) return null;
    const rnd = seeded(this.seed * 7919 + floor * 104729);
    const zone = playableZoneForFloor(floor);
    const W = BALANCE.VIEW.W;
    const wall = BALANCE.WORLD.WALL;
    const minX = wall + 2;
    const maxX = W - wall - 2;
    const [wMin, wMax] = zone.platformWidth;
    const randW = () => Math.round(wMin + rnd() * (wMax - wMin));
    const platforms: PlatformSpec[] = [];
    const checkpoint = isCheckpointFloor(floor);

    // 이전 층 마지막 줄과 연결되도록 '이전 줄 중심'을 시드로 추적
    let prevCenter = this.lastRowCenter(floor - 1);
    // 바로 아랫줄 발판들 (보조 발판 도달 가능 여부 판정용)
    let prevRow: PlatformSpec[] = this.lastRow(floor - 1);
    const edgeGap = (a: PlatformSpec, b: PlatformSpec) => Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
    const G = BALANCE.WORLD;
    for (let r = 0; r < BALANCE.WORLD.ROWS_PER_FLOOR; r++) {
      if (r === 0 && checkpoint) {
        const lobby = { x: wall, y: 0, w: W - wall * 2, lobby: true };
        platforms.push(lobby);
        prevCenter = W / 2;
        prevRow = [lobby];
        continue;
      }
      const w = randW();
      // 도달 가능 보장: 이전 줄 중심에서 최대 ±60px
      const shift = (rnd() * 2 - 1) * 60;
      const cx = Math.max(minX + w / 2, Math.min(maxX - w / 2, prevCenter + shift));
      const main: PlatformSpec = { x: Math.round(cx - w / 2), y: rowY(r), w };
      platforms.push(main);
      const row: PlatformSpec[] = [main];
      // 가끔 보조 발판 — 아랫줄에서 점프로 닿거나, 같은 줄 주 발판에서 옆으로 건너갈 수 있을 때만
      if (rnd() < 0.45) {
        const w2 = randW();
        const otherSide = cx < W / 2 ? maxX - w2 / 2 - rnd() * 20 : minX + w2 / 2 + rnd() * 20;
        const aux: PlatformSpec = { x: Math.round(otherSide - w2 / 2), y: rowY(r), w: w2 };
        const separated = Math.abs(otherSide - cx) > (w + w2) / 2 + 8;
        const reachable = prevRow.some((p) => edgeGap(aux, p) <= G.GEN_MAX_UP_GAP) || edgeGap(aux, main) <= G.GEN_MAX_SIDE_GAP;
        if (separated && reachable) {
          platforms.push(aux);
          row.push(aux);
        }
      }
      prevCenter = cx;
      prevRow = row;
    }

    const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
    const onPlatform = (p: PlatformSpec): SpawnSpec['x'] => Math.round(p.x + 8 + rnd() * Math.max(0, p.w - 16));
    const obstacles: SpawnSpec[] = [];
    const items: SpawnSpec[] = [];
    const villainSlots: { x: number; y: number }[] = [];
    const upper = platforms.filter((p) => p.y < 0 || p.lobby);
    const diffChance = Math.min(0.75, 0.3 * zone.difficulty);

    if (floor > 1 && zone.obstaclePool.length && rnd() < diffChance) {
      const p = pick(upper);
      obstacles.push({ type: pick(zone.obstaclePool), x: onPlatform(p), y: p.y });
    }
    if (zone.itemPool.length && rnd() < 0.45) {
      const p = pick(platforms);
      items.push({ type: pick(zone.itemPool), x: onPlatform(p), y: p.y });
    }
    if (checkpoint && floor > 1) items.push({ type: 'lounge', x: W / 2, y: 0 });
    // 빌런 후보: 가장 높은 줄의 가장 넓은 발판
    const top = platforms.filter((p) => p.y === rowY(BALANCE.WORLD.ROWS_PER_FLOOR - 1)).sort((a, b) => b.w - a.w)[0];
    if (top) villainSlots.push({ x: Math.round(top.x + top.w / 2), y: top.y });

    return { floor, platforms, obstacles, items, villainSlots, isCheckpoint: checkpoint };
  }

  private lastRowCenter(floor: number): number {
    if (floor < 1) return BALANCE.VIEW.W / 2;
    // 재귀 대신 해당 층을 생성해서 마지막 줄 첫 발판의 중심 사용 (캐시)
    const cached = this.centerCache.get(floor);
    if (cached !== undefined) return cached;
    const layout = this.getFloor(floor);
    const lastY = rowY(BALANCE.WORLD.ROWS_PER_FLOOR - 1);
    const p = layout?.platforms.find((pp) => pp.y === lastY);
    const c = p ? p.x + p.w / 2 : BALANCE.VIEW.W / 2;
    this.centerCache.set(floor, c);
    return c;
  }
  private centerCache = new Map<number, number>();

  /** 해당 층 맨 윗줄 발판들 (없으면 1층 아래 바닥 = 전체 폭) */
  private lastRow(floor: number): PlatformSpec[] {
    const W = BALANCE.VIEW.W;
    const wall = BALANCE.WORLD.WALL;
    if (floor < 1) return [{ x: wall, y: 0, w: W - wall * 2 }];
    const cached = this.rowCache.get(floor);
    if (cached) return cached;
    const lastY = rowY(BALANCE.WORLD.ROWS_PER_FLOOR - 1);
    const row = this.getFloor(floor)?.platforms.filter((p) => p.y === lastY) ?? [];
    this.rowCache.set(floor, row);
    return row;
  }
  private rowCache = new Map<number, PlatformSpec[]>();
}
