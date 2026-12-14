import Phaser from 'phaser';

/** 게임 전역 이벤트 버스. 업적·HUD·기록이 이벤트로 느슨하게 연결된다. */
export const EVT = {
  STRESS_CHANGED: 'stress:changed', // { value, stageId, mode }
  STRESS_MAX: 'stress:max',
  AWAKEN_START: 'awaken:start',
  AWAKEN_END: 'awaken:end', // 탈진 시작
  EXHAUST_END: 'exhaust:end',
  ITEM_COLLECT: 'item:collect', // { type }
  OBSTACLE_HIT: 'obstacle:hit', // { type }
  PLAYER_FALL: 'player:fall',
  FLOOR_REACHED: 'floor:reached', // { floor, zoneId, zoneName }
  VILLAIN_DEFEATED: 'villain:defeated', // { id }
  MINIGAME_RESULT: 'minigame:result', // { villainId, minigameId, result }
  RUN_START: 'run:start',
  RUN_CLEAR: 'run:clear',
  RUN_END: 'run:end', // RunSummary
  ACHIEVEMENT_UNLOCKED: 'achievement:unlocked', // AchievementDef
  TIME_TICK: 'time:tick', // { ms }
  TOAST: 'ui:toast', // { text }
  TUT_MOVE: 'tut:move', // 튜토리얼: 플레이어가 좌우로 움직임
  TUT_JUMP: 'tut:jump', // 튜토리얼: 플레이어가 점프함
} as const;

export const bus = new Phaser.Events.EventEmitter();
