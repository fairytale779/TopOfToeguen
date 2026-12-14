/**
 * 디버그 패널 (?debug=1) — 미결 전략 실시간 전환, 스트레스 조작, 층 워프, 미니게임 단독 테스트.
 */
import Phaser from 'phaser';
import { resetDebugStrategies, setStrategy, strategyConfig, StrategyConfig } from '../config/strategies';
import { listMinigames } from '../minigames/MinigameRegistry';
import type { GameScene } from '../scenes/GameScene';
import { INPUT_SCHEME_IDS, inputSchemeLabel } from './InputScheme';
import { SaveSystem } from './SaveSystem';

const OPTIONS: { [K in keyof StrategyConfig]: { label: string; values: StrategyConfig[K][]; note?: string } } = {
  respawn: { label: '추락', values: ['restart', 'checkpoint'] },
  floor: { label: '층 생성', values: ['random-stage', 'fixed', 'infinite'], note: '다음 판부터' },
  villainSpawn: { label: '빌런 등장', values: ['fixed', 'random'], note: '다음 판부터' },
  failPenalty: { label: '실패 페널티', values: ['stress-pass', 'stress-block'] },
  awakenMode: { label: '각성 효과', values: ['invincible', 'destroy', 'both'] },
  villainEncounter: { label: '빌런 대화', values: ['floor-enter', 'contact'] },
};

export function mountDebugPanel(game: Phaser.Game): void {
  const root = document.createElement('div');
  root.style.cssText =
    'position:fixed;top:4px;left:4px;z-index:20;background:rgba(0,0,0,.8);color:#e8ecf5;font:11px monospace;padding:6px;max-width:220px;border:1px solid #2f6fd6';
  const toggle = document.createElement('button');
  toggle.textContent = '🛠 debug';
  toggle.style.cssText = 'font:11px monospace;width:100%';
  const body = document.createElement('div');
  body.style.display = 'none';
  toggle.onclick = () => (body.style.display = body.style.display === 'none' ? 'block' : 'none');
  root.append(toggle, body);

  const gameScene = (): GameScene | null => {
    const s = game.scene.getScene('Game') as GameScene | null;
    return s && s.sys.isActive() && s.run && !s.run.ended ? s : null;
  };
  const row = (label: string, el: HTMLElement) => {
    const d = document.createElement('div');
    d.style.cssText = 'display:flex;justify-content:space-between;gap:4px;margin:3px 0;align-items:center';
    const l = document.createElement('span');
    l.textContent = label;
    d.append(l, el);
    body.append(d);
  };
  const btn = (text: string, fn: () => void) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'font:11px monospace;margin:1px';
    b.onclick = fn;
    return b;
  };

  (Object.keys(OPTIONS) as (keyof StrategyConfig)[]).forEach((key) => {
    const opt = OPTIONS[key];
    const sel = document.createElement('select');
    sel.style.font = '11px monospace';
    opt.values.forEach((v) => {
      const o = document.createElement('option');
      o.value = String(v);
      o.textContent = String(v);
      sel.append(o);
    });
    sel.value = String(strategyConfig[key]);
    sel.onchange = () => setStrategy(key, sel.value as never);
    row(opt.label + (opt.note ? `*` : ''), sel);
  });

  const scheme = document.createElement('select');
  scheme.style.font = '11px monospace';
  INPUT_SCHEME_IDS.forEach((id) => {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = inputSchemeLabel(id);
    scheme.append(o);
  });
  scheme.value = SaveSystem.settings.inputScheme;
  scheme.onchange = () => SaveSystem.setSettings({ inputScheme: scheme.value as never });
  row('조작*', scheme);

  const stressRow = document.createElement('div');
  stressRow.append(
    btn('스트레스+10', () => gameScene()?.stress.add(10)),
    btn('-10', () => gameScene()?.stress.add(-10)),
    btn('각성', () => gameScene()?.stress.forceAwaken()),
  );
  body.append(stressRow);
  const warpRow = document.createElement('div');
  warpRow.append(
    btn('층 +1', () => gameScene()?.debugWarp(1)),
    btn('층 +5', () => gameScene()?.debugWarp(5)),
    btn('결과로', () => gameScene()?.endRun('quit')),
  );
  body.append(warpRow);

  const mgRow = document.createElement('div');
  // 미니게임 단독 실행 단계 선택
  const lvSel = document.createElement('select');
  [1, 2, 3].forEach((l) => {
    const o = document.createElement('option');
    o.value = String(l);
    o.textContent = `Lv.${l}`;
    lvSel.append(o);
  });
  mgRow.append(lvSel);
  listMinigames().forEach((m) =>
    mgRow.append(
      btn(`▶${m.id}`, () => {
        if (game.scene.isActive('Minigame')) return;
        const level = Number(lvSel.value);
        game.scene.start('Minigame', { villainId: '', floor: 0, difficulty: level, level, nag: 0, minigameId: m.id, standalone: true });
      }),
    ),
  );
  body.append(mgRow);

  const foot = document.createElement('div');
  foot.style.cssText = 'color:#8a8f99;margin-top:4px';
  foot.textContent = '* 다음 판부터 적용';
  body.append(
    foot,
    btn('전략 초기화', () => {
      resetDebugStrategies();
      location.reload();
    }),
    btn('세이브 삭제', () => {
      if (confirm('로컬 기록을 모두 지울까요?')) {
        localStorage.removeItem('tg_save_v1');
        localStorage.removeItem('tg_api_queue_v1');
        location.reload();
      }
    }),
  );
  document.body.append(root);
}
