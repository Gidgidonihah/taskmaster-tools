const database = require('../config/database');

class Task {
  constructor(data) {
    this.id = data.id;
    this.game_id = data.game_id;
    this.name = data.name;
    this.notes = data.notes || null;
    this.created_at = data.created_at || new Date().toISOString();
  }

  // Create a new task
  static async create(gameId, name, notes = null) {
    const sql = `
      INSERT INTO tasks (game_id, name, notes)
      VALUES (?, ?, ?)
    `;

    const result = await database.run(sql, [gameId, name, notes]);

    return new Task({
      id: result.id,
      game_id: gameId,
      name,
      notes
    });
  }

  // Find task by ID
  static async findById(id) {
    const sql = 'SELECT * FROM tasks WHERE id = ?';
    const row = await database.get(sql, [id]);
    
    if (!row) {
      return null;
    }

    return new Task(row);
  }

  // Find all tasks for a game
  static async findByGameId(gameId) {
    const sql = `
      SELECT * FROM tasks 
      WHERE game_id = ? 
      ORDER BY created_at ASC
    `;
    
    const rows = await database.all(sql, [gameId]);
    return rows.map(row => new Task(row));
  }

  // Count tasks in a game
  static async countByGameId(gameId) {
    const sql = 'SELECT COUNT(*) as count FROM tasks WHERE game_id = ?';
    const result = await database.get(sql, [gameId]);
    return result.count;
  }

  // Update task
  async update(updates) {
    const allowedFields = ['name', 'notes'];
    const updateFields = [];
    const values = [];

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        updateFields.push(`${field} = ?`);
        values.push(updates[field]);
        this[field] = updates[field];
      }
    }

    if (updateFields.length === 0) {
      return;
    }

    values.push(this.id);
    const sql = `UPDATE tasks SET ${updateFields.join(', ')} WHERE id = ?`;
    await database.run(sql, values);
  }

  // Get all scores for this task
  async getScores() {
    const sql = `
      SELECT 
        s.*,
        p.name as player_name,
        p.image_path as player_image
      FROM scores s
      JOIN players p ON s.player_id = p.id
      WHERE s.task_id = ?
      ORDER BY (s.score + COALESCE(s.bonus_points, 0)) DESC
    `;
    
    return database.all(sql, [this.id]);
  }

  // Get task statistics
  async getStatistics() {
    const sql = `
      SELECT 
        COUNT(s.id) as scores_entered,
        AVG(s.score + COALESCE(s.bonus_points, 0)) as average_score,
        MAX(s.score + COALESCE(s.bonus_points, 0)) as highest_score,
        MIN(s.score + COALESCE(s.bonus_points, 0)) as lowest_score,
        SUM(s.bonus_points) as total_bonus_points
      FROM scores s
      WHERE s.task_id = ?
    `;
    
    const stats = await database.get(sql, [this.id]);
    
    // Get winner(s)
    const winnerSql = `
      SELECT 
        p.id,
        p.name,
        (s.score + COALESCE(s.bonus_points, 0)) as total_score
      FROM scores s
      JOIN players p ON s.player_id = p.id
      WHERE s.task_id = ?
      ORDER BY total_score DESC
      LIMIT 1
    `;
    
    const winner = await database.get(winnerSql, [this.id]);
    
    return {
      scoresEntered: stats.scores_entered || 0,
      averageScore: Math.round(stats.average_score || 0),
      highestScore: stats.highest_score || 0,
      lowestScore: stats.lowest_score || 0,
      totalBonusPoints: stats.total_bonus_points || 0,
      winner: winner || null
    };
  }

  // Delete task (cascade deletes scores)
  async delete() {
    const sql = 'DELETE FROM tasks WHERE id = ?';
    await database.run(sql, [this.id]);
  }

  // Check if task can be deleted (not if game has ended)
  async canDelete() {
    const sql = `
      SELECT g.ended_at 
      FROM games g 
      WHERE g.id = ? AND g.ended_at IS NULL
    `;
    
    const result = await database.get(sql, [this.game_id]);
    return result !== undefined;
  }

  // Submit scores for multiple players at once
  async submitScores(playerScores) {
    const results = [];
    
    await database.transaction(async () => {
      for (const playerScore of playerScores) {
        const { playerId, score, bonus = 0 } = playerScore;
        
        // Insert or update score
        const sql = `
          INSERT INTO scores (task_id, player_id, score, bonus_points)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(task_id, player_id) 
          DO UPDATE SET 
            score = excluded.score,
            bonus_points = excluded.bonus_points,
            updated_at = CURRENT_TIMESTAMP
        `;
        
        await database.run(sql, [this.id, playerId, score, bonus]);
        results.push({ playerId, score, bonus });
      }
    });
    
    return results;
  }

  // Get task with all related data
  async getFullData() {
    const scores = await this.getScores();
    const stats = await this.getStatistics();
    
    return {
      id: this.id,
      game_id: this.game_id,
      name: this.name,
      notes: this.notes,
      created_at: this.created_at,
      scores,
      statistics: stats
    };
  }

  // Convert to JSON representation
  toJSON() {
    return {
      id: this.id,
      game_id: this.game_id,
      name: this.name,
      notes: this.notes,
      created_at: this.created_at
    };
  }
}

module.exports = Task;
