const database = require('../config/database');

class Score {
  constructor(data) {
    this.id = data.id;
    this.task_id = data.task_id;
    this.player_id = data.player_id;
    this.score = data.score || 0;
    this.bonus_points = data.bonus_points || 0;
    this.created_at = data.created_at || new Date().toISOString();
    this.updated_at = data.updated_at || new Date().toISOString();
  }

  // Create or update a score
  static async upsert(taskId, playerId, score, bonusPoints = 0) {
    const sql = `
      INSERT INTO scores (task_id, player_id, score, bonus_points)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(task_id, player_id) 
      DO UPDATE SET 
        score = excluded.score,
        bonus_points = excluded.bonus_points,
        updated_at = CURRENT_TIMESTAMP
    `;

    await database.run(sql, [taskId, playerId, score, bonusPoints]);

    return Score.findByTaskAndPlayer(taskId, playerId);
  }

  // Find score by ID
  static async findById(id) {
    const sql = 'SELECT * FROM scores WHERE id = ?';
    const row = await database.get(sql, [id]);
    
    if (!row) {
      return null;
    }

    return new Score(row);
  }

  // Find score by task and player
  static async findByTaskAndPlayer(taskId, playerId) {
    const sql = 'SELECT * FROM scores WHERE task_id = ? AND player_id = ?';
    const row = await database.get(sql, [taskId, playerId]);
    
    if (!row) {
      return null;
    }

    return new Score(row);
  }

  // Find all scores for a task
  static async findByTaskId(taskId) {
    const sql = `
      SELECT s.*, p.name as player_name
      FROM scores s
      JOIN players p ON s.player_id = p.id
      WHERE s.task_id = ?
      ORDER BY (s.score + COALESCE(s.bonus_points, 0)) DESC
    `;
    
    const rows = await database.all(sql, [taskId]);
    return rows.map(row => new Score(row));
  }

  // Find all scores for a player
  static async findByPlayerId(playerId) {
    const sql = `
      SELECT s.*, t.name as task_name
      FROM scores s
      JOIN tasks t ON s.task_id = t.id
      WHERE s.player_id = ?
      ORDER BY t.created_at ASC
    `;
    
    const rows = await database.all(sql, [playerId]);
    return rows.map(row => new Score(row));
  }

  // Find all scores for a game
  static async findByGameId(gameId) {
    const sql = `
      SELECT 
        s.*,
        t.name as task_name,
        p.name as player_name
      FROM scores s
      JOIN tasks t ON s.task_id = t.id
      JOIN players p ON s.player_id = p.id
      WHERE t.game_id = ?
    `;
    
    const rows = await database.all(sql, [gameId]);
    return rows.map(row => new Score(row));
  }

  // Update score
  async update(score, bonusPoints = null) {
    const updates = [];
    const values = [];

    if (score !== undefined) {
      updates.push('score = ?');
      values.push(score);
      this.score = score;
    }

    if (bonusPoints !== null) {
      updates.push('bonus_points = ?');
      values.push(bonusPoints);
      this.bonus_points = bonusPoints;
    }

    if (updates.length === 0) {
      return;
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(this.id);

    const sql = `UPDATE scores SET ${updates.join(', ')} WHERE id = ?`;
    await database.run(sql, values);
    
    this.updated_at = new Date().toISOString();
  }

  // Delete score
  async delete() {
    const sql = 'DELETE FROM scores WHERE id = ?';
    await database.run(sql, [this.id]);
  }

  // Get total points (score + bonus)
  getTotalPoints() {
    return this.score + (this.bonus_points || 0);
  }

  // Batch update scores for a task
  static async batchUpdate(taskId, playerScores) {
    const results = [];
    
    await database.transaction(async () => {
      for (const ps of playerScores) {
        const score = await Score.upsert(
          taskId,
          ps.playerId,
          ps.score,
          ps.bonus || 0
        );
        results.push(score);
      }
    });
    
    return results;
  }

  // Get leaderboard for a specific task
  static async getTaskLeaderboard(taskId) {
    const sql = `
      SELECT 
        p.id as player_id,
        p.name as player_name,
        p.image_path,
        s.score,
        s.bonus_points,
        (s.score + COALESCE(s.bonus_points, 0)) as total_points,
        RANK() OVER (ORDER BY (s.score + COALESCE(s.bonus_points, 0)) DESC) as rank
      FROM scores s
      JOIN players p ON s.player_id = p.id
      WHERE s.task_id = ?
      ORDER BY total_points DESC, p.name ASC
    `;
    
    return database.all(sql, [taskId]);
  }

  // Get game leaderboard
  static async getGameLeaderboard(gameId) {
    const sql = `
      SELECT 
        p.id as player_id,
        p.name as player_name,
        p.image_path,
        COALESCE(SUM(s.score + COALESCE(s.bonus_points, 0)), 0) as total_score,
        COUNT(DISTINCT s.task_id) as tasks_completed,
        RANK() OVER (ORDER BY COALESCE(SUM(s.score + COALESCE(s.bonus_points, 0)), 0) DESC) as rank
      FROM players p
      LEFT JOIN scores s ON p.id = s.player_id
      LEFT JOIN tasks t ON s.task_id = t.id
      WHERE p.game_id = ?
      GROUP BY p.id, p.name, p.image_path
      ORDER BY total_score DESC, p.name ASC
    `;
    
    return database.all(sql, [gameId]);
  }

  // Convert to JSON representation
  toJSON() {
    return {
      id: this.id,
      task_id: this.task_id,
      player_id: this.player_id,
      score: this.score,
      bonus_points: this.bonus_points,
      total_points: this.getTotalPoints(),
      created_at: this.created_at,
      updated_at: this.updated_at
    };
  }
}

module.exports = Score;
