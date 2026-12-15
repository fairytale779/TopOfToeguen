-- 점수 랭킹 (2026-12-15): 판마다 서버가 계산한 점수 저장
ALTER TABLE runs ADD COLUMN score INTEGER NOT NULL DEFAULT 0;
-- 기존 기록도 같은 공식(TEMP_SCORE)으로 채움
UPDATE runs SET score = max_floor * 100 + minigame_wins * 50
  + CASE WHEN clear_time_ms IS NOT NULL THEN 2000 + MAX(0, 600 - clear_time_ms / 1000) * 5 ELSE 0 END;
CREATE INDEX IF NOT EXISTS idx_runs_score ON runs(player_id, score);
