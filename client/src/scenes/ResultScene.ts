import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { ACHIEVEMENTS } from '../data/registry';
import { ApiClient } from '../systems/ApiClient';
import { RunSummary, SaveSystem } from '../systems/SaveSystem';
import { scoreBreakdown } from '../systems/Score';
import { renderShareCard, shareCard, shareMessage } from '../ui/shareCard';
import { button, COLORS, divider, fadeTo, fmtTime, INK, officeBackdrop, panel, statRow, title, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

/** 결과·기록 갱신·공유 카드 */
export class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  create(data: { summary: RunSummary }): void {
    const run = data.summary;
    this.cameras.main.fadeIn(250, 0, 0, 0);
    officeBackdrop(this, W, H, run.cleared ? { top: 0x3a1f2e, bottom: 0x7a3d2a, seed: 3 } : { seed: 5 });
    this.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.35);

    // 로컬 저장 → 서버 큐 전송
    const best = SaveSystem.recordRun(run);
    const profile = SaveSystem.profile;
    if (profile) {
      ApiClient.submitRun(profile.playerId, run);
      ApiClient.syncAchievements(
        profile.playerId,
        run.newAchievements.map((id) => ({ id, unlockedAt: SaveSystem.achievements[id] ?? Date.now() })),
      );
    }

    const nick = profile?.nickname ?? '사원';
    const headline = run.cleared ? '퇴근 성공!' : run.endReason === 'quit' ? '조기 퇴근…' : '쓰러졌습니다…';
    title(this, W / 2, 24, headline, 16, run.cleared ? INK.gold : '#ffffff').setShadow(0, 2, run.cleared ? '#8a4a1a' : '#b8322c', 0, false, true);
    const face = run.cleared ? 'player_calm' : run.maxStress >= 80 ? 'player_critical' : 'player_exhaust';
    this.add.ellipse(W / 2, 88, 26, 4, 0x000000, 0.35);
    const p = this.add.image(W / 2, run.cleared ? 58 : 62, face).setScale(run.cleared ? 2.5 : 3);
    if (!run.cleared) p.setAngle(90);

    // 결과 카드
    const cx = W / 2;
    const cw = W - 20;
    panel(this, cx, 165, cw, 140);
    txt(this, cx, 106, shareMessage(nick, run), 7, INK.text, { wordWrap: { width: cw - 16 }, lineSpacing: 2 });
    divider(this, cx, 119, cw - 16);

    // 점수 (중간에 쓰러져도 매겨짐)
    const sb = scoreBreakdown(run);
    const total = run.score ?? sb.total;
    txt(this, cx - (cw - 20) / 2, 133, '점수', 7, INK.muted).setOrigin(0, 0.5);
    const scoreText = title(this, cx + (cw - 20) / 2, 133, '0', 16, INK.gold).setOrigin(1, 0.5);
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter,
      v: total,
      duration: 700,
      ease: 'Quad.out',
      onUpdate: () => scoreText.setText(Math.round(counter.v).toLocaleString('ko-KR')),
      onComplete: () => scoreText.setText(total.toLocaleString('ko-KR')),
    });
    if (best.newBestScore) this.newTag(cx - (cw - 20) / 2 + 30, 133);
    const parts = [`층 ${sb.floor}`, `미니게임 ${sb.minigame}`];
    if (sb.clear) parts.push(`퇴근 ${sb.clear}`);
    if (sb.time) parts.push(`시간 ${sb.time}`);
    txt(this, cx + (cw - 20) / 2, 147, parts.join(' + '), 6, INK.dim).setOrigin(1, 0.5);
    divider(this, cx, 155, cw - 16);

    const rows: [string, string, boolean?][] = [
      ['도달 층', `${run.maxFloor}F`, best.newBestFloor],
      ['시간', fmtTime(run.cleared ? run.clearTimeMs : run.durationMs), best.newBestClear],
      ['미니게임 성공', `${run.minigameWins}회`],
      ['최대 스트레스 · 추락', `${run.maxStress} · ${run.falls}회`],
    ];
    rows.forEach(([k, v, isNew], i) => {
      const y = 164 + i * 11;
      const r = statRow(this, cx, y, cw - 20, k, v, { size: 6 });
      if (isNew) this.newTag(r.v.x - r.v.width - 15, y);
    });
    divider(this, cx, 206, cw - 16);
    const titles = run.newAchievements.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id);
    txt(this, cx, 221, titles.length ? `새 칭호  ${titles.join(' · ')}` : '이번엔 새 칭호가 없어요', 7, titles.length ? INK.gold : INK.dim, {
      wordWrap: { width: cw - 16 },
    });

    button(this, cx, 256, cw - 12, 26, '내일 또 출근하기', () => fadeTo(this, 'Game'), { variant: 'primary', bold: true, size: 10 });
    const bw = (cw - 18) / 3;
    const shareBtn = button(this, cx - bw - 3, 288, bw, 20, '공유 카드', async () => {
      const canvas = renderShareCard(nick, run, titles);
      const r = await shareCard(canvas, shareMessage(nick, run));
      if (r === 'downloaded') shareBtn.setLabel('저장됨!');
    }, { variant: 'blue', size: 7 });
    button(this, cx, 288, bw, 20, '내 기록', () => fadeTo(this, 'Records'), { variant: 'secondary', size: 7 });
    button(this, cx + bw + 3, 288, bw, 20, '타이틀', () => fadeTo(this, 'Title'), { variant: 'secondary', size: 7 });
  }

  private newTag(x: number, y: number): void {
    const n = panel(this, 0, 0, 22, 9, { fill: COLORS.amber, border: COLORS.amber, shadow: false, r: 1 });
    const nt = title(this, 0, 0, 'NEW', 5, INK.navy);
    const tag = this.add.container(x, y, [n, nt]);
    this.tweens.add({ targets: tag, alpha: 0.4, duration: 450, yoyo: true, repeat: -1 });
  }
}
