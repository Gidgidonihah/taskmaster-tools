#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, 'server', 'db', 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

// Parse SQL statements - handling multi-line statements and triggers properly
const statements = [];
let currentStatement = '';
let inBlock = 0; // Track BEGIN/END blocks for triggers

const lines = schema.split('\n');

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmedLine = line.trim();
  const upperLine = trimmedLine.toUpperCase();
  
  // Skip pure comment lines
  if (trimmedLine.startsWith('--') && currentStatement === '') {
    continue;
  }
  
  // Track BEGIN/END blocks
  if (upperLine.includes('BEGIN')) {
    inBlock++;
  }
  
  currentStatement += line + '\n';
  
  // Check if statement is complete
  if (trimmedLine.endsWith(';')) {
    // For triggers, wait until we've closed all BEGIN/END blocks
    if (inBlock > 0) {
      if (upperLine === 'END;' || upperLine.endsWith('END;')) {
        inBlock--;
        if (inBlock === 0) {
          // Trigger is complete
          statements.push(currentStatement.trim());
          currentStatement = '';
        }
      }
    } else {
      // Regular statement is complete
      const stmt = currentStatement.trim();
      if (stmt && !stmt.startsWith('--')) {
        statements.push(stmt);
      }
      currentStatement = '';
    }
  }
}

// Add any remaining statement
if (currentStatement.trim() && !currentStatement.trim().startsWith('--')) {
  statements.push(currentStatement.trim());
}

console.log(`Total statements parsed: ${statements.length}\n`);

// Show each statement
statements.forEach((stmt, i) => {
  console.log(`\n===== Statement ${i + 1} =====`);
  // Show first 200 chars or full if shorter
  if (stmt.length <= 200) {
    console.log(stmt);
  } else {
    console.log(stmt.substring(0, 200) + '...');
  }
});
