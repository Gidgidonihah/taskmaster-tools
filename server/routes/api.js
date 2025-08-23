const express = require('express');
const router = express.Router();

// Import route modules
const gameRoutes = require('./games');
const scoreRoutes = require('./scores');

// Health check
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// API version
router.get('/version', (req, res) => {
  res.json({ 
    version: '1.0.0',
    api: 'tm-tools'
  });
});

// Mount sub-routes
// Note: These are already mounted in server/index.js with /api prefix
// This file is here for any root-level API endpoints

module.exports = router;
