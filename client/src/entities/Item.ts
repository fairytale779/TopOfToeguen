/**
 * 아이템 — data/items.json 의 effect 로 동작. 새 아이템 = JSON 추가(+새 effect 타입이면 EFFECTS 에 한 줄).
 */
import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { ItemDef, ItemEffect, itemById } from '../data/registry';
import type { StressSystem } from '../systems/StressSystem';
import { markGood } from '../ui/fx';

type EffectFn = (effect: ItemEffect, stress: StressSystem) => void;

const EFFECTS: Record<ItemEffect['type'], EffectFn> = {
  stress: (e, stress) => {
    if (e.type !== 'stress') return;
    const v = (BALANCE.ITEM as Record<string, number>)[e.key] ?? 0;
    stress.add(v);
  },
  'stress-reset': (_e, stress) => stress.reset(),
  none: () => undefined,
};

export function applyItem(def: ItemDef, stress: StressSystem): void {
  EFFECTS[def.effect.type](def.effect, stress);
}

export function spawnItem(
  scene: Phaser.Scene,
  group: Phaser.Physics.Arcade.Group,
  type: string,
  x: number,
  y: number,
  key: string,
): Phaser.Physics.Arcade.Sprite | null {
  const def = itemById(type);
  if (!def || !def.mvp) return null;
  const s = group.create(x, y, def.sprite) as Phaser.Physics.Arcade.Sprite;
  s.setOrigin(0.5, 1);
  s.setData('type', def.id);
  s.setData('key', key);
  (s.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
  s.setDepth(def.zoneObject ? 3 : 7);
  markGood(scene, s);
  if (!def.zoneObject) {
    // 둥실둥실
    scene.tweens.add({ targets: s, y: y - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  return s;
}
