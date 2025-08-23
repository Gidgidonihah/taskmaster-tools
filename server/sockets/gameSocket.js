const Game = require('../models/game');
const Player = require('../models/player');
const Task = require('../models/task');
const Score = require('../models/score');
const { AppError, ValidationError } = require('../utils/errorHandler');

class GameSocket {
  constructor() {
    this.io = null;
    this.connections = new Map(); // Track active connections
    this.gameSubscriptions = new Map(); // Track game subscriptions
    this.cleanupInterval = null;
    this.metricsInterval = null;
  }

  initialize(io) {
    this.io = io;

    // Start cleanup interval to remove stale connections
    this.startCleanupInterval();
    
    // Start metrics logging in development
    if (process.env.NODE_ENV === 'development') {
      this.startMetricsInterval();
    }

    io.on('connection', (socket) => {
      console.log('New client connected:', socket.id);
      
      // Track connection
      this.connections.set(socket.id, {
        connectedAt: new Date(),
        games: new Set(),
        lastActivity: new Date()
      });

      // Set up socket middleware for error handling
      socket.use((packet, next) => {
        try {
          // Update last activity
          const connection = this.connections.get(socket.id);
          if (connection) {
            connection.lastActivity = new Date();
          }
          next();
        } catch (err) {
          next(err);
        }
      });

      // Join a game room for updates
      socket.on('join-game', async (gameId) => {
        try {
          // Validate game ID
          if (!gameId || typeof gameId !== 'string') {
            throw new ValidationError('Invalid game ID');
          }

          // Verify game exists
          const game = await Game.findById(gameId);
          if (!game) {
            socket.emit('error', { 
              message: 'Game not found',
              code: 'GAME_NOT_FOUND'
            });
            return;
          }

          // Leave any previous game rooms for this socket
          const connection = this.connections.get(socket.id);
          if (connection) {
            connection.games.forEach(oldGameId => {
              if (oldGameId !== gameId) {
                socket.leave(`game-${oldGameId}`);
                this.updateGameSubscriptions(oldGameId, -1);
              }
            });
            connection.games.clear();
            connection.games.add(gameId);
          }

          // Join the game room
          socket.join(`game-${gameId}`);
          this.updateGameSubscriptions(gameId, 1);
          
          console.log(`Socket ${socket.id} joined game ${gameId}`);

          // Send current scoreboard
          const scoreboard = await game.getScoreboard();
          socket.emit('game-joined', {
            gameId,
            scoreboard
          });

          // If game has ended, send winner info
          if (game.ended_at && game.winner_id) {
            const winner = await Player.findById(game.winner_id);
            socket.emit('game-ended', {
              winnerId: game.winner_id,
              winner: winner ? winner.toJSON() : null,
              scoreboard
            });
          }

        } catch (error) {
          console.error('Error joining game:', error);
          this.handleSocketError(socket, error, 'Failed to join game');
        }
      });

      // Leave a game room
      socket.on('leave-game', (gameId) => {
        try {
          if (!gameId || typeof gameId !== 'string') {
            throw new ValidationError('Invalid game ID');
          }

          socket.leave(`game-${gameId}`);
          this.updateGameSubscriptions(gameId, -1);
          
          // Update connection tracking
          const connection = this.connections.get(socket.id);
          if (connection) {
            connection.games.delete(gameId);
          }
          
          console.log(`Socket ${socket.id} left game ${gameId}`);
        } catch (error) {
          console.error('Error leaving game:', error);
          this.handleSocketError(socket, error, 'Failed to leave game');
        }
      });

      // Request current scores
      socket.on('request-scores', async (gameId) => {
        try {
          if (!gameId || typeof gameId !== 'string') {
            throw new ValidationError('Invalid game ID');
          }

          const game = await Game.findById(gameId);
          if (!game) {
            socket.emit('error', { 
              message: 'Game not found',
              code: 'GAME_NOT_FOUND'
            });
            return;
          }

          const scoreboard = await game.getScoreboard();
          socket.emit('scores-update', scoreboard);

        } catch (error) {
          console.error('Error fetching scores:', error);
          this.handleSocketError(socket, error, 'Failed to fetch scores');
        }
      });

      // Request task details
      socket.on('request-task-details', async (data) => {
        try {
          const { gameId, taskId } = data;
          
          if (!gameId || !taskId) {
            throw new ValidationError('Game ID and Task ID are required');
          }
          
          const task = await Task.findById(taskId);
          if (!task || task.game_id !== gameId) {
            socket.emit('error', { 
              message: 'Task not found',
              code: 'TASK_NOT_FOUND'
            });
            return;
          }

          const taskData = await task.getFullData();
          socket.emit('task-details', taskData);

        } catch (error) {
          console.error('Error fetching task details:', error);
          this.handleSocketError(socket, error, 'Failed to fetch task details');
        }
      });

      // Request player statistics
      socket.on('request-player-stats', async (playerId) => {
        try {
          if (!playerId) {
            throw new ValidationError('Player ID is required');
          }

          const player = await Player.findById(playerId);
          if (!player) {
            socket.emit('error', { 
              message: 'Player not found',
              code: 'PLAYER_NOT_FOUND'
            });
            return;
          }

          const stats = await player.getStatistics();
          const scores = await player.getScores();
          
          socket.emit('player-stats', {
            player: player.toJSON(),
            statistics: stats,
            scores
          });

        } catch (error) {
          console.error('Error fetching player stats:', error);
          this.handleSocketError(socket, error, 'Failed to fetch player stats');
        }
      });

      // Request game statistics
      socket.on('request-game-stats', async (gameId) => {
        try {
          if (!gameId || typeof gameId !== 'string') {
            throw new ValidationError('Invalid game ID');
          }

          const game = await Game.findById(gameId);
          if (!game) {
            socket.emit('error', { 
              message: 'Game not found',
              code: 'GAME_NOT_FOUND'
            });
            return;
          }

          const stats = await game.getStatistics();
          socket.emit('game-stats', stats);

        } catch (error) {
          console.error('Error fetching game stats:', error);
          this.handleSocketError(socket, error, 'Failed to fetch game stats');
        }
      });

      // Handle ping for keep-alive
      socket.on('ping', () => {
        socket.emit('pong');
      });

      // Handle disconnect
      socket.on('disconnect', (reason) => {
        console.log(`Client disconnected: ${socket.id}, reason: ${reason}`);
        
        // Clean up connection tracking
        const connection = this.connections.get(socket.id);
        if (connection) {
          // Leave all game rooms
          connection.games.forEach(gameId => {
            socket.leave(`game-${gameId}`);
            this.updateGameSubscriptions(gameId, -1);
          });
          
          // Remove connection from tracking
          this.connections.delete(socket.id);
        }
      });

      // Handle errors
      socket.on('error', (error) => {
        console.error('Socket error:', error);
        this.handleSocketError(socket, error, 'Socket error occurred');
      });
    });

    // Store io instance for use in routes
    return io;
  }

