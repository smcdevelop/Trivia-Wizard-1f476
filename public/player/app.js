// Trivia Wizard Player App - v2.5 (fix undefined tabName in event handler)
console.log('📱 Player app.js loaded successfully - v2.5');

// Use global Firebase instances from compat SDK
let auth, database, functions;

// Initialize Firebase instances after Firebase is loaded
function initializeFirebaseInstances() {
  if (typeof firebase !== 'undefined' && firebase.apps.length > 0) {
    auth = firebase.auth();
    database = firebase.database();
    functions = firebase.functions();
    console.log('🔥 Firebase instances created (auth, database, functions)');
    return true;
  }
  return false;
}

// Simple utility classes to replace imports
class ApiClient {
  constructor() {
    this.token = null;
  }
  setToken(token) {
    this.token = token;
  }
}

class AntiCheatMonitor {
  constructor() {
    this.violations = [];
  }
  detectDevTools() {
    // Basic dev tools detection
  }
  reportViolation(type) {
    this.violations.push({ type, timestamp: Date.now() });
  }
  onFocusLoss() {
    this.reportViolation('focus_loss');
  }
}

class EventEmitter {
  constructor() {
    this.events = {};
  }
  on(event, callback) {
    if (!this.events[event]) this.events[event] = [];
    this.events[event].push(callback);
  }
  emit(event, data) {
    if (this.events[event]) {
      this.events[event].forEach(callback => callback(data));
    }
  }
}

const storage = {
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key)
};

const GAME_CONSTANTS = {
  ATTENDANCE_POINTS_PER_GAME: 10,
  FOCUS_LOSS_WARNING: 3,
  FOCUS_LOSS_PENALTY: 5,
  DEFAULT_TIMER: 15
};

const ELEMENT_TYPES = {
  QUESTION: 'question',
  IMAGE: 'image',
  VIDEO: 'video'
};

function shuffleArray(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleTimeString();
}

class TriviaWizardPlayer {
  constructor() {
    this.apiClient = new ApiClient();
    this.antiCheat = new AntiCheatMonitor();
    this.eventEmitter = new EventEmitter();
    this.currentUser = null;
    this.currentGame = null;
    this.currentQuestion = null;
    this.playerProfile = null;
    this.gameState = {};
    this.chatMessages = [];
    this.gameEventsListener = null;
    this.currentGameId = null;
    this.isAnswered = false;
    this.responseStartTime = null;
    this.focusLossCount = 0;
    this.integrityScore = 1.0;
    this.soundEnabled = true;
    this.audioContext = null;
    this.isOnline = navigator.onLine;
    this.offlineQueue = [];
    this.performanceMetrics = {
      loadTime: 0,
      responseTime: 0,
      questionsAnswered: 0,
      correctAnswers: 0,
      averageResponseTime: 0
    };
    
    this.init();
  }

  async init() {
    try {
      console.log('🚀 Starting player initialization...');
      const initStartTime = performance.now();
      
      // Show loading screen
      this.showLoading();
      
      // Add timeout to prevent infinite loading
      const initTimeout = setTimeout(() => {
        console.error('⚠️ Player initialization timeout - forcing login screen');
        this.showLogin();
      }, 5000);
      
      // Initialize anti-cheat monitoring
      this.initAntiCheat();
      
      // Initialize audio system
      this.initAudio();
      
      // Set up offline/online detection
      this.setupOfflineHandling();
      
      // Set up keyboard shortcuts
      this.setupKeyboardShortcuts();
      
      // Wait for Firebase to be initialized with retry logic
      const waitForFirebase = () => {
        if (!initializeFirebaseInstances()) {
          console.log('⏳ Waiting for Firebase to load...');
          setTimeout(waitForFirebase, 100);
          return;
        }

        // Set up authentication listener with error handling
        try {
          console.log('🔐 Setting up Firebase auth listener...');
          auth.onAuthStateChanged((user) => {
            clearTimeout(initTimeout);
            console.log('👤 Auth state changed:', user ? 'User logged in' : 'No user');
            if (user) {
              this.handleAuthSuccess(user);
            } else {
              this.showLogin();
            }
          });
        } catch (authError) {
          console.error('🚨 Firebase auth error:', authError);
          clearTimeout(initTimeout);
          this.showLogin();
        }
      };
      
      waitForFirebase();
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Connect to current game if available
      await this.connectToCurrentGame();
      
      clearTimeout(initTimeout);
      
      // Record performance metrics
      this.performanceMetrics.loadTime = performance.now() - initStartTime;
      
      console.log('✅ Player initialization complete');
    } catch (error) {
      console.error('❌ Player initialization failed:', error);
      this.showError('Failed to initialize player');
    }
  }

  showLoading() {
    document.getElementById('loading-screen').classList.remove('hidden');
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-app').classList.add('hidden');
  }

  showLogin() {
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('main-app').classList.add('hidden');
  }

  showMainApp() {
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    
    // Initialize default tab after showing main app
    setTimeout(() => {
      this.switchTab('answer');
    }, 100);
  }

  async handleAuthSuccess(user) {
    try {
      this.currentUser = user;
      console.log('✅ Player authenticated:', user.email);
      
      // Load player profile from Firebase
      await this.loadPlayerProfile();
      
      // Set up real-time listeners for game state
      this.setupRealtimeListeners();
      
      // Set up presence tracking
      this.setupPresence();
      
      // Show main app
      this.showMainApp();
      
      // Load prizes data
      await this.loadPrizes();
      
      // Check for active game and award attendance points
      await this.checkActiveGame();
      
    } catch (error) {
      console.error('Authentication error:', error);
      this.showError('Authentication failed: ' + error.message);
    }
  }

  async loadPlayerProfile() {
    try {
      // Load profile from Firebase Realtime Database
      const profileRef = database.ref(`players/${this.currentUser.uid}`);
      const snapshot = await profileRef.once('value');
      
      if (snapshot.exists()) {
        this.playerProfile = snapshot.val();
      } else {
        // Create new profile
        const newProfile = {
          username: this.currentUser.displayName || 'Player',
          email: this.currentUser.email,
          attendancePoints: 0,
          gamesPlayed: 0,
          bestRank: null,
          createdAt: Date.now()
        };
        
        await profileRef.set(newProfile);
        this.playerProfile = newProfile;
      }
      
      this.updateAccountDisplay();
      console.log('✅ Player profile loaded:', this.playerProfile.username);
      
    } catch (error) {
      console.error('Error loading player profile:', error);
      // Create minimal profile to continue
      this.playerProfile = {
        username: this.currentUser.displayName || 'Player',
        email: this.currentUser.email,
        attendancePoints: 0,
        gamesPlayed: 0,
        bestRank: null
      };
      this.updateAccountDisplay();
    }
  }

  setupEventListeners() {
    // Login
    document.getElementById('google-login').addEventListener('click', () => this.loginWithGoogle());
    document.getElementById('apple-login').addEventListener('click', () => this.loginWithApple());
    document.getElementById('facebook-login').addEventListener('click', () => this.loginWithFacebook());
    document.getElementById('email-login-btn').addEventListener('click', () => this.loginWithEmail());
    document.getElementById('forgot-password').addEventListener('click', () => this.resetPassword());
    
    // Registration
    document.getElementById('create-account').addEventListener('click', (e) => {
      e.preventDefault();
      this.showRegistrationForm();
    });
    document.getElementById('back-to-login').addEventListener('click', (e) => {
      e.preventDefault();
      this.showLoginForm();
    });
    document.getElementById('register-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.registerWithEmail();
    });

