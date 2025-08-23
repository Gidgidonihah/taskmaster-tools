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

  // Reorder players based on score
  reorderPlayers(container, players) {
    if (!container) return;
    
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
    
    // Sort players by score
    const sortedPlayers = [...players].sort((a, b) => b.total_score - a.total_score);
    
    // Calculate new positions
    const positions = [];
    const playerWidth = 280; // Width of player element + margin
    const startX = 30; // Starting X position
    
    sortedPlayers.forEach((player, index) => {
      const element = elementMap.get(player.id);
      if (element) {
        const newX = startX + (index * playerWidth);
        const currentTransform = element.style.transform;
        const currentX = this.getTransformX(currentTransform);
        
        positions.push({
          element,
          player,
          oldX: currentX,
          newX,
          oldRank: parseInt(element.querySelector('.rank-number')?.textContent || 0),
          newRank: index + 1
        });
      }
    });
    
    // Animate position changes
    positions.forEach((pos, index) => {
      setTimeout(() => {
        this.animatePlayerPosition(pos);
      }, index * this.reorderDelay);
    });
    
    // Update leader status
    this.updateLeaderStatus(positions);
  }

  // Animate individual player position
  animatePlayerPosition(position) {
    const { element, newX, oldRank, newRank } = position;
    
    // Update transform
    element.style.transform = `translateX(${newX}px)`;
    
    // Update rank number with animation
    const rankEl = element.querySelector('.rank-number');
    if (rankEl && oldRank !== newRank) {
      rankEl.classList.add('rank-changing');
      
      setTimeout(() => {
        rankEl.textContent = newRank;
        rankEl.classList.remove('rank-changing');
        rankEl.classList.add('rank-changed');
        
        // Add appropriate animation based on rank change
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
  }

  // Update leader status (larger frame for 1st place)
  updateLeaderStatus(positions) {
    positions.forEach(pos => {
      const frameContainer = pos.element.querySelector('.frame-container');
      if (!frameContainer) return;
      
      if (pos.newRank === 1 && positions.length > 1) {
        // Make leader larger
        if (!pos.element.classList.contains('leader')) {
          pos.element.classList.add('leader');
          frameContainer.classList.add('larger');
        }
      } else {
        // Remove leader status
        pos.element.classList.remove('leader');
        frameContainer.classList.remove('larger', 'large');
        
        // Add "large" class for 2nd and 3rd place if close to leader
        if (pos.newRank <= 3 && positions.length > 3) {
          const leader = positions.find(p => p.newRank === 1);
          if (leader && pos.player.total_score >= leader.player.total_score * 0.9) {
            frameContainer.classList.add('large');
          }
        }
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
