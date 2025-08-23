// Scoreboard main logic
class Scoreboard {
  constructor() {
    this.gameId = null;
    this.gameData = null;
    this.players = [];
    this.tasks = [];
    this.scores = {};
    this.soundEnabled = true;
    this.theme = 'light';
    this.isGameEnded = false;

    this.init();
  }

  init() {
    // Get game ID from URL
    this.gameId = this.getGameIdFromUrl();

    if (!this.gameId) {
      this.showError('No game ID provided');
      return;
    }

    // Connect to socket
    socketClient.connect();

    // Setup event listeners
    this.setupSocketListeners();
    this.setupUIListeners();

    // Join the game
    socketClient.joinGame(this.gameId);

    // Load saved preferences
    this.loadPreferences();
  }

  getGameIdFromUrl() {
    const pathParts = window.location.pathname.split('/');
    return pathParts[pathParts.length - 1] || pathParts[pathParts.length - 2];
  }

  setupSocketListeners() {
    // Game joined
    socketClient.on('game-joined', (data) => {
      this.handleGameJoined(data);
    });

    // Score updates
    socketClient.on('score-update', (scoreboard) => {
      this.updateScoreboard(scoreboard);
    });

    // Player added
    socketClient.on('player-added', (player) => {
      this.addPlayer(player);
    });

    // Player removed
    socketClient.on('player-removed', (data) => {
      this.removePlayer(data.playerId);
    });

    // Game ended
    socketClient.on('game-ended', (data) => {
      this.handleGameEnded(data);
    });

    // Task winner
    socketClient.on('task-winner', (data) => {
      this.celebrateTaskWinner(data);
    });

    // Connection errors
    socketClient.on('socket-error', (error) => {
      console.error('Socket error:', error);
      this.showError('Connection error');
    });
  }

