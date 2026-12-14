import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { play } from '../../systems/Sfx';
import { txt } from '../../ui/ui';
import type { MinigameContext, MinigameEntry, MinigameModule, MinigameResult } from '../types';

const C = BALANCE.MINIGAME.TAP_SPAM;
const NAGS = ['블라블라', '라떼는', '그러니까', '내 말은', '요즘 애들', '근성이', '어허!', '내가 왕년에'];

/** 꼰대 상사: 제한 시간 내 목표 횟수 연타 */
class TapSpamGame implements MinigameModule {
  readonly id = 'tap-spam';
  readonly title = '연타로 잔소리 끊기';
  readonly howTo = '화면을 마구 연타해서\n잔소리를 끊어라!';
  onComplete: (r: MinigameResult) => void = () => undefined;
  private ctx!: MinigameContext;
  private taps = 0;
  private target = 0;
  private startAt = 0;
  private done = false;
  private bar!: Phaser.GameObjects.Rectangle;
  private barW = 0;
  private counter!: Phaser.GameObjects.Text;

  constructor(readonly difficulty: number) {}

  start(ctx: MinigameContext): void {
    this.ctx = ctx;
    const s = ctx.scene;
    const { x, y, w, h } = ctx.area;
    this.target = Math.min(C.MAX_TARGET, Math.round(C.BASE_TARGET + (this.difficulty - 1) * C.TARGET_PER_LEVEL));
    this.startAt = s.time.now;

    const cx = x + w / 2;
    this.barW = w - 30;
    const label = txt(s, cx, y + 14, '잔소리 게이지', 7, '#ffb3b3');
    const barBg = s.add.rectangle(cx, y + 28, this.barW, 8, 0x000000, 0.5).setStrokeStyle(1, 0xffffff, 0.6);
    this.bar = s.add.rectangle(cx - this.barW / 2, y + 28, this.barW, 8, 0xd93a3a).setOrigin(0, 0.5);
    this.counter = txt(s, cx, y + h / 2 + 20, `0 / ${this.target}`, 14, '#ffffff').setStroke('#1b2238', 3);
    const hint = txt(s, cx, y + h - 16, 'TAP! TAP! TAP!', 8, '#ffd23f');
    s.tweens.add({ targets: hint, scale: 1.15, duration: 200, yoyo: true, repeat: -1 });

    const zone = s.add.zone(cx, y + h / 2, w, h).setInteractive();
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p.worldX, p.worldY));
    ctx.root.add([label, barBg, this.bar, this.counter, hint, zone]);
    ctx.setStatus(`목표 ${this.target}회`);

    const kb = s.input.keyboard;
    kb?.on('keydown-SPACE', this.onKey, this);
  }

  private onKey(): void {
    this.tap(this.ctx.area.x + this.ctx.area.w / 2, this.ctx.area.y + this.ctx.area.h / 2);
  }

  private tap(px: number, py: number): void {
    if (this.done) return;
    this.taps++;
    play('tap');
    const s = this.ctx.scene;
    this.counter.setText(`${this.taps} / ${this.target}`);
    s.tweens.add({ targets: this.counter, scale: { from: 1.3, to: 1 }, duration: 90 });
    const word = txt(s, px + Phaser.Math.Between(-10, 10), py, NAGS[this.taps % NAGS.length], 6, '#ffb3b3');
    this.ctx.root.add(word);
    s.tweens.add({ targets: word, y: py - 24, alpha: 0, angle: Phaser.Math.Between(-30, 30), duration: 450, onComplete: () => word.destroy() });
    this.bar.width = this.barW * Math.max(0, 1 - this.taps / this.target);
    if (this.taps >= this.target) this.finish(true);
  }

  update(time: number): void {
    if (this.done) return;
    const el = time - this.startAt;
    this.ctx.setTimeBar(1 - el / C.TIME_MS);
    if (el >= C.TIME_MS) this.finish(false);
  }

  private finish(success: boolean): void {
    if (this.done) return;
    this.done = true;
    this.onComplete({
      success,
      score: Math.round(Math.min(100, (this.taps / this.target) * 100)),
      timeMs: Math.round(this.ctx.scene.time.now - this.startAt),
    });
  }

  destroy(): void {
    this.ctx?.scene.input.keyboard?.off('keydown-SPACE', this.onKey, this);
  }
}

export const tapSpam: MinigameEntry = {
  id: 'tap-spam',
  title: '연타로 잔소리 끊기',
  create: (d) => new TapSpamGame(d),
};