    // Tab navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
      if (btn && btn.addEventListener) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          if (e.currentTarget && e.currentTarget.dataset) {
            const tabName = e.currentTarget.dataset.tab;
            console.log(`🖱️ Tab button clicked: ${tabName}`);
            this.switchTab(tabName);
          } else {
            console.warn('⚠️ Tab button clicked but no dataset found');
          }
        });
      }
    });

    // Livestream controls
    document.getElementById('livestream-placeholder').addEventListener('click', () => this.startLivestream());
    document.getElementById('toggle-stream').addEventListener('click', () => this.toggleStream());
    document.getElementById('toggle-audio').addEventListener('click', () => this.toggleAudio());
    document.getElementById('toggle-hd').addEventListener('click', () => this.toggleHD());

    // Chat
    document.getElementById('chat-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.sendChatMessage();
    });
    document.getElementById('send-chat').addEventListener('click', () => this.sendChatMessage());

    // Account management
    document.getElementById('save-profile').addEventListener('click', () => this.saveProfile());
    document.getElementById('logout-btn').addEventListener('click', () => this.logout());
    document.getElementById('delete-account').addEventListener('click', () => this.deleteAccount());
    
    // Help tutorial
    document.getElementById('start-tutorial').addEventListener('click', () => this.startTutorial());
    
    // Sign out buttons
    document.getElementById('header-signout').addEventListener('click', () => this.signOut());
    document.getElementById('logout-btn').addEventListener('click', () => this.signOut());

    // Modal
    document.getElementById('modal-close').addEventListener('click', () => this.hideModal());
    document.getElementById('modal-cancel').addEventListener('click', () => this.hideModal());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.hideModal();
    });

    // Prevent text selection and copy/paste
    document.addEventListener('selectstart', (e) => {
      e.preventDefault();
      this.antiCheat.reportViolation('text_selection_attempt');
    });

    document.addEventListener('copy', (e) => {
      e.preventDefault();
      this.antiCheat.reportViolation('copy_attempt');
    });

    document.addEventListener('paste', (e) => {
      e.preventDefault();
      this.antiCheat.reportViolation('paste_attempt');
    });

    // Focus tracking
    window.addEventListener('blur', () => this.handleFocusLoss());
    window.addEventListener('focus', () => this.handleFocusGain());

    // Prevent page unload during active game
    window.addEventListener('beforeunload', (e) => {
      if (this.currentGame && this.gameState.status === 'live') {
        e.preventDefault();
        e.returnValue = '';
        this.antiCheat.reportViolation('page_unload_attempt');
      }
    });
  }

  initAntiCheat() {
    // Start dev tools detection
    this.antiCheat.detectDevTools();
    
    // Monitor for suspicious behavior
    setInterval(() => {
      this.updateIntegrityDisplay();
    }, 1000);
  }

  handleFocusLoss() {
    if (this.currentGame && this.gameState.status === 'live') {
      this.focusLossCount++;
      this.antiCheat.onFocusLoss();
      
      if (this.focusLossCount >= GAME_CONSTANTS.FOCUS_LOSS_WARNING) {
        this.showWarning('Focus loss detected! Keep the game window active.');
      }
      
      if (this.focusLossCount >= GAME_CONSTANTS.FOCUS_LOSS_PENALTY) {
        this.isAnswered = true; // Prevent answering current question
        this.showWarning('Too many focus losses! Zero points for this question.');
      }
    }
  }

  handleFocusGain() {
    // Reset some anti-cheat measures when focus is regained
  }

  updateIntegrityDisplay() {
    const integrityFill = document.getElementById('integrity-fill');
    const integrityText = document.querySelector('.integrity-text');
    
    if (integrityFill && integrityText) {
      const percentage = Math.round(this.integrityScore * 100);
      integrityFill.style.width = `${percentage}%`;
      integrityText.textContent = `Integrity: ${percentage}%`;
      
      if (percentage < 50) {
        integrityFill.style.background = 'var(--danger-color)';
      } else if (percentage < 80) {
        integrityFill.style.background = 'var(--warning-color)';
      } else {
        integrityFill.style.background = 'var(--success)';
      }
    }
  }

  async loginWithGoogle() {
    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      await auth.signInWithPopup(provider);
    } catch (error) {
      console.error('Google login error:', error);
      this.showError('Google login failed');
    }
  }

  async loginWithApple() {
    this.showError('Apple login is not currently available. Please use email or Google login.');
  }

  async loginWithFacebook() {
    this.showError('Facebook login is not currently available. Please use email or Google login.');
  }

  async loginWithEmail() {
    try {
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      
      if (!email || !password) {
        this.showError('Please enter email and password');
        return;
      }
      
      await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
      console.error('Email login error:', error);
      console.error('Error code:', error.code);
      
      let errorMessage = 'Login failed. Please check your credentials.';
      
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        errorMessage = 'User Email Is Not Registered. Please Create An Account by clicking \'Create Account\'.';
      } else if (error.code === 'auth/wrong-password') {
        errorMessage = 'Incorrect password. Please try again or reset your password.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      } else if (error.code === 'auth/user-disabled') {
        errorMessage = 'This account has been disabled. Please contact support.';
      }
      
      console.log('Using error message:', errorMessage);
      this.showError(errorMessage);
    }
  }

  async createAccount() {
    // Implementation for account creation modal
    this.showModal('Create Account', 'Account creation will be implemented here.');
  }

  async forgotPassword() {
    const email = document.getElementById('email').value;
    if (!email) {
      this.showError('Please enter your email address');
      return;
    }
    
    try {
      await auth.sendPasswordResetEmail(email);
      this.showSuccess('Password reset email sent!');
    } catch (error) {
      console.error('Password reset error:', error);
      this.showError('Failed to send password reset email');
    }
  }

  setupRealtimeListeners() {
    // Listen for active game changes
    const activeGameRef = database.ref('activeGame');
    activeGameRef.on('value', async (snapshot) => {
      const activeGameId = snapshot.val();
      if (activeGameId) {
        console.log('🎮 Active game detected:', activeGameId);
        await this.loadActiveGame(activeGameId);
      } else {
        console.log('⏸️ No active game');
        this.showWaitingState();
      }
    });

    // Listen for chat messages
    const chatRef = database.ref('chat');
    chatRef.on('value', (snapshot) => {
      const messages = snapshot.val();
      if (messages) {
        this.updateChatDisplay(Object.values(messages));
      }
    });

    // Listen for player count
    const playerCountRef = database.ref('playerCount');
    playerCountRef.on('value', (snapshot) => {
      const count = snapshot.val() || 0;
      this.updatePlayerCount(count);
    });
  }

  setupPresence() {
    const presenceRef = database.ref(`presence/${this.currentUser.uid}`);
    
    // Set user as online
    presenceRef.set({
      online: true,
      lastSeen: firebase.database.ServerValue.TIMESTAMP
    });
    
    // Remove presence when user disconnects
    presenceRef.onDisconnect().remove();
  }

  async checkActiveGame() {
    try {
      const activeGameRef = database.ref('activeGame');
      const snapshot = await activeGameRef.once('value');
      
      if (snapshot.exists()) {
        const activeGameId = snapshot.val();
        console.log('🎮 Found active game on login:', activeGameId);
        await this.loadActiveGame(activeGameId);
      } else {
        console.log('⏸️ No active game found');
        this.showWaitingState();
      }
    } catch (error) {
      console.error('Error checking active game:', error);
      this.showWaitingState();
    }
  }

  async loadActiveGame(gameId) {
    try {
      const gameRef = database.ref(`games/${gameId}`);
      const snapshot = await gameRef.once('value');
      
      if (snapshot.exists()) {
        const gameData = snapshot.val();
        this.currentGame = gameData;
        this.gameState = gameData;
        
        console.log('✅ Game loaded:', gameData.status);
        
        // Set up listener for this specific game
        gameRef.on('value', (snapshot) => {
          const updatedGame = snapshot.val();
          if (updatedGame) {
            this.handleGameStateUpdate(updatedGame);
          }
        });
        
        // Award attendance points if game is live
        if (gameData.status === 'live') {
          await this.awardAttendancePoints();
        }
        
        // Update UI based on game state
        this.handleGameStateUpdate(gameData);
      }
    } catch (error) {
      console.error('Error loading active game:', error);
      this.showWaitingState();
    }
  }

  async awardAttendancePoints() {
    try {
      // Award points for joining a live game
      if (this.gameState.status === 'live') {
        const points = 10; // GAME_CONSTANTS.ATTENDANCE_POINTS_PER_GAME
        
        // Update player profile with attendance points
        const profileRef = database.ref(`players/${this.currentUser.uid}`);
        const currentPoints = this.playerProfile.attendancePoints || 0;
        
        await profileRef.update({
          attendancePoints: currentPoints + points,
          lastAttendance: Date.now()
        });
        
        this.playerProfile.attendancePoints = currentPoints + points;
        this.updateAccountDisplay();
        
        this.showSuccess(`+${points} attendance points for joining live game!`);
      }
    } catch (error) {
      console.error('Error awarding attendance points:', error);
    }
  }

  handleGameStateUpdate(gameState) {
    this.gameState = gameState;
    
    if (gameState.currentElement) {
      this.displayQuestion(gameState.currentElement);
    } else {
      this.showWaitingState();
    }
    
    // Update game status display
    this.updateGameStatus();
  }

  displayQuestion(element) {
    this.currentQuestion = element;
    this.isAnswered = false;
    this.responseStartTime = Date.now();
    this.focusLossCount = 0; // Reset for new question
    
    // Hide waiting state, show question
    document.getElementById('waiting-state').classList.add('hidden');
    document.getElementById('question-state').classList.remove('hidden');
    document.getElementById('result-state').classList.add('hidden');
    
    // Update question content
    document.getElementById('question-number').textContent = `Question ${element.order}`;
    document.getElementById('question-category').textContent = element.category || 'General';
    document.getElementById('question-text').textContent = element.question;
    
    // Handle question image
    const questionImage = document.getElementById('question-image');
    if (element.image) {
      questionImage.src = element.image;
      questionImage.classList.remove('hidden');
    } else {
      questionImage.classList.add('hidden');
    }
    
    // Handle sponsor logo
    const sponsorLogo = document.getElementById('sponsor-logo');
    if (element.sponsorLogo) {
      sponsorLogo.querySelector('img').src = element.sponsorLogo;
      sponsorLogo.classList.remove('hidden');
    } else {
      sponsorLogo.classList.add('hidden');
    }
    
    // Display answer options
    this.displayAnswerOptions(element.options);
    
    // Start timer
    this.startQuestionTimer(element.timer || GAME_CONSTANTS.DEFAULT_TIMER);
  }

  displayAnswerOptions(options) {
    const container = document.getElementById('answer-options');
    container.innerHTML = '';
    
    // Shuffle options if enabled
    const shuffledOptions = this.gameState.shuffleAnswers ? shuffleArray(options) : options;
    
    shuffledOptions.forEach((option, index) => {
      const button = document.createElement('button');
      button.className = 'answer-btn';
      button.dataset.optionId = option.id;
      
      button.innerHTML = `
        <span class="answer-letter">${String.fromCharCode(65 + index)}</span>
        <span class="answer-text">${option.text}</span>
      `;
      
      button.addEventListener('click', () => this.selectAnswer(option.id));
      container.appendChild(button);
    });
  }

  startQuestionTimer(duration) {
    const timerText = document.getElementById('timer-text');
    let timeLeft = duration;
    
    const timer = setInterval(() => {
      timerText.textContent = timeLeft;
      
      // Play timer sound for last 5 seconds
      if (timeLeft <= 5 && timeLeft > 0) {
        this.playTimerSound();
      }
      
      timeLeft--;
      
      if (timeLeft < 0) {
        clearInterval(timer);
        this.handleTimeUp();
      }
    }, 1000);
    
    // Store timer reference to clear if answer is submitted early
    this.currentTimer = timer;
  }

  async selectAnswer(optionId) {
    if (this.isAnswered) return;
    
    this.isAnswered = true;
    const responseTime = Date.now() - this.responseStartTime;
    
    // Clear timer
    if (this.currentTimer) {
      clearInterval(this.currentTimer);
    }
    
    // Visual feedback
    document.querySelectorAll('.answer-btn').forEach(btn => {
      btn.disabled = true;
      if (btn.dataset.optionId === optionId) {
        btn.classList.add('selected');
      }
    });
    
    try {
      // Calculate score based on correctness and response time
      const correctOption = this.currentQuestion.options.find(opt => opt.correct);
      const isCorrect = correctOption && correctOption.id === optionId;
      const score = isCorrect ? this.calculateScore(responseTime) : 0;
      
      // Update performance metrics
      this.performanceMetrics.questionsAnswered++;
      if (isCorrect) {
        this.performanceMetrics.correctAnswers++;
      }
      this.updateAverageResponseTime(responseTime);
      
      // Store answer in Firebase
      const answerRef = database.ref(`gameAnswers/${this.currentGame.id}/${this.currentUser.uid}/${this.currentQuestion.id}`);
      await answerRef.set({
        answer: optionId,
        responseTime,
        score,
        timestamp: Date.now(),
        correct: isCorrect
      });
      
      // Play audio feedback
      if (isCorrect) {
        this.playCorrectSound();
      } else {
        this.playIncorrectSound();
      }
      
      // Show result
      this.showAnswerResult(score, optionId);
      
    } catch (error) {
      console.error('Error submitting answer:', error);
      this.showError('Failed to submit answer');
    }
  }

  calculateScore(responseTime) {
    // Kahoot-style scoring: faster answers get more points
    const maxScore = 1000;
    const timeBonus = Math.max(0, (30000 - responseTime) / 30000); // 30 second max
    return Math.round(maxScore * timeBonus);
  }

  handleTimeUp() {
    if (!this.isAnswered) {
      this.isAnswered = true;
      
      // Disable all buttons
      document.querySelectorAll('.answer-btn').forEach(btn => {
        btn.disabled = true;
      });
      
      // Show time up result
      this.showAnswerResult(0, null);
    }
  }

  showAnswerResult(score, selectedOptionId) {
    // Check if required elements exist
    const questionState = document.getElementById('question-state');
    const resultState = document.getElementById('result-state');
    const resultIcon = document.querySelector('.result-icon');
    const resultTitle = document.getElementById('result-title');
    const resultScore = document.getElementById('result-score');
    
    if (!questionState || !resultState || !resultIcon || !resultTitle || !resultScore) {
      console.warn('⚠️ Required DOM elements not found for showAnswerResult');
      return;
    }
    
    // Hide question, show result
    questionState.classList.add('hidden');
    resultState.classList.remove('hidden');
    
    if (score > 0) {
      resultIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
      resultIcon.className = 'result-icon';
      resultTitle.textContent = 'Correct!';
      resultScore.textContent = `+${score} points`;
    } else {
      resultIcon.innerHTML = '<i class="fas fa-times-circle"></i>';
      resultIcon.className = 'result-icon incorrect';
      resultTitle.textContent = selectedOptionId ? 'Incorrect!' : 'Time\'s Up!';
      resultScore.textContent = '0 points';
    }
    
    // Show correct answer after 1 second
    setTimeout(() => {
      this.highlightCorrectAnswer();
    }, 1000);
  }

  highlightCorrectAnswer() {
    if (!this.currentQuestion || !this.currentQuestion.options) {
      console.warn('⚠️ No current question data for highlighting correct answer');
      return;
    }
    
    const correctOption = this.currentQuestion.options.find(opt => opt.correct);
    if (correctOption) {
      const answerButtons = document.querySelectorAll('.answer-btn');
      if (answerButtons.length === 0) {
        console.warn('⚠️ No answer buttons found for highlighting');
        return;
      }
      
      answerButtons.forEach(btn => {
        if (btn && btn.classList && btn.dataset) {
          if (btn.dataset.optionId === correctOption.id) {
            btn.classList.add('correct');
          } else if (!btn.classList.contains('selected')) {
            btn.classList.add('incorrect');
          }
        }
      });
    }
  }

  showWaitingState(noActiveGame = false) {
    document.getElementById('waiting-state').classList.remove('hidden');
    document.getElementById('question-state').classList.add('hidden');
    document.getElementById('result-state').classList.add('hidden');
    
    // Update waiting message based on whether there's an active game
    const waitingTitle = document.getElementById('waiting-title');
    const waitingMessage = document.getElementById('waiting-message');
    
    if (noActiveGame) {
      waitingTitle.textContent = 'No Currently Active Trivia Game - Come Back Soon!';
      waitingMessage.textContent = 'Check back later for live trivia sessions.';
    } else {
      waitingTitle.textContent = 'Waiting for next question...';
      waitingMessage.textContent = 'Get ready to answer!';
    }
  }

  switchTab(tabName) {
    console.log(`🔄 Switching to tab: ${tabName}`);
    
    // Check if DOM is ready
    if (!document.querySelector('.tab-btn') || !document.querySelector('.tab-panel')) {
      console.warn(`⚠️ DOM not ready for tab switching, retrying...`);
      setTimeout(() => this.switchTab(tabName), 100);
      return;
    }
    
    // Update tab buttons
    const tabButtons = document.querySelectorAll('.tab-btn');
    if (tabButtons.length === 0) {
      console.error(`❌ No tab buttons found in DOM`);
      return;
    }
    
    tabButtons.forEach(btn => {
      if (btn && btn.classList) {
        btn.classList.remove('active');
      }
    });
    
    const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
    if (tabButton && tabButton.classList) {
      tabButton.classList.add('active');
    } else {
      console.error(`❌ Tab button not found for: ${tabName}`);
      return;
    }
    
    // Update tab panels
    const tabPanels = document.querySelectorAll('.tab-panel');
    if (tabPanels.length === 0) {
      console.error(`❌ No tab panels found in DOM`);
      return;
    }
    
    tabPanels.forEach(panel => {
      if (panel && panel.classList) {
        panel.classList.remove('active');
      }
    });
    
    const tabPanel = document.getElementById(`${tabName}-tab`);
    if (tabPanel && tabPanel.classList) {
      tabPanel.classList.add('active');
    } else {
      console.error(`❌ Tab panel not found for: ${tabName}-tab`);
      return;
    }
    
    console.log(`✅ Successfully switched to ${tabName} tab`);
  }

  startLivestream() {
    const placeholder = document.getElementById('livestream-placeholder');
    const iframe = document.getElementById('livestream-iframe');
    
    // Replace with actual stream URL from game state
    const streamUrl = this.gameState.streamUrl || 'about:blank';
    iframe.src = streamUrl;
    
    placeholder.classList.add('hidden');
    iframe.classList.remove('hidden');
  }

  toggleStream() {
    const btn = document.getElementById('toggle-stream');
    const iframe = document.getElementById('livestream-iframe');
    const placeholder = document.getElementById('livestream-placeholder');
    
    if (iframe.classList.contains('hidden')) {
      iframe.classList.remove('hidden');
      placeholder.classList.add('hidden');
      btn.innerHTML = '<i class="fas fa-eye"></i><span>Hide</span>';
    } else {
      iframe.classList.add('hidden');
      placeholder.classList.remove('hidden');
      btn.innerHTML = '<i class="fas fa-eye-slash"></i><span>Show</span>';
    }
  }

  toggleAudio() {
    const btn = document.getElementById('toggle-audio');
    const iframe = document.getElementById('livestream-iframe');
    
    // This would need to be implemented based on the streaming platform
    // For now, just toggle the button state
    if (btn.innerHTML.includes('volume-up')) {
      btn.innerHTML = '<i class="fas fa-volume-mute"></i><span>Unmute</span>';
    } else {
      btn.innerHTML = '<i class="fas fa-volume-up"></i><span>Mute</span>';
    }
  }

  toggleHD() {
    const btn = document.getElementById('toggle-hd');
    
    // Toggle HD state
    if (btn.classList.contains('active')) {
      btn.classList.remove('active');
      btn.innerHTML = '<i class="fas fa-video"></i><span>HD</span>';
    } else {
      btn.classList.add('active');
      btn.innerHTML = '<i class="fas fa-hd-video"></i><span>HD</span>';
    }
  }

  async sendChatMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    
    if (!message) return;
    
    try {
      // Send message to Firebase chat
      const chatRef = database.ref('chat');
      await chatRef.push({
        text: message,
        alias: this.playerProfile.username,
        userId: this.currentUser.uid,
        timestamp: Date.now()
      });
      
      input.value = '';
    } catch (error) {
      console.error('Error sending chat message:', error);
      this.showError('Failed to send message');
    }
  }

  updateChatDisplay(messages) {
    const container = document.getElementById('chat-messages');
    container.innerHTML = '';
    
    messages.slice(-50).forEach(message => {
      const messageEl = document.createElement('div');
      messageEl.className = 'chat-message';
      messageEl.innerHTML = `
        <div class="username">${message.alias}</div>
        <div class="text">${message.text}</div>
        <div class="timestamp">${formatTimestamp(message.timestamp)}</div>
      `;
      container.appendChild(messageEl);
    });
    
    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
  }

  updatePlayerCount(count) {
    document.getElementById('player-count').textContent = `Players: ${count}`;
  }

  updateGameStatus() {
    // Update rank and other game status info
    if (this.currentGame && this.currentGame.id) {
      this.loadLeaderboard();
    }
  }

  async loadLeaderboard() {
    try {
      const leaderboardRef = database.ref(`gameLeaderboards/${this.currentGame.id}`);
      leaderboardRef.on('value', (snapshot) => {
        const leaderboardData = snapshot.val();
        if (leaderboardData) {
          this.updateRankDisplay(leaderboardData);
        }
      });
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    }
  }

  updateRankDisplay(leaderboardData) {
    // Convert to array and sort by score
    const players = Object.entries(leaderboardData).map(([uid, data]) => ({
      uid,
      ...data
    })).sort((a, b) => b.totalScore - a.totalScore);

    // Find current player's rank
    const currentPlayerIndex = players.findIndex(p => p.uid === this.currentUser.uid);
    const currentRank = currentPlayerIndex >= 0 ? currentPlayerIndex + 1 : '-';
    
    // Update rank display
    document.getElementById('player-rank').textContent = `Rank: ${currentRank}`;
    
    // Update player count
    document.getElementById('player-count').textContent = `Players: ${players.length}`;
  }

  updateAccountDisplay() {
    if (!this.playerProfile) return;
    
    document.getElementById('account-username').textContent = this.playerProfile.username;
    document.getElementById('account-email').textContent = this.playerProfile.email;
    document.getElementById('games-played').textContent = this.playerProfile.gamesPlayed || 0;
    document.getElementById('attendance-points').textContent = this.playerProfile.attendancePoints || 0;
    document.getElementById('best-rank').textContent = this.playerProfile.bestRank || '-';
    document.getElementById('attendance-balance').textContent = `${this.playerProfile.attendancePoints || 0} points`;
    
    // Populate form fields
    document.getElementById('edit-username').value = this.playerProfile.username || '';
    document.getElementById('edit-email').value = this.playerProfile.email || '';
    document.getElementById('edit-phone').value = this.playerProfile.phone || '';
    document.getElementById('edit-address').value = this.playerProfile.shippingAddress || '';
  }

  async saveProfile() {
    try {
      const updates = {
        username: document.getElementById('edit-username').value,
        email: document.getElementById('edit-email').value,
        phone: document.getElementById('edit-phone').value,
        shippingAddress: document.getElementById('edit-address').value
      };
      
      // Update profile in Firebase
      const profileRef = database.ref(`players/${this.currentUser.uid}`);
      await profileRef.update(updates);
      
      this.playerProfile = { ...this.playerProfile, ...updates };
      this.updateAccountDisplay();
      this.showSuccess('Profile updated successfully!');
    } catch (error) {
      console.error('Error saving profile:', error);
      this.showError('Failed to save profile');
    }
  }

  async logout() {
    try {
      await auth.signOut();
      this.currentUser = null;
      this.playerProfile = null;
      storage.remove('authToken');
      this.showLogin();
    } catch (error) {
      console.error('Logout error:', error);
      this.showError('Failed to logout');
    }
  }

  deleteAccount() {
    this.showModal(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone.',
      () => this.confirmDeleteAccount()
    );
  }

  async confirmDeleteAccount() {
    try {
      await this.apiClient.delete(`/player/profile/${this.currentUser.uid}`);
      await this.currentUser.delete();
      this.showLogin();
      this.showSuccess('Account deleted successfully');
    } catch (error) {
      console.error('Error deleting account:', error);
      this.showError('Failed to delete account');
    }
  }

  updateWatermark() {
    const watermark = document.getElementById('watermark-text');
    if (this.currentUser && watermark) {
      const username = this.playerProfile?.username || 'Player';
      const timestamp = new Date().toISOString();
      watermark.textContent = `${username} • ${timestamp}`;
    }
  }

  showModal(title, message, confirmCallback = null) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-message').textContent = message;
    document.getElementById('modal-overlay').classList.remove('hidden');
    
    if (confirmCallback) {
      document.getElementById('modal-confirm').onclick = () => {
        confirmCallback();
        this.hideModal();
      };
    }
  }

  hideModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  showError(message) {
    console.error(message);
    this.showToast(message, 'error');
  }

  showSuccess(message) {
    console.log(message);
    this.showToast(message, 'success');
  }

  showWarning(message) {
    console.warn(message);
    this.showToast(message, 'warning');
  }

  showToast(message, type = 'info') {
    // Create toast container if it doesn't exist
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toast-container';
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }

    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = {
      success: 'fas fa-check-circle',
      error: 'fas fa-exclamation-circle',
      warning: 'fas fa-exclamation-triangle',
      info: 'fas fa-info-circle'
    }[type] || 'fas fa-info-circle';

    toast.innerHTML = `
      <div class="toast-content">
        <i class="${icon}"></i>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.parentElement.remove()">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;

    // Add toast with animation
    toastContainer.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 100);

    // Auto remove after different durations based on type
    const duration = type === 'error' ? 8000 : type === 'warning' ? 6000 : 5000;
    setTimeout(() => {
      if (toast.parentElement) {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
      }
    }, duration);
  }

  async loadPrizes() {
    try {
      const prizesRef = database.ref('prizes');
      const snapshot = await prizesRef.once('value');
      const prizes = snapshot.val();
      
      if (prizes) {
        this.displayPrizes(Object.values(prizes));
      } else {
        // Show default prizes if none configured
        this.displayPrizes(this.getDefaultPrizes());
      }
    } catch (error) {
      console.warn('Prizes data not accessible, using defaults:', error.message);
      // Fallback to default prizes on error
      this.displayPrizes(this.getDefaultPrizes());
    }
  }

  getDefaultPrizes() {
    return [
      {
        rank: 1,
        name: "First Place",
        description: "$500 Cash Prize",
        image: "../assets/images/trophy-gold.png"
      },
      {
        rank: 2,
        name: "Second Place",
        description: "$250 Gift Card",
        image: "../assets/images/trophy-silver.png"
      },
      {
        rank: 3,
        name: "Third Place",
        description: "$100 Gift Card",
        image: "../assets/images/trophy-bronze.png"
      },
      {
        rank: "4-10",
        name: "Top 10 Finisher",
        description: "$25 Gift Card",
        image: "../assets/images/medal.png"
      }
    ];
  }

  displayPrizes(prizes) {
    const container = document.getElementById('prizes-list');
    if (!container) {
      console.warn('⚠️ Prizes container not found');
      return;
    }
    
    container.innerHTML = '';
    
    prizes.forEach(prize => {
      const prizeElement = document.createElement('div');
      prizeElement.className = 'prize-item';
      prizeElement.innerHTML = `
        <div class="prize-rank">${prize.rank}</div>
        <div class="prize-info">
          <div class="prize-name">${prize.name}</div>
          <div class="prize-description">${prize.description}</div>
        </div>
        <img src="${prize.image}" alt="${prize.name}" class="prize-image" onerror="this.style.display='none'">
      `;
      container.appendChild(prizeElement);
    });
  }

  // Alias for backward compatibility
  updatePrizesDisplay(prizes) {
    this.displayPrizes(prizes);
  }

  // Audio feedback system
  initAudio() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (error) {
      console.warn('Audio context not supported:', error);
      this.soundEnabled = false;
    }
  }

  playSound(frequency, duration = 200, type = 'sine') {
    if (!this.soundEnabled || !this.audioContext) return;
    
    try {
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);
      
      oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
      oscillator.type = type;
      
      gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration / 1000);
      
      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + duration / 1000);
    } catch (error) {
      console.warn('Error playing sound:', error);
    }
  }

  playCorrectSound() {
    // Happy ascending chord
    this.playSound(523.25, 150); // C5
    setTimeout(() => this.playSound(659.25, 150), 100); // E5
    setTimeout(() => this.playSound(783.99, 200), 200); // G5
  }

  playIncorrectSound() {
    // Descending sad sound
    this.playSound(392, 300, 'sawtooth'); // G4
    setTimeout(() => this.playSound(349.23, 400, 'sawtooth'), 150); // F4
  }

  playTimerSound() {
    // Urgent beeping
    this.playSound(800, 100);
  }

  playNotificationSound() {
    // Gentle notification
    this.playSound(440, 150); // A4
    setTimeout(() => this.playSound(554.37, 150), 100); // C#5
  }

  setupOfflineHandling() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.showSuccess('Connection restored! Syncing data...');
      this.processOfflineQueue();
      this.updateConnectionStatus();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.showWarning('Connection lost. Operating in offline mode.');
      this.updateConnectionStatus();
    });

    // Initial connection status
    this.updateConnectionStatus();
  }

  updateConnectionStatus() {
    const statusElement = document.getElementById('connection-status');
    if (!statusElement) {
      // Create connection status indicator
      const indicator = document.createElement('div');
      indicator.id = 'connection-status';
      indicator.className = 'connection-status';
      document.body.appendChild(indicator);
    }

    const indicator = document.getElementById('connection-status');
    if (this.isOnline) {
      indicator.className = 'connection-status online';
      indicator.innerHTML = '<i class="fas fa-wifi"></i>';
    } else {
      indicator.className = 'connection-status offline';
      indicator.innerHTML = '<i class="fas fa-wifi-slash"></i>';
    }
  }

  queueOfflineAction(action) {
    if (!this.isOnline) {
      this.offlineQueue.push({
        ...action,
        timestamp: Date.now()
      });
      console.log('Action queued for offline sync:', action);
    }
  }

  async processOfflineQueue() {
    if (this.offlineQueue.length === 0) return;

    console.log(`Processing ${this.offlineQueue.length} offline actions...`);
    
    for (const action of this.offlineQueue) {
      try {
        await this.executeOfflineAction(action);
      } catch (error) {
        console.error('Error processing offline action:', error);
      }
    }
    
    this.offlineQueue = [];
    console.log('Offline queue processed successfully');
  }

  async executeOfflineAction(action) {
    switch (action.type) {
      case 'chat_message':
        await this.sendChatMessage(action.data.message, false);
        break;
      case 'profile_update':
        await this.saveProfile(false);
        break;
      case 'answer_submission':
        // Re-submit answer if still valid
        if (this.currentGame && action.data.gameId === this.currentGame.id) {
          const answerRef = database.ref(`gameAnswers/${action.data.gameId}/${this.currentUser.uid}/${action.data.questionId}`);
          await answerRef.set(action.data.answerData);
        }
        break;
      default:
        console.warn('Unknown offline action type:', action.type);
    }
  }

  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Don't interfere with typing in inputs
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
      }

      // Prevent default for our shortcuts
      const shortcuts = ['1', '2', '3', '4', 'a', 'b', 'c', 'd', 'Enter', ' ', 'Tab'];
      if (shortcuts.includes(e.key)) {
        e.preventDefault();
      }

      switch (e.key) {
        case '1':
        case 'a':
        case 'A':
          this.selectAnswerByIndex(0);
          break;
        case '2':
        case 'b':
        case 'B':
          this.selectAnswerByIndex(1);
          break;
        case '3':
        case 'c':
        case 'C':
          this.selectAnswerByIndex(2);
          break;
        case '4':
        case 'd':
        case 'D':
          this.selectAnswerByIndex(3);
          break;
        case 'Enter':
        case ' ':
          // Submit chat message if chat input is focused
          if (document.activeElement && document.activeElement.id === 'chat-input') {
            this.sendChatMessage();
          }
          break;
        case 'Tab':
          this.cycleTabs();
          break;
        case 'Escape':
          this.hideModal();
          break;
        case 'm':
        case 'M':
          this.toggleSoundEnabled();
          break;
      }
    });
  }

  selectAnswerByIndex(index) {
    if (!this.currentQuestion || this.isAnswered) return;
    
    const answerButtons = document.querySelectorAll('.answer-btn');
    if (answerButtons[index]) {
      answerButtons[index].click();
    }
  }

  cycleTabs() {
    const tabs = document.querySelectorAll('.tab-btn');
    const activeTab = document.querySelector('.tab-btn.active');
    
    if (!activeTab) return;
    
    let currentIndex = Array.from(tabs).indexOf(activeTab);
    let nextIndex = (currentIndex + 1) % tabs.length;
    
    tabs[nextIndex].click();
  }

  toggleSoundEnabled() {
    this.soundEnabled = !this.soundEnabled;
    const message = this.soundEnabled ? 'Sound enabled' : 'Sound disabled';
    this.showToast(message, 'info');
    
    if (this.soundEnabled) {
      this.playNotificationSound();
    }
  }

  updateAverageResponseTime(responseTime) {
    const totalTime = this.performanceMetrics.averageResponseTime * (this.performanceMetrics.questionsAnswered - 1) + responseTime;
    this.performanceMetrics.averageResponseTime = totalTime / this.performanceMetrics.questionsAnswered;
  }

  getPerformanceReport() {
    const accuracy = this.performanceMetrics.questionsAnswered > 0 
      ? (this.performanceMetrics.correctAnswers / this.performanceMetrics.questionsAnswered * 100).toFixed(1)
      : 0;
    
    return {
      loadTime: this.performanceMetrics.loadTime.toFixed(2) + 'ms',
      questionsAnswered: this.performanceMetrics.questionsAnswered,
      accuracy: accuracy + '%',
      averageResponseTime: this.performanceMetrics.averageResponseTime.toFixed(0) + 'ms',
      integrityScore: (this.integrityScore * 100).toFixed(1) + '%'
    };
  }

  logPerformanceMetrics() {
    const report = this.getPerformanceReport();
    console.log('📊 Performance Report:', report);
    
    // Send analytics to Firebase if needed
    if (this.currentUser && this.currentGame) {
      const analyticsRef = database.ref(`analytics/${this.currentGame.id}/${this.currentUser.uid}`);
      analyticsRef.set({
        ...this.performanceMetrics,
        timestamp: Date.now(),
        userAgent: navigator.userAgent,
        screenResolution: `${screen.width}x${screen.height}`,
        connectionType: navigator.connection?.effectiveType || 'unknown'
      }).catch(error => console.warn('Failed to log analytics:', error));
    }
  }

  startTutorial() {
    const tutorialSteps = [
      {
        target: '.livestream-section',
        title: 'Live Stream',
        content: 'Watch the live trivia stream here. The host will ask questions and provide commentary.',
        position: 'bottom'
      },
      {
        target: '.tab-nav',
        title: 'Navigation Tabs',
        content: 'Switch between Answer, Chat, Account, Prizes, and Help tabs using these buttons or the Tab key.',
        position: 'top'
      },
      {
        target: '.game-status',
        title: 'Game Status',
        content: 'Monitor your current rank, player count, and integrity score here.',
        position: 'bottom'
      },
      {
        target: '.question-container',
        title: 'Question Area',
        content: 'Questions appear here. Answer quickly for more points! Use keyboard shortcuts 1-4 or A-D.',
        position: 'top'
      },
      {
        target: '.connection-status',
        title: 'Connection Status',
        content: 'This indicator shows your connection status. Green means online, red means offline.',
        position: 'right'
      }
    ];

    this.showTutorialStep(0, tutorialSteps);
  }

  showTutorialStep(stepIndex, steps) {
    if (stepIndex >= steps.length) {
      this.completeTutorial();
      return;
    }

    const step = steps[stepIndex];
    const target = document.querySelector(step.target);
    
    if (!target) {
      this.showTutorialStep(stepIndex + 1, steps);
      return;
    }

    // Create tutorial overlay
    const overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay';
    overlay.innerHTML = `
      <div class="tutorial-spotlight"></div>
      <div class="tutorial-popup" data-position="${step.position}">
        <div class="tutorial-content">
          <h3>${step.title}</h3>
          <p>${step.content}</p>
          <div class="tutorial-controls">
            <span class="tutorial-progress">${stepIndex + 1} of ${steps.length}</span>
            <div class="tutorial-buttons">
              <button class="tutorial-skip">Skip Tutorial</button>
              <button class="tutorial-next">${stepIndex === steps.length - 1 ? 'Finish' : 'Next'}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Position spotlight and popup
    const rect = target.getBoundingClientRect();
    const spotlight = overlay.querySelector('.tutorial-spotlight');
    const popup = overlay.querySelector('.tutorial-popup');

    spotlight.style.top = rect.top - 10 + 'px';
    spotlight.style.left = rect.left - 10 + 'px';
    spotlight.style.width = rect.width + 20 + 'px';
    spotlight.style.height = rect.height + 20 + 'px';

    // Position popup based on step position
    this.positionTutorialPopup(popup, rect, step.position);

    // Add event listeners
    overlay.querySelector('.tutorial-next').addEventListener('click', () => {
      overlay.remove();
      this.showTutorialStep(stepIndex + 1, steps);
    });

    overlay.querySelector('.tutorial-skip').addEventListener('click', () => {
      overlay.remove();
      this.completeTutorial();
    });

    // Auto-advance after 10 seconds
    setTimeout(() => {
      if (document.body.contains(overlay)) {
        overlay.remove();
        this.showTutorialStep(stepIndex + 1, steps);
      }
    }, 10000);
  }

  positionTutorialPopup(popup, targetRect, position) {
    const popupRect = popup.getBoundingClientRect();
    
    switch (position) {
      case 'top':
        popup.style.top = targetRect.top - popupRect.height - 20 + 'px';
        popup.style.left = targetRect.left + (targetRect.width - popupRect.width) / 2 + 'px';
        break;
      case 'bottom':
        popup.style.top = targetRect.bottom + 20 + 'px';
        popup.style.left = targetRect.left + (targetRect.width - popupRect.width) / 2 + 'px';
        break;
      case 'left':
        popup.style.top = targetRect.top + (targetRect.height - popupRect.height) / 2 + 'px';
        popup.style.left = targetRect.left - popupRect.width - 20 + 'px';
        break;
      case 'right':
        popup.style.top = targetRect.top + (targetRect.height - popupRect.height) / 2 + 'px';
        popup.style.left = targetRect.right + 20 + 'px';
        break;
    }
  }

  completeTutorial() {
    this.showSuccess('Tutorial completed! You\'re ready to play!');
    
    // Mark tutorial as completed in localStorage
    localStorage.setItem('triviaWizardTutorialCompleted', 'true');
    
    // Switch to answer tab
    this.switchTab('answer');
  }

  // Registration Form Methods
  showRegistrationForm() {
    document.querySelector('.login-form').classList.add('hidden');
    document.getElementById('registration-form').classList.remove('hidden');
  }

  showLoginForm() {
    document.querySelector('.login-form').classList.remove('hidden');
    document.getElementById('registration-form').classList.add('hidden');
    this.clearFormErrors();
  }

  async registerWithEmail() {
    const formData = this.getRegistrationFormData();
    
    // Validate form
    if (!this.validateRegistrationForm(formData)) {
      return;
    }

    try {
      // Show loading state
      const submitBtn = document.getElementById('register-btn');
      submitBtn.textContent = 'Creating Account...';
      submitBtn.disabled = true;

      // Create Firebase user
      const userCredential = await auth.createUserWithEmailAndPassword(formData.email, formData.password);
      const user = userCredential.user;

      // Update user profile
      await user.updateProfile({
        displayName: formData.username
      });

      // Create player profile in database
      const playerProfile = {
        uid: user.uid,
        username: formData.username,
        email: formData.email,
        phone: formData.phone || '',
        shippingAddress: '',
        attendancePoints: 0,
        gamesPlayed: 0,
        bestRank: null,
        createdAt: Date.now(),
        marketingOptIn: formData.marketing,
        emailVerified: false
      };

      // Save to Firebase Realtime Database
      const playerRef = database.ref(`players/${user.uid}`);
      await playerRef.set(playerProfile);

      // Send verification email
      await user.sendEmailVerification();

      this.showSuccess('Account created successfully! Please check your email to verify your account.');
      
      // Set current user and profile
      this.currentUser = user;
      this.playerProfile = playerProfile;
      
      // Hide login screen and show main app
      this.showMainApp();
      this.updateAccountDisplay();

    } catch (error) {
      console.error('Registration error:', error);
      this.handleRegistrationError(error);
    } finally {
      // Reset button state
      const submitBtn = document.getElementById('register-btn');
      if (submitBtn) {
        submitBtn.textContent = 'Create Account';
        submitBtn.disabled = false;
      }
    }
  }

  getRegistrationFormData() {
    return {
      username: document.getElementById('reg-username').value.trim(),
      email: document.getElementById('reg-email').value.trim(),
      password: document.getElementById('reg-password').value,
      confirmPassword: document.getElementById('reg-confirm-password').value,
      phone: document.getElementById('reg-phone').value.trim(),
      terms: document.getElementById('reg-terms').checked,
      marketing: document.getElementById('reg-marketing').checked
    };
  }

  validateRegistrationForm(data) {
    let isValid = true;
    this.clearFormErrors();

    // Username validation
    if (!data.username || data.username.length < 3) {
      this.showFieldError('reg-username', 'Username must be at least 3 characters long');
      isValid = false;
    } else if (data.username.length > 20) {
      this.showFieldError('reg-username', 'Username must be less than 20 characters');
      isValid = false;
    } else if (!/^[a-zA-Z0-9_-]+$/.test(data.username)) {
      this.showFieldError('reg-username', 'Username can only contain letters, numbers, hyphens, and underscores');
      isValid = false;
    }

    // Email validation
    if (!data.email) {
      this.showFieldError('reg-email', 'Email address is required');
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      this.showFieldError('reg-email', 'Please enter a valid email address');
      isValid = false;
    }

    // Password validation
    if (!data.password) {
      this.showFieldError('reg-password', 'Password is required');
      isValid = false;
    } else if (data.password.length < 6) {
      this.showFieldError('reg-password', 'Password must be at least 6 characters long');
      isValid = false;
    } else if (data.password.length > 128) {
      this.showFieldError('reg-password', 'Password must be less than 128 characters');
      isValid = false;
    }

    // Confirm password validation
    if (!data.confirmPassword) {
      this.showFieldError('reg-confirm-password', 'Please confirm your password');
      isValid = false;
    } else if (data.password !== data.confirmPassword) {
      this.showFieldError('reg-confirm-password', 'Passwords do not match');
      isValid = false;
    }

    // Phone validation (optional)
    if (data.phone && !/^[\+]?[1-9][\d]{0,15}$/.test(data.phone.replace(/[\s\-\(\)]/g, ''))) {
      this.showFieldError('reg-phone', 'Please enter a valid phone number');
      isValid = false;
    }

    // Terms validation
    if (!data.terms) {
      this.showFieldError('reg-terms', 'You must agree to the Terms of Service and Privacy Policy');
      isValid = false;
    }

    return isValid;
  }

  showFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    const formGroup = field.closest('.form-group');
    
    formGroup.classList.add('error');
    
    // Remove existing error message
    const existingError = formGroup.querySelector('.error-message');
    if (existingError) {
      existingError.remove();
    }
    
    // Add new error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    formGroup.appendChild(errorDiv);
  }

  clearFormErrors() {
    document.querySelectorAll('.form-group.error').forEach(group => {
      group.classList.remove('error');
    });
    document.querySelectorAll('.error-message').forEach(error => {
      error.remove();
    });
  }

  handleRegistrationError(error) {
    let message = 'An error occurred during registration. Please try again.';
    
    switch (error.code) {
      case 'auth/email-already-in-use':
        message = 'An account with this email address already exists.';
        this.showFieldError('reg-email', message);
        break;
      case 'auth/invalid-email':
        message = 'Please enter a valid email address.';
        this.showFieldError('reg-email', message);
        break;
      case 'auth/weak-password':
        message = 'Password is too weak. Please choose a stronger password.';
        this.showFieldError('reg-password', message);
        break;
      case 'auth/network-request-failed':
        message = 'Network error. Please check your connection and try again.';
        break;
      default:
        console.error('Unhandled registration error:', error);
    }
    
    if (!['auth/email-already-in-use', 'auth/invalid-email', 'auth/weak-password'].includes(error.code)) {
      this.showError(message);
    }
  }

  async signOut() {
    try {
      // Show confirmation dialog
      const confirmed = await this.showConfirmation(
        'Sign Out',
        'Are you sure you want to sign out? You will need to log in again to continue playing.',
        'Sign Out',
        'Cancel'
      );

      if (!confirmed) return;

      // Clear any offline queued actions
      this.offlineQueue = [];
      
      // Remove presence from database
      if (this.currentUser) {
        const presenceRef = database.ref(`presence/${this.currentUser.uid}`);
        await presenceRef.remove();
      }

      // Sign out from Firebase
      await auth.signOut();
      
      // Clear user data
      this.currentUser = null;
      this.playerProfile = null;
      this.currentGame = null;
      
      // Clear localStorage
      localStorage.removeItem('triviaWizardTutorialCompleted');
      
      // Reset UI state
      this.resetUIState();
      
      // Show login screen
      this.showLoginScreen();
      
      this.showSuccess('You have been signed out successfully.');
      
    } catch (error) {
      console.error('Sign out error:', error);
      this.showError('Failed to sign out. Please try again.');
    }
  }

  resetUIState() {
    // Reset all UI elements to initial state
    document.getElementById('player-rank').textContent = 'Rank: -';
    document.getElementById('player-count').textContent = 'Players: 0';
    document.getElementById('integrity-score').textContent = 'Integrity: 100%';
    
    // Clear chat messages
    document.getElementById('chat-messages').innerHTML = '';
    document.getElementById('chat-input').value = '';
    
    // Reset question container
    document.getElementById('waiting-state').classList.remove('hidden');
    document.getElementById('question-state').classList.add('hidden');
    document.getElementById('result-state').classList.add('hidden');
    
    // Switch to answer tab
    this.switchTab('answer');
    
    // Clear any active timers
    if (this.questionTimer) {
      clearInterval(this.questionTimer);
      this.questionTimer = null;
    }
    
    // Reset performance metrics
    this.performanceMetrics = {
      loadTime: Date.now(),
      questionsAnswered: 0,
      correctAnswers: 0,
      averageResponseTime: 0,
      integrityScore: 100
    };
  }

  showLoginScreen() {
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('loading-screen').classList.add('hidden');
    
    // Reset login form
    document.getElementById('email').value = '';
    document.getElementById('password').value = '';
    this.showLoginForm(); // Show login form instead of registration form
  }

  showMainApp() {
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    
    // Initialize default tab after showing main app
    setTimeout(() => {
      this.switchTab('answer');
    }, 100);
  }

  async showConfirmation(title, message, confirmText = 'Confirm', cancelText = 'Cancel') {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-overlay');
      const modalTitle = document.getElementById('modal-title');
      const modalMessage = document.getElementById('modal-message');
      const confirmBtn = document.getElementById('modal-confirm');
      const cancelBtn = document.getElementById('modal-cancel');
      
      modalTitle.textContent = title;
      modalMessage.textContent = message;
      confirmBtn.textContent = confirmText;
      cancelBtn.textContent = cancelText;
      
      // Remove any existing event listeners
      const newConfirmBtn = confirmBtn.cloneNode(true);
      const newCancelBtn = cancelBtn.cloneNode(true);
      confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
      cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
      
      // Add new event listeners
      newConfirmBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        resolve(true);
      });
      
      newCancelBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        resolve(false);
      });
      
      // Show modal
      modal.classList.remove('hidden');
    });
  }

  // Real-time game integration methods
  async connectToCurrentGame() {
    try {
      console.log('🎮 Connecting to current game...');
      
      // Get current active game from Cloud Functions
      const getCurrentGame = functions.httpsCallable('gameStateManager-getCurrentGame');
      const result = await getCurrentGame();
      
      console.log('🎯 getCurrentGame result:', result.data);
      
      if (result.data.gameId) {
        this.currentGameId = result.data.gameId;
        this.currentGame = result.data.game;
        console.log('🎯 Connected to game:', this.currentGameId);
        console.log('🎯 Game state:', this.currentGame);
        
        // Listen for real-time game events
        this.listenToGameEvents();
        
        // Update UI with current game state
        this.updateGameUI();
      } else {
        console.log('⏳ No active game found - waiting for game to start');
        this.showWaitingState(true);
        
        // Listen for new games starting
        this.listenForNewGames();
      }
    } catch (error) {
      console.error('❌ Failed to connect to current game:', error);
      this.showWaitingState(true);
      
      // Still listen for new games even if there's an error
      this.listenForNewGames();
    }
  }

  listenForNewGames() {
    console.log('👂 Listening for new games to start...');
    
    // Listen to the activeGame reference for new games
    database.ref('activeGame').on('value', async (snapshot) => {
      const gameId = snapshot.val();
      console.log('🎮 ActiveGame changed:', gameId);
      
      if (gameId && gameId !== this.currentGameId) {
        console.log('🆕 New game detected, connecting...');
        await this.connectToCurrentGame();
      } else if (!gameId && this.currentGameId) {
        console.log('🔚 Game ended, showing waiting state');
        this.currentGameId = null;
        this.currentGame = null;
        this.showWaitingState(true);
      }
    });
  }

  listenToGameEvents() {
    if (!this.currentGameId) {
      console.log('❌ No currentGameId for listening to events');
      return;
    }
    
    console.log('👂 Setting up listeners for game:', this.currentGameId);
    
    // Clean up existing listeners
    if (this.gameEventsUnsubscribe) {
      this.gameEventsUnsubscribe();
      this.gameEventsUnsubscribe = null;
    }
    if (this.gameStateUnsubscribe) {
      this.gameStateUnsubscribe();
      this.gameStateUnsubscribe = null;
    }
    if (this.allEventsUnsubscribe) {
      this.allEventsUnsubscribe();
      this.allEventsUnsubscribe = null;
    }
    
    // Listen to game events for real-time updates
    console.log('📡 Setting up gameEvents listener at path:', `gameEvents/${this.currentGameId}`);
    const gameEventsRef = database.ref(`gameEvents/${this.currentGameId}`);
    gameEventsRef.on('child_added', (snapshot) => {
      const event = snapshot.val();
      console.log('🔥 Game event received:', event);
      this.handleGameEvent(event);
    });
    
    // Store unsubscribe function
    this.gameEventsUnsubscribe = () => gameEventsRef.off('child_added');
    
    // Also listen to all events (for debugging) - FORCE immediate check
    const allEventsRef = database.ref(`gameEvents/${this.currentGameId}`);
    console.log('🔍 Checking gameEvents path immediately:', `gameEvents/${this.currentGameId}`);
    
    // Force immediate read
    allEventsRef.once('value').then((snapshot) => {
      const allEvents = snapshot.val();
      console.log('📋 IMMEDIATE All game events:', allEvents);
      if (!allEvents) {
        console.log('⚠️ IMMEDIATE No game events found at path gameEvents/' + this.currentGameId);
      } else {
        console.log('✅ IMMEDIATE Found events:', Object.keys(allEvents).length);
      }
    });
    
    allEventsRef.on('value', (snapshot) => {
      const allEvents = snapshot.val();
      console.log('📋 LISTENER All game events:', allEvents);
      if (!allEvents) {
        console.log('⚠️ LISTENER No game events found at path gameEvents/' + this.currentGameId);
      } else {
        console.log('✅ LISTENER Found events:', Object.keys(allEvents).length);
      }
    });
    this.allEventsUnsubscribe = () => allEventsRef.off('value');
    
    // Listen to game state changes
    const gameStateRef = database.ref(`games/${this.currentGameId}`);
    gameStateRef.on('value', (snapshot) => {
      const gameState = snapshot.val();
      console.log('🎮 Game state updated:', gameState);
      if (gameState) {
        this.currentGame = gameState;
        this.updateGameUI();
      }
    });
    this.gameStateUnsubscribe = () => gameStateRef.off('value');
  }

  handleGameEvent(event) {
    console.log('🎯 Handling game event type:', event.type, event);
    switch (event.type) {
      case 'status_change':
        this.handleStatusChange(event);
        break;
      case 'element_change':
        console.log('📝 Element change event - updating question display');
        this.handleElementChange(event);
        break;
      case 'timer_control':
        this.handleTimerControl(event);
        break;
      default:
        console.log('Unknown game event:', event);
    }
  }

  handleStatusChange(event) {
    console.log('📊 Game status changed to:', event.status);
    
    if (event.status === 'live') {
      this.showSuccess('Game is now LIVE! 🎉');
    } else if (event.status === 'ended') {
      this.showToast('Game has ended. Thanks for playing!', 'info');
      this.showWaitingState();
    }
  }

  handleElementChange(event) {
    console.log('📝 New question/element:', event.element);
    
    // Store current element for answer submission
    this.currentElement = event.element;
    this.responseStartTime = Date.now();
    this.isAnswered = false;
    
    if (event.element.type === 'trivia' || event.element.type === 'question' || event.element.type === 'trivia_question') {
      this.displayQuestion(event.element, event.elementIndex);
    } else if (event.element.type === 'poll') {
      this.displayPoll(event.element, event.elementIndex);
    } else {
      this.displayElement(event.element);
    }
  }

  handleTimerControl(event) {
    console.log('⏰ Timer control:', event.action);
    
    if (event.action === 'start') {
      this.startQuestionTimer(event.duration);
    } else if (event.action === 'pause') {
      this.pauseQuestionTimer();
    } else if (event.action === 'reset') {
      this.resetQuestionTimer();
    }
  }

  displayQuestion(question, questionIndex) {
    // Reset answer state
    this.isAnswered = false;
    this.responseStartTime = Date.now();
    
    // Update question UI
    document.getElementById('question-number').textContent = `Question ${questionIndex + 1}`;
    document.getElementById('question-category').textContent = question.category || 'General Knowledge';
    document.getElementById('question-text').textContent = question.question;
    
    // Handle question image if present
    const questionImage = document.getElementById('question-image');
    if (question.image) {
      questionImage.innerHTML = `<img src="${question.image}" alt="Question Image">`;
      questionImage.classList.remove('hidden');
    } else {
      questionImage.classList.add('hidden');
    }
    
    // Generate answer options
    this.generateAnswerOptions(question.options);
    
    // Show question state
    document.getElementById('waiting-state').classList.add('hidden');
    document.getElementById('question-state').classList.remove('hidden');
    document.getElementById('result-state').classList.add('hidden');
    
    // Switch to answer tab
    this.switchTab('answer');
  }

  displayPoll(poll, pollIndex) {
    // Reset answer state
    this.isAnswered = false;
    this.responseStartTime = Date.now();
    
    // Update poll UI
    document.getElementById('question-number').textContent = `Poll ${pollIndex + 1}`;
    document.getElementById('question-category').textContent = 'Poll';
    document.getElementById('question-text').textContent = poll.question;
    
    // Handle poll image if present
    const questionImage = document.getElementById('question-image');
    if (poll.image) {
      questionImage.innerHTML = `<img src="${poll.image}" alt="Poll Image">`;
      questionImage.classList.remove('hidden');
    } else {
      questionImage.classList.add('hidden');
    }
    
    // Generate poll options (same as question options)
    this.generateAnswerOptions(poll.options);
    
    // Show question state
    document.getElementById('waiting-state').classList.add('hidden');
    document.getElementById('question-state').classList.remove('hidden');
    document.getElementById('result-state').classList.add('hidden');
    
    // Switch to answer tab
    this.switchTab('answer');
  }

  displayElement(element) {
    console.log('📄 Displaying generic element:', element);
    
    // For static text or other element types
    if (element.type === 'static' || element.type === 'static_text') {
      document.getElementById('question-number').textContent = 'Information';
      document.getElementById('question-category').textContent = 'Static Content';
      document.getElementById('question-text').textContent = element.content || element.question;
      
      // Hide answer options for static content
      document.getElementById('answer-options').innerHTML = '';
      
      // Show question state but hide answer options
      document.getElementById('waiting-state').classList.add('hidden');
      document.getElementById('question-state').classList.remove('hidden');
      document.getElementById('result-state').classList.add('hidden');
    } else {
      console.log('⚠️ Unknown element type:', element.type);
      // Fallback to treating as question
      this.displayQuestion(element, 0);
    }
  }

  generateAnswerOptions(options) {
    const container = document.getElementById('answer-options');
    container.innerHTML = '';
    
    if (!options || !Array.isArray(options)) {
      console.log('⚠️ No options provided for question');
      return;
    }
    
    options.forEach((option, index) => {
      const button = document.createElement('button');
      button.className = 'answer-btn';
      
      // Handle both string and object options
      const optionText = typeof option === 'string' ? option : (option.text || option.answer || option.option || JSON.stringify(option));
      
      button.innerHTML = `
        <span class="answer-letter">${String.fromCharCode(65 + index)}</span>
        <span class="answer-text">${optionText}</span>
      `;
      button.onclick = () => this.submitAnswer(index);
      container.appendChild(button);
    });
  }

  async submitAnswer(answerIndex) {
    if (this.isAnswered) return;
    
    console.log('🎯 Submit answer called with:', {
      answerIndex,
      currentElement: this.currentElement,
      currentGameId: this.currentGameId,
      elementOptions: this.currentElement?.options,
      elementCorrectAnswer: this.currentElement?.correctAnswer
    });
    
    if (!this.currentElement) {
      console.error('❌ No current element available for answer submission');
      this.showError('No question available to answer');
      return;
    }
    
    this.isAnswered = true;
    const responseTime = Date.now() - this.responseStartTime;
    
    // Visual feedback
    const answerButtons = document.querySelectorAll('.answer-btn');
    answerButtons[answerIndex].classList.add('selected');
    answerButtons.forEach(btn => btn.disabled = true);
    
    try {
      // Submit answer to scoring engine via Cloud Functions
      const submitAnswer = functions.httpsCallable('scoringEngine-submitAnswer');
      const result = await submitAnswer({
        gameId: this.currentGameId,
        playerId: this.currentUser.uid,
        elementId: this.currentElement.id,
        answerId: answerIndex,
        answerIndex,
        responseTime,
        integrityScore: this.integrityScore
      });
      
      // Update performance metrics
      this.performanceMetrics.questionsAnswered++;
      if (result.data.correct) {
        this.performanceMetrics.correctAnswers++;
      }
      
      // Show result
      this.showAnswerResult(result.data);
      
    } catch (error) {
      console.error('❌ Failed to submit answer:', error);
      this.showError('Failed to submit answer');
    }
  }

  showAnswerResult(result) {
    const resultIcon = document.getElementById('result-state').querySelector('.result-icon i');
    const resultTitle = document.getElementById('result-title');
    const resultScore = document.getElementById('result-score');
    const resultExplanation = document.getElementById('result-explanation');
    
    if (result.correct) {
      resultIcon.className = 'fas fa-check-circle';
      resultTitle.textContent = 'Correct!';
      resultTitle.style.color = '#10b981';
    } else {
      resultIcon.className = 'fas fa-times-circle';
      resultTitle.textContent = 'Incorrect';
      resultTitle.style.color = '#ef4444';
    }
    
    resultScore.textContent = `+${result.points} points`;
    resultExplanation.textContent = result.explanation || '';
    
    // Show result state
    document.getElementById('question-state').classList.add('hidden');
    document.getElementById('result-state').classList.remove('hidden');
    
    // Update leaderboard
    this.updateLeaderboard();
  }

  async updateLeaderboard() {
    try {
      const getLeaderboard = functions.httpsCallable('scoringEngine-getLeaderboard');
      const result = await getLeaderboard({ gameId: this.currentGameId });
      
      console.log('🏆 Leaderboard result:', result.data);
      
      const leaderboard = result.data?.leaderboard || [];
      const playerRank = leaderboard.findIndex(p => p.playerId === this.currentUser.uid) + 1;
      
      // Update UI
      document.getElementById('player-rank').textContent = `Rank: ${playerRank || '-'}`;
      document.getElementById('player-count').textContent = `Players: ${leaderboard.length}`;
      
    } catch (error) {
      console.error('❌ Failed to update leaderboard:', error);
    }
  }

  showWaitingState(noActiveGame = false) {
    document.getElementById('waiting-state').classList.remove('hidden');
    document.getElementById('question-state').classList.add('hidden');
    document.getElementById('result-state').classList.add('hidden');
    
    // Update waiting message based on whether there's an active game
    const waitingTitle = document.getElementById('waiting-title');
    const waitingMessage = document.getElementById('waiting-message');
    
    if (noActiveGame) {
      waitingTitle.textContent = 'No Currently Active Trivia Game - Come Back Soon!';
      waitingMessage.textContent = 'Check back later for live trivia sessions.';
    } else {
      waitingTitle.textContent = 'Waiting for next question...';
      waitingMessage.textContent = 'Get ready to answer!';
    }
  }

  updateGameUI() {
    if (!this.currentGame) return;
    
    // Update game status indicators
    const statusMap = {
      'rehearse': '🎭 Rehearsal Mode',
      'live': '🔴 LIVE',
      'ended': '✅ Game Ended'
    };
    
    console.log(`🎮 Game Status: ${statusMap[this.currentGame.status] || this.currentGame.status}`);
  }

  disconnectFromGame() {
    if (this.gameEventsListener) {
      this.gameEventsListener.off();
      this.gameEventsListener = null;
    }
    
    if (this.currentGameId) {
      database.ref(`games/${this.currentGameId}`).off();
    }
    
    this.currentGameId = null;
    this.currentGame = null;
  }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 DOM loaded, initializing TriviaWizardPlayer...');
  try {
    new TriviaWizardPlayer();
  } catch (error) {
    console.error('🚨 Failed to initialize TriviaWizardPlayer:', error);
    // Force show login if initialization fails
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
  }
});

// Service Worker registration for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('SW registered: ', registration);
      })
      .catch((registrationError) => {
        console.log('SW registration failed: ', registrationError);
      });
  });
}
