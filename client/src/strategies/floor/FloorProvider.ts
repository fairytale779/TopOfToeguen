/**
 * 층 생성 전략 (기획안 §7-2, 미결: 스테이지형 vs 무한형)
 * 좌표: x = 월드 x, y = 층 바닥 기준 상대값 (0=바닥줄, 위로 갈수록 음수)
 */
import { BALANCE } from '../../config/balance';

export interface PlatformSpec {
  x: number;
  y: number;
  w: number;
  /** 전체 폭 로비(체크포인트) */
  lobby?: boolean;
}
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
}
export interface FloorLayout {
  floor: number;
  platforms: PlatformSpec[];
  obstacles: SpawnSpec[];
  items: SpawnSpec[];
  /** 빌런이 설 수 있는 후보 위치 (VillainSpawnStrategy가 선택) */
  villainSlots: { x: number; y: number }[];
  goal?: { x: number; y: number };
  isCheckpoint: boolean;
}

export interface FloorProvider {
  readonly id: string;
  /** 정해진 층수 (null = 무한) */
  readonly totalFloors: number | null;
  /** 같은 floor에 대해 항상 같은 결과 (결정적) */
  getFloor(floor: number): FloorLayout | null;
}

export const rowY = (row: number) => -row * BALANCE.WORLD.ROW_GAP;

export function isCheckpointFloor(floor: number): boolean {
  return (floor - 1) % BALANCE.WORLD.CHECKPOINT_EVERY === 0;
}

/** 시드 고정 난수 (mulberry32) */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
