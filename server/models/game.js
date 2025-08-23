const database = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

class Game {
  constructor(data) {
    this.id = data.id || uuidv4();
    this.name = data.name;
    this.password_hash = data.password_hash;
    this.device_token = data.device_token;
    this.theme = data.theme || 'light';
    this.sound_enabled = data.sound_enabled !== undefined ? data.sound_enabled : true;
    this.created_at = data.created_at || new Date().toISOString();
    this.ended_at = data.ended_at || null;
    this.winner_id = data.winner_id || null;
  }

  // Create a new game
  static async create(name, password = null, deviceToken = null) {
    const gameId = uuidv4();
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    const token = deviceToken || uuidv4();

    const sql = `
      INSERT INTO games (id, name, password_hash, device_token)
      VALUES (?, ?, ?, ?)
    `;

    await database.run(sql, [gameId, name, passwordHash, token]);

    return new Game({
      id: gameId,
      name,
      password_hash: passwordHash,
      device_token: token
    });
  }

  // Find game by ID
  static async findById(id) {
    const sql = 'SELECT * FROM games WHERE id = ?';
    const row = await database.get(sql, [id]);

    if (!row) {
      return null;
    }

    return new Game(row);
  }

  // Find games by device token
  static async findByDeviceToken(token) {
    const sql = `
      SELECT * FROM games
      WHERE device_token = ?
      AND ended_at IS NULL
      ORDER BY created_at DESC
    `;

    const rows = await database.all(sql, [token]);
    return rows.map(row => new Game(row));
  }

  // Verify game password
  async verifyPassword(password) {
    if (!this.password_hash) {
      return true; // No password set
    }
    return bcrypt.compare(password, this.password_hash);
  }

  // Verify device token
  verifyDeviceToken(token) {
    return this.device_token === token;
  }

  // Update game settings
  async updateSettings(settings) {
    const allowedFields = ['name', 'theme', 'sound_enabled'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
      if (settings[field] !== undefined) {
        updates.push(`${field} = ?`);
        values.push(settings[field]);
        this[field] = settings[field];
      }
    }

    if (updates.length === 0) {
      return;
    }

    values.push(this.id);
    const sql = `UPDATE games SET ${updates.join(', ')} WHERE id = ?`;
    await database.run(sql, values);
  }

  // Get all players for this game
  async getPlayers() {
    const sql = `
      SELECT * FROM players
      WHERE game_id = ?
      ORDER BY total_score DESC, name ASC
    `;

    return database.all(sql, [this.id]);
  }

  // Get all tasks for this game
  async getTasks() {
    const sql = `
      SELECT * FROM tasks
      WHERE game_id = ?
      ORDER BY created_at ASC
    `;

    return database.all(sql, [this.id]);
  }

  // Get complete scoreboard data
  async getScoreboard() {
    const players = await this.getPlayers();
    const tasks = await this.getTasks();

    // Get all scores for this game
    const scoresSql = `
      SELECT s.*, t.id as task_id, p.id as player_id
      FROM scores s
      JOIN tasks t ON s.task_id = t.id
      JOIN players p ON s.player_id = p.id
      WHERE t.game_id = ?
    `;

    const scores = await database.all(scoresSql, [this.id]);

    // Organize scores by task and player
    const scoreMap = {};
    const playerTotals = {};
    
    // Initialize player totals
    players.forEach(player => {
      playerTotals[player.id] = 0;
    });
    
    // Process scores and calculate totals
    scores.forEach(score => {
      const key = `${score.task_id}-${score.player_id}`;
      scoreMap[key] = {
        score: score.score,
        bonus_points: score.bonus_points || 0
      };
      
      // Add to player's total
      const totalPoints = score.score + (score.bonus_points || 0);
      playerTotals[score.player_id] = (playerTotals[score.player_id] || 0) + totalPoints;
    });
    
    // Update player objects with calculated totals
    const playersWithTotals = players.map(player => ({
      ...player,
      total_score: playerTotals[player.id] || 0
    }));
    
    // Sort players by total score
    playersWithTotals.sort((a, b) => {
      if (b.total_score !== a.total_score) {
        return b.total_score - a.total_score;
      }
      return a.name.localeCompare(b.name);
    });

    return {
      game: {
        id: this.id,
        name: this.name,
        theme: this.theme,
        sound_enabled: this.sound_enabled,
        created_at: this.created_at,
        ended_at: this.ended_at,
        winner_id: this.winner_id
      },
      players: playersWithTotals,
      tasks,
      scores: scoreMap
    };
  }

  // End the game
  async end() {
    // Find the winner (highest scoring player) by calculating totals
    const winnerSql = `
      SELECT 
        p.id,
        p.name,
        COALESCE(SUM(s.score + COALESCE(s.bonus_points, 0)), 0) as total_score
      FROM players p
      LEFT JOIN scores s ON p.id = s.player_id
      LEFT JOIN tasks t ON s.task_id = t.id AND t.game_id = ?
      WHERE p.game_id = ?
      GROUP BY p.id, p.name
      ORDER BY total_score DESC, p.name ASC
      LIMIT 1
    `;

    const winner = await database.get(winnerSql, [this.id, this.id]);

    if (winner && winner.total_score > 0) {
      this.winner_id = winner.id;
    }

    this.ended_at = new Date().toISOString();

    const sql = `
      UPDATE games
      SET ended_at = ?, winner_id = ?
      WHERE id = ?
    `;

    await database.run(sql, [this.ended_at, this.winner_id, this.id]);

    return this.winner_id;
  }

  // Delete the game (cascade deletes all related data)
  async delete() {
    const sql = 'DELETE FROM games WHERE id = ?';
    await database.run(sql, [this.id]);
  }

  // Get game statistics
  async getStatistics() {
    const stats = {};

    // Get player count
    const playerCountSql = 'SELECT COUNT(*) as count FROM players WHERE game_id = ?';
    const playerCount = await database.get(playerCountSql, [this.id]);
    stats.playerCount = playerCount.count;

    // Get task count
    const taskCountSql = 'SELECT COUNT(*) as count FROM tasks WHERE game_id = ?';
    const taskCount = await database.get(taskCountSql, [this.id]);
    stats.taskCount = taskCount.count;

    // Get average score
    const avgScoreSql = `
      SELECT AVG(total) as average
      FROM (
        SELECT 
          p.id,
          COALESCE(SUM(s.score + COALESCE(s.bonus_points, 0)), 0) as total
        FROM players p
        LEFT JOIN scores s ON p.id = s.player_id
        WHERE p.game_id = ?
        GROUP BY p.id
      )
    `;
    const avgScore = await database.get(avgScoreSql, [this.id]);
    stats.averageScore = Math.round(avgScore.average || 0);

    // Get highest scoring task
    const highestTaskSql = `
      SELECT t.name, MAX(s.score + COALESCE(s.bonus_points, 0)) as max_score
      FROM tasks t
      JOIN scores s ON t.id = s.task_id
      WHERE t.game_id = ?
      GROUP BY t.id
      ORDER BY max_score DESC
      LIMIT 1
    `;
    const highestTask = await database.get(highestTaskSql, [this.id]);
    stats.highestScoringTask = highestTask;

    return stats;
  }

  // Export game data
  async export() {
    const scoreboard = await this.getScoreboard();
    const stats = await this.getStatistics();

    return {
      ...scoreboard,
      statistics: stats,
      exported_at: new Date().toISOString()
    };
  }
}

module.exports = Game;
