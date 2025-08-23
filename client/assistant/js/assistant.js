// Assistant UI main logic
class Assistant {
  constructor() {
    this.currentGame = null;
    this.deviceToken = this.getOrCreateDeviceToken();
    this.currentScreen = 'create-game';
    this.players = [];
    this.tasks = [];

    this.init();
  }

  init() {
    // Connect to socket
    socketClient.connect();

    // Setup event listeners
    this.setupUIListeners();
    this.setupSocketListeners();

    // Load recent games
    this.loadRecentGames();

    // Check if we're resuming a game
    this.checkForActiveGame();
  }

  getOrCreateDeviceToken() {
    let token = localStorage.getItem('deviceToken');
    if (!token) {
      token = this.generateUUID();
      localStorage.setItem('deviceToken', token);
    }
    return token;
  }

  generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  setupUIListeners() {
    // Create game form
    const createForm = document.getElementById('create-game-form');
    if (createForm) {
      createForm.addEventListener('submit', (e) => this.handleCreateGame(e));
    }

    // Tab navigation
    document.querySelectorAll('.tab-button').forEach(button => {
      button.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
    });

    // Add player button
    const addPlayerBtn = document.getElementById('add-player-btn');
    if (addPlayerBtn) {
      addPlayerBtn.addEventListener('click', () => this.showAddPlayerModal());
    }

    // Add player form
    const addPlayerForm = document.getElementById('add-player-form');
    if (addPlayerForm) {
      addPlayerForm.addEventListener('submit', (e) => this.handleAddPlayer(e));
    }

    // Player image preview
    const playerImage = document.getElementById('player-image');
    if (playerImage) {
      playerImage.addEventListener('change', (e) => this.previewImage(e));
    }

    // Scores form
    const scoresForm = document.getElementById('scores-form');
    if (scoresForm) {
      scoresForm.addEventListener('submit', (e) => this.handleSubmitScores(e));
    }

    // Reset scores button
    const resetBtn = document.getElementById('reset-scores');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetScoreInputs());
    }

    // End game button
    const endGameBtn = document.getElementById('end-game');
    if (endGameBtn) {
      endGameBtn.addEventListener('click', () => this.confirmEndGame());
    }

    // Preview scoreboard button
    const previewBtn = document.getElementById('preview-scoreboard');
    if (previewBtn) {
      previewBtn.addEventListener('click', () => this.previewScoreboard());
    }

    // Undo button
    const undoBtn = document.getElementById('undo-last');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => this.undoLastAction());
    }

    // Settings controls
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
      themeSelect.addEventListener('change', (e) => this.updateGameSetting('theme', e.target.value));
    }

    const soundEnabled = document.getElementById('sound-enabled');
    if (soundEnabled) {
      soundEnabled.addEventListener('change', (e) => this.updateGameSetting('sound_enabled', e.target.checked));
    }

    // Export buttons
    const exportJson = document.getElementById('export-game-json');
    if (exportJson) {
      exportJson.addEventListener('click', () => this.exportGame('json'));
    }

    const exportCsv = document.getElementById('export-game-csv');
    if (exportCsv) {
      exportCsv.addEventListener('click', () => this.exportGame('csv'));
    }

    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.target.closest('.modal').classList.add('hidden');
      });
    });

    // Copy buttons
    document.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.copyToClipboard(e.target.dataset.copy));
    });
  }

  setupSocketListeners() {
    socketClient.on('game-joined', (data) => {
      this.updateGameDisplay(data.scoreboard);
    });

    socketClient.on('score-update', (scoreboard) => {
      this.updateGameDisplay(scoreboard);
      this.updateHistory();
    });

    socketClient.on('player-added', (player) => {
      this.players.push(player);
      this.updatePlayersList();
      this.updateScoreInputs();
    });

    socketClient.on('player-removed', (data) => {
      this.players = this.players.filter(p => p.id !== data.playerId);
      this.updatePlayersList();
      this.updateScoreInputs();
    });

    socketClient.on('game-ended', (data) => {
      this.showToast('Game ended!', 'success');
      this.showScreen('create-game');
    });
  }

  async handleCreateGame(e) {
    e.preventDefault();
    const formData = new FormData(e.target);

    this.showLoading();

    try {
      const response = await fetch('/api/games', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.get('name'),
          password: formData.get('password') || null,
          deviceToken: this.deviceToken
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create game');
      }

      const game = await response.json();
      this.currentGame = game;

      // Join the game via socket
      socketClient.joinGame(game.id);

      // Load game data
      await this.loadGame(game.id);

      // Show game screen
      this.showScreen('game');

      // Update URL
      window.history.pushState({}, '', `/assistant/${game.id}`);
      // TODO @jweir: this redirects the page to a non-existant page.

      this.showToast('Game created successfully!', 'success');
    } catch (error) {
      console.error('Error creating game:', error);
      this.showToast('Failed to create game', 'error');
    } finally {
      this.hideLoading();
    }
  }

  async loadGame(gameId) {
    try {
      const response = await fetch(`/api/games/${gameId}`);

      if (!response.ok) {
        throw new Error('Failed to load game');
      }

      const scoreboard = await response.json();
      this.updateGameDisplay(scoreboard);

      // Generate QR code
      this.generateQRCode();

      // Set share URLs
      this.updateShareUrls();
    } catch (error) {
      console.error('Error loading game:', error);
      this.showToast('Failed to load game', 'error');
    }
  }

  updateGameDisplay(scoreboard) {
    if (!scoreboard) return;

    this.currentGame = scoreboard.game;
    this.players = scoreboard.players || [];
    this.tasks = scoreboard.tasks || [];

    // Update game name
    const gameName = document.getElementById('current-game-name');
    if (gameName) {
      gameName.textContent = this.currentGame.name;
    }

    // Update game ID
    const gameId = document.getElementById('game-id');
    if (gameId) {
      gameId.textContent = `ID: ${this.currentGame.id}`;
    }

    // Update players
    this.updatePlayersList();
    this.updateScoreInputs();

    // Update history
    this.updateHistory();

    // Update settings
    this.updateSettings();
  }

  updatePlayersList() {
    const container = document.getElementById('players-list');
    const countEl = document.getElementById('player-count');

    if (!container) return;

    container.innerHTML = '';

    if (countEl) {
      countEl.textContent = this.players.length;
    }

    // Sort players by score
    const sortedPlayers = [...this.players].sort((a, b) => b.total_score - a.total_score);

    // Get template
    const template = document.getElementById('player-card-template');
    if (!template) return;

    sortedPlayers.forEach(player => {
      const clone = template.content.cloneNode(true);

      // Set player data
      const card = clone.querySelector('.player-card');
      card.setAttribute('data-player-id', player.id);

      // Set image
      const img = clone.querySelector('.player-img');
      if (img) {
        img.src = player.image_path || `/api/assets/placeholder/${encodeURIComponent(player.name)}`;
        img.alt = player.name;
      }

      // Set name
      const name = clone.querySelector('.player-name');
      if (name) {
        name.textContent = player.name;
      }

      // Set score
      const score = clone.querySelector('.score-value');
      if (score) {
        score.textContent = player.total_score || 0;
      }

      // Remove button
      const removeBtn = clone.querySelector('.remove-player');
      if (removeBtn) {
        removeBtn.addEventListener('click', () => this.removePlayer(player.id));
      }

      container.appendChild(clone);
    });
  }

  updateScoreInputs() {
    const container = document.getElementById('scores-grid');
    if (!container) return;

    container.innerHTML = '';

    const template = document.getElementById('score-input-template');
    if (!template) return;

    this.players.forEach(player => {
      const clone = template.content.cloneNode(true);

      // Set player info
      const thumb = clone.querySelector('.player-thumb');
      if (thumb) {
        thumb.src = player.image_path || '/shared/images/player-placeholder.png';
        thumb.alt = player.name;
      }

      const name = clone.querySelector('.player-name');
      if (name) {
        name.textContent = player.name;
      }

      // Set input IDs
      const scoreInput = clone.querySelector('.score-input');
      if (scoreInput) {
        scoreInput.setAttribute('data-player-id', player.id);
        scoreInput.id = `score-${player.id}`;
      }

      const bonusInput = clone.querySelector('.bonus-input');
      if (bonusInput) {
        bonusInput.setAttribute('data-player-id', player.id);
        bonusInput.id = `bonus-${player.id}`;
      }

      // Add +/- button functionality
      const minusBtn = clone.querySelector('.minus');
      const plusBtn = clone.querySelector('.plus');

      if (minusBtn && plusBtn && scoreInput) {
        minusBtn.addEventListener('click', () => {
          scoreInput.value = Math.max(-10, parseInt(scoreInput.value) - 1);
        });

        plusBtn.addEventListener('click', () => {
          scoreInput.value = Math.min(10, parseInt(scoreInput.value) + 1);
        });
      }

      container.appendChild(clone);
    });
  }

  showAddPlayerModal() {
    const modal = document.getElementById('add-player-modal');
    if (modal) {
      modal.classList.remove('hidden');

      // Reset form
      const form = document.getElementById('add-player-form');
      if (form) {
        form.reset();
      }

      // Clear preview
      const preview = document.getElementById('image-preview');
      if (preview) {
        preview.innerHTML = '';
      }
    }
  }

  previewImage(e) {
    const file = e.target.files[0];
    if (!file) return;

    const preview = document.getElementById('image-preview');
    if (!preview) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      preview.innerHTML = `<img src="${e.target.result}" alt="Preview" style="max-width: 200px; max-height: 200px;">`;
    };
    reader.readAsDataURL(file);
  }

  async handleAddPlayer(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    formData.append('deviceToken', this.deviceToken);

    this.showLoading();

    try {
      const response = await fetch(`/api/games/${this.currentGame.id}/players`, {
        method: 'POST',
        headers: {
          'x-device-token': this.deviceToken
        },
        body: formData
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to add player');
      }

      const player = await response.json();

      // Close modal
      document.getElementById('add-player-modal').classList.add('hidden');

      // Reset form
      e.target.reset();
      document.getElementById('image-preview').innerHTML = '';

      this.showToast('Player added successfully!', 'success');
    } catch (error) {
      console.error('Error adding player:', error);
      this.showToast(error.message, 'error');
    } finally {
      this.hideLoading();
    }
  }

  async removePlayer(playerId) {
    if (!confirm('Are you sure you want to remove this player?')) {
      return;
    }

    this.showLoading();

    try {
      const response = await fetch(`/api/games/${this.currentGame.id}/players/${playerId}`, {
        method: 'DELETE',
        headers: {
          'x-device-token': this.deviceToken
        }
      });

      if (!response.ok) {
        throw new Error('Failed to remove player');
      }

      this.showToast('Player removed', 'success');
    } catch (error) {
      console.error('Error removing player:', error);
      this.showToast('Failed to remove player', 'error');
    } finally {
      this.hideLoading();
    }
  }

  async handleSubmitScores(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const taskName = formData.get('taskName');
    const notes = formData.get('notes');

    // Collect scores
    const scores = [];
    this.players.forEach(player => {
      const scoreInput = document.getElementById(`score-${player.id}`);
      const bonusInput = document.getElementById(`bonus-${player.id}`);

      if (scoreInput) {
        scores.push({
          playerId: player.id,
          score: parseInt(scoreInput.value) || 0,
          bonus: parseInt(bonusInput?.value) || 0
        });
      }
    });

    this.showLoading();

    try {
      const response = await fetch(`/api/games/${this.currentGame.id}/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-token': this.deviceToken
        },
        body: JSON.stringify({
          taskName,
          notes,
          scores
        })
      });

      if (!response.ok) {
        throw new Error('Failed to submit scores');
      }

      // Reset form
      e.target.reset();
      this.resetScoreInputs();

      this.showToast('Scores submitted!', 'success');
    } catch (error) {
      console.error('Error submitting scores:', error);
      this.showToast('Failed to submit scores', 'error');
    } finally {
      this.hideLoading();
    }
  }

  resetScoreInputs() {
    document.querySelectorAll('.score-input').forEach(input => {
      input.value = 0;
    });

    document.querySelectorAll('.bonus-input').forEach(input => {
      input.value = 0;
    });
  }

  updateHistory() {
    const container = document.getElementById('tasks-history');
    if (!container) return;

    container.innerHTML = '';

    if (this.tasks.length === 0) {
      container.innerHTML = '<p class="empty-state">No tasks completed yet</p>';
      return;
    }

    // Display tasks in reverse order (most recent first)
    [...this.tasks].reverse().forEach(task => {
      const taskEl = document.createElement('div');
      taskEl.className = 'task-history-item';
      taskEl.innerHTML = `
        <h4>${task.name}</h4>
        ${task.notes ? `<p class="task-notes">${task.notes}</p>` : ''}
        <p class="task-time">${new Date(task.created_at).toLocaleString()}</p>
      `;
      container.appendChild(taskEl);
    });
  }

  async undoLastAction() {
    if (!confirm('Are you sure you want to undo the last action?')) {
      return;
    }

    this.showLoading();

    try {
      const response = await fetch(`/api/games/${this.currentGame.id}/undo`, {
        method: 'POST',
        headers: {
          'x-device-token': this.deviceToken
        }
      });

      if (!response.ok) {
        throw new Error('Failed to undo');
      }

      const result = await response.json();
      this.showToast(`Undone: ${result.undoneAction}`, 'success');
    } catch (error) {
      console.error('Error undoing:', error);
      this.showToast('Failed to undo', 'error');
    } finally {
      this.hideLoading();
    }
  }

  async confirmEndGame() {
    if (!confirm('Are you sure you want to end this game? This cannot be undone.')) {
      return;
    }

    this.showLoading();

    try {
      const response = await fetch(`/api/games/${this.currentGame.id}/end`, {
        method: 'POST',
        headers: {
          'x-device-token': this.deviceToken
        }
      });

      if (!response.ok) {
        throw new Error('Failed to end game');
      }

      const result = await response.json();

      this.showToast('Game ended!', 'success');

      // Reset and go back to create screen
      this.currentGame = null;
      this.players = [];
      this.tasks = [];
      this.showScreen('create-game');

      // Update URL
      window.history.pushState({}, '', '/assistant');
    } catch (error) {
      console.error('Error ending game:', error);
      this.showToast('Failed to end game', 'error');
    } finally {
      this.hideLoading();
    }
  }

  previewScoreboard() {
    const modal = document.getElementById('preview-modal');
    const iframe = document.getElementById('preview-iframe');

    if (modal && iframe) {
      iframe.src = `/scoreboard/${this.currentGame.id}`;
      modal.classList.remove('hidden');
    }
  }

  async updateGameSetting(setting, value) {
    try {
      const response = await fetch(`/api/games/${this.currentGame.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-device-token': this.deviceToken
        },
        body: JSON.stringify({
          [setting]: value
        })
      });

      if (!response.ok) {
        throw new Error('Failed to update setting');
      }

      this.showToast('Setting updated', 'success');
    } catch (error) {
      console.error('Error updating setting:', error);
      this.showToast('Failed to update setting', 'error');
    }
  }

  updateSettings() {
    // Update theme select
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect && this.currentGame) {
      themeSelect.value = this.currentGame.theme || 'light';
    }

    // Update sound checkbox
    const soundEnabled = document.getElementById('sound-enabled');
    if (soundEnabled && this.currentGame) {
      soundEnabled.checked = this.currentGame.sound_enabled !== false;
    }
  }

  generateQRCode() {
    // This would normally fetch from server
    // For now, just show placeholder
    const qrDiv = document.getElementById('settings-qr');
    if (qrDiv) {
      qrDiv.innerHTML = '<p>QR Code</p>';
    }
  }

  updateShareUrls() {
    const scoreboardUrl = `${window.location.origin}/scoreboard/${this.currentGame.id}`;

    const urlInput = document.getElementById('scoreboard-url');
    if (urlInput) {
      urlInput.value = scoreboardUrl;
    }
  }

  async exportGame(format) {
    try {
      const response = await fetch(`/api/games/${this.currentGame.id}/export?format=${format}`);

      if (!response.ok) {
        throw new Error('Failed to export');
      }

      const data = format === 'csv' ? await response.text() : await response.json();

      // Create download
      const blob = new Blob(
        [format === 'csv' ? data : JSON.stringify(data, null, 2)],
        { type: format === 'csv' ? 'text/csv' : 'application/json' }
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `game-${this.currentGame.id}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      this.showToast('Export completed', 'success');
    } catch (error) {
      console.error('Export error:', error);
      this.showToast('Export failed', 'error');
    }
  }

  copyToClipboard(inputId) {
    const input = document.getElementById(inputId);
    if (input) {
      input.select();
      document.execCommand('copy');
      this.showToast('Copied to clipboard!', 'success');
    }
  }

  switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.add('hidden');
    });

    const tabContent = document.getElementById(`${tabName}-tab`);
    if (tabContent) {
      tabContent.classList.remove('hidden');
    }
  }

  showScreen(screenName) {
    document.querySelectorAll('.screen').forEach(screen => {
      screen.classList.add('hidden');
    });

    const screen = document.getElementById(`${screenName}-screen`);
    if (screen) {
      screen.classList.remove('hidden');
    }

    this.currentScreen = screenName;
  }

  async loadRecentGames() {
    try {
      const response = await fetch(`/api/games/device/${this.deviceToken}`);

      if (!response.ok) {
        throw new Error('Failed to load recent games');
      }

      const games = await response.json();

      const container = document.getElementById('recent-games');
      if (!container) return;

      if (games.length === 0) {
        container.innerHTML = '<p class="empty-state">No recent games found</p>';
        return;
      }

      container.innerHTML = '';
      games.forEach(game => {
        const gameEl = document.createElement('div');
        gameEl.className = 'recent-game-item';
        gameEl.innerHTML = `
          <h4>${game.name}</h4>
          <p>Created: ${new Date(game.created_at).toLocaleDateString()}</p>
          <button class="btn-secondary" onclick="assistant.resumeGame('${game.id}')">Resume</button>
        `;
        container.appendChild(gameEl);
      });
    } catch (error) {
      console.error('Error loading recent games:', error);
    }
  }

  async resumeGame(gameId) {
    this.currentGame = { id: gameId };
    socketClient.joinGame(gameId);
    await this.loadGame(gameId);
    this.showScreen('game');
    window.history.pushState({}, '', `/assistant/${gameId}`);
  }

  async checkForActiveGame() {
    // Check if there's a game ID in the URL
    const pathParts = window.location.pathname.split('/');
    const gameId = pathParts[pathParts.length - 1];

    if (gameId && gameId !== 'assistant') {
      await this.resumeGame(gameId);
    }
  }

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  showLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      overlay.classList.remove('hidden');
    }
  }

  hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      overlay.classList.add('hidden');
    }
  }
}

// Create global instance
let assistant;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  assistant = new Assistant();
});
