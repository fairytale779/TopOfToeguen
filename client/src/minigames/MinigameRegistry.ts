/**
 * 미니게임 레지스트리 — 여기에 등록만 하면 villains.json 의 minigame id 로 호출된다.
 */
import type { MinigameEntry } from './types';
import { tapSpam } from './tap-spam/TapSpam';
import { mathQuiz } from './math/MathQuiz';
import { docSort } from './doc-sort/DocSort';
import { drawCopy } from './draw/DrawCopy';
import { memoryOrder } from './memory/MemoryOrder';

const entries = new Map<string, MinigameEntry>();

export function registerMinigame(e: MinigameEntry): void {
  entries.set(e.id, e);
}

export function getMinigame(id: string): MinigameEntry | undefined {
  return entries.get(id);
}

export function listMinigames(): MinigameEntry[] {
  return [...entries.values()];
}

registerMinigame(tapSpam);
registerMinigame(mathQuiz);
registerMinigame(docSort);
registerMinigame(drawCopy);
registerMinigame(memoryOrder);
