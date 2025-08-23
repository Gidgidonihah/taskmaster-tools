const Game = require('../models/game');

// Authentication middleware for game management
async function auth(req, res, next) {
  try {
    const gameId = req.params.gameId;
    
    if (!gameId) {
      return res.status(400).json({ error: 'Game ID is required' });
    }

    // Get auth credentials from headers or body
    const deviceToken = req.headers['x-device-token'] || req.body.deviceToken;
    const password = req.headers['x-game-password'] || req.body.password;

    // Find the game
    const game = await Game.findById(gameId);
    
    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    // Check if game has already ended (read-only after ending)
    if (game.ended_at && !req.method === 'GET') {
      return res.status(403).json({ 
        error: 'Cannot modify ended game' 
      });
    }

    // Verify authentication
    let authenticated = false;
    let isCreator = false;

    // Check device token (creator access)
    if (deviceToken && game.verifyDeviceToken(deviceToken)) {
      authenticated = true;
      isCreator = true;
    }
    // Check password (assistant access)
    else if (password && await game.verifyPassword(password)) {
      authenticated = true;
      isCreator = false;
    }

    if (!authenticated) {
      return res.status(401).json({ 
        error: 'Authentication required' 
      });
    }

    // Attach auth info to request
    req.game = game;
    req.isCreator = isCreator;
    req.authenticated = true;

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}

// Optional authentication - doesn't fail if not authenticated
async function optionalAuth(req, res, next) {
  try {
    const gameId = req.params.gameId;
    
    if (!gameId) {
      req.authenticated = false;
      return next();
    }

    // Get auth credentials from headers or body
    const deviceToken = req.headers['x-device-token'] || req.body.deviceToken;
    const password = req.headers['x-game-password'] || req.body.password;

    // Find the game
    const game = await Game.findById(gameId);
    
    if (!game) {
      req.authenticated = false;
      return next();
    }

    // Verify authentication
    let authenticated = false;
    let isCreator = false;

    // Check device token (creator access)
    if (deviceToken && game.verifyDeviceToken(deviceToken)) {
      authenticated = true;
      isCreator = true;
    }
    // Check password (assistant access)
    else if (password && await game.verifyPassword(password)) {
      authenticated = true;
      isCreator = false;
    }

    // Attach auth info to request
    req.game = game;
    req.isCreator = isCreator;
    req.authenticated = authenticated;

    next();
  } catch (error) {
    console.error('Optional auth middleware error:', error);
    req.authenticated = false;
    next();
  }
}

// Check if user is the game creator
async function requireCreator(req, res, next) {
  if (!req.isCreator) {
    return res.status(403).json({ 
      error: 'Creator access required' 
    });
  }
  next();
}

module.exports = auth;
module.exports.optional = optionalAuth;
module.exports.requireCreator = requireCreator;
