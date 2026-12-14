/**
 * 조작 튜토리얼 — 손가락 애니메이션으로 '밀어서 이동, 떼면 점프'를 보여준다.
 * 플레이어가 실제로 따라 하면(이동/점프 이벤트) 다음 단계로 넘어간다. 게임 입력은 막지 않음.
 * 조작 방식별로 단계 데이터만 다르다.
 */
import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import type { InputSchemeId } from '../config/strategies';
import { bus, EVT } from '../systems/EventBus';
import { COLORS, INK, panel, title, txt } from './ui';

const W = BALANCE.VIEW.W;

type Anim = 'drag' | 'release' | 'tap-sides' | 'tap-hold' | 'tilt' | 'tap';
interface Step {
  text: string;
  anim: Anim;
  /** 다음 단계 조건 */
  until: 'move' | 'jump' | 'time';
  ms?: number;
}

const STEPS: Record<InputSchemeId, Step[]> = {
  'drag-release': [
    { text: '화면을 꾹 누른 채\n좌우로 밀면 이동!', anim: 'drag', until: 'move' },
    { text: '손을 떼는 순간 점프!', anim: 'release', until: 'jump' },
    { text: '밀다가 떼면 → 이동하면서 점프\n짧게 톡! → 낮은 점프', anim: 'drag', until: 'time', ms: 3500 },
  ],
  'tap-side': [
    { text: '왼쪽/오른쪽을 누르면\n그 방향으로 점프!', anim: 'tap-sides', until: 'jump' },
    { text: '길게 누를수록 높이 점프', anim: 'tap-hold', until: 'time', ms: 3000 },
  ],
  tilt: [
    { text: '폰을 좌우로 기울이면 이동!', anim: 'tilt', until: 'move' },
    { text: '화면을 탭하면 점프!\n(길게 누르면 높이)', anim: 'tap', until: 'jump' },
  ],
};

/** 두 번째 판부터: 한 줄 안내만 (첫 점프하면 사라짐) */
const SHORT: Record<InputSchemeId, Step> = {
  'drag-release': { text: '꾹 누른 채 밀면 이동\n손을 떼면 점프!', anim: 'drag', until: 'jump' },
  'tap-side': { text: '왼쪽/오른쪽을 누르면\n그 방향으로 점프!', anim: 'tap-sides', until: 'jump' },
  tilt: { text: '기울이면 이동\n탭하면 점프!', anim: 'tap', until: 'jump' },
};
const SHORT_MAX_MS = 6000;

export class Tutorial {
  private root: Phaser.GameObjects.Container;
  private animLayer?: Phaser.GameObjects.Container;
  private label: Phaser.GameObjects.Text;
  private idx = -1;
  private timer?: Phaser.Time.TimerEvent;
  private offMove: () => void;
  private offJump: () => void;
  private done = false;

