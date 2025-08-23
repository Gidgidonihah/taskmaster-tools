const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const Game = require('../models/game');
const Player = require('../models/player');
const Task = require('../models/task');
const Score = require('../models/score');
const database = require('../config/database');
const auth = require('../middleware/auth');
const { processImage } = require('../utils/imageProcessor');

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(process.cwd(), 'uploads', 'players'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_IMAGE_SIZE) || 5242880 // 5MB default
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Create a new game
router.post('/', async (req, res, next) => {
  try {
    const { name, password } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Game name is required' });
    }

    const deviceToken = req.body.deviceToken || uuidv4();
    const game = await Game.create(name, password, deviceToken);
    
    res.status(201).json({
      id: game.id,
      name: game.name,
      deviceToken: deviceToken,
      url: `/scoreboard/${game.id}`
    });
  } catch (error) {
    next(error);
  }
});

// Get game details
router.get('/:gameId', async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    const scoreboard = await game.getScoreboard();
    res.json(scoreboard);
  } catch (error) {
    next(error);
  }
});

// Authenticate for game management
router.post('/:gameId/auth', async (req, res, next) => {
  try {
    const { password, deviceToken } = req.body;
    const game = await Game.findById(req.params.gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    // Check device token first
    if (deviceToken && game.verifyDeviceToken(deviceToken)) {
      return res.json({ authenticated: true, isCreator: true });
    }

    // Check password if provided
    if (password && await game.verifyPassword(password)) {
      return res.json({ authenticated: true, isCreator: false });
    }

    res.status(401).json({ error: 'Authentication failed' });
  } catch (error) {
    next(error);
  }
});

// Update game settings (requires auth)
router.patch('/:gameId', auth, async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    await game.updateSettings(req.body);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Add a player
router.post('/:gameId/players', auth, upload.single('image'), async (req, res, next) => {
  try {
    const { name } = req.body;
    const gameId = req.params.gameId;
    
    if (!name) {
      return res.status(400).json({ error: 'Player name is required' });
    }

    // Check player limit
    const playerCount = await Player.countByGameId(gameId);
    const maxPlayers = parseInt(process.env.MAX_PLAYERS) || 12;
    
    if (playerCount >= maxPlayers) {
      return res.status(400).json({ 
        error: `Maximum number of players (${maxPlayers}) reached` 
      });
    }

    // Process image if uploaded
    let imagePath = null;
    if (req.file) {
      imagePath = await processImage(req.file.path);
      imagePath = `/uploads/players/${path.basename(imagePath)}`;
    }

    const player = await Player.create(gameId, name, imagePath);
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`game-${gameId}`).emit('player-added', player.toJSON());
    }
    
    res.status(201).json(player);
  } catch (error) {
    next(error);
  }
});

// Remove a player
router.delete('/:gameId/players/:playerId', auth, async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.playerId);
    
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    if (player.game_id !== req.params.gameId) {
      return res.status(403).json({ error: 'Player does not belong to this game' });
    }

    if (!await player.canDelete()) {
      return res.status(400).json({ error: 'Cannot delete player from ended game' });
    }

    await player.delete();
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`game-${req.params.gameId}`).emit('player-removed', { 
        playerId: req.params.playerId 
      });
    }
    
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Create a task and submit scores
router.post('/:gameId/tasks', auth, async (req, res, next) => {
  try {
    const { taskName, notes, scores } = req.body;
    const gameId = req.params.gameId;
    
    if (!taskName) {
      return res.status(400).json({ error: 'Task name is required' });
    }

    if (!scores || !Array.isArray(scores)) {
      return res.status(400).json({ error: 'Scores array is required' });
    }

    // Check task limit
    const taskCount = await Task.countByGameId(gameId);
    const maxTasks = parseInt(process.env.MAX_TASKS) || 30;
    
    if (taskCount >= maxTasks) {
      return res.status(400).json({ 
        error: `Maximum number of tasks (${maxTasks}) reached` 
      });
    }

    // Create task
    const task = await Task.create(gameId, taskName, notes);
    
    // Submit scores
    await task.submitScores(scores);
    
    // Get updated scoreboard
    const game = await Game.findById(gameId);
    const scoreboard = await game.getScoreboard();
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`game-${gameId}`).emit('score-update', scoreboard);
    }
    
    res.status(201).json({
      task: task.toJSON(),
      scoreboard
    });
  } catch (error) {
    next(error);
  }
});

