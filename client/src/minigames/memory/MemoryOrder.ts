import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { play } from '../../systems/Sfx';
import { txt } from '../../ui/ui';
import type { MinigameContext, MinigameEntry, MinigameModule, MinigameResult } from '../types';

const C = BALANCE.MINIGAME.MEMORY;

/** 과장이 시키는 일 4가지 (2×2 버튼) */
const TASKS = [
  { label: '보고서', color: 0x2f6fd6 },
  { label: '메일', color: 0x4fc36b },
  { label: '회의', color: 0xe8872e },
  { label: '결재', color: 0xd93a3a },
];

/** 말 바꾸는 과장: 지시한 순서를 기억했다가 그대로 누르기 */
class MemoryOrderGame implements MinigameModule {
  readonly id = 'memory';
  readonly title = '지시 순서 기억하기';
  readonly howTo = '과장이 시킨 순서를 잘 보고\n똑같은 순서로 눌러라!\n(틀리면 처음부터 다시)';
  onComplete: (r: MinigameResult) => void = () => undefined;
  private ctx!: MinigameContext;
  private pads: { bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }[] = [];
  private seq: number[] = [];
  private pos = 0;
  private round = 0;
  private len = 3;
  private showing = false;
  private startAt = 0;
  private done = false;
  private banner!: Phaser.GameObjects.Text;
  private timers: Phaser.Time.TimerEvent[] = [];

  constructor(readonly difficulty: number) {}

  start(ctx: MinigameContext): void {
    this.ctx = ctx;
    const s = ctx.scene;
    const { x, y, w } = ctx.area;
    const cx = x + w / 2;
    this.len = Math.min(C.MAX_LEN, C.BASE_LEN + Math.round((this.difficulty - 1) * C.LEN_PER_LEVEL));
    this.banner = txt(s, cx, y + 22, '', 9, '#ffd23f');
    ctx.root.add(this.banner);

    const pw = (w - 30) / 2;
    const ph = 62;
    TASKS.forEach((t, i) => {
      const px = x + 10 + pw / 2 + (i % 2) * (pw + 10);
      const py = y + 80 + Math.floor(i / 2) * (ph + 10);
      const bg = s.add.rectangle(px, py, pw, ph, t.color, 0.35).setStrokeStyle(2, t.color).setInteractive();
      const label = txt(s, px, py, t.label, 10, '#ffffff');
      bg.on('pointerdown', () => this.press(i));
      this.pads.push({ bg, label });
      ctx.root.add([bg, label]);
    });
    this.startAt = s.time.now;
    this.newRound();
  }

  private newRound(): void {
    const n = this.len + this.round;
    this.seq = Array.from({ length: n }, () => Phaser.Math.Between(0, TASKS.length - 1));
    // 같은 지시가 3번 연속은 피함 (구분이 어려움)
    for (let i = 2; i < n; i++) if (this.seq[i] === this.seq[i - 1] && this.seq[i] === this.seq[i - 2]) this.seq[i] = (this.seq[i] + 1) % TASKS.length;
    this.showSequence();
  }

  private showSequence(): void {
    const s = this.ctx.scene;
    this.showing = true;
    this.pos = 0;
    this.banner.setText('잘 봐! 이 순서대로…').setColor('#ffd23f');
    this.setStatus();
    const step = C.SHOW_MS + C.GAP_MS;
    this.seq.forEach((k, i) => {
      this.timers.push(s.time.delayedCall(500 + i * step, () => this.flash(k, C.SHOW_MS)));
    });
    this.timers.push(
      s.time.delayedCall(500 + this.seq.length * step, () => {
        this.showing = false;
        this.banner.setText('이제 네 차례!').setColor('#7dffb0');
      }),
    );
  }

  private flash(k: number, ms: number): void {
    const p = this.pads[k];
    p.bg.setFillStyle(TASKS[k].color, 1);
    p.bg.setScale(1.06);
    play('tap');
    this.timers.push(
      this.ctx.scene.time.delayedCall(ms, () => {
        p.bg.setFillStyle(TASKS[k].color, 0.35);
        p.bg.setScale(1);
      }),
    );
  }

  private press(k: number): void {
    if (this.done || this.showing) return;
    this.flash(k, 140);
    if (this.seq[this.pos] === k) {
      this.pos++;
      this.setStatus();
      if (this.pos >= this.seq.length) {
        play('correct');
        this.round++;
        if (this.round >= C.ROUNDS) {
          this.finish(true);
          return;
        }
        this.showing = true;
        this.banner.setText('좋아, 다음 지시!').setColor('#7dffb0');
        this.timers.push(this.ctx.scene.time.delayedCall(600, () => this.newRound()));
      }
    } else {
      play('wrong');
      this.ctx.scene.cameras.main.shake(120, 0.01);
      this.showing = true;
      this.banner.setText('"내가 언제 그렇게 말했어?"').setColor('#ff6b6b');
      // 같은 순서를 다시 보여줌 (시간은 계속 흐름)
      this.timers.push(this.ctx.scene.time.delayedCall(700, () => this.showSequence()));
    }
  }

  private setStatus(): void {
    this.ctx.setStatus(`지시 ${this.round + 1}/${C.ROUNDS} · ${this.pos}/${this.seq.length}`);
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
    this.showing = true;
    this.onComplete({
      success,
      score: Math.round(((this.round + (success ? 0 : this.pos / Math.max(1, this.seq.length))) / C.ROUNDS) * 100),
      timeMs: Math.round(this.ctx.scene.time.now - this.startAt),
    });
  }

  destroy(): void {
    this.timers.forEach((t) => t.remove(false));
    this.timers = [];
  }
}

export const memoryOrder: MinigameEntry = {
  id: 'memory',
  title: '지시 순서 기억하기',
  create: (d) => new MemoryOrderGame(d),
};
