/**
 * Socket.io Client Wrapper
 * Provides a centralized socket connection management for the application
 */

class SocketClient {
  constructor() {
    this.socket = null;
    this.connected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.eventHandlers = new Map();
    this.rooms = new Set();
    this.pendingEmissions = [];
    this.connectionTimeout = null;
    this.pingInterval = null;
    this.lastPong = Date.now();
  }

  /**
   * Connect to the socket server
   * @param {Object} options - Connection options
   * @returns {Promise} Resolves when connected
   */
  connect(options = {}) {
    return new Promise((resolve, reject) => {
      if (this.socket && this.connected) {
        console.log('Socket already connected');
        resolve(this.socket);
        return;
      }

      try {
        // Initialize socket connection with options
        this.socket = io({
          reconnection: true,
          reconnectionAttempts: this.maxReconnectAttempts,
          reconnectionDelay: this.reconnectDelay,
          reconnectionDelayMax: 5000,
          timeout: 20000,
          transports: ['websocket', 'polling'],
          ...options
        });

        // Set up connection timeout
        this.connectionTimeout = setTimeout(() => {
          this.disconnect();
          reject(new Error('Connection timeout'));
        }, 30000);

        // Set up event listeners
        this.setupBaseListeners(resolve, reject);
        
        // Start heartbeat monitoring
        this.startHeartbeat();

      } catch (error) {
        console.error('Failed to initialize socket:', error);
        reject(error);
      }
    });
  }

  /**
   * Set up base socket event listeners
   */
  setupBaseListeners(resolveConnection, rejectConnection) {
    // Connection established
    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket.id);
      this.connected = true;
      this.reconnectAttempts = 0;
      
      // Clear connection timeout
      if (this.connectionTimeout) {
        clearTimeout(this.connectionTimeout);
        this.connectionTimeout = null;
      }

      // Rejoin rooms after reconnection
      this.rejoinRooms();
      
      // Process any pending emissions
      this.processPendingEmissions();
      
      // Trigger any registered connect handlers
      this.triggerHandlers('connect', this.socket.id);
      
