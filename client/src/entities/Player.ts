/**
 * PlayerController — 점프 손맛 (코요테 타임, 점프 버퍼, 가변 점프) + 스트레스 수정치 적용.
 */
import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import type { InputFrame } from '../systems/InputScheme';
import type { PlayerModifiers } from '../systems/StressSystem';
import { SPRITE_KEYS } from '../ui/sprites';

const P = BALANCE.PHYSICS;

interface TimedFrame {
  t: number;
  f: InputFrame;
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  private lastGroundAt = -9999;
  private jumpBufferedAt = -9999;
  private bufferedPower = 1;
  private jumpedSinceGround = true;
  private jumpCutDone = false;
  private rising = false;
  private knockbackUntil = 0;
  invulnUntil = 0;
  private wasOnGround = false;

  /** 입력 지연(분노 단계)용 버퍼 */
  private delayQueue: TimedFrame[] = [];
  private lastDelayed: InputFrame = { moveX: 0, jumpPressed: false, jumpHeld: null, jumpPower: 1 };
  /** 입력 노이즈(폭발 직전) */
  private noiseValue = 0;
  private noiseNextAt = 0;

  onLand?: () => void;

  /**
   * 화면에 보이는 그림. 물리 바디는 스프라이트 배율을 따라가므로,
   * 눌림/늘어남 연출은 별도 이미지(view)에만 적용하고 물리 스프라이트는 숨긴다.
   */
  readonly view: Phaser.GameObjects.Image;
  /** 직전 프레임의 세로 속도 (착지 충격 계산용) */
  private prevVy = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, SPRITE_KEYS.player('calm'));
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.body.setSize(8, 14);
    this.body.setOffset(2, 2);
    this.body.setMaxVelocityY(P.MAX_FALL_SPEED);
    this.setDepth(10);
    this.setVisible(false);
    this.view = scene.add.image(x, y, SPRITE_KEYS.player('calm')).setOrigin(0.5, 1).setDepth(10);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncView, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncView, this);
      this.view.destroy();
    });
  }

  /** 물리 스프라이트의 위치·표정·방향·투명도·틴트를 보이는 그림에 복사 */
  private syncView(): void {
    const v = this.view;
    v.setPosition(this.x, this.y);
    if (v.texture.key !== this.texture.key) v.setTexture(this.texture.key);
    v.setFlipX(this.flipX);
    v.setAlpha(this.alpha);
    if (this.isTinted) {
      v.setTint(this.tintTopLeft);
      v.tintFill = this.tintFill;
    } else if (v.isTinted) v.clearTint();
  }

  /** 눌림(착지)/늘어남(점프) 연출 */
  private squash(sx: number, sy: number, ms: number): void {
    this.scene.tweens.killTweensOf(this.view);
    this.view.setScale(sx, sy);
    this.scene.tweens.add({ targets: this.view, scaleX: 1, scaleY: 1, duration: ms, ease: 'Back.out' });
  }

  /** 발밑 먼지 */
  private dust(count: number, spread: number): void {
    const s = this.scene;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const p = s.add.rectangle(this.x + dir * 2, this.y - 1, 2, 2, 0xdfe3ea, 0.9).setDepth(9);
      s.tweens.add({
        targets: p,
        x: this.x + dir * (spread * (0.5 + Math.random() * 0.7)),
        y: this.y - 2 - Math.random() * 4,
        alpha: 0,
        duration: 260 + Math.random() * 120,
        ease: 'Quad.out',
        onComplete: () => p.destroy(),
      });
    }
  }

  get onGround(): boolean {
    return this.body.blocked.down || this.body.touching.down;
  }

  /** 스트레스 단계의 입력 지연/노이즈를 적용한 프레임 */
  private filterInput(raw: InputFrame, mod: PlayerModifiers, now: number): InputFrame {
    let f = raw;
    if (mod.inputDelayMs > 0) {
      this.delayQueue.push({ t: now, f: raw });
      let merged: InputFrame | null = null;
      while (this.delayQueue.length && now - this.delayQueue[0].t >= mod.inputDelayMs) {
        const q = this.delayQueue.shift()!.f;
        merged = merged
          ? { ...q, jumpPressed: merged.jumpPressed || q.jumpPressed, jumpPower: q.jumpPressed ? q.jumpPower : merged.jumpPower }
          : q;
      }
      if (merged) this.lastDelayed = merged;
      f = merged ?? { ...this.lastDelayed, jumpPressed: false };
    } else if (this.delayQueue.length) {
      // 지연이 풀리면 쌓인 입력 중 점프만 살려서 비움
      const anyJump = this.delayQueue.some((q) => q.f.jumpPressed);
      this.delayQueue = [];
      if (anyJump) f = { ...raw, jumpPressed: true };
    }
    if (mod.noise > 0) {
      if (now >= this.noiseNextAt) {
        this.noiseNextAt = now + 180 + Math.random() * 260;
        this.noiseValue = (Math.random() * 2 - 1) * mod.noise;
      }
      f = { ...f, moveX: Phaser.Math.Clamp(f.moveX + this.noiseValue, -1, 1) };
    }
    return f;
  }

  updateControl(deltaMs: number, raw: InputFrame, mod: PlayerModifiers): void {
    const now = this.scene.time.now;
    const dt = deltaMs / 1000;
    const input = this.filterInput(raw, mod, now);
    const ground = this.onGround;

    if (ground) {
      this.lastGroundAt = now;
      if (!this.wasOnGround && this.body.velocity.y >= 0) {
        this.jumpedSinceGround = false;
        this.rising = false;
        this.onLand?.();
        // 착지 연출: 세게 떨어질수록 더 눌리고 먼지가 많이
        const impact = Phaser.Math.Clamp(this.prevVy / P.MAX_FALL_SPEED, 0, 1);
        if (this.prevVy > 60) {
          this.squash(1 + 0.35 * impact, 1 - 0.3 * impact, 160);
          this.dust(impact > 0.5 ? 6 : 4, 6 + impact * 6);
          this.scene.events.emit('player:land', impact);
        }
      }
    }
    this.wasOnGround = ground;

    // ── 점프 버퍼
    if (input.jumpPressed) {
      this.jumpBufferedAt = now;
      this.bufferedPower = input.jumpPower;
    }
    // ── 코요테 타임
    const canJump = !this.jumpedSinceGround && now - this.lastGroundAt <= P.COYOTE_MS;
    if (canJump && now - this.jumpBufferedAt <= P.JUMP_BUFFER_MS) {
      this.body.setVelocityY(-P.JUMP_VELOCITY * this.bufferedPower);
      this.jumpBufferedAt = -9999;
      this.jumpedSinceGround = true;
      this.jumpCutDone = false;
      this.rising = true;
      this.squash(0.75, 1.3, 200);
      this.dust(2, 5);
      this.scene.events.emit('player:jump', this.bufferedPower);
    }

    // ── 수평 이동 (가감속). 점프한 프레임은 공중으로 취급 → 달리던 속도가 지면 마찰로 깎이지 않음
    const vx = this.body.velocity.x;
    if (now >= this.knockbackUntil) {
      const grounded = ground && !this.rising;
      const target = input.moveX * P.MOVE_SPEED * mod.speedMul;
      const moving = Math.abs(input.moveX) > 0.01;
      const accel = grounded ? (moving ? P.ACCEL_GROUND : P.DECEL_GROUND) : moving ? P.ACCEL_AIR : P.DECEL_AIR;
      const step = accel * dt;
      const nvx = vx < target ? Math.min(target, vx + step) : Math.max(target, vx - step);
      this.body.setVelocityX(nvx);
    }

    // ── 가변 점프: 상승 중 점프 입력을 떼면 속도 컷
    if (this.rising && !this.jumpCutDone && input.jumpHeld === false && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * P.JUMP_CUT_MULT);
      this.jumpCutDone = true;
    }
    if (this.body.velocity.y >= 0) this.rising = false;

    // ── 중력 조절: 떨어질 땐 무겁게, 꼭대기에선 잠깐 머물게 (월드 중력에 더해지는 값)
    const vy = this.body.velocity.y;
    let gMul = 1;
    if (!ground) {
      if (Math.abs(vy) < P.APEX_SPEED) gMul = P.APEX_GRAVITY_MULT;
      else if (vy > 0) gMul = P.FALL_GRAVITY_MULT;
    }
    this.body.setGravityY(P.GRAVITY * (gMul - 1));
    this.prevVy = vy;

    // ── 외형
    if (Math.abs(this.body.velocity.x) > 4) this.setFlipX(this.body.velocity.x < 0);
    const key = SPRITE_KEYS.player(mod.face);
    if (this.texture.key !== key) this.setTexture(key);
    // 피격 무적 깜빡임
    this.setAlpha(now < this.invulnUntil ? (Math.floor(now / 70) % 2 ? 0.35 : 1) : 1);
  }

  knockback(fromX: number): void {
    const now = this.scene.time.now;
    const dir = this.x < fromX ? -1 : 1;
    this.body.setVelocity(dir * BALANCE.HIT.KNOCKBACK_X, BALANCE.HIT.KNOCKBACK_Y);
    this.knockbackUntil = now + BALANCE.HIT.KNOCKBACK_MS;
    this.invulnUntil = now + BALANCE.HIT.INVULN_MS;
    this.jumpedSinceGround = true;
    this.rising = false;
  }

  get isInvulnerable(): boolean {
    return this.scene.time.now < this.invulnUntil;
  }

  /**
   * 빌런·미니게임 뒤 재개 시 호출. 점프하는 순간 빌런에 닿으면 속도만 0이 되고 땅에 남는데,
   * 그러면 '착지' 판정이 다시 안 나서 점프가 막혔음 → 다음 프레임에 착지로 다시 인식시킨다.
   */
  resetJumpInput(): void {
    this.delayQueue = [];
    this.jumpBufferedAt = -9999;
    this.wasOnGround = false;
    this.rising = false;
    this.prevVy = 0;
  }

  resetAt(x: number, y: number): void {
    this.setPosition(x, y);
    this.body.reset(x, y);
    this.delayQueue = [];
    this.jumpBufferedAt = -9999;
    this.jumpedSinceGround = true;
    // 다음 프레임에 '착지'로 인식되도록 → 순간이동/리스폰 직후에도 바로 점프 가능
    this.wasOnGround = false;
    this.prevVy = 0;
    this.invulnUntil = this.scene.time.now + 1000;
  }
}
