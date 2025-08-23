const express = require('express');
const router = express.Router();

const Score = require('../models/score');
const Task = require('../models/task');
const Player = require('../models/player');
const auth = require('../middleware/auth');

// Get all scores for a game
router.get('/game/:gameId', async (req, res, next) => {
  try {
    const scores = await Score.findByGameId(req.params.gameId);
    res.json(scores);
  } catch (error) {
    next(error);
  }
});

// Get leaderboard for a game
router.get('/game/:gameId/leaderboard', async (req, res, next) => {
  try {
    const leaderboard = await Score.getGameLeaderboard(req.params.gameId);
    res.json(leaderboard);
  } catch (error) {
    next(error);
  }
});

// Get all scores for a task
router.get('/task/:taskId', async (req, res, next) => {
  try {
    const scores = await Score.findByTaskId(req.params.taskId);
    res.json(scores);
  } catch (error) {
    next(error);
  }
});

// Get leaderboard for a task
router.get('/task/:taskId/leaderboard', async (req, res, next) => {
  try {
    const leaderboard = await Score.getTaskLeaderboard(req.params.taskId);
    res.json(leaderboard);
  } catch (error) {
    next(error);
  }
});

// Get all scores for a player
router.get('/player/:playerId', async (req, res, next) => {
  try {
    const scores = await Score.findByPlayerId(req.params.playerId);
    res.json(scores);
  } catch (error) {
    next(error);
  }
});

// Update a specific score (requires auth)
router.put('/:scoreId', auth, async (req, res, next) => {
  try {
    const { score, bonus_points } = req.body;
    const scoreObj = await Score.findById(req.params.scoreId);
    
    if (!scoreObj) {
      return res.status(404).json({ error: 'Score not found' });
    }

    await scoreObj.update(score, bonus_points);
    
    // Get game ID for socket emit
    const task = await Task.findById(scoreObj.task_id);
    
    // Emit socket event
    const io = req.app.get('io');
    if (io && task) {
      const Score = require('../models/score');
      const Game = require('../models/game');
      
      const game = await Game.findById(task.game_id);
      const scoreboard = await game.getScoreboard();
      
      io.to(`game-${task.game_id}`).emit('score-update', scoreboard);
    }
    
    res.json(scoreObj.toJSON());
  } catch (error) {
    next(error);
  }
});

// Delete a specific score (requires auth)
router.delete('/:scoreId', auth, async (req, res, next) => {
  try {
    const score = await Score.findById(req.params.scoreId);
    
    if (!score) {
      return res.status(404).json({ error: 'Score not found' });
    }

    // Get game ID for socket emit
    const task = await Task.findById(score.task_id);
    
    await score.delete();
    
    // Emit socket event
    const io = req.app.get('io');
    if (io && task) {
      const Game = require('../models/game');
      
      const game = await Game.findById(task.game_id);
      const scoreboard = await game.getScoreboard();
      
      io.to(`game-${task.game_id}`).emit('score-update', scoreboard);
    }
    
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Batch update scores for multiple players in a task
router.post('/batch', auth, async (req, res, next) => {
  try {
    const { taskId, scores } = req.body;
    
    if (!taskId || !scores || !Array.isArray(scores)) {
      return res.status(400).json({ 
        error: 'taskId and scores array are required' 
      });
    }

    const results = await Score.batchUpdate(taskId, scores);
    
    // Get game ID for socket emit
    const task = await Task.findById(taskId);
    
    // Emit socket event
    const io = req.app.get('io');
    if (io && task) {
      const Game = require('../models/game');
      
      const game = await Game.findById(task.game_id);
      const scoreboard = await game.getScoreboard();
      
      io.to(`game-${task.game_id}`).emit('score-update', scoreboard);
    }
    
    res.json(results);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
