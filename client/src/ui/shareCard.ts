/**
 * 공유 카드 — 캔버스로 픽셀 스타일 이미지 생성. Web Share API 지원 시 공유, 아니면 이미지 저장.
 */
import { PLAYER_FACES } from './sprites';
import type { RunSummary } from '../systems/SaveSystem';
import { fmtTime, FONT, FONT_BOLD } from './ui';
import { computeScore } from '../systems/Score';

const CW = 180;
const CH = 256;
const SCALE = 4;

export function shareMessage(nick: string, run: RunSummary): string {
  if (run.cleared) return `${nick}님은 오늘 무사히 퇴근했습니다! (${fmtTime(run.clearTimeMs)}) …내일 또 출근`;
  return `${nick}님은 오늘 ${run.maxFloor}층에서 쓰러졌습니다… 내일 또 출근`;
}

/**
 * 공유 카드 그리기.
 * 예전엔 180×240 으로 그린 뒤 4배 확대 → 글자가 뭉개지고 긴 줄이 잘렸음.
 * 이제 큰 캔버스에 좌표만 4배(scale)로 그려서 도트는 그대로, 글자는 선명하게. 긴 줄은 자동 줄바꿈.
 */
export function renderShareCard(nick: string, run: RunSummary, titles: string[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CW * SCALE;
  canvas.height = CH * SCALE;
  const c = canvas.getContext('2d')!;
  c.scale(SCALE, SCALE);
  c.imageSmoothingEnabled = false;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';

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
  c.font = `12px ${FONT_BOLD}`;
  c.fillText('죽기 아니면 퇴근하기', CW / 2, 18);

  // 캐릭터
  const face = run.cleared ? 'calm' : run.maxStress >= 80 ? 'critical' : 'exhaust';
  const map = PLAYER_FACES[face];
  const pal: Record<string, string> = {
    H: '#2a1e18', S: '#f2c9a0', E: '#1b2238', M: '#c0504d', K: '#3a2a22', W: '#f4f6fb', N: '#2b3a67', T: '#d93a3a',
    B: '#111111', R: '#d93a3a', P: '#f08a7a', Y: '#ffd23f', O: '#ff8a1f', L: '#d8d0c0', G: '#8a8f99',
  };
  const px = 4;
  const ox = CW / 2 - (12 * px) / 2;
  const oy = 34;
  map.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.' || !pal[ch]) return;
      c.fillStyle = pal[ch];
      c.fillRect(ox + x * px, oy + y * px, px, px);
    }),
  );

  let y = 122;
  c.fillStyle = '#ffd23f';
  c.font = `24px ${FONT_BOLD}`;
  c.fillText(run.cleared ? '퇴근 성공!' : `${run.maxFloor}F`, CW / 2, y);

  y += 20;
  c.fillStyle = '#ffffff';
  c.font = `12px ${FONT}`;
  const msg = run.cleared ? `${nick}님은 오늘 무사히 퇴근했습니다` : `${nick}님은 오늘 ${run.maxFloor}층에서 쓰러졌습니다…`;
  y = drawWrapped(c, msg, y, 16);
  c.fillStyle = '#aab0bb';
  c.fillText('내일 또 출근', CW / 2, y);

  y += 22;
  c.fillStyle = '#ffd23f';
  c.font = `16px ${FONT_BOLD}`;
  c.fillText(`점수 ${(run.score ?? computeScore(run)).toLocaleString('ko-KR')}`, CW / 2, y);

  y += 18;
  c.fillStyle = '#e8ecf5';
  c.font = `12px ${FONT}`;
  y = drawWrapped(c, `시간 ${fmtTime(run.durationMs)} · 미니게임 ${run.minigameWins}승 · 최대 스트레스 ${run.maxStress}`, y, 16);
  if (titles.length) {
    y += 4;
    c.fillStyle = '#ffd23f';
    drawWrapped(c, `🏆 ${titles.slice(0, 3).join(' · ')}`, y, 16);
  }
  return canvas;
}

/** 가운데 정렬 텍스트를 카드 폭에 맞춰 줄바꿈해서 그린다. ' · ' → 띄어쓰기 순으로 끊는다. 다음 줄 y 를 돌려준다. */
function drawWrapped(c: CanvasRenderingContext2D, text: string, y: number, lineH: number): number {
  const maxW = CW - 16;
  for (const line of wrapLines(c, text, maxW)) {
    c.fillText(line, CW / 2, y, maxW);
    y += lineH;
  }
  return y;
}

function wrapLines(c: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  if (c.measureText(text).width <= maxW) return [text];
  for (const sep of [' · ', ' ']) {
    const parts = text.split(sep);
    if (parts.length < 2) continue;
    const lines: string[] = [];
    let cur = '';
    for (const part of parts) {
      const next = cur ? cur + sep + part : part;
      if (cur && c.measureText(next).width > maxW) {
        lines.push(cur);
        cur = part;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  return [text];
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
