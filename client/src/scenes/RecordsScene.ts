import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { FEATURE_LEADERBOARD } from '../config/features';
import { ACHIEVEMENTS } from '../data/registry';
import { ApiClient } from '../systems/ApiClient';
import { SaveSystem } from '../systems/SaveSystem';
import { button, COLORS, divider, fadeTo, fmtTime, INK, panel, statRow, title, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

/** 내 기록, 업적·칭호 */
export class RecordsScene extends Phaser.Scene {
  constructor() {
    super('Records');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#151b2e');
    this.cameras.main.fadeIn(200, 21, 27, 46);
    const p = SaveSystem.profile;
    const s = SaveSystem.stats;
    title(this, W / 2, 16, '인사 기록 카드', 12, '#ffffff');

    // 사원증 카드
    const cx = W / 2;
    const cw = W - 20;
    panel(this, cx, 84, cw, 114);
    panel(this, 26, 44, 24, 24, { fill: COLORS.panelHi, shadow: false });
    this.add.image(26, 44, 'player_calm').setScale(1);
    title(this, 44, 40, p ? p.nickname : '(미등록)', 9, INK.gold).setOrigin(0, 0.5);
    txt(this, 44, 51, '사원 · 퇴근 지망생', 6, INK.muted).setOrigin(0, 0.5);
    divider(this, cx, 61, cw - 16);
    const rows: [string, string][] = [
      ['최고 점수', (s.bestScore ?? 0).toLocaleString('ko-KR')],
      ['최고 도달 층', `${s.bestFloor}F`],
      ['최단 클리어', fmtTime(s.bestClearMs)],
      ['미니게임 성공', `${s.minigameWins}회`],
      ['플레이 횟수', `${s.plays}회`],
      ['평균 플레이 시간', fmtTime(SaveSystem.averagePlayMs())],
      ['최근 플레이', s.lastPlayedAt ? new Date(s.lastPlayedAt).toLocaleDateString('ko-KR') : '-'],
    ];
    rows.forEach(([k, v], i) => statRow(this, cx, 69 + i * 10, cw - 20, k, v, { size: 6 }));

    // 칭호
    const got = ACHIEVEMENTS.filter((a) => SaveSystem.hasAchievement(a.id)).length;
    title(this, 12, 152, '칭호', 9, '#ffffff').setOrigin(0, 0.5);
    txt(this, W - 12, 152, `${got} / ${ACHIEVEMENTS.length}`, 7, INK.muted).setOrigin(1, 0.5);
    ACHIEVEMENTS.forEach((a, i) => {
      const y = 169 + i * 17;
      const has = SaveSystem.hasAchievement(a.id);
      panel(this, cx, y, cw, 15, { fill: has ? COLORS.panelHi : COLORS.panel, border: has ? COLORS.amber : COLORS.line, shadow: false });
      title(this, 16, y, has ? a.title : `🔒 ${a.title}`, 7, has ? INK.gold : INK.dim).setOrigin(0, 0.5);
      txt(this, W - 16, y, a.desc, 6, has ? INK.text : INK.dim).setOrigin(1, 0.5);
    });

    const pending = ApiClient.pending;
    txt(this, W / 2, H - 45, pending ? `서버 전송 대기 ${pending}건 (온라인 시 자동 전송)` : '기록이 서버와 동기화됨', 6, INK.dim);
    if (FEATURE_LEADERBOARD) txt(this, W / 2, H - 38, '랭킹 (준비 중)', 6, INK.dim);

    const bw = p ? (cw - 6) / 2 : cw;
    if (p) {
      button(this, cx - bw / 2 - 3, H - 24, bw, 22, '닉네임 변경', () => fadeTo(this, 'Nickname', { edit: true }), {
        variant: 'secondary',
        size: 7,
      });
    }
    button(this, p ? cx + bw / 2 + 3 : cx, H - 24, bw, 22, '돌아가기', () => fadeTo(this, 'Title'), { variant: 'blue', size: 7 });
  }
}
