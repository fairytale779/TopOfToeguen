import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { ENDINGS } from '../data/registry';
import type { RunSummary } from '../systems/SaveSystem';
import { button, INK, title, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

/**
 * 최종 보스·엔딩 빈 슬롯.
 * TBD: 기획 확정 필요 — 보스전 구성. 현재는 data/endings.json 의 임시 엔딩 텍스트만 표시.
 */
export class BossScene extends Phaser.Scene {
  constructor() {
    super('Boss');
  }

  create(data: { summary: RunSummary }): void {
    this.cameras.main.setBackgroundColor('#5a2a22');
    this.cameras.main.fadeIn(400, 0, 0, 0);
    const ending = ENDINGS.endings[0];
    this.add.image(W / 2, 110, 'goal_door').setScale(3);
    title(this, W / 2, 30, ending?.title ?? '엔딩', 12, INK.gold).setShadow(0, 2, '#8a4a1a', 0, false, true);
    const lines = ending?.lines ?? [];
    lines.forEach((l, i) => {
      const t = txt(this, W / 2, 180 + i * 16, l, 8, '#ffffff').setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, delay: 400 + i * 700, duration: 400 });
    });
    this.time.delayedCall(400 + lines.length * 700, () => {
      button(this, W / 2, H - 40, 130, 26, '결과 보기', () => this.scene.start('Result', data), { variant: 'primary', bold: true, size: 10 });
    });
  }
}
