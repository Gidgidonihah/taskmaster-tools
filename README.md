# TM-Tools - Taskmaster Scoring Application

## Overview

TM-Tools is a real-time scoring application designed for Taskmaster-style games and
competitions. It provides a live-updating scoreboard for spectators and a comprehensive
assistant interface for game management. Perfect for parties, team-building events, or
any competitive scoring scenario.

## Features

### 🎯 Core Features

- **Real-time Updates**: Live scoreboard updates via WebSocket connections
- **Multi-game Support**: Run multiple games simultaneously with unique URLs
- **Secure Access**: Device token and optional password protection
- **Responsive Design**: Works on desktop, tablet, and mobile devices

### 🎮 Game Management

- Add up to 12 players with custom images
- Create up to 30 tasks per game
- Award scores and bonus points
- Undo last action capability
- Edit scores after entry
- Add notes and comments to tasks
- Export game results (JSON/CSV)

### 📊 Scoreboard Features

- Smooth reordering animations
- Count-up score animations
- Winner celebration effects
- Dark/light theme toggle
- Sound effects (optional)
- QR code for easy sharing
- Task-by-task breakdown view

### 🔒 Security & Reliability

- UUID-based game identifiers
- Rate limiting protection
- Automatic hourly backups
- 30-day game history retention
- Graceful error handling

## Prerequisites

Before you begin, ensure you have met the following requirements:

- Node.js 18+ and npm
- Docker and Docker Compose (for containerized deployment)
- 500MB free disk space
- Modern web browser with JavaScript enabled

## Quick Start

### Using Docker (Recommended)

```bash
# Clone the repository
git clone [repository-url]
cd tm-tools

# Copy and configure environment
cp .env.example .env
# Edit .env and set SESSION_SECRET to a random string

# Run with Docker Compose
docker-compose up

# Access the application
# Assistant UI: http://localhost:3000/assistant
# Scoreboard: http://localhost:3000/scoreboard/[game-id]
```

### Manual Installation

```bash
# Clone the repository
git clone [repository-url]
cd tm-tools

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env and set SESSION_SECRET to a random string

# Initialize database
npm run init-db
# Or with sample data for testing:
npm run init-db:sample

# Start the server
npm start
# Or for development with auto-reload:
npm run dev

# Access the application
# Assistant UI: http://localhost:3000/assistant
# Scoreboard: http://localhost:3000/scoreboard/[game-id]
```

## Configuration

Edit the `.env` file to customize your installation:

```bash
# Essential Settings
SESSION_SECRET=change-this-to-a-long-random-string
PORT=3000

# Game Limits
MAX_PLAYERS=12
MAX_TASKS=30
MAX_IMAGE_SIZE=5242880  # 5MB in bytes

# Features
ENABLE_SOUND=true
ENABLE_QR_CODES=true
DEFAULT_THEME=light

# Security
RATE_LIMIT_MAX_REQUESTS=100
```

## Usage

### Starting the Server

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start

# Docker
docker-compose up
```

### Creating a Game

1. Navigate to http://localhost:3000/assistant
2. Click "Create New Game"
3. Enter game name and optional password
4. Share the scoreboard URL with spectators
5. Add players and start scoring!

### Viewing the Scoreboard

1. Open the scoreboard URL: http://localhost:3000/scoreboard/[game-id]
2. The scoreboard updates automatically as scores change
3. Use the QR code for easy mobile access

## Project Structure

```
tm-tools/
├── Dockerfile          # Docker configuration
├── docker-compose.yml  # Docker Compose setup
├── package.json        # Node.js dependencies
├── .env.example        # Environment template
├── server/            # Backend application
│   ├── index.js       # Main server file
│   ├── config/        # Configuration
│   ├── models/        # Data models
│   ├── routes/        # API routes
│   ├── sockets/       # WebSocket handlers
│   ├── middleware/    # Express middleware
│   ├── utils/         # Utility functions
│   └── db/            # Database files
├── client/            # Frontend application
│   ├── scoreboard/    # Scoreboard UI
│   ├── assistant/     # Assistant UI
│   ├── shared/        # Shared assets
│   └── sounds/        # Audio files
└── uploads/           # User uploads
    └── players/       # Player images
```

## Development

### Setting Up Development Environment

```bash
# Create virtual environment (Python)
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install development dependencies
pip install -r requirements-dev.txt
```

### Running Tests

```bash
# Run tests
pytest

# With coverage
pytest --cov=src
```

### Code Style

This project uses the following tools for code quality:

- **Pylint**: For Python linting
- **Flake8**: For style guide enforcement
- **Pre-commit hooks**: Automatically run checks before commits

The project has pre-commit hooks configured that will run:
- Pylint checks
- Flake8 style checks
- Branch protection checks
- Tag matching validation
- Coverage verification

## API Documentation

### Create Game
```
POST /api/games
```
**Body:**
```json
{
  "name": "Game Name",
  "password": "optional-password"
}
```

### Add Player
```
POST /api/games/:gameId/players
```
**Body:** FormData with:
- `name`: Player name
- `image`: Player image file

### Submit Scores
```
POST /api/games/:gameId/tasks
```
**Body:**
```json
{
  "taskName": "Task 1",
  "scores": [
    {"playerId": 1, "score": 5, "bonus": 0}
  ]
}
```

### WebSocket Events

**Client → Server:**
- `join-game`: Join game room for updates
- `leave-game`: Leave game room

**Server → Client:**
- `score-update`: New scores available
- `player-added`: New player joined
- `game-ended`: Game has concluded

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Commit Guidelines

- Use clear and meaningful commit messages
- Follow conventional commits format when possible
- Ensure all tests pass before committing
- Make sure code passes linting checks

## Troubleshooting

### Common Issues

**Port Already in Use**
- **Solution**: Change the PORT in .env or stop the conflicting service

**Database Locked Error**
- **Solution**: Ensure only one instance is running; restart the application

**Images Not Uploading**
- **Solution**: Check file size limit (5MB) and ensure uploads directory has write permissions

**WebSocket Connection Failed**
- **Solution**: Check firewall settings and ensure the port is accessible

**Docker Build Fails**
- **Solution**: Ensure Docker daemon is running and you have sufficient disk space

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a list of changes.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Credits

- UI design inspired by [vodbox/tm-scoreboard](https://github.com/vodbox/tm-scoreboard)
- Taskmaster format created by Alex Horne
- Veteran Typewriter font by Sander Schouten

## Acknowledgments

- Mention any inspirations
- Credit to contributors
- Third-party libraries used

## Contact

- **Project Link**: [https://github.com/yourusername/tm-tools](https://github.com/yourusername/tm-tools)
- **Issues**: [https://github.com/yourusername/tm-tools/issues](https://github.com/yourusername/tm-tools/issues)

## Support

If you encounter any problems or have questions, please:
1. Check the [documentation](docs/)
2. Search through [existing issues](https://github.com/yourusername/tm-ass/issues)
3. Create a new issue if needed

---

**Note**: This project is for entertainment purposes and is not affiliated with the official Taskmaster show.
