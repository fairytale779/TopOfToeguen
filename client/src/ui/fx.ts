/**
 * 좋은 것(아이템) = 초록 빛 + 반짝임 + ♥, 나쁜 것(장애물) = 빨간 빛 + 경고 표시.
 * 한눈에 '먹을 것 / 피할 것'이 구분되도록 하는 시각 언어.
 */
import Phaser from 'phaser';

export const GOOD = 0x7dffb0;
export const BAD = 0xff3b3b;

function pulseGlow(scene: Phaser.Scene, s: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, color: number, from: number, to: number, ms: number): void {
  const fx = s.preFX; // WebGL 에서만 (캔버스 렌더러면 생략)
  if (!fx) return;
  fx.setPadding(6);
  const glow = fx.addGlow(color, from, 0, false, 0.1, 6);
  scene.tweens.add({ targets: glow, outerStrength: to, duration: ms, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
}

/** 좋은 것: 초록 빛 맥동 + 위로 떠오르는 작은 반짝이(+) */
export function markGood(scene: Phaser.Scene, s: Phaser.GameObjects.Sprite): void {
  pulseGlow(scene, s, GOOD, 1, 4, 650);
  const ev = scene.time.addEvent({
    delay: 520,
    loop: true,
    callback: () => {
      if (!s.active) return;
      const x = s.x + Phaser.Math.Between(-6, 6);
      const y = s.y - s.displayHeight * Phaser.Math.FloatBetween(0.2, 0.9);
      const plus = scene.add.text(x, y, '+', { fontFamily: 'monospace', fontSize: '6px', color: '#b8ffd6' });
      plus.setResolution(s.scene.cameras.main.zoom).setOrigin(0.5).setDepth(s.depth + 1);
      scene.tweens.add({ targets: plus, y: y - 8, alpha: 0, duration: 650, onComplete: () => plus.destroy() });
    },
  });
  s.once(Phaser.GameObjects.Events.DESTROY, () => ev.remove());
}

/** 나쁜 것: 빨간 빛 맥동 (가까이 가면 위험해 보이게) */
export function markBad(scene: Phaser.Scene, s: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image): void {
  pulseGlow(scene, s, BAD, 1, 3.5, 420);
}

/** 정적인 위험물 머리 위 '!' 경고 */
export function warnIcon(scene: Phaser.Scene, s: Phaser.GameObjects.Sprite): void {
  const t = scene.add.text(s.x, s.y - s.displayHeight - 4, '!', { fontFamily: 'monospace', fontSize: '8px', color: '#ff3b3b', fontStyle: 'bold' });
  t.setResolution(scene.cameras.main.zoom).setOrigin(0.5, 1).setDepth(s.depth + 1).setStroke('#ffffff', 2);
  scene.tweens.add({ targets: t, y: t.y - 2, duration: 300, yoyo: true, repeat: -1 });
  s.once(Phaser.GameObjects.Events.DESTROY, () => t.destroy());
}