      if (resolveConnection) {
        resolveConnection(this.socket);
      }
    });

    // Connection lost
    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      this.connected = false;
      
      // Stop heartbeat monitoring
      this.stopHeartbeat();
      
      // Trigger disconnect handlers
      this.triggerHandlers('disconnect', reason);
      
      // Handle reconnection based on reason
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, reconnect manually
        console.log('Server disconnected, attempting reconnection...');
        setTimeout(() => this.reconnect(), this.reconnectDelay);
      }
    });

    // Connection error
    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached');
        this.triggerHandlers('max_reconnect_failed', error);
        
        if (rejectConnection) {
          rejectConnection(error);
        }
      }
      
      this.triggerHandlers('connect_error', error);
    });

    // Reconnection attempts
    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`Reconnection attempt ${attemptNumber}`);
      this.triggerHandlers('reconnect_attempt', attemptNumber);
    });

    // Successful reconnection
    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`Reconnected after ${attemptNumber} attempts`);
      this.triggerHandlers('reconnect', attemptNumber);
    });

    // Handle pong responses for heartbeat
    this.socket.on('pong', () => {
      this.lastPong = Date.now();
    });

    // Handle custom errors from server
    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
      this.triggerHandlers('socket-error', error);
    });
  }

  /**
   * Start heartbeat monitoring to detect stale connections
   */
  startHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
    }

    this.pingInterval = setInterval(() => {
      if (this.connected) {
        const now = Date.now();
        
        // Check if we've received a pong recently
        if (now - this.lastPong > 60000) {
          console.warn('Socket connection appears stale, reconnecting...');
          this.reconnect();
          return;
        }

        // Send ping
        this.socket.emit('ping');
      }
    }, 30000);
  }

  /**
   * Stop heartbeat monitoring
   */
  stopHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  /**
   * Disconnect from the socket server
   */
  disconnect() {
    if (this.socket) {
      console.log('Disconnecting socket...');
      
      // Stop heartbeat
      this.stopHeartbeat();
      
      // Clear all timers
      if (this.connectionTimeout) {
        clearTimeout(this.connectionTimeout);
        this.connectionTimeout = null;
      }
      
      // Leave all rooms
      this.rooms.clear();
      
      // Remove all listeners to prevent memory leaks
      this.socket.removeAllListeners();
      
      // Disconnect socket
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
      
      // Clear pending emissions
      this.pendingEmissions = [];
      
      console.log('Socket disconnected and cleaned up');
    }
  }

  /**
   * Reconnect to the socket server
   */
  async reconnect() {
    this.disconnect();
    await new Promise(resolve => setTimeout(resolve, this.reconnectDelay));
    return this.connect();
  }

  /**
   * Join a room
   * @param {string} room - Room name to join
   */
  joinRoom(room) {
    if (!room) {
      console.error('Room name is required');
      return;
    }

    this.rooms.add(room);
    
    if (this.connected && this.socket) {
      this.socket.emit('join-room', room);
      console.log(`Joined room: ${room}`);
    } else {
      console.log(`Will join room '${room}' when connected`);
    }
  }

  /**
   * Leave a room
   * @param {string} room - Room name to leave
   */
  leaveRoom(room) {
    if (!room) {
      console.error('Room name is required');
      return;
    }

    this.rooms.delete(room);
    
    if (this.connected && this.socket) {
      this.socket.emit('leave-room', room);
      console.log(`Left room: ${room}`);
    }
  }

  /**
   * Join a game room
   * @param {string} gameId - Game ID to join
   */
  joinGame(gameId) {
    if (!gameId) {
      console.error('Game ID is required');
      return;
    }

    const room = `game-${gameId}`;
    this.rooms.add(room);
    
    if (this.connected && this.socket) {
      this.socket.emit('join-game', gameId);
      console.log(`Joined game: ${gameId}`);
    } else {
      console.log(`Will join game '${gameId}' when connected`);
      // Add to pending emissions
      this.pendingEmissions.push({
        event: 'join-game',
        data: gameId
      });
    }
  }

  /**
   * Leave a game room
   * @param {string} gameId - Game ID to leave
   */
  leaveGame(gameId) {
    if (!gameId) {
      console.error('Game ID is required');
      return;
    }

    const room = `game-${gameId}`;
    this.rooms.delete(room);
    
    if (this.connected && this.socket) {
      this.socket.emit('leave-game', gameId);
      console.log(`Left game: ${gameId}`);
    }
  }

  /**
   * Rejoin all rooms after reconnection
   */
  rejoinRooms() {
    if (this.rooms.size > 0 && this.connected && this.socket) {
      console.log('Rejoining rooms after reconnection...');
      
      this.rooms.forEach(room => {
        if (room.startsWith('game-')) {
          const gameId = room.replace('game-', '');
          this.socket.emit('join-game', gameId);
        } else {
          this.socket.emit('join-room', room);
        }
      });
    }
  }

  /**
   * Process pending emissions after connection
   */
  processPendingEmissions() {
    if (this.pendingEmissions.length > 0 && this.connected && this.socket) {
      console.log(`Processing ${this.pendingEmissions.length} pending emissions...`);
      
      const emissions = [...this.pendingEmissions];
      this.pendingEmissions = [];
      
      emissions.forEach(({ event, data }) => {
        this.socket.emit(event, data);
      });
    }
  }

  /**
   * Emit an event to the server
   * @param {string} event - Event name
   * @param {any} data - Event data
   * @param {function} callback - Optional callback
   */
  emit(event, data, callback) {
    if (this.connected && this.socket) {
      if (callback) {
        this.socket.emit(event, data, callback);
      } else {
        this.socket.emit(event, data);
      }
    } else {
      console.warn(`Socket not connected, queueing emission: ${event}`);
      this.pendingEmissions.push({ event, data });
    }
  }

  /**
   * Register an event handler
   * @param {string} event - Event name
   * @param {function} handler - Event handler function
   */
  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    
    this.eventHandlers.get(event).add(handler);
    
    if (this.socket) {
      this.socket.on(event, handler);
    }
  }

  /**
   * Register a one-time event handler
   * @param {string} event - Event name
   * @param {function} handler - Event handler function
   */
  once(event, handler) {
    if (this.socket) {
      this.socket.once(event, handler);
    }
  }

  /**
   * Remove an event handler
   * @param {string} event - Event name
   * @param {function} handler - Event handler function to remove
   */
  off(event, handler) {
    if (this.eventHandlers.has(event)) {
      this.eventHandlers.get(event).delete(handler);
    }
    
    if (this.socket) {
      this.socket.off(event, handler);
    }
  }

  /**
   * Remove all handlers for an event
   * @param {string} event - Event name
   */
  removeAllListeners(event) {
    if (event) {
      this.eventHandlers.delete(event);
      
      if (this.socket) {
        this.socket.removeAllListeners(event);
      }
    } else {
      // Remove all event handlers
      this.eventHandlers.clear();
      
      if (this.socket) {
        // Preserve base listeners
        const baseEvents = ['connect', 'disconnect', 'connect_error', 'reconnect', 'reconnect_attempt', 'error', 'pong'];
        
        // Get current base handlers
        const baseHandlers = {};
        baseEvents.forEach(evt => {
          baseHandlers[evt] = this.socket.listeners(evt);
        });
        
        // Remove all listeners
        this.socket.removeAllListeners();
        
        // Restore base listeners
        Object.keys(baseHandlers).forEach(evt => {
          baseHandlers[evt].forEach(handler => {
            this.socket.on(evt, handler);
          });
        });
      }
    }
  }

  /**
   * Trigger all handlers for an event
   * @param {string} event - Event name
   * @param {any} data - Event data
   */
  triggerHandlers(event, data) {
    if (this.eventHandlers.has(event)) {
      this.eventHandlers.get(event).forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in event handler for '${event}':`, error);
        }
      });
    }
  }

  /**
   * Get connection status
   * @returns {boolean} Connection status
   */
  isConnected() {
    return this.connected && this.socket && this.socket.connected;
  }

  /**
   * Get socket ID
   * @returns {string|null} Socket ID or null if not connected
   */
  getSocketId() {
    return this.socket ? this.socket.id : null;
  }

  /**
   * Clean up resources
   */
  destroy() {
    console.log('Destroying socket client...');
    
    // Stop heartbeat
    this.stopHeartbeat();
    
    // Clear all timers
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }
    
    // Disconnect socket
    this.disconnect();
    
    // Clear all data
    this.eventHandlers.clear();
    this.rooms.clear();
    this.pendingEmissions = [];
    
    console.log('Socket client destroyed');
  }
}

// Create singleton instance
const socketClient = new SocketClient();

// Handle page unload to clean up connections
window.addEventListener('beforeunload', () => {
  socketClient.destroy();
});

// Handle page visibility to manage connection
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    // Page is hidden, could disconnect after a delay to save resources
    console.log('Page hidden, maintaining connection...');
  } else {
    // Page is visible again, ensure connection
    if (!socketClient.isConnected()) {
      console.log('Page visible, checking connection...');
      socketClient.connect().catch(err => {
        console.error('Failed to reconnect on visibility change:', err);
      });
    }
  }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = socketClient;
}
