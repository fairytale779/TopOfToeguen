import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { ApiClient, type LeaderboardData } from '../systems/ApiClient';
import { SaveSystem } from '../systems/SaveSystem';
import { button, COLORS, fadeTo, fmtTime, INK, panel, title, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;
const LIST_TOP = 78;
const LIST_BOTTOM = H - 40;
const ROW_H = 15;
const MEDAL = ['#ffc94a', '#d8dde8', '#e0a070'];

/** 퇴근 랭킹: 최고 도달 층 높은 순 → 같은 층이면 시간 짧은 순 (서버) */
export class LeaderboardScene extends Phaser.Scene {
  constructor() {
    super('Leaderboard');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#151b2e');
    this.cameras.main.fadeIn(200, 21, 27, 46);
    title(this, W / 2, 16, '퇴근 랭킹', 12, '#ffffff');
    const SUB = '최고 층 순 · 같은 층이면 빠른 순';
    const sub = txt(this, W / 2, 31, SUB, 6, INK.muted);
    const loading = txt(this, W / 2, H / 2, '불러오는 중…', 8, INK.muted);
    button(this, W / 2, H - 24, W - 20, 22, '돌아가기', () => fadeTo(this, 'Title'), { variant: 'blue', size: 7 });

    const pid = SaveSystem.profile?.playerId;
    void ApiClient.getLeaderboard(pid).then((data) => {
      if (!this.scene.isActive()) return;
      loading.destroy();
      if (!data) {
        txt(this, W / 2, H / 2, '서버에 연결할 수 없어요\n잠시 후 다시 시도해 주세요', 8, INK.muted, { lineSpacing: 4 });
        return;
      }
      sub.setText(`${SUB} · ${data.total.toLocaleString('ko-KR')}명`);
      this.drawMine(data);
      this.drawList(data);
    });
  }

  private drawMine(data: LeaderboardData): void {
    panel(this, W / 2, 54, W - 20, 30, { fill: COLORS.panelHi, border: COLORS.amber });
    if (data.me) {
      title(this, 18, 54, '내 순위', 7, INK.muted).setOrigin(0, 0.5);
      title(this, 66, 54, `${data.me.rank}위`, 12, INK.gold);
      title(this, W - 18, 49, `${data.me.floor}F`, 9, '#ffffff').setOrigin(1, 0.5);
      txt(this, W - 18, 61, fmtTime(data.me.timeMs), 6, INK.muted).setOrigin(1, 0.5);
    } else {
      txt(this, W / 2, 54, '아직 기록이 없어요. 한 판 하고 오세요!', 7, INK.muted);
    }
  }

  private drawList(data: LeaderboardData): void {
    if (!data.rows.length) {
      txt(this, W / 2, (LIST_TOP + LIST_BOTTOM) / 2, '첫 번째 퇴근자가 되어 보세요', 8, INK.muted);
      return;
    }
    const list = this.add.container(0, LIST_TOP);
    data.rows.forEach((r, i) => {
      const y = i * ROW_H + ROW_H / 2;
      const items: Phaser.GameObjects.GameObject[] = [];
      if (r.isMe || i % 2 === 0) {
        const bg = this.add.rectangle(W / 2, y, W - 20, ROW_H - 1, r.isMe ? COLORS.panelHi : COLORS.panel, r.isMe ? 1 : 0.6);
        if (r.isMe) bg.setStrokeStyle(1, COLORS.amber);
        items.push(bg);
      }
      const rankColor = r.rank <= 3 ? MEDAL[r.rank - 1] : INK.muted;
      items.push(title(this, 26, y, `${r.rank}`, 8, rankColor).setOrigin(1, 0.5));
      items.push(title(this, 34, y, r.isMe ? `${r.nickname} (나)` : r.nickname, 7, r.isMe ? INK.gold : INK.text).setOrigin(0, 0.5));
      items.push(title(this, W - 60, y, `${r.floor}F`, 7, r.rank <= 3 ? rankColor : INK.text).setOrigin(1, 0.5));
      items.push(txt(this, W - 16, y, fmtTime(r.timeMs), 6, INK.muted).setOrigin(1, 0.5));
      list.add(items);
    });

    // 목록이 길면 드래그/휠로 스크롤
    const viewH = LIST_BOTTOM - LIST_TOP;
    const contentH = data.rows.length * ROW_H;
    const maskG = this.make.graphics({}, false);
    maskG.fillStyle(0xffffff).fillRect(0, LIST_TOP, W, viewH);
    list.setMask(maskG.createGeometryMask());
    if (contentH <= viewH) return;
    const minY = LIST_TOP - (contentH - viewH);
    const clamp = (v: number) => Phaser.Math.Clamp(v, minY, LIST_TOP);
    const zone = this.add.zone(W / 2, LIST_TOP + viewH / 2, W, viewH).setInteractive();
    let startY = 0;
    let startList = 0;
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      startY = p.worldY;
      startList = list.y;
    });
    zone.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) list.y = clamp(startList + (p.worldY - startY));
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      list.y = clamp(list.y - dy * 0.3);
    });
  }
}
