// Game state management
class GameManager {
  constructor() {
    this.state = {
      game: null,
      players: [],
      tasks: [],
      scores: {},
      actions: []
    };
    
    this.listeners = {};
  }

  // Initialize with game data
  init(gameData) {
    this.state.game = gameData.game;
    this.state.players = gameData.players || [];
    this.state.tasks = gameData.tasks || [];
    this.state.scores = gameData.scores || {};
    
    this.emit('state-changed', this.state);
  }

  // Update game state
  updateState(newState) {
    Object.assign(this.state, newState);
    this.emit('state-changed', this.state);
  }

  // Add player
  addPlayer(player) {
    this.state.players.push(player);
    this.recordAction('add_player', { player });
    this.emit('player-added', player);
    this.emit('state-changed', this.state);
  }

  // Remove player
  removePlayer(playerId) {
    const player = this.state.players.find(p => p.id === playerId);
    if (player) {
      this.state.players = this.state.players.filter(p => p.id !== playerId);
      this.recordAction('remove_player', { playerId, player });
      this.emit('player-removed', { playerId });
      this.emit('state-changed', this.state);
    }
  }

  // Add task
  addTask(task) {
    this.state.tasks.push(task);
    this.recordAction('add_task', { task });
    this.emit('task-added', task);
    this.emit('state-changed', this.state);
  }

  // Update scores
  updateScores(taskId, playerScores) {
    // Store previous scores for undo
    const previousScores = {};
    playerScores.forEach(ps => {
      const key = `${taskId}-${ps.playerId}`;
      previousScores[key] = this.state.scores[key];
      
      // Update score
      this.state.scores[key] = {
        score: ps.score,
        bonus_points: ps.bonus || 0
      };
      
      // Update player total
      const player = this.state.players.find(p => p.id === ps.playerId);
      if (player) {
        player.total_score = this.calculatePlayerTotal(ps.playerId);
      }
    });
    
    this.recordAction('update_scores', { taskId, playerScores, previousScores });
    this.emit('scores-updated', { taskId, playerScores });
    this.emit('state-changed', this.state);
  }

  // Calculate player's total score
  calculatePlayerTotal(playerId) {
    let total = 0;
    
    Object.entries(this.state.scores).forEach(([key, score]) => {
      if (key.endsWith(`-${playerId}`)) {
        total += (score.score || 0) + (score.bonus_points || 0);
      }
    });
    
    return total;
  }

  // Get current leaderboard
  getLeaderboard() {
    return [...this.state.players].sort((a, b) => b.total_score - a.total_score);
  }

  // Get task scores
  getTaskScores(taskId) {
    const scores = [];
    
    this.state.players.forEach(player => {
      const key = `${taskId}-${player.id}`;
      const score = this.state.scores[key];
      
      if (score) {
        scores.push({
          playerId: player.id,
          playerName: player.name,
          score: score.score || 0,
          bonus: score.bonus_points || 0,
          total: (score.score || 0) + (score.bonus_points || 0)
        });
      }
    });
    
    return scores.sort((a, b) => b.total - a.total);
  }

  // Get player scores
  getPlayerScores(playerId) {
    const scores = [];
    
    this.state.tasks.forEach(task => {
      const key = `${task.id}-${playerId}`;
      const score = this.state.scores[key];
      
      if (score) {
        scores.push({
          taskId: task.id,
          taskName: task.name,
          score: score.score || 0,
          bonus: score.bonus_points || 0,
          total: (score.score || 0) + (score.bonus_points || 0)
        });
      }
    });
    
    return scores;
  }

  // Record action for undo
  recordAction(type, data) {
    this.state.actions.push({
      type,
      data,
      timestamp: new Date().toISOString()
    });
    
    // Keep only last 50 actions
    if (this.state.actions.length > 50) {
      this.state.actions.shift();
    }
  }

  // Get last action
  getLastAction() {
    return this.state.actions[this.state.actions.length - 1];
  }

  // Clear all actions
  clearActions() {
    this.state.actions = [];
  }

  // Event emitter functionality
  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  off(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    }
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(callback => callback(data));
    }
  }

  // Get current state
  getState() {
    return { ...this.state };
  }

  // Reset state
  reset() {
    this.state = {
      game: null,
      players: [],
      tasks: [],
      scores: {},
      actions: []
    };
    
    this.emit('state-reset');
    this.emit('state-changed', this.state);
  }
}

// Create global instance
const gameManager = new GameManager();

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = gameManager;
}
