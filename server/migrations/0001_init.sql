-- 기획안 §8-4 초안 + 플레이 시간 측정 로그(duration_ms, §11 '한 판 적정 플레이 시간')
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,          -- UUID
  nickname TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL REFERENCES players(id),
  max_floor INTEGER NOT NULL,
  clear_time_ms INTEGER,        -- 미클리어 시 NULL
  minigame_wins INTEGER NOT NULL,
  falls INTEGER NOT NULL,
  duration_ms INTEGER,          -- 한 판 플레이 시간 (측정용)
  played_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_player ON runs(player_id);

CREATE TABLE IF NOT EXISTS achievements (
  player_id TEXT NOT NULL REFERENCES players(id),
  achievement_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, achievement_id)
);
