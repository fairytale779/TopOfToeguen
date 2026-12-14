import Phaser from 'phaser';
import { BALANCE, stageFor } from '../config/balance';
import { AchievementDef, zoneForFloor } from '../data/registry';
import { bus, EVT } from '../systems/EventBus';
import { SaveSystem } from '../systems/SaveSystem';
import { Tutorial } from '../ui/Tutorial';
import { button, COLORS, fmtTime, INK, panel, pixRect, title, txt } from '../ui/ui';
import type { GameScene } from './GameScene';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

/** GameScene 위 오버레이: 층수, 스트레스 게이지, 시간, 일시정지 */
export class HUDScene extends Phaser.Scene {
  private floorText!: Phaser.GameObjects.Text;
  private totalText!: Phaser.GameObjects.Text;
  private zoneText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private gauge!: Phaser.GameObjects.Rectangle;
  private gaugeLabel!: Phaser.GameObjects.Text;
  private pauseLayer?: Phaser.GameObjects.Container;
  private toastY = 0;
  private handlers: [string, (...a: never[]) => void][] = [];

  constructor() {
    super('HUD');
  }

  create(): void {
    this.toastY = 0;
    // 상단 바
    const bar = this.add.graphics();
    bar.fillStyle(COLORS.bg, 0.92).fillRect(0, 0, W, 27);
    bar.fillStyle(COLORS.line, 1).fillRect(0, 27, W, 1);
    bar.fillStyle(0x000000, 0.25).fillRect(0, 28, W, 1);
    this.floorText = title(this, 6, 10, '1F', 11, '#ffffff').setOrigin(0, 0.5);
    this.totalText = txt(this, 30, 12, '', 6, INK.muted).setOrigin(0, 0.5);
    this.zoneText = txt(this, 6, 21, '', 6, INK.muted).setOrigin(0, 0.5);
    this.timeText = txt(this, W - 25, 9, '00:00.0', 7, INK.text).setOrigin(1, 0.5);

    // 스트레스 게이지 (테두리 + 칸 눈금)
    const gx = 58;
    const gw = 72;
    const gy = 19;
    const frame = this.add.graphics();
    pixRect(frame, gx - 1, gy - 4, gw + 2, 8, COLORS.line, 1, 1);
    frame.fillStyle(0x0d1120, 1).fillRect(gx, gy - 3, gw, 6);
    this.gauge = this.add.rectangle(gx, gy, 0, 6, 0x4fc36b).setOrigin(0, 0.5);
    const ticks = this.add.graphics();
    [30, 60, 80].forEach((v) => ticks.fillStyle(0x000000, 0.45).fillRect(gx + Math.round((gw * v) / 100), gy - 3, 1, 6));
    this.gaugeLabel = txt(this, gx, 9, '스트레스 0 · 평온', 6, INK.text).setOrigin(0, 0.5);

    button(this, W - 11, 13, 16, 18, 'II', () => this.togglePause(true), { size: 7, variant: 'secondary' });

    let prev = 0;
    this.on(EVT.STRESS_CHANGED, (d: { value: number; mode: string }) => {
      const st = stageFor(d.value);
      // 증가 = 빨강(나쁨), 감소 = 초록(좋음)으로 게이지 옆에 표시
      const delta = Math.round(d.value - prev);
      prev = d.value;
      if (d.mode !== 'awaken' && Math.abs(delta) >= 1) {
        const good = delta < 0;
        const t = txt(this, gx + gw + 4, gy, `${good ? '▼' : '▲'}${Math.abs(delta)}`, 7, good ? '#7dffb0' : '#ff6b6b')
          .setOrigin(0, 0.5)
          .setStroke('#1b2238', 2);
        this.tweens.add({ targets: t, y: good ? gy + 9 : gy - 9, alpha: 0, duration: 900, onComplete: () => t.destroy() });
        const flash = this.add.rectangle(gx, gy, gw, 6, good ? 0x7dffb0 : 0xff3b3b, 0.6).setOrigin(0, 0.5);
        this.tweens.add({ targets: flash, alpha: 0, duration: 400, onComplete: () => flash.destroy() });
      }
      this.gauge.width = (gw * d.value) / BALANCE.STRESS.MAX;
      if (d.mode === 'awaken') {
        this.gauge.fillColor = 0xffd23f;
        this.gaugeLabel.setText('퇴사 선언!! 각성');
      } else if (d.mode === 'exhaust') {
        this.gauge.fillColor = 0x8a8f99;
        this.gaugeLabel.setText('탈진…');
      } else {
        this.gauge.fillColor = st.color;
        this.gaugeLabel.setText(`스트레스 ${Math.round(d.value)} · ${st.label}`);
      }
    });
    this.on(EVT.FLOOR_REACHED, (d: { floor: number; zoneName: string; total: number | null }) => {
      this.setFloor(d.floor, d.total);
      this.zoneText.setText(d.zoneName);
      this.tweens.add({ targets: this.floorText, scale: { from: 1.3, to: 1 }, duration: 150 });
    });
    this.on(EVT.TOAST, (d: { text: string; color?: string }) => this.toast(d.text, d.color));
    this.on(EVT.ACHIEVEMENT_UNLOCKED, (a: AchievementDef) => this.toast(`🏆 칭호 획득: ${a.title}`, '#ffd23f'));

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.handlers.forEach(([e, f]) => bus.off(e, f));
      this.handlers = [];
      this.tutorial?.destroy();
      this.tutorial = undefined;
    });

    // HUD 는 GameScene 보다 늦게 생성되므로 초기 상태를 직접 읽어 표시
    const game = this.scene.get('Game') as GameScene;
    if (game?.run) {
      const f = game.run.maxFloor;
      const total = game.provider.totalFloors;
      this.setFloor(f, total);
      this.zoneText.setText(zoneForFloor(f).name);
    }

    // 처음 플레이(또는 조작 방식을 바꾼 뒤 처음)면 조작 튜토리얼
    // 처음(또는 조작 방식을 바꾼 뒤 처음)이면 단계별 튜토리얼, 그 뒤로는 매 판 시작할 때 짧은 안내
    this.tutorial = undefined;
    this.startTutorial(!!SaveSystem.settings.tutorialSeen?.[SaveSystem.settings.inputScheme]);
  }

  private setFloor(floor: number, total: number | null): void {
    this.floorText.setText(`${floor}F`);
    this.totalText.setText(total ? `/ ${total}` : '');
    this.totalText.x = this.floorText.x + this.floorText.width + 2;
  }

  private tutorial?: Tutorial;

  private startTutorial(short = false): void {
    this.tutorial?.destroy();
    const scheme = SaveSystem.settings.inputScheme;
    this.tutorial = new Tutorial(this, scheme, short, () => {
      this.tutorial = undefined;
      if (!short) SaveSystem.setSettings({ tutorialSeen: { ...SaveSystem.settings.tutorialSeen, [scheme]: true } });
    });
  }

  private on<T>(evt: string, fn: (d: T) => void): void {
    bus.on(evt, fn);
    this.handlers.push([evt, fn as (...a: never[]) => void]);
  }

  update(): void {
    const game = this.scene.get('Game') as GameScene;
    if (game?.run) this.timeText.setText(fmtTime(game.run.elapsedMs));
  }

  private toast(text: string, color = '#ffffff'): void {
    const y = (this.tutorial ? 124 : 44) + this.toastY * 17; // 튜토리얼 상자와 겹치지 않게
    this.toastY++;
    const label = txt(this, 0, 0, text, 7, color);
    const w = Math.ceil(label.width) + 14;
    const t = this.add.container(W / 2, y, [panel(this, 0, 0, w, 14, { fill: COLORS.bg, alpha: 0.92, border: COLORS.line, shadow: false }), label]);
    this.tweens.add({
      targets: t,
      alpha: { from: 0, to: 1 },
      y: { from: y + 6, to: y },
      duration: 150,
      hold: 1300,
      yoyo: true,
      onComplete: () => {
        t.destroy();
        this.toastY = Math.max(0, this.toastY - 1);
      },
    });
  }

  private togglePause(on: boolean): void {
    if (on) {
      if (this.pauseLayer) return;
      this.scene.pause('Game');
      const c = this.add.container(0, 0).setDepth(100); // 튜토리얼 상자(50)보다 위
      const bg = this.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.72).setInteractive();
      const card = panel(this, W / 2, 168, 140, 168);
      const head = title(this, W / 2, 102, '잠깐 휴식', 12, '#ffffff');
      const sub = txt(this, W / 2, 117, '커피 한 잔 하고 갈까요?', 6, INK.muted);
      const b1 = button(this, W / 2, 140, 116, 24, '계속 일하기', () => this.togglePause(false), { variant: 'blue', bold: true });
      const b2 = button(this, W / 2, 170, 116, 22, '조작법 다시 보기', () => {
        this.togglePause(false);
        this.startTutorial();
      }, { variant: 'secondary', size: 7 });
      const b3 = button(this, W / 2, 198, 116, 22, '오늘은 여기까지 (결과)', () => this.quit('Result'), { variant: 'secondary', size: 7, color: INK.red });
      const b4 = button(this, W / 2, 226, 116, 22, '타이틀로', () => this.quit('Title'), { variant: 'ghost', size: 7 });
      c.add([bg, card, head, sub, b1, b2, b3, b4]);
      this.pauseLayer = c;
    } else {
      this.pauseLayer?.destroy();
      this.pauseLayer = undefined;
      this.scene.resume('Game');
    }
  }

  private quit(to: 'Result' | 'Title'): void {
    const game = this.scene.get('Game') as GameScene;
    this.pauseLayer?.destroy();
    this.pauseLayer = undefined;
    this.scene.resume('Game');
    if (to === 'Result') {
      game.endRun('quit');
    } else {
      this.scene.stop('Game');
      this.scene.start('Title');
    }
  }
}