  // Handle socket errors consistently
  handleSocketError(socket, error, defaultMessage) {
    let message = defaultMessage;
    let code = 'UNKNOWN_ERROR';
    
    if (error instanceof ValidationError) {
      message = error.message;
      code = 'VALIDATION_ERROR';
    } else if (error instanceof AppError) {
      message = error.message;
      code = error.constructor.name.toUpperCase().replace('ERROR', '');
    }
    
    socket.emit('error', { 
      message, 
      code,
      timestamp: new Date().toISOString()
    });
  }

  // Update game subscription counts
  updateGameSubscriptions(gameId, delta) {
    const current = this.gameSubscriptions.get(gameId) || 0;
    const newCount = Math.max(0, current + delta);
    
    if (newCount === 0) {
      this.gameSubscriptions.delete(gameId);
    } else {
      this.gameSubscriptions.set(gameId, newCount);
    }
  }

  // Clean up stale connections
  startCleanupInterval() {
    // Clear any existing interval
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    // Run cleanup every 5 minutes
    this.cleanupInterval = setInterval(() => {
      const now = new Date();
      const staleTimeout = 10 * 60 * 1000; // 10 minutes
      
      this.connections.forEach((connection, socketId) => {
        const timeSinceActivity = now - connection.lastActivity;
        
        if (timeSinceActivity > staleTimeout) {
          console.log(`Removing stale connection: ${socketId}`);
          
          // Get socket and disconnect if exists
          const socket = this.io.sockets.sockets.get(socketId);
          if (socket) {
            socket.disconnect(true);
          }
          
          // Remove from tracking
          this.connections.delete(socketId);
        }
      });
      
      // Log cleanup stats
      console.log(`Connection cleanup: ${this.connections.size} active connections`);
    }, 5 * 60 * 1000); // 5 minutes
  }

  // Start metrics logging
  startMetricsInterval() {
    // Clear any existing interval
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
    }

    // Log metrics every minute in development
    this.metricsInterval = setInterval(() => {
      console.log('Socket metrics:', {
        activeConnections: this.connections.size,
        gameSubscriptions: this.gameSubscriptions.size,
        subscriptionDetails: Array.from(this.gameSubscriptions.entries()).map(([gameId, count]) => ({
          gameId,
          subscribers: count
        }))
      });
    }, 60 * 1000); // 1 minute
  }

  // Emit score update to all clients in a game
  emitScoreUpdate(gameId, scoreboard) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit('score-update', scoreboard);
    
    // Log emission
    const subscribers = this.gameSubscriptions.get(gameId) || 0;
    console.log(`Score update emitted to game ${gameId} (${subscribers} subscribers)`);
  }

  // Emit player added event
  emitPlayerAdded(gameId, player) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit('player-added', player);
  }

  // Emit player removed event
  emitPlayerRemoved(gameId, playerId) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit('player-removed', { playerId });
  }

  // Emit task added event
  emitTaskAdded(gameId, task) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit('task-added', task);
  }

  // Emit game ended event
  emitGameEnded(gameId, winnerId, scoreboard) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit('game-ended', {
      winnerId,
      scoreboard
    });
  }

  // Emit celebration event for task winner
  emitTaskWinner(gameId, taskId, winnerId) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit('task-winner', {
      taskId,
      winnerId
    });
  }

  // Get connected clients count for a game
  getGameClientCount(gameId) {
    return this.gameSubscriptions.get(gameId) || 0;
  }

  // Get all active games with subscribers
  getActiveGames() {
    return Array.from(this.gameSubscriptions.entries()).map(([gameId, count]) => ({
      gameId,
      subscribers: count
    }));
  }

  // Broadcast message to all clients in a game
  broadcastToGame(gameId, event, data) {
    if (!this.io) return;
    
    this.io.to(`game-${gameId}`).emit(event, data);
  }

  // Clean up all resources
  shutdown() {
    console.log('Shutting down game socket...');
    
    // Clear intervals
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }
    
    // Disconnect all sockets
    if (this.io) {
      this.io.sockets.sockets.forEach(socket => {
        socket.disconnect(true);
      });
    }
    
    // Clear tracking maps
    this.connections.clear();
    this.gameSubscriptions.clear();
    
    console.log('Game socket shutdown complete');
  }
}

// Create singleton instance
const gameSocket = new GameSocket();

// Handle process termination
process.on('SIGTERM', () => {
  gameSocket.shutdown();
});

process.on('SIGINT', () => {
  gameSocket.shutdown();
});

module.exports = gameSocket;
