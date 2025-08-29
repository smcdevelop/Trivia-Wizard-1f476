// Shared utility functions for TRIVIA-WIZARD

// Game constants
export const GAME_CONSTANTS = {
  MAX_POINTS: 1000,
  MAX_POINTS_DOUBLE: 2000,
  MIN_TIMER: 5,
  MAX_TIMER: 20,
  DEFAULT_TIMER: 15,
  FOCUS_LOSS_WARNING: 3,
  FOCUS_LOSS_PENALTY: 5,
  INTEGRITY_THRESHOLD: 0.7,
  MAX_CONCURRENT_PLAYERS: 3000,
  ATTENDANCE_POINTS_PER_GAME: 100
};

// Element types
export const ELEMENT_TYPES = {
  TRIVIA_QUESTION: 'trivia_question',
  POLL: 'poll',
  STATIC_TEXT: 'static_text',
  STATIC_IMAGE: 'static_image'
};

// Game states
export const GAME_STATES = {
  REHEARSE: 'rehearse',
  LIVE: 'live',
  ENDED: 'ended'
};

// User roles
export const USER_ROLES = {
  PRODUCER: 'producer',
  MODERATOR: 'moderator',
  PLAYER: 'player'
};

// Scoring calculation (Kahoot-style)
export function calculateScore(responseTime, questionTime, doublePoints = false) {
  const maxPoints = doublePoints ? GAME_CONSTANTS.MAX_POINTS_DOUBLE : GAME_CONSTANTS.MAX_POINTS;
  const ratio = responseTime / (questionTime * 1000); // Convert to seconds
  return Math.round(maxPoints * (1 - 0.5 * ratio));
}

// Validate email format
export function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Validate username (alphanumeric, underscores, 3-20 chars)
export function isValidUsername(username) {
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  return usernameRegex.test(username);
}

// Generate unique ID
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Format timestamp for display
export function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString();
}

// Shuffle array (for answer options)
export function shuffleArray(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Debounce function
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Throttle function
export function throttle(func, limit) {
  let inThrottle;
  return function() {
    const args = arguments;
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

// Anti-cheat utilities
export class AntiCheatMonitor {
  constructor() {
    this.focusLossCount = 0;
    this.devToolsDetected = false;
    this.integrityScore = 1.0;
    this.lastActivity = Date.now();
  }

  // Track focus loss
  onFocusLoss() {
    this.focusLossCount++;
    this.updateIntegrityScore(-0.1);
    
    if (this.focusLossCount >= GAME_CONSTANTS.FOCUS_LOSS_WARNING) {
      this.showWarning();
    }
    
    if (this.focusLossCount >= GAME_CONSTANTS.FOCUS_LOSS_PENALTY) {
      this.applyPenalty();
    }
  }

  // Detect dev tools
  detectDevTools() {
    const threshold = 160;
    
    setInterval(() => {
      if (window.outerHeight - window.innerHeight > threshold || 
          window.outerWidth - window.innerWidth > threshold) {
        if (!this.devToolsDetected) {
          this.devToolsDetected = true;
          this.updateIntegrityScore(-0.3);
          this.reportViolation('dev_tools_detected');
        }
      }
    }, 500);
  }

  // Update integrity score
  updateIntegrityScore(delta) {
    this.integrityScore = Math.max(0, Math.min(1, this.integrityScore + delta));
    
    if (this.integrityScore <= 0) {
      this.ejectPlayer();
    }
  }

  // Show warning to player
  showWarning() {
    // Implementation will be in the player interface
    console.warn('Anti-cheat warning: Focus loss detected');
  }

  // Apply penalty
  applyPenalty() {
    // Implementation will be in the player interface
    console.warn('Anti-cheat penalty: Zero points for current question');
  }

  // Report violation
  reportViolation(type) {
    // Send to server for logging
    fetch('/api/anti-cheat/violation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        timestamp: Date.now(),
        integrityScore: this.integrityScore
      })
    });
  }

  // Eject player
  ejectPlayer() {
    // Implementation will be in the player interface
    console.error('Player ejected due to integrity violations');
  }
}

// Local storage utilities
export const storage = {
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error('Error saving to localStorage:', error);
    }
  },

  get(key) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error('Error reading from localStorage:', error);
      return null;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error('Error removing from localStorage:', error);
    }
  },

  clear() {
    try {
      localStorage.clear();
    } catch (error) {
      console.error('Error clearing localStorage:', error);
    }
  }
};

// API utilities
export class ApiClient {
  constructor(baseUrl = '/api') {
    this.baseUrl = baseUrl;
    this.token = storage.get('authToken');
  }

  setToken(token) {
    this.token = token;
    storage.set('authToken', token);
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    if (this.token) {
      config.headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  async get(endpoint) {
    return this.request(endpoint);
  }

  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async put(endpoint, data) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE'
    });
  }
}

// Event emitter for real-time updates
export class EventEmitter {
  constructor() {
    this.events = {};
  }

  on(event, callback) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(callback);
  }

  off(event, callback) {
    if (!this.events[event]) return;
    this.events[event] = this.events[event].filter(cb => cb !== callback);
  }

  emit(event, data) {
    if (!this.events[event]) return;
    this.events[event].forEach(callback => callback(data));
  }
}

export default {
  GAME_CONSTANTS,
  ELEMENT_TYPES,
  GAME_STATES,
  USER_ROLES,
  calculateScore,
  isValidEmail,
  isValidUsername,
  generateId,
  formatTimestamp,
  shuffleArray,
  debounce,
  throttle,
  AntiCheatMonitor,
  storage,
  ApiClient,
  EventEmitter
};
