import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { strategyConfig } from '../config/strategies';
import { itemById, villainById, zoneForFloor, rewardFor } from '../data/registry';
import { Player } from '../entities/Player';
import { ObstacleInstance, spawnObstacle } from '../entities/Obstacle';
import { applyItem, spawnItem } from '../entities/Item';
import { spawnVillain } from '../entities/Villain';
import { AchievementSystem } from '../systems/AchievementSystem';
import { bus, EVT } from '../systems/EventBus';
import { createInputScheme, InputScheme, KeyboardInput, notifyLand } from '../systems/InputScheme';
import { SaveSystem, RunSummary } from '../systems/SaveSystem';
import { StressSystem } from '../systems/StressSystem';
import { computeScore } from '../systems/Score';
import { play } from '../systems/Sfx';
import { createFloorProvider, createVillainSpawn, getFailPenalty, getRespawnStrategy } from '../strategies';
import type { FloorLayout, FloorProvider } from '../strategies/floor/FloorProvider';
import { isCheckpointFloor } from '../strategies/floor/FloorProvider';
import type { VillainSpawnStrategy } from '../strategies/villain-spawn/VillainSpawnStrategy';
import type { MinigameResult } from '../minigames/types';
import { ensurePlatformTexture } from '../ui/sprites';
import { getRenderZoom, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;
const FH = BALANCE.WORLD.FLOOR_H;
const WALL = BALANCE.WORLD.WALL;
/** 1층 바닥의 월드 y */
const BASE_Y = H - 20;

interface LoadedFloor {
  objects: Phaser.GameObjects.GameObject[];
  obstacles: ObstacleInstance[];
}

interface RunState {
  elapsedMs: number;
  maxFloor: number;
  falls: number;
  minigameWins: number;
  villainWins: number;
  coffee: number;
  lastCheckpointFloor: number;
  ended: boolean;
  seed: number;
}

export interface EncounterDone {
  villainId: string;
  floor: number;
  result: MinigameResult;
}

export const floorBaseY = (floor: number) => BASE_Y - (floor - 1) * FH;
export const floorAtY = (y: number) => Math.floor((BASE_Y - y + 0.5) / FH) + 1;

export class GameScene extends Phaser.Scene {
  player!: Player;
  stress!: StressSystem;
  run!: RunState;
  provider!: FloorProvider;
  private villainSpawn!: VillainSpawnStrategy;
  private achievements!: AchievementSystem;
  private inputScheme!: InputScheme;
  private keyboard!: KeyboardInput;

  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private hazards!: Phaser.Physics.Arcade.Group;
  private items!: Phaser.Physics.Arcade.Group;
  private villains!: Phaser.Physics.Arcade.Group;
  private goals!: Phaser.Physics.Arcade.Group;

  private loaded = new Map<number, LoadedFloor>();
  private collected = new Set<string>();
  private defeated = new Set<number>();
  /** 이번 판에서 상사별로 만난 횟수 → 미니게임 단계(Lv) */
  private villainMeets = new Map<string, number>();
  private camMinScroll = 0;
  private camTop = 0;
  private inEncounter = false;
  private encounterCooldownUntil = 0;
  private nextShakeAt = 0;
  private currentZoneId = '';
  private busHandlers: [string, (...a: unknown[]) => void][] = [];

  constructor() {
    super('Game');
  }

  create(): void {
    const seed = Math.floor(Math.random() * 1e9);
    this.run = {
      elapsedMs: 0,
      maxFloor: 1,
      falls: 0,
      minigameWins: 0,
      villainWins: 0,
      coffee: 0,
      lastCheckpointFloor: 1,
      ended: false,
      seed,
    };
    this.loaded.clear();
    this.collected.clear();
    this.defeated.clear();
    this.villainMeets.clear();
    this.inEncounter = false;
    this.camMinScroll = 0;
    this.currentZoneId = '';

    this.provider = createFloorProvider(seed);
    this.villainSpawn = createVillainSpawn(seed);
    this.stress = new StressSystem();
    this.achievements = new AchievementSystem(() => ({
      coffeeTotal: SaveSystem.stats.coffee,
      villainWinsTotal: SaveSystem.stats.villainWins,
      runMaxFloor: this.run.maxFloor,
      runFalls: this.run.falls,
    }));

    this.physics.world.gravity.y = BALANCE.PHYSICS.GRAVITY;
    this.cameras.main.setBackgroundColor('#1b2238');
    this.camTop = 0;
    this.applyCamera();
    this.cameras.main.fadeIn(200, 27, 34, 56);

    this.platforms = this.physics.add.staticGroup();
    this.hazards = this.physics.add.group({ allowGravity: false });
    this.items = this.physics.add.group({ allowGravity: false });
    this.villains = this.physics.add.group({ allowGravity: false, immovable: true });
    this.goals = this.physics.add.group({ allowGravity: false, immovable: true });

    this.player = new Player(this, W / 2, BASE_Y);
    this.player.onLand = () => notifyLand(this.inputScheme);

    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.overlap(this.player, this.hazards, (_p, h) => this.onHazard(h as Phaser.Physics.Arcade.Sprite));
    this.physics.add.overlap(this.player, this.items, (_p, i) => this.onItem(i as Phaser.Physics.Arcade.Sprite));
    this.physics.add.overlap(this.player, this.villains, (_p, v) => this.onVillain(v as Phaser.Physics.Arcade.Sprite));
    this.physics.add.overlap(this.player, this.goals, () => this.onGoal());

    this.inputScheme = createInputScheme(SaveSystem.settings.inputScheme);
    this.inputScheme.attach(this);
    this.keyboard = new KeyboardInput();
    this.keyboard.attach(this);

    this.ensureFloors();

    // 이벤트 연결
    this.onBus(EVT.AWAKEN_START, () => {
      this.cameras.main.flash(300, 255, 210, 63);
      bus.emit(EVT.TOAST, { text: '퇴사 선언!! 각성 모드', color: '#ffd23f' });
    });
    this.onBus(EVT.AWAKEN_END, () => bus.emit(EVT.TOAST, { text: '탈진… 몸이 무겁다', color: '#aab0bb' }));
    this.events.on('encounter:done', this.onEncounterDone, this);
    // 빌런·미니게임·일시정지 뒤 재개: 멈춘 사이 손 뗀 입력이 남지 않게 조작 상태 초기화
    this.events.on(Phaser.Scenes.Events.RESUME, this.resetControls, this);
    this.events.on('player:jump', this.onPlayerJump, this);
    this.events.on('player:land', this.onPlayerLand, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());

    this.scene.launch('HUD');
    this.scene.bringToTop('HUD');
    bus.emit(EVT.RUN_START);
    this.stress.set(0);
    this.emitFloor(1);
  }

  private onBus(evt: string, fn: (...a: unknown[]) => void): void {
    bus.on(evt, fn);
    this.busHandlers.push([evt, fn]);
  }

  private cleanup(): void {
    this.inputScheme?.detach();
    this.achievements?.destroy();
    this.busHandlers.forEach(([e, f]) => bus.off(e, f));
    this.busHandlers = [];
    this.events.off('encounter:done', this.onEncounterDone, this);
    this.events.off('player:jump', this.onPlayerJump, this);
    this.events.off('player:land', this.onPlayerLand, this);
    this.loaded.forEach((lf) => lf.obstacles.forEach((o) => o.destroy()));
    this.loaded.clear();
  }

  // ─────────────────────────────────────────── 층 로딩
  /** 카메라 줌(렌더 배율)과 무관하게 '화면 맨 위의 월드 y' = camTop 이 되도록 배치 */
  private applyCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(getRenderZoom());
    cam.centerOn(W / 2, Math.round(this.camTop * getRenderZoom()) / getRenderZoom() + H / 2);
  }

  private ensureFloors(): void {
    const total = this.provider.totalFloors;
    const top = floorAtY(this.camTop) + BALANCE.WORLD.KEEP_ABOVE_FLOORS;
    const bottom = Math.max(1, floorAtY(this.camTop + H) - BALANCE.WORLD.KEEP_BELOW_FLOORS);
    const maxF = total === null ? top : Math.min(top, total);
    for (let f = bottom; f <= maxF; f++) if (!this.loaded.has(f)) this.loadFloor(f);
    for (const f of [...this.loaded.keys()]) if (f < bottom || f > maxF) this.unloadFloor(f);
  }

  private loadFloor(floor: number): void {
    const layout = this.provider.getFloor(floor);
    if (!layout) return;
    const lf: LoadedFloor = { objects: [], obstacles: [] };
    this.loaded.set(floor, lf);
    const base = floorBaseY(floor);
    const zone = zoneForFloor(floor);
    const pal = zone.palette;
    const hex = (s: string) => Phaser.Display.Color.HexStringToColor(s).color;

    // 배경: 벽, 창문, 층 표지
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(hex(pal.bg)).fillRect(0, base - FH, W, FH);
    g.fillStyle(hex(pal.window), 0.35);
    for (let wy = base - FH + 14; wy < base - 10; wy += 40) {
      for (let wx = 22; wx < W - 30; wx += 46) g.fillRect(wx, wy, 26, 18);
    }
    g.fillStyle(hex(pal.wall)).fillRect(0, base - FH, WALL, FH).fillRect(W - WALL, base - FH, WALL, FH);
    g.fillStyle(0x000000, 0.15).fillRect(0, base - 1, W, 1);
    lf.objects.push(g);
    const sign = txt(this, WALL + 9, base - 30, `${floor}F`, 7, '#ffffff').setDepth(1);
    sign.setBackgroundColor(pal.sign).setPadding(1, 0, 1, 0);
    lf.objects.push(sign);
    if (layout.isCheckpoint) {
      const lobby = txt(this, W / 2, base - 34, floor === 1 ? '1F 로비 · 출근' : `${floor}F 로비`, 6, '#1b2238').setDepth(1).setAlpha(0.7);
      lf.objects.push(lobby);
    }

    // 발판
    const tex = ensurePlatformTexture(this, zone.id, pal.platformTop, pal.platform);
    for (const p of layout.platforms) {
      const ts = this.add.tileSprite(p.x, base + p.y, p.w, BALANCE.WORLD.PLATFORM_H, tex).setOrigin(0, 0).setDepth(4);
      this.platforms.add(ts);
      const body = ts.body as Phaser.Physics.Arcade.StaticBody;
      // 한 방향 발판: 아래·옆에서는 통과
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
      body.updateFromGameObject();
      lf.objects.push(ts);
    }

    // 장애물
    for (const o of layout.obstacles) {
      const plat = this.platformAt(layout, o.x, o.y);
      const inst = spawnObstacle(o.type, o.x, base + o.y, {
        scene: this,
        hazards: this.hazards,
        platform: plat ? { x: plat.x, w: plat.w } : undefined,
        playerY: () => this.player.y,
        cameraTop: () => this.camTop,
      });
      if (inst) lf.obstacles.push(inst);
    }

    // 아이템
    layout.items.forEach((it, i) => {
      const key = `${floor}:${i}`;
      if (this.collected.has(key)) return;
      const s = spawnItem(this, this.items, it.type, it.x, base + it.y, key);
      if (s) lf.objects.push(s);
    });

    // 빌런 (등장 여부는 VillainSpawnStrategy 가 결정)
    const vid = this.villainSpawn.villainFor(floor);
    if (vid && !this.defeated.has(floor)) {
      const slot = layout.villainSlots[0] ?? this.fallbackVillainSlot(layout);
      if (slot) {
        const v = spawnVillain(this, this.villains, vid, floor, slot.x, base + slot.y);
        if (v) lf.objects.push(v);
      }
    }

    // 목표 (대표실 문)
    if (layout.goal) {
      const door = this.goals.create(layout.goal.x, base + layout.goal.y, 'goal_door') as Phaser.Physics.Arcade.Sprite;
      door.setOrigin(0.5, 1).setDepth(5);
      (door.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      const label = txt(this, layout.goal.x, base + layout.goal.y - 30, '대표실', 7, '#ffd23f').setDepth(5);
      lf.objects.push(door, label);
    }
  }

  private platformAt(layout: FloorLayout, x: number, y: number) {
    return layout.platforms.find((p) => p.y === y && x >= p.x && x <= p.x + p.w);
  }

  private fallbackVillainSlot(layout: FloorLayout) {
    const p = [...layout.platforms].sort((a, b) => a.y - b.y || b.w - a.w)[0];
    return p ? { x: p.x + p.w / 2, y: p.y } : null;
  }

  private unloadFloor(floor: number): void {
    const lf = this.loaded.get(floor);
    if (!lf) return;
    lf.obstacles.forEach((o) => o.destroy());
    lf.objects.forEach((o) => o.destroy());
    this.loaded.delete(floor);
  }

  // ─────────────────────────────────────────── 업데이트
  update(time: number, delta: number): void {
    if (this.run.ended) return;
    const dt = Math.min(delta, 50);
    this.run.elapsedMs += dt;
    this.stress.update(dt);
    this.stress.tickPassive(dt);
    const mod = this.stress.modifiers;
    const frame = this.keyboard.merge(this.inputScheme.poll());
    this.player.updateControl(dt, frame, mod);

    // 벽
    const minX = WALL + 4;
    const maxX = W - WALL - 4;
    if (this.player.x < minX || this.player.x > maxX) {
      this.player.x = Phaser.Math.Clamp(this.player.x, minX, maxX);
      this.player.body.setVelocityX(0);
    }

    // 카메라: 위로만 따라감
    const cam = this.cameras.main;
    const target = this.player.y - H * BALANCE.WORLD.CAMERA_LEAD;
    this.camMinScroll = Math.min(this.camMinScroll, target);
    this.camTop += (this.camMinScroll - this.camTop) * Math.min(1, (dt / 1000) * 9);
    this.applyCamera();

    // 화면 흔들림 (폭발 직전)
    if (mod.shake > 0 && time >= this.nextShakeAt) {
      cam.shake(260, mod.shake);
      this.nextShakeAt = time + 650;
    }
    // 각성 반짝임
    if (mod.face === 'awaken') {
      this.player.setTint(Math.floor(time / 90) % 2 ? 0xffe066 : 0xffffff);
      this.awakenTint = true;
    } else if (this.awakenTint) {
      this.player.clearTint();
      this.awakenTint = false;
    }

    // 층 갱신
    if (this.player.onGround || this.player.body.velocity.y > 0) {
      const f = floorAtY(this.player.y);
      if (f > this.run.maxFloor) {
        this.run.maxFloor = f;
        if (isCheckpointFloor(f)) this.run.lastCheckpointFloor = f;
        this.emitFloor(f);
      }
    }

    this.ensureFloors();
    this.loaded.forEach((lf) => lf.obstacles.forEach((o) => o.update(time, dt)));

    // 튜토리얼: 좌우 이동 감지
    if (Math.abs(this.player.body.velocity.x) > 30 && time >= this.nextTutMoveAt) {
      this.nextTutMoveAt = time + 300;
      bus.emit(EVT.TUT_MOVE);
    }

    // 빌런 대화 규칙: 'floor-enter' = 빌런이 있는 층에 발을 디디면 무조건 대화 (피해 갈 수 없음)
    if (strategyConfig.villainEncounter === 'floor-enter' && this.player.onGround) this.checkFloorEncounter();

    // 추락
    if (this.player.y > this.camTop + H + BALANCE.WORLD.FALL_MARGIN) this.onFall();
  }

  private nextTutMoveAt = 0;
  private awakenTint = false;

  private onPlayerJump(power = 1): void {
    play(power < 1 ? 'jumpSmall' : 'jump');
    bus.emit(EVT.TUT_JUMP);
  }

  private onPlayerLand(impact = 0): void {
    play('land', impact);
  }

  private checkFloorEncounter(): void {
    if (this.inEncounter || this.run.ended || this.time.now < this.encounterCooldownUntil) return;
    const f = floorAtY(this.player.y);
    const v = this.villains
      .getChildren()
      .find((c) => c.active && ((c as Phaser.GameObjects.Sprite).getData('floor') as number) <= f) as Phaser.Physics.Arcade.Sprite | undefined;
    if (!v) return;
    const def = villainById(v.getData('villainId'));
    bus.emit(EVT.TOAST, { text: `${def?.name ?? '빌런'}에게 붙잡혔다!`, color: '#ffb3b3' });
    this.onVillain(v);
  }

  private emitFloor(f: number): void {
    const zone = zoneForFloor(f);
    bus.emit(EVT.FLOOR_REACHED, { floor: f, zoneId: zone.id, zoneName: zone.name, total: this.provider.totalFloors });
    if (zone.id !== this.currentZoneId) {
      if (this.currentZoneId) bus.emit(EVT.TOAST, { text: `${zone.name} 진입!`, color: '#ffffff' });
      this.currentZoneId = zone.id;
    }
  }

  // ─────────────────────────────────────────── 충돌
  private onHazard(h: Phaser.Physics.Arcade.Sprite): void {
    if (!h.active || this.inEncounter) return;
    const mod = this.stress.modifiers;
    if (mod.destroysObstacles) {
      this.poof(h.x, h.y - h.height / 2, 0xffd23f);
      h.destroy();
      return;
    }
    if (mod.invincible || this.player.isInvulnerable) return;
    this.stress.add(BALANCE.STRESS.OBSTACLE_HIT);
    this.player.knockback(h.x);
    this.cameras.main.shake(120, 0.006);
    this.floatText(this.player.x, this.player.y - 18, `아야! 스트레스 +${BALANCE.STRESS.OBSTACLE_HIT}`, '#ff6b6b');
    this.player.setTintFill(0xff3b3b);
    this.time.delayedCall(90, () => this.player.clearTint());
    bus.emit(EVT.OBSTACLE_HIT, { type: h.getData('type') });
  }

  private onItem(s: Phaser.Physics.Arcade.Sprite): void {
    if (!s.active) return;
    const type = s.getData('type') as string;
    const def = itemById(type);
    if (!def) return;
    this.collected.add(s.getData('key'));
    applyItem(def, this.stress);
    if (type === 'coffee') {
      this.run.coffee++;
      SaveSystem.addLifetime({ coffee: 1 });
    }
    const label =
      def.effect.type === 'stress-reset'
        ? '스트레스 0!'
        : def.effect.type === 'stress'
          ? `${def.name}! 스트레스 ${(BALANCE.ITEM as Record<string, number>)[def.effect.key]}`
          : def.name;
    this.floatText(s.x, s.y - 12, `♥ ${label}`, '#7dffb0');
    this.poof(s.x, s.y - 4, 0x7dffb0);
    this.player.setTintFill(0x7dffb0);
    this.time.delayedCall(90, () => this.player.clearTint());
    s.destroy();
    bus.emit(EVT.ITEM_COLLECT, { type });
  }

  private onVillain(v: Phaser.Physics.Arcade.Sprite): void {
    if (this.inEncounter || this.run.ended || this.time.now < this.encounterCooldownUntil) return;
    const villainId = v.getData('villainId') as string;
    const floor = v.getData('floor') as number;
    const def = villainById(villainId);
    if (!def) return;
    this.inEncounter = true;
    play('villain');
    const nag = (BALANCE.STRESS as Record<string, number>)[def.encounterStress] ?? 0;
    this.stress.add(nag);
    // 단계는 상사별: 같은 상사를 만날 때마다 Lv.1 → 2 → 3
    const meets = (this.villainMeets.get(villainId) ?? 0) + 1;
    this.villainMeets.set(villainId, meets);
    const level = Math.min(meets, BALANCE.MINIGAME.MAX_LEVEL);
    const difficulty = level;
    this.player.body.setVelocity(0, 0);
    this.scene.pause();
    this.scene.launch('VillainEncounter', { villainId, floor, difficulty, level, nag });
  }

  private resetControls(): void {
    this.inputScheme.reset();
    this.keyboard.reset(this);
    this.player.resetJumpInput();
  }

  private onEncounterDone(d: EncounterDone): void {
    this.inEncounter = false;
    this.run.elapsedMs += d.result.timeMs;
    const villainSprite = this.villains.getChildren().find((c) => (c as Phaser.GameObjects.Sprite).getData('floor') === d.floor) as
      | Phaser.Physics.Arcade.Sprite
      | undefined;
    bus.emit(EVT.MINIGAME_RESULT, d);

    if (d.result.success) {
      const reward = rewardFor(d.villainId);
      this.run.minigameWins++;
      this.run.villainWins++;
      SaveSystem.addLifetime({ minigameWins: 1, villainWins: 1, exp: reward.exp ?? 0 });
      if (reward.stress) this.stress.add(reward.stress);
      if (reward.item) {
        const it = itemById(reward.item);
        if (it) applyItem(it, this.stress);
        if (reward.item === 'coffee') {
          this.run.coffee++;
          SaveSystem.addLifetime({ coffee: 1 });
          bus.emit(EVT.ITEM_COLLECT, { type: 'coffee' });
        }
      }
      this.defeated.add(d.floor);
      if (villainSprite) {
        this.poof(villainSprite.x, villainSprite.y - 8, 0xffffff);
        villainSprite.destroy();
      }
      bus.emit(EVT.VILLAIN_DEFEATED, { id: d.villainId });
      bus.emit(EVT.TOAST, { text: '빌런 격파!', color: '#7dffb0' });
    } else {
      const pen = getFailPenalty().apply(d.villainId);
      this.stress.add(pen.stressDelta);
      if (pen.pass) {
        this.defeated.add(d.floor);
        villainSprite?.destroy();
        bus.emit(EVT.TOAST, { text: '…일단 넘어갔다', color: '#ffb3b3' });
      } else {
        if (villainSprite) this.player.knockback(villainSprite.x);
        this.encounterCooldownUntil = this.time.now + 1200;
        bus.emit(EVT.TOAST, { text: '다시 해와!', color: '#ffb3b3' });
      }
    }
    this.player.invulnUntil = this.time.now + 800;
  }

  private onGoal(): void {
    if (this.run.ended || this.inEncounter) return;
    this.run.maxFloor = Math.max(this.run.maxFloor, this.provider.totalFloors ?? this.run.maxFloor);
    bus.emit(EVT.RUN_CLEAR);
    this.endRun('clear');
  }

  private onFall(): void {
    this.run.falls++;
    bus.emit(EVT.PLAYER_FALL);
    const decision = getRespawnStrategy().onFall({
      maxFloor: this.run.maxFloor,
      lastCheckpointFloor: this.run.lastCheckpointFloor,
    });
    if (decision.type === 'game-over') {
      this.endRun('fall');
      return;
    }
    this.stress.add(BALANCE.STRESS.FALL);
    const y = floorBaseY(decision.floor);
    this.camMinScroll = y - H * BALANCE.WORLD.CAMERA_LEAD;
    this.camTop = this.camMinScroll;
    this.applyCamera();
    this.ensureFloors();
    this.player.resetAt(W / 2, y - 1);
    this.cameras.main.flash(200, 255, 255, 255);
    bus.emit(EVT.TOAST, { text: `추락! ${decision.floor}F에서 다시`, color: '#ffb3b3' });
  }

  /** HUD 일시정지 메뉴 등에서 호출 */
  endRun(reason: RunSummary['endReason']): void {
    if (this.run.ended) return;
    this.run.ended = true;
    const cleared = reason === 'clear';
    const summary: RunSummary = {
      maxFloor: this.run.maxFloor,
      clearTimeMs: cleared ? Math.round(this.run.elapsedMs) : null,
      durationMs: Math.round(this.run.elapsedMs),
      minigameWins: this.run.minigameWins,
      villainWins: this.run.villainWins,
      falls: this.run.falls,
      maxStress: Math.round(this.stress.maxReached),
      score: computeScore({ maxFloor: this.run.maxFloor, minigameWins: this.run.minigameWins, cleared, clearTimeMs: cleared ? Math.round(this.run.elapsedMs) : null }),
      coffee: this.run.coffee,
      cleared,
      newAchievements: [...this.achievements.unlockedThisRun],
      endReason: reason,
      playedAt: Date.now(),
    };
    bus.emit(EVT.RUN_END, summary);
    this.scene.stop('HUD');
    if (reason === 'fall') {
      this.player.setTint(0xff6b6b);
      this.cameras.main.shake(300, 0.01);
    }
    this.time.delayedCall(reason === 'fall' ? 500 : 200, () => {
      this.scene.start(cleared ? 'Boss' : 'Result', { summary });
    });
  }

  // ─────────────────────────────────────────── 연출
  floatText(x: number, y: number, s: string, color: string): void {
    const t = txt(this, x, y, s, 7, color).setDepth(30).setStroke('#1b2238', 2);
    this.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  poof(x: number, y: number, color: number): void {
    for (let i = 0; i < 8; i++) {
      const p = this.add.rectangle(x, y, 2, 2, color).setDepth(25);
      const a = (Math.PI * 2 * i) / 8;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * 12,
        y: y + Math.sin(a) * 12,
        alpha: 0,
        duration: 350,
        onComplete: () => p.destroy(),
      });
    }
  }

  // ─────────────────────────────────────────── 디버그
  debugWarp(floors: number): void {
    const target = Math.max(1, this.run.maxFloor + floors);
    const total = this.provider.totalFloors;
    const f = total === null ? target : Math.min(target, total);
    const y = floorBaseY(f);
    this.camMinScroll = y - H * BALANCE.WORLD.CAMERA_LEAD;
    this.camTop = this.camMinScroll;
    this.applyCamera();
    this.ensureFloors();
    const p = this.provider.getFloor(f)?.platforms.find((pp) => pp.y === 0);
    this.player.resetAt(p ? p.x + p.w / 2 : W / 2, y - 1);
  }

  get activeStrategies(): string {
    return JSON.stringify(strategyConfig);
  }
}
