/**
 * 공유 카드 — 캔버스로 픽셀 스타일 이미지 생성. Web Share API 지원 시 공유, 아니면 이미지 저장.
 */
import { PLAYER_FACES } from './sprites';
import type { RunSummary } from '../systems/SaveSystem';
import { fmtTime, FONT } from './ui';
import { computeScore } from '../systems/Score';

const CW = 180;
const CH = 240;
const SCALE = 4;

export function shareMessage(nick: string, run: RunSummary): string {
  if (run.cleared) return `${nick}님은 오늘 무사히 퇴근했습니다! (${fmtTime(run.clearTimeMs)}) …내일 또 출근`;
  return `${nick}님은 오늘 ${run.maxFloor}층에서 쓰러졌습니다… 내일 또 출근`;
}

export function renderShareCard(nick: string, run: RunSummary, titles: string[]): HTMLCanvasElement {
  // 저해상도로 그린 뒤 정수배 확대 → 픽셀 느낌
  const small = document.createElement('canvas');
  small.width = CW;
  small.height = CH;
  const c = small.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.fillStyle = run.cleared ? '#5a2a22' : '#1b2238';
  c.fillRect(0, 0, CW, CH);
  // 빌딩 창문 패턴
  for (let y = 8; y < CH; y += 12) {
    for (let x = 6; x < CW; x += 12) {
      c.fillStyle = (x * 7 + y * 13) % 5 === 0 ? 'rgba(255,233,168,0.25)' : 'rgba(255,255,255,0.05)';
      c.fillRect(x, y, 6, 6);
    }
  }
  c.fillStyle = '#d93a3a';
  c.fillRect(0, 0, CW, 26);
  c.fillStyle = '#ffffff';
  c.font = `bold 12px ${FONT}`;
  c.textAlign = 'center';
  c.fillText('죽기 아니면 퇴근하기', CW / 2, 17);

  // 캐릭터
  const face = run.cleared ? 'calm' : run.maxStress >= 80 ? 'critical' : 'exhaust';
  const map = PLAYER_FACES[face];
  const pal: Record<string, string> = {
    H: '#2a1e18', S: '#f2c9a0', E: '#1b2238', M: '#c0504d', K: '#3a2a22', W: '#f4f6fb', N: '#2b3a67', T: '#d93a3a',
    B: '#111111', R: '#d93a3a', P: '#f08a7a', Y: '#ffd23f', O: '#ff8a1f', L: '#d8d0c0', G: '#8a8f99',
  };
  const px = 4;
  const ox = CW / 2 - (12 * px) / 2;
  const oy = 36;
  map.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.' || !pal[ch]) return;
      c.fillStyle = pal[ch];
      c.fillRect(ox + x * px, oy + y * px, px, px);
    }),
  );

  c.fillStyle = '#ffd23f';
  c.font = `bold 20px ${FONT}`;
  c.fillText(run.cleared ? '퇴근 성공!' : `${run.maxFloor}F`, CW / 2, 125);

  c.fillStyle = '#ffffff';
  c.font = `9px ${FONT}`;
  const msg = run.cleared ? `${nick}님은 오늘 무사히 퇴근했습니다` : `${nick}님은 오늘 ${run.maxFloor}층에서 쓰러졌습니다…`;
  c.fillText(msg, CW / 2, 144);
  c.fillStyle = '#aab0bb';
  c.fillText('내일 또 출근', CW / 2, 157);

  c.fillStyle = '#e8ecf5';
  c.font = `8px ${FONT}`;
  c.fillStyle = '#ffd23f';
  c.font = `bold 11px ${FONT}`;
  c.fillText(`점수 ${(run.score ?? computeScore(run)).toLocaleString('ko-KR')}`, CW / 2, 176);
  c.fillStyle = '#e8ecf5';
  c.font = `8px ${FONT}`;
  c.fillText(`시간 ${fmtTime(run.durationMs)} · 미니게임 ${run.minigameWins}승 · 최대 스트레스 ${run.maxStress}`, CW / 2, 190);
  if (titles.length) {
    c.fillStyle = '#ffd23f';
    c.fillText(`🏆 ${titles.slice(0, 3).join(' · ')}`, CW / 2, 206);
  }

  const big = document.createElement('canvas');
  big.width = CW * SCALE;
  big.height = CH * SCALE;
  const b = big.getContext('2d')!;
  b.imageSmoothingEnabled = false;
  b.drawImage(small, 0, 0, big.width, big.height);
  return big;
}

export async function shareCard(canvas: HTMLCanvasElement, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) return 'cancelled';
  const file = new File([blob], 'toegeun.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text, title: '죽기 아니면 퇴근하기' });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'toegeun.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}
