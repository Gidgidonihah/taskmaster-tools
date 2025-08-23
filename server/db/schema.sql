-- TM-Tools Database Schema
-- SQLite3 Database

-- Enable foreign key constraints
PRAGMA foreign_keys = ON;

-- Games table
CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,  -- UUID
    name TEXT NOT NULL,
    password_hash TEXT,
    device_token TEXT NOT NULL,
    theme TEXT DEFAULT 'light' CHECK(theme IN ('light', 'dark')),
    sound_enabled INTEGER DEFAULT 1 CHECK(sound_enabled IN (0, 1)),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    winner_id INTEGER,
    FOREIGN KEY (winner_id) REFERENCES players(id) ON DELETE SET NULL
);

-- Create index for game lookups
CREATE INDEX IF NOT EXISTS idx_games_created_at ON games(created_at);
CREATE INDEX IF NOT EXISTS idx_games_device_token ON games(device_token);

-- Players table
CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    name TEXT NOT NULL,
    image_path TEXT,
    total_score INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- Create indexes for player lookups
CREATE INDEX IF NOT EXISTS idx_players_game_id ON players(game_id);
CREATE INDEX IF NOT EXISTS idx_players_total_score ON players(total_score);

-- Tasks table
CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    name TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- Create index for task lookups
CREATE INDEX IF NOT EXISTS idx_tasks_game_id ON tasks(game_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);

-- Scores table
CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    score INTEGER NOT NULL DEFAULT 0,
    bonus_points INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE(task_id, player_id)
);

-- Create indexes for score lookups
CREATE INDEX IF NOT EXISTS idx_scores_task_id ON scores(task_id);
CREATE INDEX IF NOT EXISTS idx_scores_player_id ON scores(player_id);

-- Game actions table (for undo functionality)
CREATE TABLE IF NOT EXISTS game_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    action_type TEXT NOT NULL CHECK(action_type IN ('add_player', 'remove_player', 'add_task', 'update_scores', 'update_task', 'add_bonus')),
    action_data TEXT NOT NULL,  -- JSON string
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- Create index for action lookups
CREATE INDEX IF NOT EXISTS idx_game_actions_game_id ON game_actions(game_id);
CREATE INDEX IF NOT EXISTS idx_game_actions_created_at ON game_actions(created_at);

-- Create a view for current game standings
CREATE VIEW IF NOT EXISTS game_standings AS
SELECT 
    p.id as player_id,
    p.game_id,
    p.name as player_name,
    p.image_path,
    p.total_score,
    COUNT(DISTINCT s.task_id) as tasks_completed,
    RANK() OVER (PARTITION BY p.game_id ORDER BY p.total_score DESC) as position
FROM players p
LEFT JOIN scores s ON p.id = s.player_id
GROUP BY p.id, p.game_id, p.name, p.image_path, p.total_score;

-- Create a view for task summaries
CREATE VIEW IF NOT EXISTS task_summaries AS
SELECT 
    t.id as task_id,
    t.game_id,
    t.name as task_name,
    t.notes,
    COUNT(s.id) as scores_entered,
    AVG(s.score + COALESCE(s.bonus_points, 0)) as average_score,
    MAX(s.score + COALESCE(s.bonus_points, 0)) as highest_score,
    MIN(s.score + COALESCE(s.bonus_points, 0)) as lowest_score
FROM tasks t
LEFT JOIN scores s ON t.id = s.task_id
GROUP BY t.id, t.game_id, t.name, t.notes;

-- Trigger to update player total_score when scores change
CREATE TRIGGER IF NOT EXISTS update_player_total_score_insert
AFTER INSERT ON scores
BEGIN
    UPDATE players 
    SET total_score = (
        SELECT COALESCE(SUM(score + COALESCE(bonus_points, 0)), 0)
        FROM scores 
        WHERE player_id = NEW.player_id
    )
    WHERE id = NEW.player_id;
END;

CREATE TRIGGER IF NOT EXISTS update_player_total_score_update
AFTER UPDATE ON scores
BEGIN
    UPDATE players 
    SET total_score = (
        SELECT COALESCE(SUM(score + COALESCE(bonus_points, 0)), 0)
        FROM scores 
        WHERE player_id = NEW.player_id
    )
    WHERE id = NEW.player_id;
END;

CREATE TRIGGER IF NOT EXISTS update_player_total_score_delete
AFTER DELETE ON scores
BEGIN
    UPDATE players 
    SET total_score = (
        SELECT COALESCE(SUM(score + COALESCE(bonus_points, 0)), 0)
        FROM scores 
        WHERE player_id = OLD.player_id
    )
    WHERE id = OLD.player_id;
END;

-- Trigger to update scores.updated_at on update
CREATE TRIGGER IF NOT EXISTS update_scores_updated_at
AFTER UPDATE ON scores
BEGIN
    UPDATE scores SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;
