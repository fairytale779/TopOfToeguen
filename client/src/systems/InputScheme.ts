/**
 * 조작 방식 인터페이스 (기획안 §4). 설정에서 교체 가능, PC 키보드는 항상 함께 동작.
 *  A. drag-release : 터치 후 좌우 드래그 = 이동, 손 떼면 점프 (기본)
 *  B. tap-side     : 화면 좌/우 절반 탭 → 그 방향으로 점프
 *  C. tilt         : 기기 기울기 = 이동, 탭 = 점프
 */
import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import type { InputSchemeId } from '../config/strategies';
import { screenX, screenY } from '../ui/ui';

export interface InputFrame {
  /** -1 ~ 1 */
  moveX: number;
  /** 이번 프레임에 점프 입력 발생 (엣지) */
  jumpPressed: boolean;
  /** 점프 유지 중. null = 이 방식은 '떼서 점프 끊기'를 지원하지 않음 */
  jumpHeld: boolean | null;
  /** 0~1 점프 세기 (가변 점프) */
  jumpPower: number;
}

export interface InputScheme {
  readonly id: InputSchemeId;
  readonly label: string;
  readonly hint: string;
  attach(scene: Phaser.Scene): void;
  poll(): InputFrame;
  /**
   * 눌림 상태 초기화. 게임이 멈춘 사이(빌런·미니게임) 손을 뗀 건 게임 씬이 못 받으므로,
   * 재개할 때 호출해서 '아직 누르고 있음'으로 남은 상태를 지운다.
   */
  reset(): void;
  detach(): void;
}

const P = BALANCE.PHYSICS;
const I = BALANCE.INPUT;

function blank(): InputFrame {
  return { moveX: 0, jumpPressed: false, jumpHeld: null, jumpPower: 1 };
}

/** 좌표가 HUD 영역이면 무시 */
function inHud(p: Phaser.Input.Pointer): boolean {
  return screenY(p) < I.HUD_SAFE_TOP;
}

// ───────────────────────── A. 드래그 이동 + 릴리즈 점프
class DragReleaseScheme implements InputScheme {
  readonly id = 'drag-release' as const;
  readonly label = '드래그+떼면 점프';
  readonly hint = '누른 채 좌우로 끌어 이동, 손을 떼면 점프! 짧게 톡 = 작은 점프';
  private scene?: Phaser.Scene;
  private pointerId: number | null = null;
  private anchorX = 0;
  private downAt = 0;
  private maxDrag = 0;
  private curX = 0;
  private pendingJump: { power: number } | null = null;

  attach(scene: Phaser.Scene): void {
    this.scene = scene;
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
  }
  private onDown(p: Phaser.Input.Pointer): void {
    if (this.pointerId !== null || inHud(p)) return;
    this.pointerId = p.id;
    this.anchorX = screenX(p);
    this.curX = screenX(p);
    this.downAt = p.downTime;
    this.maxDrag = 0;
  }
  private onMove(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    this.curX = screenX(p);
    this.maxDrag = Math.max(this.maxDrag, Math.abs(this.curX - this.anchorX));
    // 드래그 방향을 바꾸면 기준점이 따라와서 즉시 반대로 전환되게
    const d = this.curX - this.anchorX;
    if (Math.abs(d) > I.DRAG_FULL_PX) this.anchorX = this.curX - Math.sign(d) * I.DRAG_FULL_PX;
  }
  private onUp(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    this.pointerId = null;
    const held = p.upTime - this.downAt;
    const short = held < P.SHORT_TAP_MS && this.maxDrag < 4;
    this.pendingJump = { power: short ? P.SHORT_JUMP_MULT : 1 };
  }
  poll(): InputFrame {
    const f = blank();
    if (this.pointerId !== null) {
      const d = this.curX - this.anchorX;
      if (Math.abs(d) > I.DRAG_DEADZONE_PX) f.moveX = Phaser.Math.Clamp(d / I.DRAG_FULL_PX, -1, 1);
    }
    if (this.pendingJump) {
      f.jumpPressed = true;
      f.jumpPower = this.pendingJump.power;
      this.pendingJump = null;
    }
    return f;
  }
  reset(): void {
    this.pointerId = null;
    this.pendingJump = null;
    this.maxDrag = 0;
  }
  detach(): void {
    this.scene?.input.off('pointerdown', this.onDown, this);
    this.scene?.input.off('pointermove', this.onMove, this);
    this.scene?.input.off('pointerup', this.onUp, this);
    this.scene?.input.off('pointerupoutside', this.onUp, this);
  }
}

// ───────────────────────── B. 탭한 방향으로 점프
class TapSideScheme implements InputScheme {
  readonly id = 'tap-side' as const;
  readonly label = '좌/우 탭 점프';
  readonly hint = '화면 왼쪽/오른쪽을 누르면 그 방향으로 점프. 길게 누르면 높이 점프';
  private scene?: Phaser.Scene;
  private dir = 0;
  private holding = false;
  private pressed = false;
  private airDir = 0;