  setupUIListeners() {
    // Theme toggle
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => this.toggleTheme());
    }

    // Sound toggle
    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
      soundToggle.addEventListener('click', () => this.toggleSound());
    }

    // Fullscreen toggle
    const fullscreenToggle = document.getElementById('fullscreen-toggle');
    if (fullscreenToggle) {
      fullscreenToggle.addEventListener('click', () => this.toggleFullscreen());
    }

    // QR code toggle
    const qrToggle = document.getElementById('qr-toggle');
    if (qrToggle) {
      qrToggle.addEventListener('click', () => this.showQRCode());
    }

    // View details button (for ended games)
    const viewDetailsBtn = document.getElementById('view-details');
    if (viewDetailsBtn) {
      viewDetailsBtn.addEventListener('click', () => this.showGameDetails());
    }

    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.target.closest('.modal').classList.add('hidden');
      });
    });

    // Export buttons
    const exportJson = document.getElementById('export-json');
    if (exportJson) {
      exportJson.addEventListener('click', () => this.exportData('json'));
    }

    const exportCsv = document.getElementById('export-csv');
    if (exportCsv) {
      exportCsv.addEventListener('click', () => this.exportData('csv'));
    }

    // Copy URL button
    const copyBtn = document.getElementById('copy-url');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => this.copyShareUrl());
    }
  }

  handleGameJoined(data) {
    console.log('Joined game:', data);
    this.hideLoading();

    if (data.scoreboard) {
      this.updateScoreboard(data.scoreboard);
    }
  }

  updateScoreboard(scoreboard) {
    this.gameData = scoreboard.game;
    this.players = scoreboard.players || [];
    this.tasks = scoreboard.tasks || [];
    this.scores = scoreboard.scores || {};

    // Update game name
    const gameName = document.getElementById('game-name');
    if (gameName) {
      gameName.textContent = this.gameData.name || 'Taskmaster';
    }

    // Check if game has ended
    if (this.gameData.ended_at) {
      this.isGameEnded = true;
      if (this.gameData.winner_id) {
        this.showWinner(this.gameData.winner_id);
      }
    }

    // Update players display
    this.renderPlayers();

    // Update task info if there are tasks
    if (this.tasks.length > 0) {
      this.updateTaskInfo();
    }
  }

  renderPlayers() {
    const container = document.getElementById('players-container');
    if (!container) return;

    // Clear existing players
    container.innerHTML = '';

    // Sort players by score
    const sortedPlayers = [...this.players].sort((a, b) => b.total_score - a.total_score);

    // Get player template
    const template = document.getElementById('player-template');
    if (!template) return;

    // Render each player
    sortedPlayers.forEach((player, index) => {
      const playerEl = this.createPlayerElement(player, index + 1, template);
      container.appendChild(playerEl);
    });
  }

  createPlayerElement(player, rank, template) {
    const clone = template.content.cloneNode(true);
    const playerDiv = clone.querySelector('.player');

    // Set player ID
    playerDiv.setAttribute('data-player-id', player.id);
    playerDiv.setAttribute('data-score', player.total_score);

    // Set rank
    const rankEl = clone.querySelector('.rank-number');
    if (rankEl) {
      rankEl.textContent = rank;
    }

    // Set image
    const imageEl = clone.querySelector('.player-image');
    if (imageEl) {
      if (player.image_path) {
        imageEl.src = player.image_path;
        imageEl.alt = player.name;
      } else {
        // Use placeholder
        imageEl.src = `/api/assets/placeholder/${encodeURIComponent(player.name)}`;
        imageEl.onerror = function() {
          // Fallback to a simple colored div if placeholder fails
          this.style.display = 'none';
          const placeholder = document.createElement('div');
          placeholder.className = 'player-placeholder';
          placeholder.textContent = player.name.charAt(0).toUpperCase();
          this.parentElement.appendChild(placeholder);
        };
        imageEl.alt = player.name;
      }
    }

    // Set name
    // const nameEl = clone.querySelector('.player-name');
    // if (nameEl) {
    //   nameEl.textContent = player.name;
    // }

    // Set score
    const scoreEl = clone.querySelector('.score-value');
    if (scoreEl) {
      scoreEl.textContent = player.total_score || 0;
      // Add data attribute for animations
      scoreEl.setAttribute('data-score', player.total_score || 0);
    }

    // Add animation classes based on rank
    if (rank === 1 && this.players.length > 1) {
      playerDiv.classList.add('leader');
    }

    return clone;
  }

  addPlayer(player) {
    // Add to players array
    this.players.push(player);

    // Re-render all players (to update positions)
    this.renderPlayers();

    // Play sound if enabled
    if (this.soundEnabled) {
      this.playSound('player-add');
    }
  }

  removePlayer(playerId) {
    // Remove from players array
    this.players = this.players.filter(p => p.id !== playerId);

    // Re-render all players
    this.renderPlayers();
  }

  updateTaskInfo() {
    const taskInfo = document.getElementById('task-info');
    const taskName = document.getElementById('task-name');

    if (taskInfo && taskName && this.tasks.length > 0) {
      // Show latest task
      const latestTask = this.tasks[this.tasks.length - 1];
      taskName.textContent = latestTask.name;
      taskInfo.classList.remove('hidden');
    }
  }

  handleGameEnded(data) {
    this.isGameEnded = true;

    if (data.winnerId) {
      this.showWinner(data.winnerId);
    }

    if (data.scoreboard) {
      this.updateScoreboard(data.scoreboard);
    }
  }

  showWinner(winnerId) {
    const winner = this.players.find(p => p.id === winnerId);
    if (!winner) return;

    const overlay = document.getElementById('winner-overlay');
    const winnerPlayer = document.getElementById('winner-player');

    if (overlay && winnerPlayer) {
      // Create winner display
      winnerPlayer.innerHTML = `
        <div class="winner-image">
          <img src="${winner.image_path || '/shared/images/player-placeholder.png'}" alt="${winner.name}">
        </div>
        <h2 class="winner-name">${winner.name}</h2>
        <div class="winner-score">
          <span class="score-value">${winner.total_score}</span>
        </div>
      `;

      // Show overlay
      overlay.classList.remove('hidden');

      // Play winner sound
      if (this.soundEnabled) {
        this.playSound('winner');
      }
    }
  }

  celebrateTaskWinner(data) {
    // Find the player element
    const playerEl = document.querySelector(`[data-player-id="${data.winnerId}"]`);
    if (playerEl) {
      // Add celebration animation
      playerEl.classList.add('celebrating');

      // Remove animation after 3 seconds
      setTimeout(() => {
        playerEl.classList.remove('celebrating');
      }, 3000);
    }

    // Play sound
    if (this.soundEnabled) {
      this.playSound('task-win');
    }
  }

  showGameDetails() {
    const modal = document.getElementById('details-modal');
    if (!modal) return;

    // Populate game stats
    const statsDiv = document.getElementById('game-stats');
    if (statsDiv) {
      statsDiv.innerHTML = `
        <div class="stat-item">
          <span class="stat-label">Total Tasks:</span>
          <span class="stat-value">${this.tasks.length}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Players:</span>
          <span class="stat-value">${this.players.length}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Winner:</span>
          <span class="stat-value">${this.getWinnerName()}</span>
        </div>
      `;
    }

    // Populate tasks breakdown
    const tasksList = document.getElementById('tasks-list');
    if (tasksList) {
      tasksList.innerHTML = '';

      this.tasks.forEach(task => {
        const taskDiv = document.createElement('div');
        taskDiv.className = 'task-item';

        // Get task scores
        const taskScores = this.getTaskScores(task.id);

        taskDiv.innerHTML = `
          <h4>${task.name}</h4>
          <div class="task-scores">
            ${taskScores.map(score => `
              <div class="task-score-item">
                <span>${score.playerName}:</span>
              </div>
            `).join('')}
          </div>
        `;

        tasksList.appendChild(taskDiv);
      });
    }

    // Show modal
    modal.classList.remove('hidden');
  }

  getTaskScores(taskId) {
    const scores = [];

    this.players.forEach(player => {
      const scoreKey = `${taskId}-${player.id}`;
      const score = this.scores[scoreKey];

      if (score) {
        scores.push({
          playerName: player.name,
          score: score.score || 0,
          bonus: score.bonus_points || 0,
          total: (score.score || 0) + (score.bonus_points || 0)
        });
      }
    });

    // Sort by total score
    return scores.sort((a, b) => b.total - a.total);
  }

  getWinnerName() {
    if (this.gameData && this.gameData.winner_id) {
      const winner = this.players.find(p => p.id === this.gameData.winner_id);
      return winner ? winner.name : 'Unknown';
    }
    return 'None';
  }

  showQRCode() {
    const modal = document.getElementById('qr-modal');
    if (!modal) return;

    // Generate QR code
    const qrDiv = document.getElementById('qr-code');
    const shareUrl = window.location.href;

    if (qrDiv) {
      // Fetch QR code from server
      fetch(`/api/assets/${this.gameId}/qr`)
        .then(response => response.json())
        .then(data => {
          if (data.qr) {
            qrDiv.innerHTML = `<img src="${data.qr}" alt="QR Code">`;
          }
        })
        .catch(error => {
          console.error('Error generating QR code:', error);
          qrDiv.innerHTML = '<div class="qr-placeholder">QR Code</div>';
        });
    }

    // Set share URL
    const urlInput = document.getElementById('share-url-input');
    if (urlInput) {
      urlInput.value = shareUrl;
    }

    // Show modal
    modal.classList.remove('hidden');
  }

  copyShareUrl() {
    const urlInput = document.getElementById('share-url-input');
    if (urlInput) {
      urlInput.select();
      document.execCommand('copy');

      // Show feedback
      const copyBtn = document.getElementById('copy-url');
      if (copyBtn) {
        const originalText = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = originalText;
        }, 2000);
      }
    }
  }

  exportData(format) {
    fetch(`/api/games/${this.gameId}/export?format=${format}`)
      .then(response => {
        if (format === 'csv') {
          return response.text();
        }
        return response.json();
      })
      .then(data => {
        // Create download
        const blob = new Blob(
          [format === 'csv' ? data : JSON.stringify(data, null, 2)],
          { type: format === 'csv' ? 'text/csv' : 'application/json' }
        );

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `game-${this.gameId}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      })
      .catch(error => {
        console.error('Export error:', error);
        this.showError('Export failed');
      });
  }

  toggleTheme() {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', this.theme);
    localStorage.setItem('theme', this.theme);

    // Update icon
    const icon = document.querySelector('.theme-icon');
    if (icon) {
      icon.textContent = this.theme === 'light' ? '🌙' : '☀️';
    }
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    localStorage.setItem('soundEnabled', this.soundEnabled);

    // Update icon
    const icon = document.querySelector('.sound-icon');
    if (icon) {
      icon.textContent = this.soundEnabled ? '🔊' : '🔇';
    }
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }

  playSound(type) {
    if (!this.soundEnabled) return;

    const audio = new Audio(`/sounds/${type}.mp3`);
    audio.play().catch(e => console.error('Error playing sound:', e));
  }

  loadPreferences() {
    // Load theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      this.theme = savedTheme;
      document.body.setAttribute('data-theme', this.theme);

      const icon = document.querySelector('.theme-icon');
      if (icon) {
        icon.textContent = this.theme === 'light' ? '🌙' : '☀️';
      }
    }

    // Load sound preference
    const savedSound = localStorage.getItem('soundEnabled');
    if (savedSound !== null) {
      this.soundEnabled = savedSound === 'true';

      const icon = document.querySelector('.sound-icon');
      if (icon) {
        icon.textContent = this.soundEnabled ? '🔊' : '🔇';
      }
    }
  }

  showError(message) {
    console.error(message);

    const loading = document.getElementById('loading');
    if (loading) {
      loading.innerHTML = `
        <div class="loading-content">
          <h1>Error</h1>
          <p>${message}</p>
        </div>
      `;
    }
  }

  hideLoading() {
    const loading = document.getElementById('loading');
    const scoreboard = document.getElementById('scoreboard');

    if (loading) {
      loading.classList.add('hidden');
    }

    if (scoreboard) {
      scoreboard.classList.remove('hidden');
    }
  }
}

// Initialize scoreboard when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new Scoreboard();
});
