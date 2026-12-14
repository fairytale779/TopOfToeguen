import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { play } from '../../systems/Sfx';
import { txt } from '../../ui/ui';
import type { MinigameContext, MinigameEntry, MinigameModule, MinigameResult } from '../types';

const C = BALANCE.MINIGAME.DOC_SORT;

const MINE = ['내 주간 보고서', '내 업무일지', '내 회의록', '내 개인 목표', '내 출장 신청', '내 교육 이수'];
const DUMPED = ['대리님 엑셀 정리', '대리님 출장 정산', '대리님 발표 자료', '대리님 보고서 초안', '대리님 회의 준비', '대리님 거래처 메일'];

interface Doc {
  title: string;
  /** -1 = 왼쪽(내 일, 처리), 1 = 오른쪽(반송) */
  side: -1 | 1;
}

/** 업무 떠넘기기 대리: 문서를 좌/우로 스와이프해 분류 */
class DocSortGame implements MinigameModule {
  readonly id = 'doc-sort';
  readonly title = '문서 분류';
  readonly howTo = '내 일은 ← 왼쪽(처리)\n떠넘긴 일은 → 오른쪽(반송)\n문서를 밀어서 분류!';
  onComplete: (r: MinigameResult) => void = () => undefined;
  private ctx!: MinigameContext;
  private docs: Doc[] = [];
  private idx = 0;
  private correct = 0;
  private need = 0;
  private startAt = 0;
  private done = false;
  private card?: Phaser.GameObjects.Container;
  private dragStartX = 0;
  private dragging = false;

  constructor(readonly difficulty: number) {}

  start(ctx: MinigameContext): void {
    this.ctx = ctx;
    const s = ctx.scene;
    const { x, y, w, h } = ctx.area;
    const count = C.DOCS + Math.round((this.difficulty - 1) * C.DOCS_PER_LEVEL);
    this.need = Math.ceil(count * C.NEED_CORRECT_RATIO);
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.docs.push({ title: Phaser.Utils.Array.GetRandom(side === -1 ? MINE : DUMPED) as string, side });
    }
    this.startAt = s.time.now;
    const left = txt(s, x + 26, y + h / 2, '←\n내 일\n처리', 8, '#7dffb0');
    const right = txt(s, x + w - 26, y + h / 2, '→\n반송', 8, '#ffb3b3');
    const zone = s.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragging = true;
      this.dragStartX = p.worldX;
    });
    zone.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !this.card) return;
      const dx = p.worldX - this.dragStartX;
      this.card.x = x + w / 2 + dx;
      this.card.angle = dx / 6;
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (!this.dragging) return;
      this.dragging = false;
      const dx = p.worldX - this.dragStartX;
      if (Math.abs(dx) >= C.SWIPE_PX) this.decide(dx < 0 ? -1 : 1);
      else if (this.card) s.tweens.add({ targets: this.card, x: x + w / 2, angle: 0, duration: 100 });
    };
    zone.on('pointerup', release);
    zone.on('pointerupoutside', release);
    ctx.root.add([left, right, zone]);
    s.input.keyboard?.on('keydown-LEFT', this.onLeft, this);
    s.input.keyboard?.on('keydown-RIGHT', this.onRight, this);
    this.showCard();
  }

  private onLeft(): void {
    this.decide(-1);
  }
  private onRight(): void {
    this.decide(1);
  }

  private showCard(): void {
    const s = this.ctx.scene;
    const { x, y, w, h } = this.ctx.area;
    const doc = this.docs[this.idx];
    const c = s.add.container(x + w / 2, y + h / 2);
    const paper = s.add.rectangle(0, 0, 84, 104, 0xf4f6fb).setStrokeStyle(2, 0x8a8f99);
    const lines = s.add.graphics();
    lines.fillStyle(0xc9cdd6);
    for (let i = 0; i < 5; i++) lines.fillRect(-32, 8 + i * 8, 64 - (i % 2) * 14, 3);
    const title = txt(s, 0, -24, doc.title.replace(' ', '\n'), 8, '#1b2238');
    const stamp = txt(s, 0, -44, `${this.idx + 1}/${this.docs.length}`, 6, '#8a8f99');
    c.add([paper, lines, title, stamp]);
    c.setScale(0.6);
    s.tweens.add({ targets: c, scale: 1, duration: 120 });
    this.ctx.root.add(c);
    this.card = c;
    this.ctx.setStatus(`정답 ${this.correct} (필요 ${this.need})`);
  }

  private decide(side: -1 | 1): void {
    if (this.done || !this.card) return;
    const s = this.ctx.scene;
    const ok = this.docs[this.idx].side === side;
    play(ok ? 'correct' : 'wrong');
    if (ok) this.correct++;
    else s.cameras.main.shake(120, 0.01);
    const card = this.card;
    this.card = undefined;
    const mark = txt(s, card.x, card.y - 60, ok ? 'O' : 'X', 14, ok ? '#7dffb0' : '#ff6b6b');
    this.ctx.root.add(mark);
    s.tweens.add({ targets: mark, alpha: 0, duration: 400, onComplete: () => mark.destroy() });
    s.tweens.add({
      targets: card,
      x: card.x + side * 140,
      angle: side * 30,
      duration: 160,
      onComplete: () => card.destroy(),
    });
    this.idx++;
    if (this.idx >= this.docs.length) this.finish(this.correct >= this.need);
    else this.showCard();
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
      score: Math.round((this.correct / this.docs.length) * 100),
      timeMs: Math.round(this.ctx.scene.time.now - this.startAt),
    });
  }

  destroy(): void {
    this.ctx?.scene.input.keyboard?.off('keydown-LEFT', this.onLeft, this);
    this.ctx?.scene.input.keyboard?.off('keydown-RIGHT', this.onRight, this);
  }
}

export const docSort: MinigameEntry = {
  id: 'doc-sort',
  title: '문서 분류',
  create: (d) => new DocSortGame(d),
};