// Update task scores
router.put('/:gameId/tasks/:taskId/scores', auth, async (req, res, next) => {
  try {
    const { scores } = req.body;
    const gameId = req.params.gameId;
    const taskId = req.params.taskId;
    
    if (!scores || !Array.isArray(scores)) {
      return res.status(400).json({ error: 'Scores array is required' });
    }

    const task = await Task.findById(taskId);
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.game_id !== gameId) {
      return res.status(403).json({ error: 'Task does not belong to this game' });
    }

    // Update scores
    await Score.batchUpdate(taskId, scores);
    
    // Get updated scoreboard
    const game = await Game.findById(gameId);
    const scoreboard = await game.getScoreboard();
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`game-${gameId}`).emit('score-update', scoreboard);
    }
    
    res.json({ 
      success: true,
      scoreboard 
    });
  } catch (error) {
    next(error);
  }
});

// End game
router.post('/:gameId/end', auth, async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    if (game.ended_at) {
      return res.status(400).json({ error: 'Game has already ended' });
    }

    const winnerId = await game.end();
    
    // Get final scoreboard
    const scoreboard = await game.getScoreboard();
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`game-${req.params.gameId}`).emit('game-ended', {
        winnerId,
        scoreboard
      });
    }
    
    res.json({ 
      winnerId,
      scoreboard 
    });
  } catch (error) {
    next(error);
  }
});

// Get game statistics
router.get('/:gameId/stats', async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    const stats = await game.getStatistics();
    res.json(stats);
  } catch (error) {
    next(error);
  }
});

// Export game data
router.get('/:gameId/export', async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    const data = await game.export();
    const format = req.query.format || 'json';
    
    if (format === 'csv') {
      // Convert to CSV format
      const csv = convertToCSV(data);
      res.header('Content-Type', 'text/csv');
      res.attachment(`game-${game.id}.csv`);
      res.send(csv);
    } else {
      res.json(data);
    }
  } catch (error) {
    next(error);
  }
});

// Helper function to convert game data to CSV
function convertToCSV(data) {
  const { players, tasks, scores } = data;
  let csv = 'Task,';
  
  // Header row with player names
  csv += players.map(p => p.name).join(',') + '\n';
  
  // Each task as a row
  tasks.forEach(task => {
    csv += task.name + ',';
    const taskScores = [];
    
    players.forEach(player => {
      const key = `${task.id}-${player.id}`;
      const score = scores[key];
      if (score) {
        taskScores.push(score.score + (score.bonus_points || 0));
      } else {
        taskScores.push(0);
      }
    });
    
    csv += taskScores.join(',') + '\n';
  });
  
  // Total row
  csv += 'TOTAL,';
  csv += players.map(p => p.total_score).join(',') + '\n';
  
  return csv;
}

// Get recent games for a device
router.get('/device/:deviceToken', async (req, res, next) => {
  try {
    const games = await Game.findByDeviceToken(req.params.deviceToken);
    res.json(games);
  } catch (error) {
    next(error);
  }
});

// Add action to game history (for undo functionality)
router.post('/:gameId/actions', auth, async (req, res, next) => {
  try {
    const { action_type, action_data } = req.body;
    const gameId = req.params.gameId;
    
    const sql = `
      INSERT INTO game_actions (game_id, action_type, action_data)
      VALUES (?, ?, ?)
    `;
    
    await database.run(sql, [gameId, action_type, JSON.stringify(action_data)]);
    
    res.status(201).json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Undo last action
router.post('/:gameId/undo', auth, async (req, res, next) => {
  try {
    const gameId = req.params.gameId;
    
    // Get last action
    const sql = `
      SELECT * FROM game_actions 
      WHERE game_id = ? 
      ORDER BY created_at DESC 
      LIMIT 1
    `;
    
    const lastAction = await database.get(sql, [gameId]);
    
    if (!lastAction) {
      return res.status(400).json({ error: 'No actions to undo' });
    }

    // Implement undo logic based on action type
    const actionData = JSON.parse(lastAction.action_data);
    
    switch (lastAction.action_type) {
      case 'add_player':
        // Delete the player
        const player = await Player.findById(actionData.playerId);
        if (player) await player.delete();
        break;
        
      case 'remove_player':
        // Re-add the player
        await Player.create(
          gameId,
          actionData.playerName,
          actionData.playerImage
        );
        break;
        
      case 'add_task':
        // Delete the task
        const task = await Task.findById(actionData.taskId);
        if (task) await task.delete();
        break;
        
      case 'update_scores':
        // Restore previous scores
        for (const score of actionData.previousScores) {
          await Score.upsert(
            score.task_id,
            score.player_id,
            score.score,
            score.bonus_points
          );
        }
        break;
    }
    
    // Delete the action from history
    await database.run('DELETE FROM game_actions WHERE id = ?', [lastAction.id]);
    
    // Get updated scoreboard
    const game = await Game.findById(gameId);
    const scoreboard = await game.getScoreboard();
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to(`game-${gameId}`).emit('score-update', scoreboard);
    }
    
    res.json({ 
      success: true,
      undoneAction: lastAction.action_type,
      scoreboard 
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
