const express = require('express');
const router = express.Router();
const { generateQRDataURL } = require('../utils/qrGenerator');

// Add QR code endpoint to games routes
router.get('/:gameId/qr', async (req, res, next) => {
  try {
    const gameId = req.params.gameId;
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const gameUrl = `${baseUrl}/scoreboard/${gameId}`;
    
    const qrDataUrl = await generateQRDataURL(gameUrl);
    
    res.json({ 
      qr: qrDataUrl,
      url: gameUrl 
    });
  } catch (error) {
    next(error);
  }
});

// Generate placeholder image for players without images
router.get('/placeholder/:name', (req, res) => {
  const name = req.params.name || 'Player';
  const firstLetter = name.charAt(0).toUpperCase();
  
  // Generate SVG placeholder
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', 
    '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'
  ];
  const color = colors[name.length % colors.length];
  
  const svg = `
    <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="200" fill="${color}"/>
      <text x="50%" y="50%" font-family="Arial" font-size="72" fill="white" 
            text-anchor="middle" dominant-baseline="middle">${firstLetter}</text>
    </svg>
  `;
  
  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

module.exports = router;
