@echo off
REM TM-Tools Quick Run Script for Windows

echo.
echo ========================================
echo      TM-Tools Quick Start Script       
echo ========================================
echo.

REM Check if node is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed. Please install Node.js 18+ first.
    echo        Visit: https://nodejs.org/
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
echo OK Node.js found: %NODE_VERSION%

REM Check if npm is installed
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: npm is not installed.
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('npm -v') do set NPM_VERSION=%%i
echo OK npm found: %NPM_VERSION%

REM Check if dependencies are installed
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
) else (
    echo OK Dependencies already installed
)

REM Check if .env exists
if not exist ".env" (
    echo Creating .env file...
    copy .env.example .env >nul
    echo OK .env file created
    echo.
    echo IMPORTANT: Edit .env and change SESSION_SECRET to a random value!
    echo.
) else (
    echo OK .env file already exists
)

REM Check if database exists
if not exist "server\db\data\tm-tools.db" (
    echo Initializing database with sample data...
    call npm run init-db:sample
    if %errorlevel% neq 0 (
        echo ERROR: Failed to initialize database
        pause
        exit /b 1
    )
) else (
    echo OK Database already initialized
)

echo.
echo ========================================
echo         Starting TM-Tools...           
echo ========================================
echo.

echo Server starting on http://localhost:3000
echo.
echo Open these URLs in your browser:
echo    Assistant UI: http://localhost:3000/assistant
echo    Scoreboard:   http://localhost:3000/scoreboard/[game-id]
echo.
echo Press Ctrl+C to stop the server
echo.

REM Start the server
call npm start
