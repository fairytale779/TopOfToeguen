import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { villainById } from '../data/registry';
import { COLORS, INK, panel, title, txt } from '../ui/ui';

export interface EncounterData {
  villainId: string;
  floor: number;
  difficulty: number;
  /** 이 상사의 미니게임 단계 (Lv.1~) */
  level?: number;
  nag: number;
}

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

/** 빌런 등장 연출 → MinigameScene 호출 */
export class VillainEncounterScene extends Phaser.Scene {
  constructor() {
    super('VillainEncounter');
  }

  create(data: EncounterData): void {
    this.scene.bringToTop(); // HUD 위에 표시
    const def = villainById(data.villainId)!;
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0).setInteractive();
    this.tweens.add({ targets: dim, fillAlpha: 0.78, duration: 200 });

    // 집중선
    const g = this.add.graphics();
    g.lineStyle(1, 0xffffff, 0.12);
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24;
      g.lineBetween(W / 2 + Math.cos(a) * 40, H / 2 - 30 + Math.sin(a) * 40, W / 2 + Math.cos(a) * 200, H / 2 - 30 + Math.sin(a) * 200);
    }

    const v = this.add.image(W / 2, H / 2 - 20, def.sprite).setScale(0.5);
    this.tweens.add({ targets: v, scale: 4, duration: 260, ease: 'Back.out' });
    const lv = data.level ?? 1;
    const head = this.add.container(W / 2, 66);
    const bannerG = this.add.graphics();
    bannerG.fillStyle(0x000000, 0.3).fillRect(-W / 2, -13, W, 28);
    bannerG.fillStyle(COLORS.primary).fillRect(-W / 2, -14, W, 26);
    bannerG.fillStyle(0xff8a80).fillRect(-W / 2, -14, W, 1);
    const kicker = txt(this, 0, -6, lv > 1 ? '또 나타났다!' : '빌런 등장!', 6, '#ffd9d5');
    const name = title(this, 0, 4, def.name, 11, '#ffffff');
    head.add([bannerG, kicker, name]);
    const lvTag = this.add.container(W - 22, 90);
    lvTag.add([panel(this, 0, 0, 30, 12, { fill: COLORS.bg, border: COLORS.amber, shadow: false }), title(this, 0, 0, `Lv.${lv}`, 7, INK.gold)]);
    const line = Phaser.Utils.Array.GetRandom(def.lines) as string;
    // 말풍선 (꼬리가 빌런을 가리킴)
    const by = H / 2 + 58;
    const bubble = txt(this, W / 2, by, `"${line}"`, 8, INK.navy, { wordWrap: { width: W - 44 }, lineSpacing: 2 });
    const bh = Math.max(26, Math.ceil(bubble.height) + 12);
    const bubbleBg = panel(this, W / 2, by, W - 28, bh, { fill: 0xf4f6fb, border: 0xf4f6fb });
    bubbleBg.fillStyle(0xf4f6fb).fillTriangle(W / 2 - 6, by - bh / 2 + 1, W / 2 + 6, by - bh / 2 + 1, W / 2, by - bh / 2 - 6);
    bubble.setDepth(1);
    const nagY = by + bh / 2 + 14;
    const nagLabel = title(this, 0, 0, `스트레스 +${data.nag}`, 7, '#ffffff');
    const nag = this.add.container(W / 2, nagY, [
      panel(this, 0, 0, Math.ceil(nagLabel.width) + 14, 13, { fill: 0x7a2a2a, border: COLORS.primary, shadow: false }),
      nagLabel,
    ]);
    const skip = txt(this, W / 2, H - 22, '탭해서 계속', 7, INK.muted);
    this.tweens.add({ targets: head, x: { from: -W, to: head.x }, duration: 220, ease: 'Quad.out' });
    this.tweens.add({ targets: lvTag, alpha: { from: 0, to: 1 }, delay: 200, duration: 200 });
    this.tweens.add({ targets: skip, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    void nag;

    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      this.scene.start('Minigame', data);
    };
    this.time.delayedCall(1800, go);
    this.time.delayedCall(500, () => dim.once('pointerup', go));
  }
}
