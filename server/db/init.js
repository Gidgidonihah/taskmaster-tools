#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Database path
const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'tm-tools.db');
const dbDir = path.dirname(dbPath);
const schemaPath = path.join(__dirname, 'schema.sql');

// Ensure database directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
  console.log(`Created database directory: ${dbDir}`);
}

// Check if database already exists
const dbExists = fs.existsSync(dbPath);

if (dbExists) {
  console.log(`Database already exists at: ${dbPath}`);
  const readline = require('readline').createInterface({
    input: process.stdin,
    output: process.stdout
  });

  readline.question('Do you want to reset the database? This will delete all data! (y/N): ', (answer) => {
    readline.close();
    
    if (answer.toLowerCase() === 'y') {
      fs.unlinkSync(dbPath);
      console.log('Existing database deleted.');
      initializeDatabase();
    } else {
      console.log('Database initialization cancelled.');
      process.exit(0);
    }
  });
} else {
  initializeDatabase();
}

function initializeDatabase() {
  console.log('Initializing database...');
  
  // Create database
  const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Error creating database:', err);
      process.exit(1);
    }
    
    console.log(`Database created at: ${dbPath}`);
  });

  // Read schema
  const schema = fs.readFileSync(schemaPath, 'utf8');
  
  // Split schema into individual SQL statements
  // This handles multi-line statements, especially CREATE TABLE and CREATE TRIGGER
  const statements = [];
  let currentStatement = '';
  let parenthesesDepth = 0;
  let inTrigger = false;
  
  const lines = schema.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();
    const upperLine = trimmedLine.toUpperCase();
    
    // Skip comment-only lines when not building a statement
    if (trimmedLine.startsWith('--') && currentStatement.trim() === '') {
      continue;
    }
    
    // Track if we're in a trigger definition
    if (upperLine.startsWith('CREATE TRIGGER')) {
      inTrigger = true;
    }
    
    // Track parentheses depth for CREATE TABLE statements
    // But don't count parentheses in comments
    if (!trimmedLine.startsWith('--')) {
      for (let char of line) {
        if (char === '(') parenthesesDepth++;
        if (char === ')') parenthesesDepth--;
      }
    }
    
    currentStatement += line + '\n';
    
    // Statement is complete when:
    // 1. Line ends with semicolon AND
    // 2. We're not inside parentheses (for CREATE TABLE) AND
    // 3. Either we're not in a trigger OR this is the END; of a trigger
    if (trimmedLine.endsWith(';') && parenthesesDepth === 0) {
      if (!inTrigger || upperLine === 'END;' || upperLine.endsWith(' END;')) {
        const stmt = currentStatement.trim();
        if (stmt && !stmt.startsWith('--')) {
          statements.push(stmt);
        }
        currentStatement = '';
        if (inTrigger && (upperLine === 'END;' || upperLine.endsWith(' END;'))) {
          inTrigger = false;
        }
      }
    }
  }
  
  // Add any remaining statement
  if (currentStatement.trim() && !currentStatement.trim().startsWith('--')) {
    statements.push(currentStatement.trim());
  }
  
  console.log(`Parsed ${statements.length} SQL statements`);
  
  // Debug: Show first few statements
  if (process.env.DEBUG) {
    statements.slice(0, 5).forEach((stmt, i) => {
      console.log(`Statement ${i + 1}: ${stmt.substring(0, 100)}...`);
    });
  }
  
  // Execute each statement sequentially
  db.serialize(() => {
    // Enable foreign keys first
    db.run('PRAGMA foreign_keys = ON', (err) => {
      if (err) {
        console.error('Error enabling foreign keys:', err);
      }
    });
    
    let completed = 0;
    const total = statements.length;
    
    // Filter out the PRAGMA statement if it's in the statements array
    const filteredStatements = statements.filter(stmt => 
      !stmt.trim().toUpperCase().startsWith('PRAGMA FOREIGN_KEYS'));
    
    console.log(`Executing ${filteredStatements.length} statements...`);
    
    // Execute statements sequentially to ensure proper order
    const executeNext = (index) => {
      if (index >= filteredStatements.length) {
        console.log('Database schema created successfully!');
        
        // Add sample data if in development mode
        if (process.env.NODE_ENV === 'development' && process.argv.includes('--sample-data')) {
          addSampleData(db);
        } else {
          db.close();
          console.log('Database initialization complete!');
          console.log('\nYou can now start the server with: npm start');
        }
        return;
      }
      
      const statement = filteredStatements[index];
      db.run(statement, (err) => {
        if (err) {
          console.error(`\nError executing statement ${index + 1}/${filteredStatements.length}:`, err);
          console.error('\nFailed statement:');
          console.error(statement.substring(0, 500));
          process.exit(1);
        }
        
        // Show progress for long operations
        if ((index + 1) % 5 === 0 || index === filteredStatements.length - 1) {
          process.stdout.write(`\rExecuted ${index + 1}/${filteredStatements.length} statements`);
        }
        
        // Execute next statement
        executeNext(index + 1);
      });
    };
    
    // Start executing from the first statement
    executeNext(0);
  });
}

function addSampleData(db) {
  console.log('Adding sample data...');
  
  const gameId = 'sample-' + Date.now();
  
  db.serialize(() => {
    // Create sample game
    db.run(`
      INSERT INTO games (id, name, device_token)
      VALUES (?, 'Sample Game', 'sample-token')
    `, [gameId]);
    
    // Add sample players
    const players = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'];
    const playerIds = [];
    
    players.forEach((name, index) => {
      db.run(`
        INSERT INTO players (game_id, name, total_score)
        VALUES (?, ?, ?)
      `, [gameId, name, 0], function() {
        playerIds.push(this.lastID);
        
        if (playerIds.length === players.length) {
          // Add sample tasks and scores
          const tasks = ['Task 1', 'Task 2', 'Task 3'];
          
          tasks.forEach((taskName, taskIndex) => {
            db.run(`
              INSERT INTO tasks (game_id, name)
              VALUES (?, ?)
            `, [gameId, taskName], function() {
              const taskId = this.lastID;
              
              // Add random scores for each player
              playerIds.forEach(playerId => {
                const score = Math.floor(Math.random() * 10) + 1;
                db.run(`
                  INSERT INTO scores (task_id, player_id, score)
                  VALUES (?, ?, ?)
                `, [taskId, playerId, score]);
              });
            });
          });
        }
      });
    });
    
    setTimeout(() => {
      db.close();
      console.log('Sample data added!');
      console.log(`\nSample game ID: ${gameId}`);
      console.log('Sample device token: sample-token');
      console.log('\nYou can now start the server with: npm start');
    }, 1000);
  });
}
