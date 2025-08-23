const database = require('../config/database');
const path = require('path');
const fs = require('fs').promises;

class Player {
  constructor(data) {
    this.id = data.id;
    this.game_id = data.game_id;
    this.name = data.name;
    this.image_path = data.image_path || null;
    this.total_score = data.total_score || 0;
    this.created_at = data.created_at || new Date().toISOString();
  }

  // Create a new player
  static async create(gameId, name, imagePath = null) {
    const sql = `
      INSERT INTO players (game_id, name, image_path, total_score)
      VALUES (?, ?, ?, 0)
    `;

    const result = await database.run(sql, [gameId, name, imagePath]);

    return new Player({
      id: result.id,
      game_id: gameId,
      name,
      image_path: imagePath,
      total_score: 0
    });
  }

  // Find player by ID
  static async findById(id) {
    const sql = 'SELECT * FROM players WHERE id = ?';
    const row = await database.get(sql, [id]);
    
    if (!row) {
      return null;
    }

    return new Player(row);
  }

  // Find all players for a game
  static async findByGameId(gameId) {
    const sql = `
      SELECT 
        p.*,
        COALESCE(SUM(s.score + COALESCE(s.bonus_points, 0)), 0) as calculated_total
      FROM players p
      LEFT JOIN scores s ON p.id = s.player_id
      WHERE p.game_id = ?
      GROUP BY p.id, p.game_id, p.name, p.image_path, p.total_score, p.created_at
      ORDER BY calculated_total DESC, p.name ASC
    `;
    
    const rows = await database.all(sql, [gameId]);
    return rows.map(row => new Player(row));
  }

  // Count players in a game
  static async countByGameId(gameId) {
    const sql = 'SELECT COUNT(*) as count FROM players WHERE game_id = ?';
    const result = await database.get(sql, [gameId]);
    return result.count;
  }

  // Update player
  async update(updates) {
    const allowedFields = ['name', 'image_path'];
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
    const sql = `UPDATE players SET ${updateFields.join(', ')} WHERE id = ?`;
    await database.run(sql, values);
  }

  // Get all scores for this player
  async getScores() {
    const sql = `
      SELECT s.*, t.name as task_name, t.notes as task_notes
      FROM scores s
      JOIN tasks t ON s.task_id = t.id
      WHERE s.player_id = ?
      ORDER BY t.created_at ASC
    `;
    
    return database.all(sql, [this.id]);
  }

  // Get player statistics
  async getStatistics() {
    const stats = {};

    // Calculate total score dynamically
    const totalSql = `
      SELECT COALESCE(SUM(score + COALESCE(bonus_points, 0)), 0) as total
      FROM scores
      WHERE player_id = ?
    `;
    const totalResult = await database.get(totalSql, [this.id]);
    stats.totalScore = totalResult.total;

    // Get task count and average score
    const scoreSql = `
      SELECT 
        COUNT(*) as task_count,
        AVG(score + COALESCE(bonus_points, 0)) as avg_score,
        MAX(score + COALESCE(bonus_points, 0)) as best_score,
        MIN(score + COALESCE(bonus_points, 0)) as worst_score
      FROM scores
      WHERE player_id = ?
    `;
    
    const scoreStats = await database.get(scoreSql, [this.id]);
    stats.taskCount = scoreStats.task_count;
    stats.averageScore = Math.round(scoreStats.avg_score || 0);
    stats.bestScore = scoreStats.best_score || 0;
    stats.worstScore = scoreStats.worst_score || 0;

    // Get position in game
    const positionSql = `
      SELECT position FROM game_standings
      WHERE player_id = ? AND game_id = ?
    `;
    
    const position = await database.get(positionSql, [this.id, this.game_id]);
    stats.position = position?.position || 0;

    return stats;
  }

  // Delete player (cascade deletes scores)
  async delete() {
    // Delete image file if it exists
    if (this.image_path) {
      const imagePath = path.join(process.cwd(), this.image_path);
      try {
        await fs.unlink(imagePath);
      } catch (error) {
        console.error('Error deleting player image:', error);
      }
    }

    const sql = 'DELETE FROM players WHERE id = ?';
    await database.run(sql, [this.id]);
  }

  // Check if player can be deleted (not if game has ended)
  async canDelete() {
    const sql = `
      SELECT g.ended_at 
      FROM games g 
      WHERE g.id = ? AND g.ended_at IS NULL
    `;
    
    const result = await database.get(sql, [this.game_id]);
    return result !== undefined;
  }

  // Calculate total score dynamically (no longer stored in database)
  async calculateTotalScore() {
    const sql = `
      SELECT COALESCE(SUM(score + COALESCE(bonus_points, 0)), 0) as total
      FROM scores
      WHERE player_id = ?
    `;
    
    const result = await database.get(sql, [this.id]);
    return result.total;
  }
  
  // Deprecated: kept for backwards compatibility
  async recalculateScore() {
    return this.calculateTotalScore();
  }

  // Convert to JSON representation
  toJSON() {
    return {
      id: this.id,
      game_id: this.game_id,
      name: this.name,
      image_path: this.image_path,
      total_score: this.total_score,
      created_at: this.created_at
    };
  }
}

module.exports = Player;
