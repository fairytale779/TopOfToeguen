/**
 * 데이터 레지스트리 — JSON에 항목을 추가하는 것만으로 확장된다.
 */
import zonesJson from './zones.json';
import villainsJson from './villains.json';
import itemsJson from './items.json';
import obstaclesJson from './obstacles.json';
import achievementsJson from './achievements.json';
import rewardsJson from './rewards.json';
import endingsJson from './endings.json';
import scheduleJson from './villain-schedule.json';
import stageFixedJson from './stage-fixed.json';

export interface ZonePalette {
  bg: string;
  wall: string;
  window: string;
  platform: string;
  platformTop: string;
  sign: string;
}
export interface ZoneDef {
  id: string;
  name: string;
  floors: [number, number];
  playable: boolean;
  difficulty: number;
  palette: ZonePalette;
  obstaclePool: string[];
  itemPool: string[];
  villainPool: string[];
  platformWidth: [number, number];
}
export interface VillainDef {
  id: string;
  name: string;
  sprite: string;
  minigame: string;
  lines: string[];
  /** BALANCE.STRESS 의 키 */
  encounterStress: string;
  mvp: boolean;
  /** 한 판에 최대 등장 횟수 (없으면 제한 없음) */
  maxPerRun?: number;
}
export type ItemEffect =
  | { type: 'stress'; key: string }
  | { type: 'stress-reset' }
  | { type: 'none' };
export interface ItemDef {
  id: string;
  name: string;
  sprite: string;
  effect: ItemEffect;
  zoneObject?: boolean;
  mvp: boolean;
}
export type ObstacleBehavior = 'faller' | 'patrol' | 'static';
export interface ObstacleDef {
  id: string;
  name: string;
  sprite: string;
  behavior: ObstacleBehavior;
  mvp: boolean;
}
export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  on: string;
  stat?: string;
  gte?: number | string;
  lte?: number | string;
}
export interface RewardDef {
  stress?: number;
  exp?: number;
  item?: string;
}
export interface EndingDef {
  id: string;
  title: string;
  lines: string[];
}

export type FixedRow = 'full' | [number, number][];
export interface FixedFloorDef {
  rows: FixedRow[];
  items?: { type: string; row: number; x: number }[];
  obstacles?: { type: string; row: number; x: number }[];
  villainSlots?: { row: number; x: number }[];
  goal?: { row: number; x: number };
}

export const ZONES = zonesJson as ZoneDef[];
export const VILLAINS = villainsJson as VillainDef[];
export const ITEMS = itemsJson as ItemDef[];
export const OBSTACLES = obstaclesJson as ObstacleDef[];
export const ACHIEVEMENTS = achievementsJson as AchievementDef[];
export const REWARDS = rewardsJson as unknown as Record<string, RewardDef>;
export const ENDINGS = endingsJson as { boss: unknown; endings: EndingDef[] };
export const VILLAIN_SCHEDULE = (scheduleJson as { fixedFloors: Record<string, string> }).fixedFloors;
export const STAGE_FIXED = stageFixedJson as unknown as { floors: FixedFloorDef[] };

export function zoneForFloor(floor: number): ZoneDef {
  const z = ZONES.find((zz) => floor >= zz.floors[0] && floor <= zz.floors[1]);
  return z ?? ZONES[ZONES.length - 1];
}

/** 플레이 가능한 구역만 대상으로 (MVP: 1~2구역). 범위를 넘으면 마지막 플레이 가능 구역 규칙을 사용 */
export function playableZoneForFloor(floor: number): ZoneDef {
  const z = zoneForFloor(floor);
  if (z.playable) return z;
  const playable = ZONES.filter((zz) => zz.playable);
  return playable[playable.length - 1];
}

export const villainById = (id: string) => VILLAINS.find((v) => v.id === id);
export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
export const obstacleById = (id: string) => OBSTACLES.find((o) => o.id === id);
export const rewardFor = (villainId: string): RewardDef => REWARDS[villainId] ?? REWARDS['default'];
