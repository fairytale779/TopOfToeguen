import Phaser from 'phaser';
import { play } from '../systems/Sfx';

/** 픽셀 폰트 (public/fonts, OFL) — BootScene 에서 미리 로드 */
export const FONT = '"Galmuri11", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
export const FONT_BOLD = '"Galmuri11 Bold", "Galmuri11", "Malgun Gothic", sans-serif';

/**
 * 디자인 토큰 — 모든 화면이 같은 색·톤을 쓰도록 여기서만 관리.
 * (기존 키 navy/navyLight/... 는 호환용으로 유지)
 */
export const COLORS = {
  bg: 0x151b2e,
  panel: 0x1f2743,
  panelHi: 0x2a3456,
  line: 0x3a4670,
  text: 0xeef1f8,
  muted: 0x8c95ad,
  primary: 0xe5534b,
  blue: 0x3f7fe0,
  mint: 0x5fd99a,
  amber: 0xffc94a,

  navy: 0x1b2238,
  navyLight: 0x2a3456,
  gray: 0xc9cdd6,
  monitor: 0x3f7fe0,
  red: 0xe5534b,
  coffee: 0x6b4226,
  white: 0xeef1f8,
  gold: 0xffc94a,
  green: 0x5fd99a,
};

/** 텍스트용 CSS 색 */
export const INK = {
  text: '#eef1f8',
  muted: '#8c95ad',
  dim: '#5d6680',
  gold: '#ffc94a',
  mint: '#7de8b0',
  red: '#ff7a70',
  navy: '#151b2e',
};

/**
 * 렌더 배율: 게임 로직은 내부 해상도(180×320) 좌표를 쓰고,
 * 캔버스는 (정수 화면 배율 × 정수 DPR) 크기로 만들어 카메라 줌으로 확대한다.
 * → 픽셀 아트는 정수배로 선명, 한글 텍스트는 실제 해상도로 렌더되어 읽기 쉬움.
 */
let renderZoom = 1;
let textRes = 1;
export function setRenderZoom(r: number): void {
  renderZoom = r;
  textRes = Math.min(12, Math.max(1, r));
}
export const getRenderZoom = () => renderZoom;

/** 포인터 → 내부 해상도 화면 좌표 (카메라 스크롤 무관) */
export const screenX = (p: Phaser.Input.Pointer) => p.x / renderZoom;
export const screenY = (p: Phaser.Input.Pointer) => p.y / renderZoom;

/** 씬 카메라를 렌더 배율에 맞춤. 스크롤하지 않는 씬은 내부 해상도 (0,0)~(W,H) 를 보여줌 */
export function fitCamera(scene: Phaser.Scene, w: number, h: number): void {
  const cam = scene.cameras.main;
  cam.setZoom(renderZoom);
  if (scene.sys.settings.key !== 'Game') cam.centerOn(w / 2, h / 2);
}

export function txt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size = 8,
  color = INK.text,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, s, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    align: 'center',
    ...style,
  });
  t.setResolution(textRes);
  t.setOrigin(0.5);
  return t;
}

/** 굵은 제목 텍스트 */
export function title(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size = 12,
  color = INK.text,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return txt(scene, x, y, s, size, color, { fontFamily: FONT_BOLD, ...style });
}

/** 색을 어둡게(k<0)/밝게(k>0) */
export function shade(color: number, k: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const f = (v: number) => Math.round(Phaser.Math.Clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
  return Phaser.Display.Color.GetColor(f(c.red), f(c.green), f(c.blue));
}

/** 픽셀식 둥근 모서리 사각형 (모서리를 r px 계단식으로 깎음). (x,y) = 좌상단 */
export function pixRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, alpha = 1, r = 1): void {
  g.fillStyle(color, alpha);
  if (r <= 0 || w < 6 || h < 6) {
    g.fillRect(x, y, w, h);
    return;
  }
  g.fillRect(x + r, y, w - r * 2, h);
  g.fillRect(x, y + r, r, h - r * 2);
  g.fillRect(x + w - r, y + r, r, h - r * 2);
  if (r >= 2) {
    g.fillRect(x + 1, y + 1, r - 1, r - 1);
    g.fillRect(x + w - r, y + 1, r - 1, r - 1);
    g.fillRect(x + 1, y + h - r, r - 1, r - 1);
    g.fillRect(x + w - r, y + h - r, r - 1, r - 1);
  }
}

export interface PanelOpts {
  fill?: number;
  alpha?: number;
  border?: number;
  shadow?: boolean;
  r?: number;
}

/** 카드/패널 — 중심 (x,y) 기준. 테두리 1px + 아래 그림자 */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts: PanelOpts = {}): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const left = Math.round(x - w / 2);
  const top = Math.round(y - h / 2);
  const r = opts.r ?? 2;
  const a = opts.alpha ?? 1;
  if (opts.shadow !== false) pixRect(g, left, top + 2, w, h, 0x000000, 0.3 * a, r);
  pixRect(g, left, top, w, h, opts.border ?? COLORS.line, a, r);
  pixRect(g, left + 1, top + 1, w - 2, h - 2, opts.fill ?? COLORS.panel, a, Math.max(0, r - 1));
  return g;
}

/** 가는 구분선 */
export function divider(scene: Phaser.Scene, x: number, y: number, w: number, color = COLORS.line, alpha = 1): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(x, y, w, 1, color, alpha);
}

export interface Button extends Phaser.GameObjects.Container {
  setLabel(s: string): void;
}

