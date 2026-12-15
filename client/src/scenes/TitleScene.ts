import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { FEATURE_LEADERBOARD } from '../config/features';
import { INPUT_SCHEME_IDS, inputSchemeHint, inputSchemeLabel } from '../systems/InputScheme';
import { SaveSystem } from '../systems/SaveSystem';
import { button, COLORS, fadeTo, INK, officeBackdrop, panel, title, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    this.cameras.main.fadeIn(200, 21, 27, 46);
    officeBackdrop(this, W, H);

    // 제목 (아래로 붉은 그림자 → 픽셀 로고 느낌)
    const logo = this.add.container(W / 2, 40);
    const l1 = title(this, 0, -11, '죽기 아니면', 16, '#ffffff').setShadow(0, 2, '#b8322c', 0, false, true);
    const l2 = title(this, 0, 11, '퇴근하기', 22, '#ffffff').setShadow(0, 3, '#b8322c', 0, false, true);
    logo.add([l1, l2]);
    this.tweens.add({ targets: logo, y: 43, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    txt(this, W / 2, 76, '오늘도 무사히 살아서 퇴근할 수 있을까?', 7, INK.gold);

    // 주인공
    const shadow = this.add.ellipse(W / 2, 175, 22, 4, 0x000000, 0.35);
    const player = this.add.image(W / 2, 156, 'player_calm').setScale(3);
    this.tweens.add({ targets: player, y: 146, duration: 380, yoyo: true, repeat: -1, ease: 'Quad.out' });
    this.tweens.add({ targets: shadow, scaleX: 0.7, alpha: 0.2, duration: 380, yoyo: true, repeat: -1, ease: 'Quad.out' });

    // 하단 메뉴 카드
    const cardY = 250;
    panel(this, W / 2, cardY, W - 20, 116, { fill: COLORS.panel, alpha: 0.96 });
    const p = SaveSystem.profile;
    txt(this, W / 2, 205, p ? `${p.nickname} 사원님, 출근하셨군요` : '신입사원, 환영합니다', 7, INK.muted);

    button(this, W / 2, 228, W - 44, 28, '출근하기', () => this.start(), { variant: 'primary', size: 11, bold: true });
    // 기록 · 랭킹 · 조작 (3칸, 랭킹은 FEATURE_LEADERBOARD 일 때만)
    const menuW = W - 44;
    const cols = FEATURE_LEADERBOARD ? 3 : 2;
    const bw = Math.floor((menuW - (cols - 1) * 4) / cols);
    const colX = (i: number) => W / 2 - menuW / 2 + bw / 2 + i * (bw + 4);
    button(this, colX(0), 260, bw, 22, '기록·칭호', () => fadeTo(this, 'Records'), { variant: 'secondary', size: 7 });
    if (FEATURE_LEADERBOARD) button(this, colX(1), 260, bw, 22, '랭킹', () => fadeTo(this, 'Leaderboard'), { variant: 'secondary', size: 7 });

    // 조작 방식 설정 (플레이 테스트로 최종 결정 예정)
    const cur = () => SaveSystem.settings.inputScheme;
    const hintText = (id = cur()) => `${inputSchemeLabel(id)}\n${inputSchemeHint(id)}`;
    const hint = txt(this, W / 2, 290, hintText(), 6, INK.dim, { wordWrap: { width: W - 40 }, lineSpacing: 2 });
    button(
      this,
      colX(cols - 1),
      260,
      bw,
      22,
      '조작 변경',
      () => {
        const i = INPUT_SCHEME_IDS.indexOf(cur());
        const next = INPUT_SCHEME_IDS[(i + 1) % INPUT_SCHEME_IDS.length];
        SaveSystem.setSettings({ inputScheme: next });
        hint.setText(hintText(next));
      },
      { variant: 'secondary', size: 7 },
    );

    // 효과음 켜기/끄기
    const soundLabel = () => (SaveSystem.settings.sound === false ? '소리 OFF' : '소리 ON');
    const snd = button(this, W - 24, 12, 40, 16, soundLabel(), () => {
      SaveSystem.setSettings({ sound: SaveSystem.settings.sound === false });
      snd.setLabel(soundLabel());
    }, { variant: 'ghost', size: 6 });

    this.input.keyboard?.once('keydown-SPACE', () => this.start());
    this.input.keyboard?.once('keydown-ENTER', () => this.start());
  }

  private start(): void {
    if (!SaveSystem.profile) fadeTo(this, 'Nickname', { next: 'Game' });
    else fadeTo(this, 'Game');
  }
}
