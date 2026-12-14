import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { villainById } from '../data/registry';
import { getMinigame } from '../minigames/MinigameRegistry';
import type { MinigameModule, MinigameResult } from '../minigames/types';
import { play } from '../systems/Sfx';
import { button, COLORS, INK, panel, pixRect, title, txt } from '../ui/ui';
import type { EncounterData } from './VillainEncounterScene';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

export interface MinigameSceneData extends EncounterData {
  /** 디버그 단독 실행 시 지정 */
  minigameId?: string;
  standalone?: boolean;
}

/** 미니게임 호스트 — 모듈을 꽂아 실행하고 결과를 GameScene 에 돌려준다 */
export class MinigameScene extends Phaser.Scene {
  private module?: MinigameModule;
  private data0!: MinigameSceneData;

  constructor() {
    super('Minigame');
  }

  create(data: MinigameSceneData): void {
    this.scene.bringToTop(); // HUD 위에 표시 + 입력 우선
    this.data0 = data;
    this.module = undefined;
    const villain = villainById(data.villainId);
    const mgId = data.minigameId ?? villain?.minigame ?? 'tap-spam';
    const entry = getMinigame(mgId);

    this.add.rectangle(W / 2, H / 2, W, H, COLORS.bg).setInteractive(); // 아래 씬 입력 차단
    // 헤더: 상사 얼굴 + 이름 + 미니게임 제목 + Lv
    const hg = this.add.graphics();
    hg.fillStyle(COLORS.panel).fillRect(0, 0, W, 34);
    hg.fillStyle(COLORS.line).fillRect(0, 34, W, 1);
    if (villain) {
      panel(this, 17, 17, 24, 24, { fill: COLORS.panelHi, shadow: false });
      this.add.image(17, 17, villain.sprite).setScale(1);
    }
    const tx = villain ? 34 : 8;
    txt(this, tx, 11, villain ? villain.name : '미니게임', 6, INK.muted).setOrigin(0, 0.5);
    title(this, tx, 23, entry?.title ?? mgId, 9, '#ffffff').setOrigin(0, 0.5);
    const lv = data.level ?? Math.round(data.difficulty);
    panel(this, W - 20, 17, 28, 13, { fill: COLORS.bg, border: COLORS.amber, shadow: false });
    title(this, W - 20, 17, `Lv.${lv}`, 7, INK.gold);

    if (!entry) {
      // 미등록 미니게임 → 자동 성공 처리 (데이터만 있고 구현이 없는 2차 미니게임 대비)
      txt(this, W / 2, H / 2, `미니게임 "${mgId}"\n준비 중 (자동 통과)`, 8);
      this.time.delayedCall(1200, () => this.finish({ success: true, score: 0, timeMs: 0 }));
      return;
    }

    const mod = entry.create(data.difficulty);
    const tb = this.add.graphics();
    pixRect(tb, 9, 40, W - 18, 6, COLORS.line, 1, 1);
    tb.fillStyle(0x0d1120).fillRect(10, 41, W - 20, 4);
    const timeBar = this.add.rectangle(10, 43, W - 20, 4, COLORS.amber).setOrigin(0, 0.5);
    const status = txt(this, W / 2, 54, '', 7, INK.gold);
    const root = this.add.container(0, 0);

    // 설명 + 카운트다운
    const howBox = panel(this, W / 2, H / 2 - 30, W - 28, 64, { fill: COLORS.panel });
    const howTag = title(this, W / 2, H / 2 - 54, '이렇게 하세요', 6, INK.gold);
    const howTo = txt(this, W / 2, H / 2 - 26, mod.howTo, 8, INK.text, { lineSpacing: 4, wordWrap: { width: W - 44 } });
    const count = title(this, W / 2, H / 2 + 40, '3', 24, INK.gold);
    const steps = 3;
    for (let i = 1; i < steps; i++) {
      this.time.delayedCall((BALANCE.MINIGAME.COUNTDOWN_MS / steps) * i, () => count.setText(String(steps - i)));
    }
    this.time.delayedCall(BALANCE.MINIGAME.COUNTDOWN_MS, () => {
      [howBox, howTag, howTo, count].forEach((o) => o.destroy());
      mod.onComplete = (r) => this.onResult(r);
      this.module = mod;
      mod.start({
        scene: this,
        area: { x: 0, y: 62, w: W, h: H - 62 },
        root,
        difficulty: data.difficulty,
        setTimeBar: (r) => {
          const c = Phaser.Math.Clamp(r, 0, 1);
          timeBar.width = (W - 20) * c;
          timeBar.fillColor = c < 0.3 ? COLORS.primary : COLORS.amber;
        },
        setStatus: (s) => status.setText(s),
      });
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.module?.destroy?.());
  }

  update(time: number, delta: number): void {
    this.module?.update?.(time, delta);
  }

  private onResult(r: MinigameResult): void {
    const m = this.module;
    this.module = undefined;
    m?.destroy?.();
    this.input.enabled = true;
    play(r.success ? 'success' : 'fail');
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.6);
    const box = panel(this, W / 2, H / 2, W - 36, 76, { fill: COLORS.panel, border: r.success ? COLORS.mint : COLORS.primary });
    const head = title(this, W / 2, H / 2 - 14, r.success ? '성공!' : '실패…', 18, r.success ? INK.mint : INK.red);
    const sub = txt(
      this,
      W / 2,
      H / 2 + 14,
      r.success ? '빌런을 물리쳤다!' : this.data0.standalone ? '' : '스트레스가 쌓인다…',
      7,
      INK.muted,
    );
    [dim, box, head, sub].forEach((o) => o.setDepth(100));
    this.tweens.add({ targets: head, scale: { from: 1.4, to: 1 }, duration: 200, ease: 'Back.out' });
    this.time.delayedCall(BALANCE.MINIGAME.RESULT_SHOW_MS, () => this.finish(r));
  }

  private finish(r: MinigameResult): void {
    const d = this.data0;
    if (d.standalone) {
      // 디버그 단독 실행: 결과만 보여주고 닫기
      const b = button(this, W / 2, H - 40, 100, 24, '닫기', () => this.scene.stop(), { variant: 'secondary' });
      b.setDepth(101);
      return;
    }
    const game = this.scene.get('Game');
    this.scene.stop();
    this.scene.resume('Game');
    game.events.emit('encounter:done', { villainId: d.villainId, floor: d.floor, result: r });
  }
}
