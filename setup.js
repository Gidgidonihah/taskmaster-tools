#!/usr/bin/env node

// First-time setup script
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

console.log(`
╔══════════════════════════════════════════╗
║   TM-Tools First-Time Setup Wizard        ║
╚══════════════════════════════════════════╝
`);

function run(command, silent = false) {
  try {
    if (silent) {
      execSync(command, { stdio: 'pipe' });
    } else {
      execSync(command, { stdio: 'inherit' });
    }
    return true;
  } catch (error) {
    return false;
  }
}

// Step 1: Check Node.js
console.log('📋 Checking requirements...');
const nodeVersion = process.version;
const majorVersion = parseInt(nodeVersion.split('.')[0].substring(1));
if (majorVersion < 18) {
  console.error(`❌ Node.js 18+ required (you have ${nodeVersion})`);
  process.exit(1);
}
console.log(`✅ Node.js ${nodeVersion}`);

// Step 2: Install dependencies
if (!fs.existsSync('node_modules')) {
  console.log('\n📦 Installing dependencies...');
  if (!run('npm install')) {
    console.error('❌ Failed to install dependencies');
    process.exit(1);
  }
} else {
  console.log('✅ Dependencies installed');
}

// Step 3: Setup .env
if (!fs.existsSync('.env')) {
  console.log('\n🔐 Setting up environment...');
  
  // Copy .env.example
  fs.copyFileSync('.env.example', '.env');
  
  // Generate random session secret
  const secret = crypto.randomBytes(32).toString('hex');
  let envContent = fs.readFileSync('.env', 'utf8');
  envContent = envContent.replace(
    'your-very-long-random-string-change-this-in-production',
    secret
  );
  fs.writeFileSync('.env', envContent);
  
  console.log('✅ Environment configured');
} else {
  console.log('✅ Environment already configured');
}

// Step 4: Initialize database
if (!fs.existsSync('server/db/data/tm-tools.db')) {
  console.log('\n🗄️ Initializing database...');
  
  console.log('Would you like sample data? (y/n): ');
  const readline = require('readline').createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  readline.question('', (answer) => {
    readline.close();
    
    const command = answer.toLowerCase() === 'y' 
      ? 'npm run init-db:sample' 
      : 'npm run init-db';
    
    if (!run(command)) {
      console.error('❌ Failed to initialize database');
      process.exit(1);
    }
    
    finishSetup();
  });
} else {
  console.log('✅ Database already initialized');
  finishSetup();
}

function finishSetup() {
  console.log(`
╔══════════════════════════════════════════╗
║        ✅ Setup Complete!                 ║
╚══════════════════════════════════════════╝

🚀 To start TM-Tools, run:

   npm start

📱 Then open in your browser:

   Assistant: http://localhost:3000/assistant
   
🎮 To create your first game:
   1. Click "Create New Game"
   2. Add players
   3. Share the scoreboard URL
   4. Start scoring!

Enjoy your Taskmaster games! 🎉
`);
}