  attach(scene: Phaser.Scene): void {
    this.scene = scene;
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
  }
  private onDown(p: Phaser.Input.Pointer): void {
    if (inHud(p)) return;
    this.dir = screenX(p) < BALANCE.VIEW.W / 2 ? -1 : 1;
    this.airDir = this.dir;
    this.holding = true;
    this.pressed = true;
  }
  private onUp(): void {
    this.holding = false;
  }
  poll(): InputFrame {
    const f = blank();
    f.jumpHeld = this.holding;
    f.jumpPressed = this.pressed;
    this.pressed = false;
    // 누르고 있는 동안 + 점프 후 공중에서도 그 방향 유지 (다음 탭 전까지)
    f.moveX = this.holding ? this.dir : this.airDir * 0.85;
    return f;
  }
  reset(): void {
    this.holding = false;
    this.pressed = false;
    this.airDir = 0;
  }
  /** 착지 시 플레이어가 호출 — 공중 이동 해제 */
  onLand(): void {
    if (!this.holding) this.airDir = 0;
  }
  detach(): void {
    this.scene?.input.off('pointerdown', this.onDown, this);
    this.scene?.input.off('pointerup', this.onUp, this);
    this.scene?.input.off('pointerupoutside', this.onUp, this);
  }
}

// ───────────────────────── C. 기울기 이동 + 탭 점프
class TiltScheme implements InputScheme {
  readonly id = 'tilt' as const;
  readonly label = '기울기+탭 점프';
  readonly hint = '폰을 좌우로 기울여 이동, 화면을 탭하면 점프 (길게 = 높이)';
  private scene?: Phaser.Scene;
  private gamma = 0;
  private holding = false;
  private pressed = false;
  private permissionAsked = false;
  private onOrient = (e: DeviceOrientationEvent) => {
    this.gamma = e.gamma ?? 0;
  };

  attach(scene: Phaser.Scene): void {
    this.scene = scene;
    window.addEventListener('deviceorientation', this.onOrient);
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
  }
  private onDown(p: Phaser.Input.Pointer): void {
    if (inHud(p)) return;
    this.requestPermission();
    this.holding = true;
    this.pressed = true;
  }
  private onUp(): void {
    this.holding = false;
  }
  reset(): void {
    this.holding = false;
    this.pressed = false;
  }
  /** iOS 13+ 는 사용자 제스처 안에서 권한 요청 필요 */
  private requestPermission(): void {
    if (this.permissionAsked) return;
    this.permissionAsked = true;
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DOE.requestPermission === 'function') DOE.requestPermission().catch(() => undefined);
  }
  poll(): InputFrame {
    const f = blank();
    const g = this.gamma;
    if (Math.abs(g) > 3) f.moveX = Phaser.Math.Clamp(g / I.TILT_FULL_DEG, -1, 1);
    f.jumpHeld = this.holding;
    f.jumpPressed = this.pressed;
    this.pressed = false;
    return f;
  }
  detach(): void {
    window.removeEventListener('deviceorientation', this.onOrient);
    this.scene?.input.off('pointerdown', this.onDown, this);
    this.scene?.input.off('pointerup', this.onUp, this);
    this.scene?.input.off('pointerupoutside', this.onUp, this);
  }
}

// ───────────────────────── PC 디버그: 방향키 + 스페이스 (어떤 방식과도 합쳐짐)
export class KeyboardInput {
  private keys?: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
  };
  attach(scene: Phaser.Scene): void {
    const kb = scene.input.keyboard;
    if (!kb) return;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: kb.addKey(K.LEFT),
      right: kb.addKey(K.RIGHT),
      a: kb.addKey(K.A),
      d: kb.addKey(K.D),
      space: kb.addKey(K.SPACE),
      up: kb.addKey(K.UP),
    };
  }
  /** 멈춘 사이 뗀 키가 눌린 채로 남지 않게 */
  reset(scene: Phaser.Scene): void {
    scene.input.keyboard?.resetKeys();
    this.lastJumpFromKey = false;
  }
  /** 키 입력이 있으면 터치 입력보다 우선 */
  merge(f: InputFrame): InputFrame {
    const k = this.keys;
    if (!k) return f;
    const l = k.left.isDown || k.a.isDown;
    const r = k.right.isDown || k.d.isDown;
    const kx = (r ? 1 : 0) - (l ? 1 : 0);
    const jumpDown = k.space.isDown || k.up.isDown;
    const jp = Phaser.Input.Keyboard.JustDown(k.space) || Phaser.Input.Keyboard.JustDown(k.up);
    if (jp) this.lastJumpFromKey = true;
    else if (f.jumpPressed) this.lastJumpFromKey = false;
    return {
      moveX: kx !== 0 ? kx : f.moveX,
      jumpPressed: f.jumpPressed || jp,
      // 키보드로 점프했으면 '떼면 점프 끊기'(가변 점프) 적용
      jumpHeld: this.lastJumpFromKey ? jumpDown : f.jumpHeld,
      jumpPower: jp ? 1 : f.jumpPower,
    };
  }
  private lastJumpFromKey = false;
}

export function createInputScheme(id: InputSchemeId): InputScheme {
  switch (id) {
    case 'tap-side':
      return new TapSideScheme();
    case 'tilt':
      return new TiltScheme();
    default:
      return new DragReleaseScheme();
  }
}

export const INPUT_SCHEME_IDS: InputSchemeId[] = ['drag-release', 'tap-side', 'tilt'];
export const inputSchemeLabel = (id: InputSchemeId) => createInputScheme(id).label;
export const inputSchemeHint = (id: InputSchemeId) => createInputScheme(id).hint;

/** 착지 알림이 필요한 방식인지 */
export function notifyLand(s: InputScheme): void {
  if (s instanceof TapSideScheme) s.onLand();
}
