/**
 * 장애물 — data/obstacles.json 의 behavior 로 동작 결정.
 *  faller : 플레이어가 가까이 있으면 위에서 서류가 주기적으로 떨어짐 (스포너)
 *  patrol : 발판 위를 좌우로 굴러다님
 *  static : 제자리
 * 새 장애물 = JSON 추가 + (새 동작이면) BEHAVIORS 에 함수 하나 추가.
 */
import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { ObstacleDef, obstacleById } from '../data/registry';
import { markBad, warnIcon } from '../ui/fx';

export interface ObstacleCtx {
  scene: Phaser.Scene;
  hazards: Phaser.Physics.Arcade.Group;
  /** 장애물이 놓인 발판 범위 */
  platform?: { x: number; w: number };
  playerY: () => number;
  cameraTop: () => number;
}

export interface ObstacleInstance {
  update(time: number, delta: number): void;
  destroy(): void;
}

type Behavior = (def: ObstacleDef, x: number, y: number, ctx: ObstacleCtx) => ObstacleInstance;

function makeHazard(ctx: ObstacleCtx, def: ObstacleDef, x: number, y: number): Phaser.Physics.Arcade.Sprite {
  const s = ctx.hazards.create(x, y, def.sprite) as Phaser.Physics.Arcade.Sprite;
  s.setOrigin(0.5, 1);
  s.setData('type', def.id);
  const body = s.body as Phaser.Physics.Arcade.Body;
  body.setAllowGravity(false);
  body.setImmovable(true);
  // 히트박스를 살짝 작게 (억울한 피격 방지)
  body.setSize(s.width - 2, s.height - 2);
  body.setOffset(1, 2);
  s.setDepth(6);
  markBad(ctx.scene, s);
  return s;
}

const BEHAVIORS: Record<string, Behavior> = {
  static(def, x, y, ctx) {
    const s = makeHazard(ctx, def, x, y);
    warnIcon(ctx.scene, s);
    return { update() {}, destroy: () => s.destroy() };
  },

  patrol(def, x, y, ctx) {
    const s = makeHazard(ctx, def, x, y);
    const minX = (ctx.platform?.x ?? x - 30) + s.width / 2;
    const maxX = (ctx.platform ? ctx.platform.x + ctx.platform.w : x + 30) - s.width / 2;
    let dir = 1;
    return {
      update(_t, delta) {
        if (!s.active) return;
        s.x += dir * BALANCE.OBSTACLE.CHAIR_SPEED * (delta / 1000);
        if (s.x > maxX) {
          s.x = maxX;
          dir = -1;
        } else if (s.x < minX) {
          s.x = minX;
          dir = 1;
        }
        s.setFlipX(dir < 0);
        (s.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
      },
      destroy: () => s.destroy(),
    };
  },

  faller(def, x, y, ctx) {
    // 스포너 표시: 천장 쪽 작은 서류 더미
    const marker = ctx.scene.add.image(x, y - 34, def.sprite).setAlpha(0.6).setDepth(2).setTint(0xff9a9a);
    markBad(ctx.scene, marker);
    const papers: Phaser.Physics.Arcade.Sprite[] = [];
    let next = 0;
    return {
      update(time) {
        const near = Math.abs(ctx.playerY() - y) < BALANCE.OBSTACLE.PAPER_TRIGGER_RANGE;
        if (near && time >= next) {
          next = time + BALANCE.OBSTACLE.PAPER_INTERVAL_MS;
          const px = x + Phaser.Math.Between(-14, 14);
          const p = makeHazard(ctx, def, px, Math.min(y - 60, ctx.cameraTop() - 4));
          (p.body as Phaser.Physics.Arcade.Body).setVelocityY(BALANCE.OBSTACLE.PAPER_FALL_SPEED);
          (p.body as Phaser.Physics.Arcade.Body).setImmovable(false);
          papers.push(p);
        }
        for (let i = papers.length - 1; i >= 0; i--) {
          const p = papers[i];
          if (!p.active || p.y > y + 200) {
            p.destroy();
            papers.splice(i, 1);
          } else {
            p.angle = Math.sin(time / 120 + i) * 8;
          }
        }
      },
      destroy: () => {
        marker.destroy();
        papers.forEach((p) => p.destroy());
      },
    };
  },
};

export function spawnObstacle(type: string, x: number, y: number, ctx: ObstacleCtx): ObstacleInstance | null {
  const def = obstacleById(type);
  if (!def || !def.mvp) return null;
  const b = BEHAVIORS[def.behavior];
  return b ? b(def, x, y, ctx) : null;
}
