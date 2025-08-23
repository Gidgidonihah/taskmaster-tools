// Animation utilities inspired by vodbox/tm-scoreboard
class ScoreAnimations {
  constructor() {
    this.animationDuration = 2000; // 2 seconds
    this.reorderDelay = 300; // Delay between position changes
  }

  // Count-up animation for score changes
  animateScore(element, oldScore, newScore, duration = this.animationDuration) {
    if (!element) return;

    const startTime = Date.now();
    const difference = newScore - oldScore;

    const animate = () => {
      const now = Date.now();
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease-out cubic function for smooth animation
      const easeOutCubic = 1 - Math.pow(1 - progress, 3);

      const currentScore = Math.round(oldScore + (difference * easeOutCubic));
      element.textContent = currentScore;

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        element.textContent = newScore;

        // Add pulse effect when complete
        element.classList.add('score-updated');
        setTimeout(() => {
          element.classList.remove('score-updated');
        }, 300);
      }
    };

    // Add animating class
    element.classList.add('animating');

    // Start animation
    requestAnimationFrame(animate);

    // Remove animating class when done
    setTimeout(() => {
      element.classList.remove('animating');
    }, duration);
  }

  // Reorder players based on score using FLIP animation technique
  reorderPlayers(container, players) {
    if (!container) return;

    console.debug('Starting reorder animation for', players.length, 'players');

    // Get current player elements
    const playerElements = Array.from(container.querySelectorAll('.player'));

    // Create a map of player IDs to elements
    const elementMap = new Map();
    playerElements.forEach(el => {
      const playerId = el.getAttribute('data-player-id');
      if (playerId) {
        elementMap.set(parseInt(playerId), el);
      }
    });

    // Sort players by score (lowest to highest, so highest appears on the right)
    const sortedPlayers = [...players].sort((a, b) => a.total_score - b.total_score);

    // FLIP Step 1: First - record current positions
    const firstPositions = new Map();
    playerElements.forEach(el => {
      const playerId = parseInt(el.getAttribute('data-player-id'));
      const rect = el.getBoundingClientRect();
      firstPositions.set(playerId, {
        left: rect.left,
        top: rect.top
      });
    });

    // FLIP Step 2: Last - reorder DOM elements
    const positions = [];
    sortedPlayers.forEach((player, index) => {
      const element = elementMap.get(player.id);
      if (element) {
        // Move element to new position in DOM
        container.appendChild(element);
        positions.push({
          element,
          player,
          playerId: player.id,
          oldRank: parseInt(element.querySelector('.rank-number')?.textContent || 0),
          newRank: index + 1
        });
      }
    });

    // FLIP Step 3: Invert - calculate the delta and apply inverse transform
    const lastPositions = new Map();
    positions.forEach(({ element, playerId }) => {
      const rect = element.getBoundingClientRect();
      lastPositions.set(playerId, {
        left: rect.left,
        top: rect.top
      });
    });

    // Apply inverse transforms to all elements that moved
    positions.forEach(({ element, playerId }) => {
      const first = firstPositions.get(playerId);
      const last = lastPositions.get(playerId);

      if (first && last) {
        const deltaX = first.left - last.left;
        const deltaY = first.top - last.top;

        if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
          // Apply the inverse transform immediately (no transition)
          element.style.transition = '';
          element.style.transform = `translate(${deltaX}px, ${deltaY}px)`;

          console.debug(`Player ${playerId}: Moving from (${first.left}, ${first.top}) to (${last.left}, ${last.top})`);
          console.debug(`Applied inverse transform: translate(${deltaX}px, ${deltaY}px)`);
        }
      }
    });

    // Force a reflow to ensure transforms are applied
    void container.offsetWidth;

    // FLIP Step 4: Play - animate to identity transform
    requestAnimationFrame(() => {
      positions.forEach(({ element, playerId, oldRank, newRank }) => {
        const first = firstPositions.get(playerId);
        const last = lastPositions.get(playerId);

        if (first && last) {
          const deltaX = first.left - last.left;
          const deltaY = first.top - last.top;

          if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
            // Now add transition and animate to identity
            element.style.transition = 'transform 1.5s cubic-bezier(0.4, 0, 0.2, 1)';
            element.style.transform = '';

            console.debug(`Animating player ${playerId} to identity transform`);
          }
        }

        // Update rank if it changed
        if (oldRank !== newRank) {
          this.updateRank(element, oldRank, newRank);
        }
      });

      // Clean up after animation completes
      setTimeout(() => {
        positions.forEach(({ element }) => {
          element.style.transition = '';
          element.style.transform = '';
        });
        console.debug('Animation cleanup complete');
      }, 1500);

      // Update leader status
      this.updateLeaderStatus(positions);
    });
  }

  // Update rank with animation
  updateRank(element, oldRank, newRank) {
    const rankEl = element.querySelector('.rank-number');
    if (!rankEl) return;

    rankEl.classList.add('rank-changing');

    setTimeout(() => {
      rankEl.textContent = newRank;
      rankEl.classList.remove('rank-changing');
      rankEl.classList.add('rank-changed');

      if (newRank < oldRank) {
        element.classList.add('moved-up');
      } else if (newRank > oldRank) {
        element.classList.add('moved-down');
      }

      setTimeout(() => {
        rankEl.classList.remove('rank-changed');
        element.classList.remove('moved-up', 'moved-down');
      }, 500);
    }, 300);
  }

  // Animate individual player position (deprecated - kept for compatibility)
  animatePlayerPosition(position) {
    // This method is now handled within reorderPlayers
    // Kept for backward compatibility
  }

  // Update leader status (larger frame for 1st place)
  updateLeaderStatus(positions) {
    const max_score = positions.reduce((max, pos) => Math.max(max, pos.player.total_score), 0);
    positions.forEach(pos => {
      const frameContainer = pos.element.querySelector('.frame-container');
      if (!frameContainer) return;

      if (pos.player.total_score == max_score) {
        if (!pos.element.classList.contains('leader')) {
          pos.element.classList.add('leader');
        }
      } else {
        pos.element.classList.remove('leader');
      }
    });
  }

  // Get current X transform value
  getTransformX(transform) {
    if (!transform) return 0;

    const match = transform.match(/translateX\(([^)]+)px\)/);
    return match ? parseFloat(match[1]) : 0;
  }

  // Celebrate task winner
  celebrateWinner(playerId) {
    const element = document.querySelector(`[data-player-id="${playerId}"]`);
    if (!element) return;

    // Add celebration class
    element.classList.add('celebrating');

    // Create confetti effect
    this.createConfetti(element);

    // Remove celebration after animation
    setTimeout(() => {
      element.classList.remove('celebrating');
    }, 3000);
  }

  // Create confetti effect for celebrations
  createConfetti(element) {
    const rect = element.getBoundingClientRect();
    const confettiCount = 30;

    for (let i = 0; i < confettiCount; i++) {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      confetti.style.left = `${rect.left + rect.width / 2}px`;
      confetti.style.top = `${rect.top}px`;
      confetti.style.setProperty('--random-x', `${(Math.random() - 0.5) * 200}px`);
      confetti.style.setProperty('--random-y', `${Math.random() * -300}px`);
      confetti.style.backgroundColor = this.getRandomColor();
      confetti.style.animationDelay = `${Math.random() * 0.3}s`;

      document.body.appendChild(confetti);

      // Remove confetti after animation
      setTimeout(() => {
        confetti.remove();
      }, 3000);
    }
  }

  // Get random color for confetti
  getRandomColor() {
    const colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  // Pulse animation for updates
  pulseElement(element) {
    element.classList.add('pulse');
    setTimeout(() => {
      element.classList.remove('pulse');
    }, 600);
  }

  // Shake animation for errors
  shakeElement(element) {
    element.classList.add('shake');
    setTimeout(() => {
      element.classList.remove('shake');
    }, 500);
  }

  // Fade in animation
  fadeIn(element, duration = 300) {
    element.style.opacity = '0';
    element.style.display = 'block';

    const start = Date.now();

    const animate = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);

      element.style.opacity = progress;

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }

  // Fade out animation
  fadeOut(element, duration = 300) {
    const start = Date.now();
    const initialOpacity = parseFloat(element.style.opacity) || 1;

    const animate = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);

      element.style.opacity = initialOpacity * (1 - progress);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        element.style.display = 'none';
        element.style.opacity = '';
      }
    };

    requestAnimationFrame(animate);
  }

  // Slide animation
  slideIn(element, direction = 'left', duration = 500) {
    const start = Date.now();
    const distance = direction === 'left' || direction === 'right' ? window.innerWidth : window.innerHeight;
    const sign = direction === 'left' || direction === 'top' ? -1 : 1;
    const axis = direction === 'left' || direction === 'right' ? 'X' : 'Y';

    element.style.transform = `translate${axis}(${sign * distance}px)`;
    element.style.display = 'block';

    const animate = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);

      // Ease-out cubic
      const easeOutCubic = 1 - Math.pow(1 - progress, 3);

      const currentPos = sign * distance * (1 - easeOutCubic);
      element.style.transform = `translate${axis}(${currentPos}px)`;

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        element.style.transform = '';
      }
    };

    requestAnimationFrame(animate);
  }
}

// Create global instance
const animations = new ScoreAnimations();

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = animations;
}
