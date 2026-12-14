import type Phaser from 'phaser';

/** 미니게임 모듈 규격 (기획안 §6-1) */
export interface MinigameResult {
  success: boolean;
  /** 0~100 */
  score: number;
  timeMs: number;
}

export interface MinigameContext {
  scene: Phaser.Scene;
  /** 미니게임이 그릴 영역 (내부 해상도 좌표) */
  area: { x: number; y: number; w: number; h: number };
  /** 모든 오브젝트는 여기에 넣으면 종료 시 자동 정리 */
  root: Phaser.GameObjects.Container;
  difficulty: number;
  /** 남은 시간 막대 갱신 (0~1) */
  setTimeBar(ratio: number): void;
  /** 진행 상황 텍스트 갱신 */
  setStatus(text: string): void;
}

export interface MinigameModule {
  id: string;
  title: string;
  /** 짧은 조작 설명 */
  howTo: string;
  difficulty: number;
  start(ctx: MinigameContext): void;
  /** 호스트가 지정. 모듈은 끝나면 정확히 한 번 호출 */
  onComplete: (r: MinigameResult) => void;
  /** 매 프레임 (선택) */
  update?(time: number, delta: number): void;
  destroy?(): void;
}

export interface MinigameEntry {
  id: string;
  title: string;
  create(difficulty: number): MinigameModule;
}
