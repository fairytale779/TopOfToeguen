import Phaser from 'phaser';
import { villainById } from '../data/registry';

/** 빌런 — 발판 위에 서서 플레이어를 기다린다. 닿으면 VillainEncounterScene. */
export function spawnVillain(
  scene: Phaser.Scene,
  group: Phaser.Physics.Arcade.Group,
  villainId: string,
  floor: number,
  x: number,
  y: number,
): Phaser.Physics.Arcade.Sprite | null {
  const def = villainById(villainId);
  if (!def) return null;
  const s = group.create(x, y, def.sprite) as Phaser.Physics.Arcade.Sprite;
  s.setOrigin(0.5, 1);
  s.setData('villainId', villainId);
  s.setData('floor', floor);
  const body = s.body as Phaser.Physics.Arcade.Body;
  body.setAllowGravity(false);
  body.setImmovable(true);
  s.setDepth(8);
  const bubble = scene.add.image(x + 6, y - 18, 'bubble_alert').setOrigin(0, 1).setDepth(9);
  scene.tweens.add({ targets: bubble, y: y - 21, duration: 400, yoyo: true, repeat: -1 });
  s.setData('bubble', bubble);
  // 좌우 두리번
  const ev = scene.time.addEvent({ delay: 900, loop: true, callback: () => s.active && s.setFlipX(!s.flipX) });
  s.on('destroy', () => {
    bubble.destroy();
    ev.remove();
  });
  return s;
}