  constructor(
    private readonly scene: Phaser.Scene,
    scheme: InputSchemeId,
    private readonly short: boolean,
    private readonly onDone: () => void,
  ) {
    const steps = short ? [SHORT[scheme] ?? SHORT['drag-release']] : (STEPS[scheme] ?? STEPS['drag-release']);
    this.root = scene.add.container(0, 0).setDepth(50);
    const box = panel(scene, W / 2, 56, W - 20, 44, { fill: COLORS.bg, alpha: 0.94, border: COLORS.amber });
    const tag = panel(scene, 30, 34, 40, 11, { fill: COLORS.amber, border: COLORS.amber, shadow: false, r: 1 });
    const tagText = title(scene, 30, 34, short ? '조작법' : '튜토리얼', 6, INK.navy);
    this.label = txt(scene, W / 2, 53, '', 8, INK.text, { lineSpacing: 3 });
    const sub = txt(scene, W / 2, 72, scene.sys.game.device.input.touch ? '' : 'PC: ←→ 이동 · 스페이스 점프', 6, INK.muted);
    this.root.add([box, tag, tagText, this.label, sub]);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 250 });

    const onMove = () => this.advanceIf('move', steps);
    const onJump = () => this.advanceIf('jump', steps);
    bus.on(EVT.TUT_MOVE, onMove);
    bus.on(EVT.TUT_JUMP, onJump);
    this.offMove = () => bus.off(EVT.TUT_MOVE, onMove);
    this.offJump = () => bus.off(EVT.TUT_JUMP, onJump);
    this.next(steps);
    // 짧은 안내는 점프 안 해도 몇 초 뒤 사라짐
    if (short) this.timer = scene.time.delayedCall(SHORT_MAX_MS, () => this.finish());
  }

  private advanceIf(cond: Step['until'], steps: Step[]): void {
    const s = steps[this.idx];
    if (!this.done && s && s.until === cond) this.next(steps);
  }

  private next(steps: Step[]): void {
    this.idx++;
    this.timer?.remove();
    if (this.idx >= steps.length) {
      this.finish();
      return;
    }
    const step = steps[this.idx];
    this.label.setText(step.text);
    this.scene.tweens.add({ targets: this.label, scale: { from: 1.15, to: 1 }, duration: 160 });
    this.playAnim(step.anim);
    if (step.until === 'time') this.timer = this.scene.time.delayedCall(step.ms ?? 3000, () => this.next(steps));
  }

  private playAnim(anim: Anim): void {
    this.animLayer?.destroy();
    const s = this.scene;
    const layer = s.add.container(0, 0);
    this.root.add(layer);
    this.animLayer = layer;
    const cx = W / 2;
    const cy = 104;

    const hand = (x: number, y: number) => s.add.image(x, y, 'tut_hand').setOrigin(0.3, 0).setScale(1.5);
    const ring = (x: number, y: number) => s.add.circle(x, y, 5, 0xffd23f, 0).setStrokeStyle(1, 0xffd23f, 1);

    if (anim === 'drag') {
      const track = s.add.rectangle(cx, cy, 70, 2, 0xffffff, 0.35);
      const arrowL = txt(s, cx - 42, cy, '◀', 8, '#ffd23f');
      const arrowR = txt(s, cx + 42, cy, '▶', 8, '#ffd23f');
      const press = ring(cx, cy).setFillStyle(0xffd23f, 0.35);
      const h = hand(cx, cy);
      layer.add([track, arrowL, arrowR, press, h]);
      s.tweens.add({
        targets: [h, press],
        x: { from: cx - 28, to: cx + 28 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    } else if (anim === 'release') {
      // 누르고(링 채움) → 손 떼기(손이 위로 빠짐) → 캐릭터 점프 화살표
      const press = ring(cx, cy);
      const h = hand(cx, cy);
      const up = txt(s, cx + 22, cy - 6, '점프!', 8, '#7dffb0').setAlpha(0);
      const arrow = txt(s, cx + 22, cy + 6, '▲', 10, '#7dffb0').setAlpha(0);
      layer.add([press, h, up, arrow]);
      const loop = () => {
        if (!layer.active) return;
        h.setPosition(cx, cy).setAlpha(1);
        press.setFillStyle(0xffd23f, 0.4).setScale(1).setAlpha(1);
        up.setAlpha(0);
        arrow.setAlpha(0).setY(cy + 6);
        s.tweens.chain({
          targets: h,
          tweens: [
            { y: cy, duration: 600 }, // 누르고 있기
            { targets: h, y: cy + 14, alpha: 0, duration: 220, ease: 'Quad.out' }, // 손 떼기
            { targets: press, scale: 2.2, alpha: 0, duration: 260 },
            { targets: [up, arrow], alpha: 1, duration: 120 },
            { targets: arrow, y: cy - 10, duration: 300, ease: 'Quad.out' },
            { targets: [up, arrow], alpha: 0, duration: 200, delay: 200 },
          ],
          onComplete: loop,
        });
      };
      loop();
    } else if (anim === 'tap-sides' || anim === 'tap' || anim === 'tap-hold') {
      const xs = anim === 'tap-sides' ? [cx - 40, cx + 40] : [cx];
      const divider = anim === 'tap-sides' ? s.add.rectangle(cx, cy, 1, 40, 0xffffff, 0.3) : null;
      if (divider) layer.add(divider);
      const h = hand(xs[0], cy);
      const press = ring(xs[0], cy);
      layer.add([press, h]);
      let i = 0;
      const holdMs = anim === 'tap-hold' ? 700 : 150;
      const loop = () => {
        if (!layer.active) return;
        const x = xs[i++ % xs.length];
        h.setPosition(x, cy + 10).setAlpha(1);
        press.setPosition(x, cy).setScale(1).setAlpha(0);
        s.tweens.chain({
          targets: h,
          tweens: [
            { y: cy, duration: 200 },
            { targets: press, alpha: 1, scale: anim === 'tap-hold' ? 2 : 1.4, duration: holdMs },
            { targets: [h, press], y: '+=10', alpha: 0, duration: 200 },
          ],
          onComplete: () => s.time.delayedCall(250, loop),
        });
      };
      loop();
    } else if (anim === 'tilt') {
      const phone = s.add.image(cx, cy, 'tut_phone').setScale(2);
      layer.add(phone);
      s.tweens.add({ targets: phone, angle: { from: -25, to: 25 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.offMove();
    this.offJump();
    this.timer?.remove();
    this.animLayer?.destroy();
    this.label.setText(this.short ? '좋아요!' : '좋아요! 출근 시작!').setColor(INK.mint);
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      delay: this.short ? 400 : 900,
      duration: 300,
      onComplete: () => {
        this.root.destroy();
        this.onDone();
      },
    });
  }

  destroy(): void {
    this.done = true;
    this.offMove();
    this.offJump();
    this.timer?.remove();
    this.root.destroy();
  }
}