export type ButtonVariant = 'primary' | 'blue' | 'secondary' | 'ghost';
const VARIANT_FILL: Record<ButtonVariant, number> = {
  primary: COLORS.primary,
  blue: COLORS.blue,
  secondary: COLORS.panelHi,
  ghost: COLORS.bg,
};

/**
 * 버튼: 면 + 아래쪽 두께(2px). 누르면 면이 내려앉음.
 * opts.variant 로 스타일, opts.fill 로 임의 색 지정 가능.
 */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  opts: { fill?: number; color?: string; size?: number; variant?: ButtonVariant; bold?: boolean } = {},
): Button {
  const c = scene.add.container(x, y) as Button;
  const fill = opts.fill ?? VARIANT_FILL[opts.variant ?? 'blue'];
  const lip = 2;
  const left = -Math.round(w / 2);
  const top = -Math.round(h / 2);
  const base = scene.add.graphics();
  pixRect(base, left, top + 1, w, h, 0x000000, 0.25, 2); // 그림자
  pixRect(base, left, top, w, h, shade(fill, -0.45), 1, 2); // 두께(아랫면)
  const face = scene.add.graphics();
  const drawFace = (pressed: boolean) => {
    face.clear();
    const fy = top + (pressed ? lip : 0);
    pixRect(face, left, fy, w, h - lip, fill, 1, 2);
    face.fillStyle(shade(fill, 0.18), 1).fillRect(left + 2, fy + 1, w - 4, 1); // 윗 하이라이트
  };
  drawFace(false);
  const ty = -lip / 2;
  const t = (opts.bold ? title : txt)(scene, 0, ty, label, opts.size ?? 8, opts.color ?? '#ffffff');
  c.add([base, face, t]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  const press = (on: boolean) => {
    drawFace(on);
    t.y = ty + (on ? lip : 0);
  };
  c.on('pointerdown', () => press(true));
  c.on('pointerout', () => press(false));
  c.on('pointerup', () => {
    press(false);
    play('click');
    onClick();
  });
  c.setLabel = (s: string) => t.setText(s);
  return c;
}

/** '라벨 ······ 값' 한 줄 (중심 x, 너비 w) */
export function statRow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  key: string,
  value: string,
  opts: { valueColor?: string; size?: number } = {},
): { k: Phaser.GameObjects.Text; v: Phaser.GameObjects.Text } {
  const k = txt(scene, x - w / 2, y, key, opts.size ?? 7, INK.muted).setOrigin(0, 0.5);
  const v = txt(scene, x + w / 2, y, value, (opts.size ?? 7) + 1, opts.valueColor ?? INK.text).setOrigin(1, 0.5);
  return { k, v };
}

/** 메뉴 화면 공통 배경: 밤하늘 그라데이션 + 사무실 빌딩 */
export function officeBackdrop(scene: Phaser.Scene, w: number, h: number, opts: { top?: number; bottom?: number; seed?: number } = {}): void {
  const g = scene.add.graphics();
  const top = opts.top ?? 0x161c33;
  const bottom = opts.bottom ?? 0x33294f;
  const bands = 10; // 단계 밴드 → 픽셀 느낌
  for (let i = 0; i < bands; i++) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.IntegerToColor(top),
      Phaser.Display.Color.IntegerToColor(bottom),
      bands - 1,
      i,
    );
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, Math.floor((h * i) / bands), w, Math.ceil(h / bands) + 1);
  }
  const rnd = new Phaser.Math.RandomDataGenerator([String(opts.seed ?? 7)]);
  for (let i = 0; i < 28; i++) g.fillStyle(0xffffff, rnd.realInRange(0.15, 0.6)).fillRect(rnd.between(0, w), rnd.between(0, h * 0.55), 1, 1);
  // 뒤쪽 빌딩
  [
    [0, 176, 34],
    [28, 206, 26],
    [142, 156, 38],
    [126, 214, 22],
  ].forEach(([x, y, bw]) => {
    g.fillStyle(0x232b4d).fillRect(x, y, bw, h - y);
    for (let yy = y + 6; yy < h; yy += 8)
      for (let xx = x + 4; xx < x + bw - 3; xx += 6) if (rnd.frac() < 0.3) g.fillStyle(0x3d4a7a).fillRect(xx, yy, 2, 3);
  });
  // 메인 빌딩
  const bx = 48;
  const bw = 84;
  g.fillStyle(0x2c3760).fillRect(bx, 96, bw, h - 96);
  g.fillStyle(0x3a4778).fillRect(bx, 96, bw, 2);
  g.fillStyle(0x323e69).fillRect(bx + 22, 78, bw - 44, 18);
  g.fillStyle(0x6b7285).fillRect(w / 2 - 1, 70, 2, 8);
  g.fillStyle(0xff5a50).fillRect(w / 2 - 1, 68, 2, 2);
  for (let y = 104; y < h; y += 12) {
    for (let x = bx + 6; x < bx + bw - 6; x += 12) {
      const lit = rnd.frac() < 0.5;
      g.fillStyle(lit ? 0xffe39a : 0x1e2647, lit ? 0.8 : 1).fillRect(x, y, 7, 7);
    }
  }
}

export function fmtTime(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '--:--';
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const ss = s % 60;
  const cs = Math.floor((ms % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${cs}`;
}

/** 씬 전환 시 짧은 페이드 */
export function fadeTo(scene: Phaser.Scene, key: string, data?: object): void {
  scene.cameras.main.fadeOut(180, 21, 27, 46);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}
