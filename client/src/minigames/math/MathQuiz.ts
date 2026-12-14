import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { play } from '../../systems/Sfx';
import { button, Button, txt } from '../../ui/ui';
import type { MinigameContext, MinigameEntry, MinigameModule, MinigameResult } from '../types';

const C = BALANCE.MINIGAME.MATH;

interface Question {
  text: string;
  answer: number;
  choices: number[];
}

/** 단계(Lv, 1부터) → LEVELS 인덱스 */
function levelIndex(d: number): number {
  const i = C.LEVELS.findIndex((l) => d <= l.maxLevel);
  return i < 0 ? C.LEVELS.length - 1 : i;
}

function makeQuestion(d: number): Question {
  const r = (a: number, b: number) => Phaser.Math.Between(a, b);
  const lv = C.LEVELS[levelIndex(d)];
  const op = Phaser.Utils.Array.GetRandom(lv.ops) as string;
  const big = lv.max;
  let a = 0;
  let b = 0;
  let answer = 0;
  switch (op) {
    case '+':
      a = r(3, Math.floor(big / 2));
      b = r(3, Math.floor(big / 2));
      answer = a + b;
      break;
    case '-':
      if (lv.sub === 'tens') {
        // 빼는 수는 10, 20, 30… → 일의 자리는 그대로, 십의 자리만 빼면 됨
        a = r(21, big);
        b = r(1, Math.floor(a / 10)) * 10;
      } else if (lv.sub === 'no-borrow') {
        // 받아내림 없음: 각 자리 숫자가 빼는 수보다 크거나 같음
        a = r(21, big);
        b = r(1, Math.floor(a / 10)) * 10 + r(0, a % 10);
        if (b === a) b -= 10;
      } else {
        a = r(21, big);
        b = r(3, a - 1);
      }
      answer = a - b;
      break;
    case '×':
      // 구구단 2~mulMax 단
      a = r(2, Math.max(2, lv.mulMax));
      b = r(2, 9);
      answer = a * b;
      break;
    default: {
      b = r(2, 9);
      answer = r(2, 9);
      a = answer * b;
    }
  }
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    const delta = Phaser.Utils.Array.GetRandom([1, 2, 3, 10, -1, -2, -10, 5, -5]) as number;
    const v = answer + delta;
    if (v >= 0) set.add(v);
  }
  return { text: `${a} ${op} ${b} = ?`, answer, choices: Phaser.Utils.Array.Shuffle([...set]) };
}

/** 숫자 집착 부장: 제한 시간 내 정답 선택 */
class MathQuizGame implements MinigameModule {
  readonly id = 'math';
  readonly title = '숫자 맞추기';
  readonly howTo = `제한 시간 안에\n정답 ${C.NEEDED}개를 골라라!\n(오답은 시간 감소)`;
  onComplete: (r: MinigameResult) => void = () => undefined;
  private ctx!: MinigameContext;
  private correct = 0;
  private startAt = 0;
  private penaltyMs = 0;
  private done = false;
  private q!: Question;
  private qText!: Phaser.GameObjects.Text;
  private buttons: Button[] = [];

  constructor(readonly difficulty: number) {}

  start(ctx: MinigameContext): void {
    this.ctx = ctx;
    const s = ctx.scene;
    const { x, y, w } = ctx.area;
    const cx = x + w / 2;
    this.startAt = s.time.now;
    const board = s.add.rectangle(cx, y + 40, w - 20, 44, 0x23402e).setStrokeStyle(2, 0x8a6a3a);
    this.qText = txt(s, cx, y + 40, '', 14, '#ffffff');
    ctx.root.add([board, this.qText]);
    const bw = (w - 30) / 2;
    for (let i = 0; i < 4; i++) {
      const bx = x + 10 + bw / 2 + (i % 2) * (bw + 10);
      const by = y + 100 + Math.floor(i / 2) * 46;
      const b = button(s, bx, by, bw, 38, '', () => this.choose(i), { size: 12, variant: 'secondary', bold: true });
      this.buttons.push(b);
      ctx.root.add(b);
    }
    this.next();
  }

  private next(): void {
    this.q = makeQuestion(this.difficulty);
    this.qText.setText(this.q.text);
    this.q.choices.forEach((c, i) => this.buttons[i].setLabel(String(c)));
    this.ctx.setStatus(`정답 ${this.correct} / ${C.NEEDED}`);
  }

  private choose(i: number): void {
    if (this.done) return;
    const s = this.ctx.scene;
    if (this.q.choices[i] === this.q.answer) {
      this.correct++;
      play('correct');
      s.cameras.main.flash(80, 80, 200, 120);
      if (this.correct >= C.NEEDED) {
        this.ctx.setStatus(`정답 ${this.correct} / ${C.NEEDED}`);
        this.finish(true);
        return;
      }
    } else {
      this.penaltyMs += C.WRONG_PENALTY_MS;
      play('wrong');
      s.cameras.main.shake(120, 0.01);
      const t = txt(s, this.buttons[i].x, this.buttons[i].y - 20, `-${C.WRONG_PENALTY_MS / 1000}초`, 8, '#ff6b6b');
      this.ctx.root.add(t);
      s.tweens.add({ targets: t, y: t.y - 12, alpha: 0, duration: 600, onComplete: () => t.destroy() });
    }
    this.next();
  }

  update(time: number): void {
    if (this.done) return;
    const el = time - this.startAt + this.penaltyMs;
    this.ctx.setTimeBar(1 - el / C.TIME_MS);
    if (el >= C.TIME_MS) this.finish(false);
  }

  private finish(success: boolean): void {
    if (this.done) return;
    this.done = true;
    this.onComplete({
      success,
      score: Math.round(Math.min(100, (this.correct / C.NEEDED) * 100)),
      timeMs: Math.round(this.ctx.scene.time.now - this.startAt),
    });
  }
}

export const mathQuiz: MinigameEntry = {
  id: 'math',
  title: '숫자 맞추기',
  create: (d) => new MathQuizGame(d),
};
