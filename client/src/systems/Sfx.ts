/**
 * 효과음 — 파일 없이 Web Audio 로 8비트풍 소리를 즉석 생성.
 * 브라우저 정책상 첫 터치/키 입력 이후에 소리가 난다.
 * 실제 사운드 파일로 교체할 때는 play(id) 호출부는 그대로 두고 이 파일만 바꾸면 된다.
 */
import { bus, EVT } from './EventBus';
import { SaveSystem } from './SaveSystem';

export type SfxId =
  | 'jump'
  | 'jumpSmall'
  | 'land'
  | 'item'
  | 'hit'
  | 'villain'
  | 'success'
  | 'fail'
  | 'tap'
  | 'correct'
  | 'wrong'
  | 'click'
  | 'awaken'
  | 'achievement'
  | 'fall';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ensureCtx(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.25;
  master.connect(ctx.destination);
  return ctx;
}

/** 첫 사용자 입력에서 오디오 잠금 해제 */
export function initSfx(): void {
  const unlock = () => {
    const c = ensureCtx();
    if (c && c.state === 'suspended') void c.resume();
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  bus.on(EVT.ITEM_COLLECT, () => play('item'));
  bus.on(EVT.OBSTACLE_HIT, () => play('hit'));
  bus.on(EVT.AWAKEN_START, () => play('awaken'));
  bus.on(EVT.ACHIEVEMENT_UNLOCKED, () => play('achievement'));
  bus.on(EVT.PLAYER_FALL, () => play('fall'));
}

/** 한 음: 시작 주파수 → 끝 주파수로 미끄러지며 감쇠 */
function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol = 1, delay = 0): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** 짧은 잡음 (착지 '툭', 충돌) */
function noise(dur: number, vol: number, lowpass: number, delay = 0): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export function play(id: SfxId, intensity = 1): void {
  if (SaveSystem.settings.sound === false) return;
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  switch (id) {
    case 'jump':
      tone('square', 260, 620, 0.12, 0.35);
      break;
    case 'jumpSmall':
      tone('square', 300, 520, 0.08, 0.28);
      break;
    case 'land':
      noise(0.07, 0.25 + 0.5 * intensity, 600 + 900 * intensity);
      break;
    case 'item':
      tone('square', 880, 880, 0.07, 0.3);
      tone('square', 1320, 1320, 0.12, 0.3, 0.07);
      break;
    case 'hit':
      tone('sawtooth', 320, 90, 0.22, 0.45);
      noise(0.1, 0.4, 1800);
      break;
    case 'villain':
      tone('square', 196, 196, 0.12, 0.35);
      tone('square', 185, 185, 0.12, 0.35, 0.14);
      tone('square', 147, 147, 0.25, 0.35, 0.28);
      break;
    case 'success':
      [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.1, 0.3, i * 0.08));
      break;
    case 'fail':
      [392, 330, 262].forEach((f, i) => tone('triangle', f, f * 0.97, 0.18, 0.4, i * 0.15));
      break;
    case 'tap':
      tone('square', 700 + Math.random() * 200, 500, 0.04, 0.18);
      break;
    case 'correct':
      tone('square', 988, 988, 0.06, 0.28);
      tone('square', 1319, 1319, 0.1, 0.28, 0.06);
      break;
    case 'wrong':
      tone('sawtooth', 180, 140, 0.2, 0.35);
      break;
    case 'click':
      tone('square', 600, 600, 0.03, 0.15);
      break;
    case 'awaken':
      [262, 330, 392, 523, 659, 784].forEach((f, i) => tone('square', f, f, 0.09, 0.3, i * 0.05));
      break;
    case 'achievement':
      [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.14, 0.35, i * 0.09));
      break;
    case 'fall':
      tone('triangle', 600, 80, 0.5, 0.4);
      break;
  }
}
