# TM-Tools Quick Start Guide

## 🚀 Getting Started in 5 Minutes

### Prerequisites
- Node.js 18+ installed
- Git installed

### Step 1: Clone and Setup
```bash
# Clone the repository
git clone <repository-url>
cd tm-tools

# Install dependencies
npm install

# Setup environment
cp .env.example .env
```

### Step 2: Configure Environment
Edit `.env` file and change:
```
SESSION_SECRET=your-very-long-random-string-change-this-in-production
```
To something like:
```
SESSION_SECRET=my-super-secret-key-123456789
```

### Step 3: Initialize Database
```bash
# Basic setup
npm run init-db

# OR with sample data for testing
npm run init-db:sample
```

### Step 4: Start the Server
```bash
npm start
```

You should see:
```
╔════════════════════════════════════════╗
║        TM-Tools Server Started         ║
╠════════════════════════════════════════╣
║  Environment: development              ║
║  Port: 3000                            ║
╚════════════════════════════════════════╝
```

### Step 5: Access the Application
Open your browser and go to:
- **Assistant UI**: http://localhost:3000/assistant
- **Test Install**: Run `node test-install.js` to verify everything works

## 📱 Using the Application

### Creating Your First Game

1. **Open Assistant UI**: http://localhost:3000/assistant
2. **Create Game**:
   - Enter a game name (e.g., "Friday Night Taskmaster")
   - Optionally set a password
   - Click "Create Game"

3. **Add Players**:
   - Click "Add Player"
   - Enter player name
   - Optionally upload a photo
   - Repeat for all players (max 12)

4. **Share Scoreboard**:
   - Click "Preview Scoreboard" to see the live view
   - Share the URL with spectators
   - Or use the QR code for easy mobile access

5. **Enter Scores**:
   - Go to "Enter Scores" tab
   - Enter task name (e.g., "Build the tallest tower")
   - Set scores for each player (-10 to 10)
   - Add bonus points if needed
   - Click "Submit Scores"
   - Watch the scoreboard update in real-time!

6. **End Game**:
   - When done, click "End Game"
   - The winner will be celebrated on the scoreboard!

## 🎮 Features

### For the Assistant
- **Player Management**: Add/remove players with photos
- **Score Entry**: Quick score input with +/- buttons
- **Task History**: View all completed tasks
- **Undo**: Made a mistake? Undo the last action
- **Export**: Download game data as JSON or CSV
- **Settings**: Theme, sound effects, and more

### For Spectators
- **Live Updates**: Scores update in real-time
- **Animations**: Smooth transitions and celebrations
- **Mobile Friendly**: Works on any device
- **Dark Mode**: Easy on the eyes
- **QR Sharing**: Quick access via QR code

## 🐳 Using Docker

### Quick Start with Docker
```bash
# Build and run
docker-compose up

# Access at http://localhost:3000
```

### Docker Commands
```bash
# Run in background
docker-compose up -d

# Stop
docker-compose down

# View logs
docker-compose logs -f

# Rebuild after changes
docker-compose up --build
```

## 🔧 Troubleshooting

### Port 3000 Already in Use
```bash
# Find what's using port 3000
lsof -i :3000

# Change port in .env
PORT=3001
```

### Database Issues
```bash
# Reset database
rm server/db/data/tm-tools.db
npm run init-db
```

### Can't Upload Images
- Check file size (max 5MB)
- Ensure uploads directory exists
- Check file permissions

### Connection Issues
- Check firewall settings
- Ensure WebSocket port is open
- Try refreshing the page

## 📝 Development

### Running in Development Mode
```bash
# Auto-restart on changes
npm run dev
```

### Project Structure
```
tm-tools/
├── server/          # Backend (Node.js/Express)
├── client/          # Frontend (HTML/JS/CSS)
│   ├── assistant/   # Game management UI
│   └── scoreboard/  # Live scoreboard
├── uploads/         # Player images
└── server/db/data/  # SQLite database
```

### Making Changes
1. Backend changes: Edit files in `server/`
2. Frontend changes: Edit files in `client/`
3. Restart server to see changes (or use `npm run dev`)

## 🎨 Customization

### Changing Colors/Theme
Edit `client/shared/css/common.css` and `client/scoreboard/css/scoreboard.css`

### Adding Sound Effects
Place .mp3 files in `client/sounds/` and reference in JavaScript

### Custom Fonts
Add font files to `client/shared/fonts/` and update CSS

## 📦 Deployment

### Production Setup
1. Set `NODE_ENV=production` in `.env`
2. Use a strong `SESSION_SECRET`
3. Set up reverse proxy (nginx/Apache)
4. Use PM2 or systemd for process management
5. Set up SSL certificate

### Using PM2
```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start server/index.js --name tm-tools

# Save configuration
pm2 save
pm2 startup
```

## 🤝 Support

### Getting Help
1. Check this guide first
2. Run `node test-install.js` to diagnose issues
3. Check server logs for errors
4. Open browser console for client-side errors

### Common Solutions
- **Refresh the page** - Fixes most connection issues
- **Clear browser cache** - Fixes styling issues
- **Restart server** - Fixes stuck states
- **Check .env file** - Ensures configuration is correct

## 🎉 Have Fun!

Remember, the most important rule of Taskmaster is to have fun! 
Enjoy your games and may the best contestant win!

---

*Built with ❤️ for Taskmaster fans everywhere*
