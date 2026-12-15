/**
 * 스트레스 0~100. 단계별 효과를 PlayerController에 수정치(modifier)로 전달한다.
 * 100 → 퇴사 선언(각성) → 탈진 → 일반. 스트레스는 페널티이자 전략 자원.
 */
import { BALANCE, stageFor, StressStageId } from '../config/balance';
import { strategyConfig } from '../config/strategies';
import { bus, EVT } from './EventBus';

export type StressMode = 'normal' | 'awaken' | 'exhaust';

export interface PlayerModifiers {
  speedMul: number;
  inputDelayMs: number;
  noise: number;
  shake: number;
  invincible: boolean;
  destroysObstacles: boolean;
  /** 표정/외형 키 */
  face: StressStageId | 'awaken' | 'exhaust';
}

export class StressSystem {
  value = 0;
  maxReached = 0;
  mode: StressMode = 'normal';
  private modeTimer = 0;

  add(delta: number): void {
    if (delta > 0 && this.mode === 'awaken') return; // 각성 중엔 쌓이지 않음
    this.set(this.value + delta);
  }

  /** 시간에 따라 조금씩 쌓이는 스트레스 (평상시에만). 매 프레임 조금씩 → 게이지가 서서히 참 */
  tickPassive(deltaMs: number): void {
    if (this.mode !== 'normal') return;
    const rate = BALANCE.STRESS.TEMP_PASSIVE_PER_SEC;
    if (rate > 0) this.set(this.value + (rate * deltaMs) / 1000);
  }

  reset(): void {
    this.set(0);
  }

  set(v: number): void {
    const prev = this.value;
    this.value = Math.max(0, Math.min(BALANCE.STRESS.MAX, v));
    this.maxReached = Math.max(this.maxReached, this.value);
    if (prev !== this.value) this.emit();
    if (this.value >= BALANCE.STRESS.MAX && this.mode === 'normal') this.startAwaken();
  }

  private startAwaken(): void {
    this.mode = 'awaken';
    this.modeTimer = BALANCE.AWAKEN.TEMP_AWAKEN_SEC * 1000;
    bus.emit(EVT.STRESS_MAX);
    bus.emit(EVT.AWAKEN_START);
    this.emit();
  }

  /** 디버그: 강제 각성 */
  forceAwaken(): void {
    this.mode = 'normal';
    this.set(BALANCE.STRESS.MAX);
  }

  update(deltaMs: number): void {
    if (this.mode === 'normal') return;
    this.modeTimer -= deltaMs;
    if (this.mode === 'awaken') {
      // 각성 중 게이지가 타이머처럼 줄어듦 (표시용)
      const total = BALANCE.AWAKEN.TEMP_AWAKEN_SEC * 1000;
      this.value = Math.max(0, (this.modeTimer / total) * BALANCE.STRESS.MAX);
      this.emit();
      if (this.modeTimer <= 0) {
        this.mode = 'exhaust';
        this.modeTimer = BALANCE.AWAKEN.TEMP_EXHAUST_SEC * 1000;
        this.value = BALANCE.AWAKEN.TEMP_STRESS_AFTER_AWAKEN;
        bus.emit(EVT.AWAKEN_END);
        this.emit();
      }
    } else if (this.mode === 'exhaust' && this.modeTimer <= 0) {
      this.mode = 'normal';
      bus.emit(EVT.EXHAUST_END);
      this.emit();
      if (this.value >= BALANCE.STRESS.MAX) this.startAwaken();
    }
  }

  /** 남은 각성/탈진 시간 비율 0~1 */
  get modeProgress(): number {
    if (this.mode === 'awaken') return this.modeTimer / (BALANCE.AWAKEN.TEMP_AWAKEN_SEC * 1000);
    if (this.mode === 'exhaust') return this.modeTimer / (BALANCE.AWAKEN.TEMP_EXHAUST_SEC * 1000);
    return 0;
  }

  get modifiers(): PlayerModifiers {
    if (this.mode === 'awaken') {
      const m = strategyConfig.awakenMode;
      return {
        speedMul: BALANCE.AWAKEN.SPEED_MUL,
        inputDelayMs: 0,
        noise: 0,
        shake: 0,
        invincible: m === 'invincible' || m === 'both',
        destroysObstacles: m === 'destroy' || m === 'both',
        face: 'awaken',
      };
    }
    if (this.mode === 'exhaust') {
      return {
        speedMul: BALANCE.AWAKEN.EXHAUST_SPEED_MUL,
        inputDelayMs: 0,
        noise: 0,
        shake: 0,
        invincible: false,
        destroysObstacles: false,
        face: 'exhaust',
      };
    }
    const st = stageFor(this.value);
    return {
      speedMul: st.speedMul,
      inputDelayMs: st.inputDelayMs,
      noise: st.noise,
      shake: st.shake,
      invincible: false,
      destroysObstacles: false,
      face: st.id,
    };
  }

  private emit(): void {
    bus.emit(EVT.STRESS_CHANGED, { value: this.value, stageId: stageFor(this.value).id, mode: this.mode });
  }
}
