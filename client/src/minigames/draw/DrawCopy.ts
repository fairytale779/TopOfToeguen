import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { play } from '../../systems/Sfx';
import { button, txt } from '../../ui/ui';
import type { MinigameContext, MinigameEntry, MinigameModule, MinigameResult } from '../types';

const C = BALANCE.MINIGAME.DRAW;
const PALETTE = [0xd93a3a, 0x2f6fd6, 0xffd23f];
const EMPTY = -1;

/** 트집쟁이 팀장: 견본 픽셀 그림을 보고 같은 칸에 같은 색 칠하기 */
class DrawCopyGame implements MinigameModule {
  readonly id = 'draw';
  readonly title = '그림 따라 그리기';
  readonly howTo = '위 견본과 똑같이 칠해라!\n색을 고르고 칸을 톡\n(같은 색 다시 톡 = 지우기)';
  onComplete: (r: MinigameResult) => void = () => undefined;
  private ctx!: MinigameContext;
  private n = 4;
  private target: number[] = [];
  private canvas: number[] = [];
  private cells: Phaser.GameObjects.Rectangle[] = [];
  private color = 0;
  private swatches: Phaser.GameObjects.Rectangle[] = [];
  private startAt = 0;
  private done = false;

  constructor(readonly difficulty: number) {}

  start(ctx: MinigameContext): void {
    this.ctx = ctx;
    const s = ctx.scene;
    const { x, y, w } = ctx.area;
    const cx = x + w / 2;
    this.n = this.difficulty >= C.GRID5_LEVEL ? 5 : 4;
    const colors = this.difficulty >= C.COLOR3_LEVEL ? 3 : 2;
    const total = this.n * this.n;

    // 견본: 좌우 대칭이면 '그림'처럼 보여서 기억하기 쉬움
    this.target = new Array(total).fill(EMPTY);
    const half = Math.ceil(this.n / 2);
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < half; c++) {
        if (Math.random() < C.FILL_RATIO) {
          const col = Math.floor(Math.random() * colors);
          this.target[r * this.n + c] = col;
          this.target[r * this.n + (this.n - 1 - c)] = col;
        }
      }
    }
    if (this.target.every((v) => v === EMPTY)) this.target[Math.floor(total / 2)] = 0;
    this.canvas = new Array(total).fill(EMPTY);

    // 견본 (작게, 위쪽)
    const sCell = 7;
    const sx = cx - (this.n * sCell) / 2;
    const sy = y + 6;
    const label = txt(s, sx - 18, sy + (this.n * sCell) / 2, '견본', 7, '#ffd23f');
    const frame = s.add.rectangle(cx, sy + (this.n * sCell) / 2, this.n * sCell + 4, this.n * sCell + 4, 0xf4f6fb).setStrokeStyle(1, 0xffd23f);
    ctx.root.add([label, frame]);
    this.target.forEach((v, i) => {
      if (v === EMPTY) return;
      const r = s.add.rectangle(sx + (i % this.n) * sCell + sCell / 2, sy + Math.floor(i / this.n) * sCell + sCell / 2, sCell, sCell, PALETTE[v]);
      ctx.root.add(r);
    });

    // 내 캔버스
    const cell = this.n === 4 ? 26 : 22;
    const gx = cx - (this.n * cell) / 2;
    const gy = sy + this.n * sCell + 14;
    const bg = s.add.rectangle(cx, gy + (this.n * cell) / 2, this.n * cell + 4, this.n * cell + 4, 0x8a8f99);
    ctx.root.add(bg);
    for (let i = 0; i < total; i++) {
      const r = s.add
        .rectangle(gx + (i % this.n) * cell + cell / 2, gy + Math.floor(i / this.n) * cell + cell / 2, cell - 2, cell - 2, 0xf4f6fb)
        .setInteractive();
      r.on('pointerdown', () => this.paint(i));
      this.cells.push(r);
      ctx.root.add(r);
    }

    // 색 고르기 + 완료
    const py = gy + this.n * cell + 20;
    for (let k = 0; k < colors; k++) {
      const sw = s.add.rectangle(x + 24 + k * 30, py, 24, 20, PALETTE[k]).setStrokeStyle(2, 0xffffff).setInteractive();
      sw.on('pointerdown', () => this.pick(k));
      this.swatches.push(sw);
      ctx.root.add(sw);
    }
    const ok = button(s, x + w - 34, py, 52, 22, '완료!', () => this.submit(), { size: 8, variant: 'primary', bold: true });
    ctx.root.add(ok);
    this.pick(0);
    this.startAt = s.time.now;
    this.updateStatus();
  }

  private pick(k: number): void {
    this.color = k;
    this.swatches.forEach((sw, i) => sw.setStrokeStyle(i === k ? 3 : 1, i === k ? 0xffffff : 0x1b2238).setScale(i === k ? 1.1 : 1));
    play('click');
  }

  private paint(i: number): void {
    if (this.done) return;
    this.canvas[i] = this.canvas[i] === this.color ? EMPTY : this.color;
    this.cells[i].setFillStyle(this.canvas[i] === EMPTY ? 0xf4f6fb : PALETTE[this.canvas[i]]);
    play('tap');
    this.updateStatus();
    if (this.accuracy() >= 1) this.finish(true);
  }

  /** 맞은 칸 / (견본 또는 내 그림에서 칠해진 칸) — 빈 칸끼리 맞는 건 점수에 안 넣음 */
  private accuracy(): number {
    let used = 0;
    let hit = 0;
    for (let i = 0; i < this.target.length; i++) {
      if (this.target[i] === EMPTY && this.canvas[i] === EMPTY) continue;
      used++;
      if (this.target[i] === this.canvas[i]) hit++;
    }
    return used === 0 ? 0 : hit / used;
  }

  private updateStatus(): void {
    this.ctx.setStatus(`일치율 ${Math.round(this.accuracy() * 100)}% (목표 ${Math.round(C.PASS_ACCURACY * 100)}%)`);
  }

  private submit(): void {
    if (this.done) return;
    const ok = this.accuracy() >= C.PASS_ACCURACY;
    if (!ok) {
      // 기준 미달이면 트집 한 번 잡고 계속 그리게 함
      play('wrong');
      this.ctx.scene.cameras.main.shake(120, 0.01);
      const t = txt(this.ctx.scene, this.ctx.area.x + this.ctx.area.w / 2, this.ctx.area.y + 30, '"이게 같다고?"', 8, '#ff6b6b');
      this.ctx.root.add(t);
      this.ctx.scene.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 900, onComplete: () => t.destroy() });
      return;
    }
    this.finish(true);
  }

  update(time: number): void {
    if (this.done) return;
    const el = time - this.startAt;
    this.ctx.setTimeBar(1 - el / C.TIME_MS);
    if (el >= C.TIME_MS) this.finish(this.accuracy() >= C.PASS_ACCURACY);
  }

  private finish(success: boolean): void {
    if (this.done) return;
    this.done = true;
    // 정답 공개
    this.target.forEach((v, i) => {
      if (v !== this.canvas[i]) this.cells[i].setStrokeStyle(2, 0xff3b3b);
    });
    this.onComplete({
      success,
      score: Math.round(this.accuracy() * 100),
      timeMs: Math.round(this.ctx.scene.time.now - this.startAt),
    });
  }
}

export const drawCopy: MinigameEntry = {
  id: 'draw',
  title: '그림 따라 그리기',
  create: (d) => new DrawCopyGame(d),
};
