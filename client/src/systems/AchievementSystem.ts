/**
 * 업적·칭호 — EventBus 이벤트 기반 조건 체크. 새 업적 = data/achievements.json 에 한 줄 추가.
 * 조건: on(이벤트) 발생 시, stat 값이 gte/lte 를 만족하면 해금. stat 없으면 이벤트만으로 해금.
 * gte/lte 가 문자열이면 BALANCE.ACHIEVEMENT 의 키로 해석 (예: TEMP_PROMOTION_FLOOR).
 */
import { BALANCE } from '../config/balance';
import { ACHIEVEMENTS, AchievementDef } from '../data/registry';
import { bus, EVT } from './EventBus';
import { SaveSystem } from './SaveSystem';

export type StatGetter = () => Record<string, number>;

function resolve(v: number | string | undefined): number | undefined {
  if (v === undefined) return undefined;
  if (typeof v === 'number') return v;
  return (BALANCE.ACHIEVEMENT as Record<string, number>)[v];
}

export class AchievementSystem {
  private handlers: { evt: string; fn: () => void }[] = [];
  readonly unlockedThisRun: string[] = [];

  constructor(private readonly stats: StatGetter) {
    const events = [...new Set(ACHIEVEMENTS.map((a) => a.on))];
    for (const evt of events) {
      const fn = () => this.check(evt);
      bus.on(evt, fn);
      this.handlers.push({ evt, fn });
    }
  }

  private check(evt: string): void {
    const s = this.stats();
    for (const a of ACHIEVEMENTS) {
      if (a.on !== evt || SaveSystem.hasAchievement(a.id)) continue;
      if (!this.meets(a, s)) continue;
      if (SaveSystem.unlockAchievement(a.id)) {
        this.unlockedThisRun.push(a.id);
        bus.emit(EVT.ACHIEVEMENT_UNLOCKED, a);
      }
    }
  }

  private meets(a: AchievementDef, s: Record<string, number>): boolean {
    if (!a.stat) return true;
    const v = s[a.stat];
    if (v === undefined) return false;
    const gte = resolve(a.gte);
    const lte = resolve(a.lte);
    if (gte !== undefined && !(v >= gte)) return false;
    if (lte !== undefined && !(v <= lte)) return false;
    return true;
  }

  destroy(): void {
    this.handlers.forEach(({ evt, fn }) => bus.off(evt, fn));
    this.handlers = [];
  }
}
