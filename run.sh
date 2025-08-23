#!/bin/bash

# TM-Tools Quick Run Script
echo "
╔════════════════════════════════════════╗
║      TM-Tools Quick Start Script       ║
╚════════════════════════════════════════╝
"

# Check if node is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

echo "✓ Node.js found: $(node -v)"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed."
    exit 1
fi

echo "✓ npm found: $(npm -v)"

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
else
    echo "✓ Dependencies already installed"
fi

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file..."
    cp .env.example .env
    
    # Generate a random session secret
    SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        sed -i '' "s/your-very-long-random-string-change-this-in-production/$SECRET/" .env
    else
        # Linux
        sed -i "s/your-very-long-random-string-change-this-in-production/$SECRET/" .env
    fi
    
    echo "✓ .env file created with random session secret"
else
    echo "✓ .env file already exists"
fi

# Check if database exists
if [ ! -f "server/db/data/tm-tools.db" ]; then
    echo "🗄️  Initializing database with sample data..."
    npm run init-db:sample
    if [ $? -ne 0 ]; then
        echo "❌ Failed to initialize database"
        exit 1
    fi
else
    echo "✓ Database already initialized"
fi

echo "
╔════════════════════════════════════════╗
║         Starting TM-Tools...           ║
╚════════════════════════════════════════╝
"

echo "🚀 Server starting on http://localhost:3000"
echo ""
echo "📱 Open these URLs in your browser:"
echo "   Assistant UI: http://localhost:3000/assistant"
echo "   Scoreboard:   http://localhost:3000/scoreboard/[game-id]"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Start the server
npm start
