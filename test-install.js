#!/usr/bin/env node

const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🔍 TM-Tools Installation Test\n');

// Check Node version
const nodeVersion = process.version;
console.log(`✓ Node.js version: ${nodeVersion}`);

// Check if package.json exists
if (!fs.existsSync('package.json')) {
  console.error('✗ package.json not found. Are you in the project root?');
  process.exit(1);
}
console.log('✓ package.json found');

// Check if node_modules exists
if (!fs.existsSync('node_modules')) {
  console.log('✗ node_modules not found');
  console.log('  Run: npm install');
  process.exit(1);
}
console.log('✓ Dependencies installed');

// Check if .env exists
if (!fs.existsSync('.env')) {
  console.log('✗ .env file not found');
  console.log('  Run: cp .env.example .env');
  console.log('  Then edit .env and set SESSION_SECRET');
  process.exit(1);
}
console.log('✓ .env file found');

// Check if database exists
const dbPath = path.join('server', 'db', 'data', 'tm-tools.db');
if (!fs.existsSync(dbPath)) {
  console.log('✗ Database not initialized');
  console.log('  Run: npm run init-db');
  process.exit(1);
}
console.log('✓ Database initialized');

// Try to start the server
console.log('\n🚀 Starting server test...');
const server = spawn('node', ['server/index.js'], {
  env: { ...process.env, NODE_ENV: 'test' }
});

let serverStarted = false;

server.stdout.on('data', (data) => {
  const output = data.toString();
  if (output.includes('TM-Tools Server Started')) {
    serverStarted = true;
    console.log('✓ Server started successfully');
    
    // Test server endpoint
    http.get('http://localhost:3000/api/health', (res) => {
      if (res.statusCode === 200) {
        console.log('✓ API health check passed');
        console.log('\n✅ All tests passed! TM-Tools is ready to use.');
        console.log('\n📋 Next steps:');
        console.log('1. Start the server: npm start');
        console.log('2. Open Assistant UI: http://localhost:3000/assistant');
        console.log('3. Create a game and start scoring!');
      } else {
        console.log('✗ API health check failed');
      }
      
      server.kill();
      process.exit(0);
    }).on('error', (err) => {
      console.error('✗ Could not connect to server:', err.message);
      server.kill();
      process.exit(1);
    });
  }
});

server.stderr.on('data', (data) => {
  console.error('Server error:', data.toString());
});

// Timeout after 10 seconds
setTimeout(() => {
  if (!serverStarted) {
    console.error('✗ Server failed to start within 10 seconds');
    server.kill();
    process.exit(1);
  }
}, 10000);

process.on('SIGINT', () => {
  server.kill();
  process.exit(0);
});
