import Phaser from 'phaser';
import { BALANCE } from './config/balance';
import { IS_DEBUG } from './config/features';
import { loadDebugStrategies } from './config/strategies';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { NicknameScene } from './scenes/NicknameScene';
import { GameScene } from './scenes/GameScene';
import { HUDScene } from './scenes/HUDScene';
import { VillainEncounterScene } from './scenes/VillainEncounterScene';
import { MinigameScene } from './scenes/MinigameScene';
import { BossScene } from './scenes/BossScene';
import { ResultScene } from './scenes/ResultScene';
import { RecordsScene } from './scenes/RecordsScene';
import { LeaderboardScene } from './scenes/LeaderboardScene';
import { mountDebugPanel } from './systems/DebugPanel';
import { initSfx } from './systems/Sfx';
import { fitCamera, setRenderZoom } from './ui/ui';

const { W, H } = BALANCE.VIEW;

/** 화면에 맞는 정수 배율 (CSS 픽셀 기준) */
function integerZoom(): number {
  return Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H)));
}
/** 실제 캔버스 배율 = 정수 배율 × 정수 DPR */
function dprInt(): number {
  return Math.max(1, Math.round(window.devicePixelRatio || 1));
}

if (IS_DEBUG) loadDebugStrategies();
initSfx();
let cssZoom = integerZoom();
let render = cssZoom * dprInt();
setRenderZoom(render);

const scenes = [
  BootScene,
  TitleScene,
  NicknameScene,
  GameScene,
  HUDScene,
  VillainEncounterScene,
  MinigameScene,
  BossScene,
  ResultScene,
  RecordsScene,
  LeaderboardScene,
];

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * render,
  height: H * render,
  backgroundColor: '#1b2238',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.NONE,
    // 캔버스는 W*render 픽셀, CSS 표시 크기는 W*cssZoom
    zoom: cssZoom / render,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: BALANCE.PHYSICS.GRAVITY }, debug: IS_DEBUG && location.search.includes('hitbox') },
  },
  input: { activePointers: 3 },
  scene: scenes,
});

// 모든 씬: create 직후 카메라를 렌더 배율에 맞춤
game.events.once(Phaser.Core.Events.READY, () => {
  game.scene.scenes.forEach((s) => s.events.on(Phaser.Scenes.Events.CREATE, () => fitCamera(s, W, H)));
});

window.addEventListener('resize', () => {
  const z = integerZoom();
  const r = z * dprInt();
  if (z === cssZoom && r === render) return;
  cssZoom = z;
  render = r;
  setRenderZoom(r);
  game.scale.resize(W * r, H * r);
  game.scale.setZoom(z / r);
  game.scene.getScenes(true).forEach((s) => fitCamera(s, W, H));
});

if (IS_DEBUG) {
  mountDebugPanel(game);
  (window as unknown as { __game: Phaser.Game }).__game = game;
}

// PWA: 서비스 워커 (프로덕션 빌드에서만)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => undefined));
}
