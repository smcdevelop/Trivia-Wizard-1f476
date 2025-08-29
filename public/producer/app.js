// TRIVIA-WIZARD Producer Application
// Firebase instances are initialized in the HTML head
const auth = () => window.firebaseAuth;
const database = () => window.firebaseDatabase;

// Initialize login form handlers immediately
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 DOM loaded, setting up login form handler...');
  
  const loginForm = document.getElementById('login-form');
  
  if (loginForm) {
    console.log('✅ Login form found, attaching event listener');
    loginForm.addEventListener('submit', async (e) => {
      console.log('🔐 Form submitted, preventing default...');
      e.preventDefault();
      e.stopPropagation();
      
      // Get form data directly
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      
      console.log('📧 Attempting login for:', email);
      
      try {
        // Use Firebase auth directly
        const auth = window.firebaseAuth;
        const signInMethod = window.signInWithEmailAndPassword;
        
        if (auth && signInMethod) {
          const userCredential = await signInMethod(auth, email, password);
          console.log('✅ Firebase auth successful');
          // The onAuthStateChanged listener will handle the rest
        } else {
          console.error('❌ Firebase auth not available:', { auth: !!auth, signInMethod: !!signInMethod });
        }
      } catch (error) {
        console.error('❌ Login error:', error);
        const errorDiv = document.getElementById('login-error');
        if (errorDiv) {
          errorDiv.textContent = 'Login failed: ' + error.message;
          errorDiv.style.display = 'block';
        }
      }
    });
  } else {
    console.error('❌ Login form not found');
  }
});

// Firebase functions will be accessed via global window objects
// No ES6 imports needed since Firebase is initialized in HTML
// Define required utilities inline to avoid import issues
const GAME_CONSTANTS = {
  MAX_POINTS: 1000,
  MAX_POINTS_DOUBLE: 2000,
  MIN_TIMER: 5,
  MAX_TIMER: 20,
  DEFAULT_TIMER: 15,
  MAX_CONCURRENT_PLAYERS: 3000
};

const ELEMENT_TYPES = {
  TRIVIA_QUESTION: 'trivia_question',
  POLL: 'poll',
  STATIC_TEXT: 'static_text',
  STATIC_IMAGE: 'static_image'
};

const GAME_STATES = {
  REHEARSE: 'rehearse',
  LIVE: 'live',
  ENDED: 'ended'
};

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString();
}

const storage = {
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
  }
};

// Simplified Firebase client - no more complex HTTP API layer needed
class FirebaseClient {
  async createPlaylist(playlistData) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    // Clean undefined values
    const cleanData = Object.fromEntries(
      Object.entries(playlistData).filter(([_, v]) => v !== undefined)
    );
    
    const createPlaylist = httpsCallable(functions, 'playlistManager-createPlaylist');
    const result = await createPlaylist(cleanData);
    return result.data;
  }

  async getUserPlaylists() {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const getUserPlaylists = httpsCallable(functions, 'playlistManager-getUserPlaylists');
    const result = await getUserPlaylists();
    return result.data || [];
  }

  async getPlaylist(playlistId) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const getPlaylist = httpsCallable(functions, 'playlistManager-getPlaylist');
    const result = await getPlaylist({ playlistId });
    
    // Ensure consistent data structure
    const playlist = result.data;
    if (playlist && !playlist.elements) {
      playlist.elements = playlist.questions || [];
    }
    return playlist;
  }

  async addElement(playlistId, element) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const addElement = httpsCallable(functions, 'playlistManager-addElement');
    const result = await addElement({ playlistId, element });
    return result.data;
  }

  async updateElement(playlistId, element) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const updateElement = httpsCallable(functions, 'playlistManager-updateElement');
    const result = await updateElement({ playlistId, element });
    return result.data;
  }

  async deleteElement(playlistId, elementId) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const deleteElement = httpsCallable(functions, 'playlistManager-deleteElement');
    const result = await deleteElement({ playlistId, elementId });
    return result.data;
  }

  async updatePlaylistOrder(playlistId, elements) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const updatePlaylistOrder = httpsCallable(functions, 'playlistManager-updatePlaylistOrder');
    const result = await updatePlaylistOrder({ playlistId, elements });
    return result.data;
  }

  async deletePlaylist(playlistId) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    const deletePlaylist = httpsCallable(functions, 'playlistManager-deletePlaylist');
    const result = await deletePlaylist({ playlistId });
    return result.data;
  }

  async savePlaylist(playlistData) {
    const functions = window.firebaseFunctions;
    const httpsCallable = window.httpsCallable;
    
    // Clean undefined values
    const cleanData = Object.fromEntries(
      Object.entries(playlistData).filter(([_, v]) => v !== undefined)
    );
    
    const savePlaylist = httpsCallable(functions, 'playlistManager-savePlaylist');
    const result = await savePlaylist(cleanData);
    return result.data;
  }
}

class EventEmitter {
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

class TriviaWizardProducer {
  constructor() {
    this.currentUser = null;
    this.currentPlaylist = null;
    this.currentElement = null;
    this.playlists = [];
    this.firebaseClient = null;
    this.isTimerRunning = false;
    this.gameState = 'setup'; // Initialize gameState to prevent undefined errors
    
    this.init();
  }

  async init() {
    try {
      console.log('🚀 Starting producer initialization...');
      
      // Make this instance globally available for form handler
      window.producerApp = this;
      
      // Initialize Firebase client
      this.firebaseClient = new FirebaseClient();
      console.log('✅ Firebase client initialized');
      
      this.showLoading();
      
      // Add timeout to prevent infinite loading - reduced to 2 seconds
      const initTimeout = setTimeout(() => {
        console.error('⚠️ Initialization timeout - forcing login screen');
        this.showLogin();
      }, 2000);
      
      // Setup authentication state listener
      const onAuthStateChanged = window.onAuthStateChanged;
      const authInstance = window.firebaseAuth;
      
      if (onAuthStateChanged && authInstance) {
        onAuthStateChanged(authInstance, async (user) => {
          console.log('🔐 Auth state changed:', user ? 'User logged in' : 'No user');
          clearTimeout(initTimeout);
          if (user) {
            console.log('✅ User authenticated, verifying admin access...');
            await this.handleAuthSuccess(user);
          } else {
            console.log('👤 No user - showing login screen');
            this.showLogin();
          }
        });
      } else {
        console.error('❌ onAuthStateChanged or auth instance not available');
        this.showLogin();
      }
      
      // Set up event listeners
      this.setupEventListeners();
      this.setupQuestionCreation();
      console.log('✅ Producer initialization complete');
      
    } catch (error) {
      console.error('🚨 Initialization error:', error);
      this.showLogin(); // Show login on any error
    }
  }

  showLoading() {
    const loadingScreen = document.getElementById('loading-screen');
    const loginScreen = document.getElementById('login-screen');
    const mainDashboard = document.getElementById('main-dashboard');
    
    if (loadingScreen) loadingScreen.classList.remove('hidden');
    if (loginScreen) loginScreen.classList.add('hidden');
    if (mainDashboard) mainDashboard.classList.add('hidden');
  }

  showLogin() {
    const loadingScreen = document.getElementById('loading-screen');
    const loginScreen = document.getElementById('login-screen');
    const mainDashboard = document.getElementById('dashboard');
    
    if (loadingScreen) loadingScreen.classList.add('hidden');
    if (loginScreen) loginScreen.classList.remove('hidden');
    if (mainDashboard) mainDashboard.classList.add('hidden');
  }

  showMainApp() {
    const loadingScreen = document.getElementById('loading-screen');
    const loginScreen = document.getElementById('login-screen');
    const mainDashboard = document.getElementById('main-dashboard');
    
    if (loadingScreen) loadingScreen.classList.add('hidden');
    if (loginScreen) loginScreen.classList.add('hidden');
    if (mainDashboard) mainDashboard.classList.remove('hidden');
    
    // Load playlists immediately when dashboard opens (playlists is the default active section)
    this.loadPlaylists();
  }

  async handleAuthSuccess(user) {
    try {
      console.log('🔐 Handling auth success for user:', user.email);
      this.currentUser = user;
      
      // Simple check - just verify it's the right email
      if (user.email !== 'developedbyscott@gmail.com') {
        throw new Error('Access denied - unauthorized email');
      }
      
      console.log('✅ User authorized - getting backend token...');
      
      // Get Firebase ID token for backend authentication
      const idToken = await user.getIdToken();
      
      // For Firebase hosted version, skip backend token - use Firebase directly
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        // Local development - try to get backend token
        try {
          const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: user.email,
              firebaseToken: idToken
            })
          });
          
          if (response.ok) {
            const data = await response.json();
            this.apiClient.setToken(data.token);
            console.log('✅ Backend token obtained');
          } else {
            console.warn('⚠️ Backend token failed, continuing without API access');
          }
        } catch (tokenError) {
          console.warn('⚠️ Backend token request failed:', tokenError);
        }
      } else {
        // Firebase hosted - use Firebase Cloud Functions directly
        console.log('🔥 Using Firebase Cloud Functions (no backend token needed)');
      }
      
      // Show main app
      this.showMainApp();
      
      // Update UI
      this.updateGameStatus();
      
    } catch (error) {
      console.error('🚨 Authentication error:', error);
      this.showError('Authentication failed: ' + error.message);
      this.showLogin();
    }
  }

  setupEventListeners() {
    // Authentication - Remove duplicate button handler since form handles it
    const forgotPasswordLink = document.getElementById('forgot-password');
    
    if (forgotPasswordLink) {
      forgotPasswordLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.forgotPassword();
      });
    }
    
    // Logout button
    const logoutBtn = document.getElementById('producer-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.logout());
    }

    // Navigation
    const navBtns = document.querySelectorAll('.nav-btn');
    navBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        // Get the section from the clicked button, not the target (which might be the icon or span)
        const section = btn.dataset.section;
        this.switchSection(section);
      });
    });

    // Playlist management
    const createPlaylistBtn = document.getElementById('create-playlist-btn');
    if (createPlaylistBtn) {
      createPlaylistBtn.addEventListener('click', () => this.createPlaylist());
    }

    // Game Control playlist selection
    const loadPlaylistBtn = document.getElementById('load-playlist-btn');
    if (loadPlaylistBtn) {
      loadPlaylistBtn.addEventListener('click', () => this.loadSelectedPlaylistForGame());
    }

    // Game control - with null checks
    const rehearseBtn = document.getElementById('rehearse-btn');
    const goLiveBtn = document.getElementById('go-live-btn');
    const endGameBtn = document.getElementById('end-game-btn');
    
    if (rehearseBtn) rehearseBtn.addEventListener('click', () => this.setGameMode(GAME_STATES.REHEARSE));
    if (goLiveBtn) goLiveBtn.addEventListener('click', () => this.setGameMode(GAME_STATES.LIVE));
    if (endGameBtn) endGameBtn.addEventListener('click', () => this.setGameMode(GAME_STATES.ENDED));

    // Navigation controls
    const prevBtn = document.getElementById('prev-element-btn');
    const nextBtn = document.getElementById('next-element-btn');
    
    if (prevBtn) prevBtn.addEventListener('click', () => this.previousElement());
    if (nextBtn) nextBtn.addEventListener('click', () => {
      console.log('🎯 Next button clicked');
      console.log('🎯 Game state:', this.gameState);
      console.log('🎯 Current game ID:', this.currentGameId);
      console.log('🎯 Current playlist:', this.currentGamePlaylist);
      this.nextElement();
    });

    // Timer controls
    const startTimerBtn = document.getElementById('start-timer-btn');
    const pauseTimerBtn = document.getElementById('pause-timer-btn');
    const resetTimerBtn = document.getElementById('reset-timer-btn');
    
    if (startTimerBtn) startTimerBtn.addEventListener('click', () => this.startTimer());
    if (pauseTimerBtn) pauseTimerBtn.addEventListener('click', () => this.pauseTimer());
    if (resetTimerBtn) resetTimerBtn.addEventListener('click', () => this.resetTimer());

    // Chat moderation
    const clearChatBtn = document.getElementById('clear-chat-btn');
    const exportChatBtn = document.getElementById('export-chat-btn');
    const addWordBtn = document.getElementById('add-word-btn');
    
    if (clearChatBtn) clearChatBtn.addEventListener('click', () => this.clearChat());
    if (exportChatBtn) exportChatBtn.addEventListener('click', () => this.exportChat());
    if (addWordBtn) addWordBtn.addEventListener('click', () => this.addFilterWord());

    // Analytics exports
    const exportPlayersBtn = document.getElementById('export-players-btn');
    const exportScoresBtn = document.getElementById('export-scores-btn');
    const exportWinnersBtn = document.getElementById('export-winners-btn');
    
    if (exportPlayersBtn) exportPlayersBtn.addEventListener('click', () => this.exportPlayers());
    if (exportScoresBtn) exportScoresBtn.addEventListener('click', () => this.exportScores());
    if (exportWinnersBtn) exportWinnersBtn.addEventListener('click', () => this.exportWinners());

    // Browser source copy buttons
    document.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.copySourceUrl(e.target.dataset.url));
    });

    // Mobile preview
    const mobilePreviewBtn = document.getElementById('mobile-preview-btn');
    const closePreviewBtn = document.getElementById('close-preview-btn');
    
    if (mobilePreviewBtn) mobilePreviewBtn.addEventListener('click', () => this.toggleMobilePreview());
    if (closePreviewBtn) closePreviewBtn.addEventListener('click', () => this.closeMobilePreview());

    // Modal
    const modalClose = document.getElementById('modal-close');
    const modalCancel = document.getElementById('modal-cancel');
    const modalOverlay = document.getElementById('modal-overlay');
    
    if (modalClose) modalClose.addEventListener('click', () => this.hideModal());
    if (modalCancel) modalCancel.addEventListener('click', () => this.hideModal());
    if (modalOverlay) {
      modalOverlay.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) this.hideModal();
      });
    }
  }

  setupRealtimeListeners() {
    // Listen for player count changes
    const playerCountRef = ref(database, 'playerCount');
    onValue(playerCountRef, (snapshot) => {
      this.playerCount = snapshot.val() || 0;
      this.updatePlayerCount();
    });

    // Listen for chat messages
    const chatRef = ref(database, 'chat');
    onValue(chatRef, (snapshot) => {
      const messages = snapshot.val();
      if (messages) {
        this.chatMessages = Object.values(messages);
        this.updateChatDisplay();
      }
    });

    // Listen for game state changes
    const gameStateRef = ref(database, 'gameState');
    onValue(gameStateRef, (snapshot) => {
      const gameState = snapshot.val();
      if (gameState) {
        this.handleGameStateUpdate(gameState);
      }
    });
  }

  async loginWithEmail() {
    try {
      const emailInput = document.getElementById('email');
      const passwordInput = document.getElementById('password');
      
      if (!emailInput || !passwordInput) {
        this.showError('Login form elements not found');
        return;
      }
      
      const email = emailInput.value;
      const password = passwordInput.value;
      
      if (!email || !password) {
        this.showError('Please enter email and password');
        return;
      }
      
      await signInWithEmailAndPassword(auth(), email, password);
    } catch (error) {
      console.error('Login error:', error);
      this.showError('Login failed. Please check your credentials.');
    }
  }

  async forgotPassword() {
    const emailInput = document.getElementById('email');
    if (!emailInput) {
      this.showError('Email input not found');
      return;
    }
    const email = emailInput.value;
    if (!email) {
      this.showError('Please enter your email address');
      return;
    }
    
    try {
      await sendPasswordResetEmail(auth(), email);
      this.showSuccess('Password reset email sent!');
    } catch (error) {
      console.error('Password reset error:', error);
      this.showError('Failed to send password reset email');
    }
  }

  async logout() {
    try {
      await signOut(auth());
      this.currentUser = null;
      storage.remove('authToken');
      this.showLogin();
    } catch (error) {
      console.error('Logout error:', error);
      this.showError('Failed to logout');
    }
  }

  switchSection(sectionName) {
    console.log('🔄 Switching to section:', sectionName);
    
    // Update navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    const navBtn = document.querySelector(`[data-section="${sectionName}"]`);
    if (navBtn) {
      navBtn.classList.add('active');
      console.log('✅ Navigation button activated for:', sectionName);
    } else {
      console.error('❌ Navigation button not found for:', sectionName);
    }
    
    // Update content sections
    document.querySelectorAll('.content-section').forEach(section => {
      section.classList.remove('active');
    });
    const contentSection = document.getElementById(`${sectionName}-section`);
    if (contentSection) {
      contentSection.classList.add('active');
      console.log('✅ Content section activated for:', sectionName);
    } else {
      console.error('❌ Content section not found for:', sectionName);
    }
    
    // Load playlists when switching to playlists section
    if (sectionName === 'playlists') {
      this.loadPlaylists();
    }
    
    // Load playlist selector when switching to game control
    if (sectionName === 'game-control') {
      this.loadPlaylistSelector();
    }
  }

  async loadPlaylistSelector() {
    try {
      const playlists = await this.firebaseClient.getUserPlaylists();
      const selector = document.getElementById('game-playlist-selector');
      
      if (selector) {
        selector.innerHTML = '<option value="">Choose a playlist...</option>';
        playlists.forEach(playlist => {
          const option = document.createElement('option');
          option.value = playlist.id;
          option.textContent = playlist.title || playlist.name || 'Untitled Playlist';
          selector.appendChild(option);
        });
      }
    } catch (error) {
      console.error('Error loading playlist selector:', error);
    }
  }

  loadSelectedPlaylistForGame() {
    const selector = document.getElementById('game-playlist-selector');
    const selectedPlaylistId = selector?.value;
    
    if (!selectedPlaylistId) {
      this.showError('Please select a playlist first');
      return;
    }
    
    this.selectPlaylistForGame(selectedPlaylistId);
  }

  async loadPlaylists() {
    try {
      console.log('🔄 Loading playlists...');
      
      // Check if firebaseClient is initialized
      if (!this.firebaseClient) {
        console.log('⚠️ Firebase client not initialized, skipping playlist load');
        return;
      }
      
      // Load playlists using simplified client
      this.playlists = await this.firebaseClient.getUserPlaylists();
      console.log('📋 Playlists loaded:', this.playlists);
      
      this.updatePlaylistsDisplay();
    } catch (error) {
      console.error('❌ Error loading playlists:', error);
      this.showError('Failed to load playlists: ' + error.message);
    }
  }

  updatePlaylistsDisplay() {
    const container = document.getElementById('playlists-grid');
    
    if (!this.playlists || Object.keys(this.playlists).length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-list-ul"></i>
          <h3>No Playlists Yet</h3>
          <p>Create your first trivia playlist to get started. Build engaging questions, polls, and interactive content for your audience.</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    
    Object.values(this.playlists).forEach(playlist => {
      const elementCount = playlist.elements ? Object.keys(playlist.elements).length : 0;
      const createdDate = playlist.createdAt ? new Date(playlist.createdAt).toLocaleDateString() : 'Unknown';
      const status = playlist.status || 'draft';
      const description = playlist.description || 'No description provided';
      
      const card = document.createElement('div');
      card.className = 'playlist-card';
      card.innerHTML = `
        <div class="playlist-card-header">
          <h3 class="playlist-title">${playlist.title || 'Untitled Playlist'}</h3>
          <div class="playlist-actions">
            <button class="action-btn" onclick="producer.editPlaylist('${playlist.id}')" title="Edit Playlist">
              <i class="fas fa-edit"></i>
            </button>
            <button class="action-btn" onclick="producer.duplicatePlaylist('${playlist.id}')" title="Duplicate Playlist">
              <i class="fas fa-copy"></i>
            </button>
            <button class="action-btn" onclick="producer.deletePlaylist('${playlist.id}')" title="Delete Playlist">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
        
        <div class="playlist-meta">
          <div class="playlist-stats">
            <div class="stat-item">
              <i class="fas fa-question-circle"></i>
              <span>${elementCount} elements</span>
            </div>
            <div class="stat-item">
              <i class="fas fa-clock"></i>
              <span>${elementCount * 30}s est.</span>
            </div>
          </div>
        </div>
        
        <div class="playlist-description">${description}</div>
        
        <div class="playlist-footer">
          <div class="playlist-status status-${status}">
            <i class="fas fa-${status === 'published' ? 'check-circle' : 'edit'}"></i>
            ${status.charAt(0).toUpperCase() + status.slice(1)}
          </div>
          <div class="playlist-date">${createdDate}</div>
        </div>
      `;
      
      card.addEventListener('click', (e) => {
        // Don't trigger if clicking on action buttons
        if (!e.target.closest('.action-btn')) {
          this.editPlaylist(playlist.id);
        }
      });
      
      container.appendChild(card);
    });
  }

  async createPlaylist() {
    console.log('🎵 Create playlist clicked - checking auth state...');
    console.log('🔐 Current user:', this.currentUser);
    console.log('🔐 Firebase auth current user:', window.firebaseAuth?.currentUser);
    
    // Check both our stored user and Firebase auth state
    const firebaseUser = window.firebaseAuth?.currentUser;
    if (!this.currentUser && !firebaseUser) {
      this.showError('Please log in to create playlists');
      return;
    }
    
    // If we have Firebase user but not stored user, update our stored user
    if (!this.currentUser && firebaseUser) {
      console.log('🔄 Updating stored user from Firebase auth');
      this.currentUser = firebaseUser;
    }
    
    console.log('✅ Authentication verified, proceeding with playlist creation');
    
    // Check if modal elements exist
    const modalOverlay = document.getElementById('modal-overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    
    console.log('🔍 Modal elements check:', {
      modalOverlay: !!modalOverlay,
      modalTitle: !!modalTitle,
      modalBody: !!modalBody
    });
    
    if (!modalOverlay || !modalTitle || !modalBody) {
      console.error('❌ Modal elements not found');
      alert('Playlist creation modal not available. Please refresh the page.');
      return;
    }
    
    console.log('📋 Calling showModal...');
    this.showModal('Create New Playlist', `
      <div class="form-group">
        <label for="playlist-title">Playlist Title</label>
        <input type="text" id="playlist-title" placeholder="Enter playlist title" required>
      </div>
      <div class="form-group">
        <label for="playlist-description">Description</label>
        <textarea id="playlist-description" placeholder="Enter description" rows="3"></textarea>
      </div>
    `, async () => {
      const title = document.getElementById('playlist-title').value;
      const description = document.getElementById('playlist-description').value;
      
      if (!title) {
        alert('Please enter a playlist title');
        return;
      }
      
      try {
        // Simple playlist creation without API calls for now
        const newPlaylist = {
          id: `playlist_${Date.now()}`,
          title: title || '',
          description: description || '',
          category: 'General',
          createdAt: Date.now(),
          createdBy: this.currentUser.uid,
          elements: []
        };
        
        console.log('🎵 CREATING PLAYLIST - NEW CODE LOADED');
        console.log('📋 Creating playlist:', newPlaylist);
        
        // Use Firebase client to create playlist
        const playlistId = await this.firebaseClient.createPlaylist(newPlaylist);
        console.log('✅ Playlist created with ID:', playlistId);
        
        // Refresh playlists display
        await this.loadPlaylists();
        
        this.showSuccess('Playlist created successfully!');
        this.hideModal();
      } catch (error) {
        console.error('❌ Error creating playlist:', error);
        this.showError('Failed to create playlist: ' + error.message);
      }
    });
  }

  editPlaylist(playlistId) {
    this.openPlaylistEditor(playlistId);
  }

  async openPlaylistEditor(playlistId) {
    try {
      console.log('📝 Opening playlist editor for:', playlistId);
      
      // Load the playlist data
      const playlist = await this.firebaseClient.getPlaylist(playlistId);
      if (!playlist) {
        throw new Error('Playlist not found');
      }
      
      this.currentPlaylist = playlist;
      console.log('✅ Playlist loaded for editing:', playlist.name || playlist.title || 'Untitled');
      
      // Show the playlist editing interface
      this.showPlaylistEditor();
      
    } catch (error) {
      console.error('Error opening playlist editor:', error);
      this.showError('Failed to load playlist for editing: ' + error.message);
    }
  }

  showPlaylistEditor() {
    // Hide playlist grid and show editor
    const playlistsGrid = document.getElementById('playlists-grid');
    const playlistEditor = document.getElementById('playlist-editing-interface');
    
    if (playlistsGrid) playlistsGrid.style.display = 'none';
    if (playlistEditor) {
      playlistEditor.classList.remove('hidden');
      playlistEditor.style.display = 'block';
    }
    
    // Update editor header with playlist name
    const editorTitle = document.getElementById('editing-playlist-name');
    if (editorTitle && this.currentPlaylist) {
      editorTitle.textContent = `Edit: ${this.currentPlaylist.title || this.currentPlaylist.name || 'Untitled Playlist'}`;
    }
    
    // Update elements list in editor
    this.updateElementsList();
    
    // Setup close button
    const closeBtn = document.getElementById('close-playlist-editor');
    if (closeBtn) {
      closeBtn.onclick = () => this.closePlaylistEditor();
    }
  }

  closePlaylistEditor() {
    // Show playlist grid and hide editor
    const playlistsGrid = document.getElementById('playlists-grid');
    const playlistEditor = document.getElementById('playlist-editing-interface');
    
    if (playlistsGrid) playlistsGrid.style.display = 'grid';
    if (playlistEditor) {
      playlistEditor.classList.add('hidden');
      playlistEditor.style.display = 'none';
    }
    
    // Clear current playlist
    this.currentPlaylist = null;
    
    // Refresh playlists display
    this.loadPlaylists();
  }

  async refreshCurrentPlaylist() {
    if (!this.currentPlaylist || !this.currentPlaylist.id) {
      console.warn('⚠️ No current playlist to refresh');
      return;
    }
    
    try {
      // Reload the playlist data from Firebase
      const updatedPlaylist = await this.firebaseClient.getPlaylist(this.currentPlaylist.id);
      if (updatedPlaylist) {
        this.currentPlaylist = updatedPlaylist;
        // Update the elements display
        this.updateElementsList();
        console.log('✅ Current playlist refreshed with latest data');
      }
    } catch (error) {
      console.error('❌ Error refreshing current playlist:', error);
    }
  }

  async selectPlaylistForGame(playlistId) {
    try {
      console.log('🎮 Loading playlist for game:', playlistId);
      
      // Load the playlist data
      const playlist = await this.firebaseClient.getPlaylist(playlistId);
      if (!playlist) {
        throw new Error('Playlist not found');
      }
      
      this.currentGamePlaylist = playlist;
      console.log('✅ Playlist loaded for game:', playlist.name || playlist.title || 'Untitled');
      
      // Update the game control interface
      this.updateGameControlInterface();
      
    } catch (error) {
      console.error('Error loading playlist for game:', error);
      this.showError('Failed to load playlist for game: ' + error.message);
    }
  }

  updateGameControlInterface() {
    if (!this.currentGamePlaylist) return;
    
    // Update playlist name display in game control
    const playlistNameElement = document.getElementById('current-playlist-name');
    if (playlistNameElement) {
      playlistNameElement.textContent = this.currentGamePlaylist.title || this.currentGamePlaylist.name || 'Untitled Playlist';
    }
    
    // Update game elements list (read-only)
    this.updateGameElementsList();
  }

  updateGameElementsList() {
    const gameElementsList = document.getElementById('game-elements-list');
    const elementCount = document.getElementById('game-element-count');
    
    if (!gameElementsList || !this.currentGamePlaylist) return;
    
    const elements = this.currentGamePlaylist.elements || {};
    
    // Convert Firebase object to array if needed
    const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
    
    // Update element count
    if (elementCount) {
      elementCount.textContent = `${elementsArray.length} element${elementsArray.length !== 1 ? 's' : ''}`;
    }
    
    if (elementsArray.length === 0) {
      gameElementsList.innerHTML = '<div class="no-elements">No elements in this playlist.</div>';
      return;
    }
    
    // Create sleek element display for game control
    gameElementsList.innerHTML = elementsArray.map((element, index) => {
      const isActive = this.currentElement && this.currentElement.id === element.id;
      const typeIcon = element.type === 'poll' ? 'fa-poll' : 
                      element.type === 'static_text' ? 'fa-info-circle' : 'fa-question-circle';
      const typeLabel = element.type === 'poll' ? 'Poll' : 
                       element.type === 'static_text' ? 'Static Text' : 'Trivia Question';
      
      return `
        <div class="game-element-card ${isActive ? 'active' : ''}" 
             data-element-id="${element.id}" onclick="producer.selectGameElement('${element.id}')">
          <div class="element-card-header">
            <div class="element-number">${index + 1}</div>
            <div class="element-type-badge">
              <i class="fas ${typeIcon}"></i>
              <span>${typeLabel}</span>
            </div>
            <div class="element-status-icon">
              ${isActive ? 
                '<i class="fas fa-play-circle active-icon"></i>' : 
                '<i class="fas fa-circle pending-icon"></i>'}
            </div>
          </div>
          <div class="element-card-content">
            <h4 class="element-title">${element.text || element.question || 'No text'}</h4>
            <div class="element-meta">
              <span class="element-points">${element.points || 1000} pts</span>
              <span class="element-timer">${element.timer || 15}s</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  selectGameElement(elementId) {
    if (!this.currentGamePlaylist) return;
    
    const elements = this.currentGamePlaylist.elements || {};
    const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
    const element = elementsArray.find(el => el.id === elementId);
    if (element) {
      this.currentElement = element;
      this.updateGameElementsList();
      this.updateElementPreviews();
    }
  }

  updatePlaylistEditingInterface() {
    if (!this.currentPlaylist) return;
    
    // Update playlist name display
    const playlistNameElement = document.getElementById('current-playlist-name');
    if (playlistNameElement) {
      playlistNameElement.textContent = this.currentPlaylist.name || 'Untitled Playlist';
    }
    
    // Update elements list
    this.updateElementsList();
  }

  updateElementsList() {
    const elementsList = document.getElementById('elements-list');
    if (!elementsList) {
      console.log('❌ elements-list element not found');
      return;
    }
    
    if (!this.currentPlaylist) return;
    
    elementsList.innerHTML = '';
    
    // Use normalized elements array - convert Firebase object to array if needed
    const elements = this.currentPlaylist.elements || {};
    const itemsArray = Array.isArray(elements) ? elements : Object.values(elements);
    
    // Filter out null/undefined elements that can occur after deletion
    const validElements = itemsArray.filter(element => element && element.id);
    console.log('📋 Found', validElements.length, 'valid elements to display');
    
    if (validElements.length === 0) {
      elementsList.innerHTML = '<div class="no-elements">No elements in this playlist yet. Click "Add Element" to get started.</div>';
      return;
    }
    
    validElements.forEach((element, index) => {
      // Normalize each element for consistent display
      const normalizedElement = this.normalizeElementData(element);
      const item = document.createElement('div');
      item.className = 'element-item';
      item.draggable = true;
      item.dataset.elementId = normalizedElement.id;
      item.dataset.originalIndex = index;
      
      if (this.currentElement && this.currentElement.id === element.id) {
        item.classList.add('active');
      }
      
      // Add drag event listeners
      item.addEventListener('dragstart', (e) => this.handleDragStart(e));
      item.addEventListener('dragover', (e) => this.handleDragOver(e));
      item.addEventListener('drop', (e) => this.handleDrop(e));
      item.addEventListener('dragend', (e) => this.handleDragEnd(e));
      
      item.innerHTML = `
        <div class="drag-handle">
          <i class="fas fa-grip-vertical"></i>
        </div>
        <div class="element-order">${index + 1}</div>
        <div class="element-content">
          <div class="element-title">${normalizedElement.question}</div>
          <div class="element-type">${normalizedElement.type}</div>
        </div>
        <div class="element-actions">
          <button class="edit-element-btn" onclick="event.stopPropagation(); producer.editElement('${normalizedElement.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="delete-element-btn" onclick="event.stopPropagation(); producer.deleteElement('${normalizedElement.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `;
      
      item.addEventListener('click', () => this.selectElement(normalizedElement));
      elementsList.appendChild(item);
    });
    
    // Update previews
    this.updateElementPreviews();
  }

  setupQuestionCreation() {
    const addQuestionBtn = document.getElementById('add-question-btn');
    addQuestionBtn.addEventListener('click', () => {
      this.showInlineEditor();
    });
    
    // Setup inline editor event listeners
    this.setupInlineEditor();
  }

  showQuestionEditor(element = null) {
    const isEditing = element !== null;
    const title = isEditing ? 'Edit Question' : 'Add New Question';
    
    this.showModal(title, `
      <div class="question-editor">
        <div class="form-group">
          <label for="question-type">Question Type</label>
          <select id="question-type" class="form-control">
            <option value="trivia_question">Trivia Question</option>
            <option value="poll">Poll</option>
            <option value="static_text">Static Text</option>
          </select>
        </div>

        <div class="form-group">
          <label for="question-text">Question Text</label>
          <textarea id="question-text" class="form-control" rows="3" placeholder="Enter your question..." required></textarea>
        </div>

        <div id="trivia-options" class="question-options">
          <label>Answer Options</label>
          <div class="options-container">
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option A" required>
              <label class="correct-option">
                <input type="radio" name="correct-answer" value="0">
                <span>Correct</span>
              </label>
            </div>
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option B" required>
              <label class="correct-option">
                <input type="radio" name="correct-answer" value="1">
                <span>Correct</span>
              </label>
            </div>
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option C" required>
              <label class="correct-option">
                <input type="radio" name="correct-answer" value="2">
                <span>Correct</span>
              </label>
            </div>
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option D" required>
              <label class="correct-option">
                <input type="radio" name="correct-answer" value="3">
                <span>Correct</span>
              </label>
            </div>
          </div>
        </div>

        <div id="poll-options" class="question-options" style="display: none;">
          <label>Poll Options</label>
          <div class="options-container">
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option A">
            </div>
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option B">
            </div>
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option C">
            </div>
            <div class="option-item">
              <input type="text" class="option-text" placeholder="Option D">
            </div>
          </div>
        </div>

        <div id="static-content" class="question-options" style="display: none;">
          <div class="form-group">
            <label for="static-title">Title</label>
            <input type="text" id="static-title" class="form-control" placeholder="Enter title">
          </div>
          <div class="form-group">
            <label for="static-body">Content</label>
            <textarea id="static-body" class="form-control" rows="4" placeholder="Enter content..."></textarea>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="question-points">Points</label>
            <input type="number" id="question-points" class="form-control" value="1000" min="100" step="100">
          </div>
          <div class="form-group">
            <label for="question-timer">Time Limit (seconds)</label>
            <input type="number" id="question-timer" class="form-control" value="15" min="5" max="60">
          </div>
        </div>

        <div class="form-group">
          <label for="question-explanation">Explanation (optional)</label>
          <textarea id="question-explanation" class="form-control" rows="2" placeholder="Explain the correct answer..."></textarea>
        </div>
      </div>
    `, async () => {
      await this.saveQuestion(element);
    });

    // Setup question type switching
    this.setupQuestionTypeSwitch();
    
    // Pre-fill if editing
    if (isEditing) {
      this.populateQuestionEditor(element);
    }
  }

  populateQuestionEditor(element) {
    // Set element type
    document.getElementById('question-type').value = element.type;
    
    // Fill common fields
    document.getElementById('question-text').value = element.question || element.title || '';
    document.getElementById('question-points').value = element.points || 1000;
    document.getElementById('question-timer').value = element.timeLimit || element.displayTime || 15;
    document.getElementById('question-explanation').value = element.explanation || '';
    
    // Trigger type change to show correct options
    this.setupQuestionTypeSwitch();
    document.getElementById('question-type').dispatchEvent(new Event('change'));
    
    // Fill type-specific fields
    setTimeout(() => {
      switch (element.type) {
        case 'trivia_question':
          if (element.options) {
            const optionInputs = document.querySelectorAll('#trivia-options .option-text');
            element.options.forEach((option, index) => {
              if (optionInputs[index]) {
                optionInputs[index].value = option.text;
                if (option.correct) {
                  document.querySelector(`input[name="correct-answer"][value="${index}"]`).checked = true;
                }
              }
            });
          }
          break;
          
        case 'poll':
          if (element.options) {
            const pollInputs = document.querySelectorAll('#poll-options .poll-option-text');
            element.options.forEach((option, index) => {
              if (pollInputs[index]) {
                pollInputs[index].value = option.text;
              }
            });
          }
          break;
          
        case 'static_text':
          const staticTitle = document.getElementById('static-title');
          const staticBody = document.getElementById('static-body');
          
          if (staticTitle) {
            staticTitle.value = element.title || element.question || '';
          }
          if (staticBody) {
            staticBody.value = element.content || '';
          }
          break;
      }
    }, 100);
  }

  setupQuestionTypeSwitch() {
    const typeSelect = document.getElementById('question-type');
    const triviaOptions = document.getElementById('trivia-options');
    const pollOptions = document.getElementById('poll-options');
    const staticContent = document.getElementById('static-content');
    const pointsField = document.querySelector('.form-row');

    typeSelect.addEventListener('change', (e) => {
      const type = e.target.value;
      
      // Hide all option sections
      triviaOptions.style.display = 'none';
      pollOptions.style.display = 'none';
      staticContent.style.display = 'none';
      
      // Show relevant section and handle points/timer visibility
      switch (type) {
        case 'trivia_question':
          triviaOptions.style.display = 'block';
          pointsField.style.display = 'flex';
          break;
        case 'poll':
          pollOptions.style.display = 'block';
          pointsField.style.display = 'flex';
          break;
        case 'static_text':
          staticContent.style.display = 'block';
          pointsField.style.display = 'none'; // Hide points and timer for static text
          break;
      }
    });
  }

  async saveQuestion(existingElement = null) {
    if (!this.currentPlaylist) {
      this.showError('No playlist selected');
      return;
    }

    try {
      const type = document.getElementById('question-type').value;
      const questionText = document.getElementById('question-text').value.trim();
      const points = parseInt(document.getElementById('question-points').value) || 1000;
      const timeLimit = parseInt(document.getElementById('question-timer').value) || 15;
      const explanation = document.getElementById('question-explanation').value.trim();

      if (!questionText) {
        this.showError('Question text is required');
        return;
      }

      let element = {
        type: type,
        points: points,
        timeLimit: timeLimit,
        explanation: explanation || null
      };

      switch (type) {
        case 'trivia_question':
          const options = Array.from(document.querySelectorAll('#trivia-options .option-text'))
            .map((input, index) => ({
              id: String.fromCharCode(97 + index), // a, b, c, d
              text: input.value.trim()
            }))
            .filter(opt => opt.text);

          const correctIndex = document.querySelector('input[name="correct-answer"]:checked')?.value;
          
          if (options.length < 2) {
            this.showError('At least 2 options are required');
            return;
          }
          
          if (correctIndex === undefined) {
            this.showError('Please select the correct answer');
            return;
          }

          element.question = questionText;
          element.options = options;
          element.correctAnswer = options[correctIndex].id;
          break;

        case 'poll':
          const pollOptions = Array.from(document.querySelectorAll('#poll-options .option-text'))
            .map((input, index) => ({
              id: String.fromCharCode(97 + index),
              text: input.value.trim()
            }))
            .filter(opt => opt.text);

          if (pollOptions.length < 2) {
            this.showError('At least 2 options are required for polls');
            return;
          }

          element.question = questionText;
          element.options = pollOptions;
          element.allowMultiple = false;
          break;

        case 'static_text':
          const title = document.getElementById('static-title').value.trim();
          const content = document.getElementById('static-body').value.trim();
          
          element.title = title || questionText;
          element.content = content || questionText;
          // Static text has no points or time limit - it displays until manually advanced
          element.points = 0;
          element.displayTime = null;
          break;
      }

      console.log('💾 Saving question:', element);

      if (existingElement) {
        // Update existing element
        element.id = existingElement.id; // Preserve the original ID
        await this.firebaseClient.updateElement(this.currentPlaylist.id, element);
        console.log('✅ Question updated in Firebase');
        this.showSuccess('Question updated successfully!');
      } else {
        // Add new element
        await this.firebaseClient.addElement(this.currentPlaylist.id, element);
        console.log('✅ Question added to Firebase');
        this.showSuccess('Question added successfully!');
      }
      
      // Refresh playlist display
      console.log('🔄 Refreshing playlist display...');
      await this.refreshCurrentPlaylist();
      console.log('✅ Playlist refreshed');
      
    } catch (error) {
      console.error('Error saving question:', error);
      this.showError('Failed to save question: ' + error.message);
    }
  }

  updateGameControlDisplay() {
    if (!this.currentGamePlaylist) {
      console.log('❌ No currentGamePlaylist in updateGameControlDisplay');
      return;
    }
    
    console.log('🔄 Updating game control display for:', this.currentGamePlaylist.name || this.currentGamePlaylist.title);
    
    // Update playlist name in header (now standardized)
    const currentPlaylistName = document.getElementById('current-playlist-name');
    if (currentPlaylistName) {
      currentPlaylistName.textContent = this.currentGamePlaylist.name || this.currentGamePlaylist.title;
      console.log('✅ Updated playlist name in header to:', this.currentGamePlaylist.name || this.currentGamePlaylist.title);
    } else {
      console.log('❌ current-playlist-name element not found');
    }
    
    // Also update the elements section title
    const playlistTitle = document.getElementById('playlist-title');
    if (playlistTitle) {
      playlistTitle.textContent = `${this.currentGamePlaylist.name || this.currentGamePlaylist.title} - Elements`;
    }
    
    // Update elements list
    const elementsList = document.getElementById('game-elements-list');
    if (!elementsList) {
      console.log('❌ game-elements-list not found');
      return;
    }
    
    elementsList.innerHTML = '';
    
    // Use normalized elements array (already converted in normalizePlaylistData)
    const itemsArray = this.currentGamePlaylist.elements || [];
    
    // Filter out null/undefined elements that can occur after deletion
    const validElements = itemsArray.filter(element => element && element.id);
    console.log('📋 Found', validElements.length, 'valid elements to display');
    
    validElements.forEach((element, index) => {
      // Normalize each element for consistent display
      const normalizedElement = this.normalizeElementData(element);
      const item = document.createElement('div');
      item.className = 'element-item';
      item.draggable = true;
      item.dataset.elementId = normalizedElement.id;
      item.dataset.originalIndex = index;
      
      if (this.currentElement && this.currentElement.id === element.id) {
        item.classList.add('active');
      }
      
      // Add drag event listeners
      item.addEventListener('dragstart', (e) => this.handleDragStart(e));
      item.addEventListener('dragover', (e) => this.handleDragOver(e));
      item.addEventListener('drop', (e) => this.handleDrop(e));
      item.addEventListener('dragend', (e) => this.handleDragEnd(e));
      
      item.innerHTML = `
        <div class="drag-handle">
          <i class="fas fa-grip-vertical"></i>
        </div>
        <div class="element-order">${index + 1}</div>
        <div class="element-content">
          <div class="element-title">${normalizedElement.question}</div>
          <div class="element-type">${normalizedElement.type}</div>
        </div>
        <div class="element-actions">
          <button class="edit-element-btn" onclick="event.stopPropagation(); producer.editElement('${normalizedElement.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="delete-element-btn" onclick="event.stopPropagation(); producer.deleteElement('${normalizedElement.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `;
      
      item.addEventListener('click', () => this.selectElement(normalizedElement));
      elementsList.appendChild(item);
    });
    
    // Update previews
    this.updateElementPreviews();
  }

  selectElement(element) {
    console.log('🎯 selectElement called with:', element);
    this.currentElement = element;
    this.updateElementPreviews();
    console.log('✅ Element selected, updating displays...');
  }

  updateElementPreviews() {
    const currentPreview = document.getElementById('current-element-preview');
    const nextPreview = document.getElementById('next-element-preview');
    
    if (this.currentElement) {
      currentPreview.innerHTML = this.generateElementPreview(this.currentElement);
    } else {
      currentPreview.innerHTML = '<div class="preview-placeholder"><i class="fas fa-eye"></i><p>No element selected</p></div>';
    }
    
    // Find next element
    if (this.currentPlaylist && this.currentElement) {
      // Convert Firebase object to array for findIndex
      const elements = this.currentPlaylist.elements || this.currentPlaylist.questions || [];
      const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
      
      const currentIndex = elementsArray.findIndex(el => el.id === this.currentElement.id);
      const nextElement = elementsArray[currentIndex + 1];
      
      if (nextElement) {
        nextPreview.innerHTML = this.generateElementPreview(nextElement, true);
      } else {
        nextPreview.innerHTML = '<div class="preview-placeholder"><i class="fas fa-flag-checkered"></i><p>End of playlist</p></div>';
      }
    }
  }

  generateElementPreview(element, isNext = false) {
    const size = isNext ? 'small' : 'large';
    
    switch (element.type) {
      case ELEMENT_TYPES.TRIVIA_QUESTION:
        return `
          <div class="question-preview ${size}">
            <h3>${element.question}</h3>
            <div class="options-preview">
              ${element.options.map((opt, i) => `
                <div class="option-preview ${opt.correct ? 'correct' : ''}">${String.fromCharCode(65 + i)}. ${opt.text}</div>
              `).join('')}
            </div>
            ${element.timer ? `<div class="timer-preview">${element.timer}s</div>` : ''}
          </div>
        `;
      
      case ELEMENT_TYPES.POLL:
        return `
          <div class="poll-preview ${size}">
            <h3>${element.question}</h3>
            <div class="poll-options">
              ${element.options.map((opt, i) => `
                <div class="poll-option">${opt.text}</div>
              `).join('')}
            </div>
          </div>
        `;
      
      case ELEMENT_TYPES.STATIC_TEXT:
        return `
          <div class="text-preview ${size}">
            <h2>${element.text}</h2>
          </div>
        `;
      
      case ELEMENT_TYPES.STATIC_IMAGE:
        return `
          <div class="image-preview ${size}">
            <img src="${element.image}" alt="Preview" style="max-width: 100%; max-height: 100%; object-fit: contain;">
          </div>
        `;
      
      default:
        return '<div class="preview-placeholder"><i class="fas fa-question"></i><p>Unknown element type</p></div>';
    }
  }

  async startNewGame() {
    try {
      const functions = window.firebaseFunctions;
      const httpsCallable = window.httpsCallable;
      
      if (!this.currentGamePlaylist) {
        throw new Error('No playlist selected for game');
      }
      
      const startGame = httpsCallable(functions, 'gameStateManager-startGame');
      const result = await startGame({
        playlistId: this.currentGamePlaylist.id,
        producerId: this.currentUser.uid
      });
      
      this.currentGameId = result.data.gameId;
      console.log('✅ New game started:', this.currentGameId);
      
      return result.data;
    } catch (error) {
      console.error('Error starting new game:', error);
      throw error;
    }
  }

  async clearAllGames() {
    try {
      const functions = window.firebaseFunctions;
      const httpsCallable = window.httpsCallable;
      
      if (!functions || !httpsCallable) {
        throw new Error('Firebase Functions not available');
      }
      
      const clearAllGames = httpsCallable(functions, 'gameStateManager-clearAllGames');
      const result = await clearAllGames();
      
      console.log('✅ All games cleared:', result.data);
      this.showSuccess('All game data cleared successfully!');
      
      // Reset local state
      this.currentGameId = null;
      this.gameState = 'setup';
      this.updateGameStatus();
      
    } catch (error) {
      console.error('Error clearing games:', error);
      this.showError('Failed to clear games: ' + error.message);
    }
  }

  async setGameMode(mode) {
    try {
      const functions = window.firebaseFunctions;
      const httpsCallable = window.httpsCallable;
      
      if (!functions || !httpsCallable) {
        throw new Error('Firebase Functions not available');
      }
      
      // First ensure we have an active game or start one
      if (!this.currentGameId) {
        await this.startNewGame();
      }
      
      // Update game status using Firebase Cloud Function
      const updateGameStatus = httpsCallable(functions, 'gameStateManager-updateGameStatus');
      const result = await updateGameStatus({ 
        gameId: this.currentGameId, 
        status: mode.toLowerCase() 
      });
      
      console.log('✅ Game mode updated:', result.data);
      
      this.gameState = mode;
      this.updateGameStatus();
      
      if (mode === GAME_STATES.LIVE) {
        this.showSuccess('Game is now LIVE!');
        // Automatically broadcast the first element when going live
        await this.initializeFirstElement();
      } else if (mode === GAME_STATES.ENDED) {
        this.showSuccess('Game ended. Results archived.');
      }
    } catch (error) {
      console.error('Error setting game mode:', error);
      this.showError('Failed to change game mode: ' + error.message);
    }
  }

  async initializeFirstElement() {
    try {
      console.log('🎯 Initializing first element for live game');
      
      if (!this.currentGamePlaylist) {
        console.error('❌ No playlist selected for game');
        return;
      }
      
      const elements = this.currentGamePlaylist.elements || {};
      const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
      
      if (elementsArray.length === 0) {
        console.error('❌ No elements in playlist');
        this.showError('Cannot start game: No elements in selected playlist');
        return;
      }
      
      // Select the first element
      const firstElement = elementsArray[0];
      this.currentElement = firstElement;
      console.log('✅ Selected first element:', firstElement.text || firstElement.question || 'No text');
      
      // Update UI to show current element
      this.updateGameElementsList();
      this.updateElementPreviews();
      
      // Broadcast to all players
      await this.broadcastCurrentElement();
      
      console.log('🎉 First element broadcasted to players');
    } catch (error) {
      console.error('Error initializing first element:', error);
      this.showError('Failed to initialize first element: ' + error.message);
    }
  }

  updateGameStatus() {
    const statusDot = document.getElementById('game-status-dot');
    const statusText = document.getElementById('game-status-text');
    
    // Add null checks to prevent errors
    if (!this.gameState) {
      console.warn('⚠️ gameState is undefined, defaulting to setup');
      this.gameState = 'setup';
    }
    
    if (statusDot) {
      statusDot.className = `status-dot ${this.gameState}`;
    }
    
    if (statusText) {
      statusText.textContent = this.gameState.toUpperCase();
    }
    
    // Update mode buttons with null check
    document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById(`${this.gameState}-btn`);
    if (activeBtn) {
      activeBtn.classList.add('active');
    }
  }

  updatePlayerCount() {
    document.getElementById('live-player-count').textContent = this.playerCount;
  }

  previousElement() {
    if (!this.currentGamePlaylist || !this.currentElement) return;
    
    const elements = this.currentGamePlaylist.elements || {};
    const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
    const currentIndex = elementsArray.findIndex(el => el.id === this.currentElement.id);
    if (currentIndex > 0) {
      this.selectElement(elementsArray[currentIndex - 1]);
      this.broadcastCurrentElement();
    }
  }

  nextElement() {
    console.log('🎯 nextElement() called');
    console.log('Current game playlist:', this.currentGamePlaylist);
    console.log('Current element:', this.currentElement);
    
    if (!this.currentGamePlaylist) {
      console.error('❌ No current game playlist');
      return;
    }
    
    const elements = this.currentGamePlaylist.elements || {};
    const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
    
    console.log('Elements array:', elementsArray);
    
    if (elementsArray.length === 0) {
      console.error('❌ No elements in playlist');
      return;
    }
    
    let nextIndex = 0;
    
    if (this.currentElement) {
      const currentIndex = elementsArray.findIndex(el => el.id === this.currentElement.id);
      if (currentIndex < elementsArray.length - 1) {
        nextIndex = currentIndex + 1;
      } else {
        console.log('⚠️ Already at last element');
        return; // Already at last element
      }
    }
    
    console.log('Selecting element at index:', nextIndex);
    this.selectElement(elementsArray[nextIndex]);
    this.broadcastCurrentElement();
  }

  async broadcastCurrentElement() {
    if (!this.currentElement || !this.currentGameId) return;
    
    try {
      const functions = window.firebaseFunctions;
      const httpsCallable = window.httpsCallable;
      
      // Get current element index
      const elements = this.currentGamePlaylist.elements || {};
      const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
      const elementIndex = elementsArray.findIndex(el => el.id === this.currentElement.id);
      
      // Call Cloud Function to navigate to element
      console.log('📡 Broadcasting element with data:', {
        gameId: this.currentGameId,
        playlistId: this.currentGamePlaylist.id,
        elementIndex: elementIndex,
        elementId: this.currentElement.id
      });
      
      const navigateElement = httpsCallable(functions, 'gameStateManager-navigateElement');
      const result = await navigateElement({
        gameId: this.currentGameId,
        direction: 'current', // Custom direction to set specific index
        elementIndex: elementIndex
      });
      
      console.log('✅ Element broadcasted to players:', result.data);
    } catch (error) {
      console.error('Error broadcasting element:', error);
      this.showError('Failed to broadcast element');
    }
  }

  async startTimer() {
    if (this.isTimerRunning || !this.currentGameId) return;
    
    try {
      const functions = window.firebaseFunctions;
      const httpsCallable = window.httpsCallable;
      
      // Call Cloud Function to start timer
      const controlTimer = httpsCallable(functions, 'gameStateManager-controlTimer');
      await controlTimer({
        gameId: this.currentGameId,
        action: 'start',
        duration: this.timerValue || 15
      });
      
      this.isTimerRunning = true;
      this.timer = setInterval(() => {
        this.timerValue--;
        document.getElementById('timer-value').textContent = this.timerValue;
        
        if (this.timerValue <= 0) {
          this.pauseTimer();
          this.handleTimerExpired();
        }
      }, 1000);
      
      console.log('✅ Timer started for players');
      
      // Update UI
      document.getElementById('start-timer-btn').disabled = true;
      document.getElementById('pause-timer-btn').disabled = false;
    } catch (error) {
      console.error('Error starting timer:', error);
      this.showError('Failed to start timer');
    }
  }

  pauseTimer() {
    this.isTimerRunning = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    
    // Update UI
    document.getElementById('start-timer-btn').disabled = false;
    document.getElementById('pause-timer-btn').disabled = true;
  }

  resetTimer() {
    this.pauseTimer();
    this.timerValue = this.currentElement?.timer || 15;
    document.getElementById('timer-value').textContent = this.timerValue;
  }

  handleTimerExpired() {
    // Auto-advance if enabled
    const autoAdvance = document.getElementById('auto-advance-toggle').checked;
    if (autoAdvance) {
      setTimeout(() => this.nextElement(), 2000);
    }
  }

  async clearChat() {
    try {
      await this.apiClient.post('/producer/clear-chat');
      this.showSuccess('Chat cleared');
    } catch (error) {
      console.error('Error clearing chat:', error);
      this.showError('Failed to clear chat');
    }
  }

  async exportChat() {
    try {
      const response = await this.apiClient.get('/producer/export-chat');
      this.downloadFile(response.data, `chat_${Date.now()}.txt`, 'text/plain');
    } catch (error) {
      console.error('Error exporting chat:', error);
      this.showError('Failed to export chat');
    }
  }

  toggleMobilePreview() {
    // Open player view in new tab instead of iframe to avoid injection errors
    const playerUrl = `${window.location.origin}/`;
    window.open(playerUrl, 'player-preview', 'width=375,height=667,scrollbars=yes,resizable=yes');
    
    this.showSuccess('Player view opened in new window');
  }

  closeMobilePreview() {
    document.getElementById('mobile-preview-panel').classList.add('hidden');
  }

  copySourceUrl(path) {
    const url = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(url).then(() => {
      this.showSuccess('URL copied to clipboard!');
    }).catch(() => {
      this.showError('Failed to copy URL');
    });
  }

  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  // Data normalization utilities
  normalizeFirebaseArray(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return Object.values(data);
  }

  normalizePlaylistData(playlist) {
    if (!playlist) return null;
    
    const normalized = {
      ...playlist,
      name: playlist.name || playlist.title || playlist.description || 'Untitled Playlist',
      elements: this.normalizeFirebaseArray(playlist.elements || playlist.questions || [])
    };
    
    // Ensure each element has normalized data
    normalized.elements = normalized.elements.map(element => this.normalizeElementData(element));
    
    return normalized;
  }

  normalizeElementData(element) {
    if (!element) return null;
    
    return {
      ...element,
      question: element.question || element.title || element.text || 'Untitled Element',
      id: element.id || Date.now().toString()
    };
  }

  showModal(title, content, confirmCallback = null) {
    console.log('🔧 showModal called with title:', title);
    
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const modalOverlay = document.getElementById('modal-overlay');
    
    if (modalTitle) modalTitle.textContent = title;
    if (modalBody) modalBody.innerHTML = content;
    
    if (modalOverlay) {
      console.log('✅ Showing modal overlay');
      modalOverlay.classList.remove('hidden');
      modalOverlay.style.display = 'flex'; // Force display
    } else {
      console.error('❌ Modal overlay not found');
    }
    
    if (confirmCallback) {
      const confirmBtn = document.getElementById('modal-confirm');
      if (confirmBtn) {
        confirmBtn.onclick = () => {
          confirmCallback();
          this.hideModal();
        };
      }
    }
  }

  hideModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  showError(message) {
    console.error(message);
    // Could be enhanced with toast notifications
    alert(`Error: ${message}`);
  }

  showSuccess(message) {
    console.log(message);
    // Could be enhanced with toast notifications
    alert(`Success: ${message}`);
  }

  editElement(elementId) {
    // Normalize elements to array format for consistent handling
    const elements = this.currentPlaylist.elements || {};
    const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
    const elementToEdit = elementsArray.find(el => el.id === elementId);
    
    if (!elementToEdit) {
      this.showError('Element not found');
      return;
    }
    
    console.log('📝 Editing element:', elementToEdit);
    
    // Show inline editor instead of modal
    this.showInlineEditor(elementToEdit);
  }

  async deleteElement(elementId) {
    // Use custom confirmation modal instead of browser confirm
    const confirmed = await this.showConfirmation(
      'Delete Element',
      'Are you sure you want to delete this element? This action cannot be undone.'
    );
    
    if (confirmed) {
      try {
        console.log('🗑️ Deleting element:', elementId);
        
        await this.firebaseClient.deleteElement(this.currentPlaylist.id, elementId);
        console.log('✅ Element deleted from Firebase');
        
        // Refresh playlist display
        console.log('🔄 Refreshing playlist display...');
        await this.refreshCurrentPlaylist();
        console.log('✅ Playlist refreshed');
        
        this.showSuccess('Element deleted successfully!');
      } catch (error) {
        console.error('Error deleting element:', error);
        this.showError('Failed to delete element: ' + error.message);
      }
    }
  }

  // Drag and drop handlers
  handleDragStart(e) {
    this.draggedElement = e.target;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.target.outerHTML);
  }

  handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    const afterElement = this.getDragAfterElement(e.currentTarget.parentNode, e.clientY);
    const dragging = document.querySelector('.dragging');
    
    if (afterElement == null) {
      e.currentTarget.parentNode.appendChild(dragging);
    } else {
      e.currentTarget.parentNode.insertBefore(dragging, afterElement);
    }
  }

  handleDrop(e) {
    e.preventDefault();
    this.reorderElements();
  }

  handleDragEnd(e) {
    e.target.classList.remove('dragging');
    this.draggedElement = null;
  }

  getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.element-item:not(.dragging)')];
    
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      
      if (offset < 0 && offset > closest.offset) {
        return { offset: offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  async reorderElements() {
    try {
      const elementsList = document.getElementById('elements-list');
      if (!elementsList) {
        console.error('❌ Elements list container not found');
        return;
      }
      
      const elementItems = [...elementsList.querySelectorAll('.element-item')];
      
      // Get new order based on DOM position
      const elements = this.currentPlaylist.elements || {};
      const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
      
      const newOrder = elementItems.map(item => {
        const elementId = item.dataset.elementId;
        return elementsArray.find(el => el.id === elementId);
      });
      
      // Update local playlist
      this.currentPlaylist.elements = newOrder;
      
      // Update Firebase with new order
      await this.firebaseClient.updatePlaylistOrder(this.currentPlaylist.id, newOrder);
      
      // Refresh display to show new numbers
      this.updateGameControlDisplay();
      
      console.log('✅ Elements reordered successfully');
    } catch (error) {
      console.error('Error reordering elements:', error);
      this.showError('Failed to reorder elements: ' + error.message);
      // Refresh to restore original order
      this.updateElementsList();
    }
  }

  setupInlineEditor() {
    const editor = document.getElementById('inline-element-editor');
    const typeSelect = document.getElementById('inline-question-type');
    const closeBtn = document.getElementById('close-editor-btn');
    const cancelBtn = document.getElementById('cancel-edit-btn');
    const form = document.getElementById('element-form');
    
    // Type switching for inline editor
    typeSelect.addEventListener('change', (e) => {
      this.handleInlineTypeChange(e.target.value);
    });
    
    // Close editor handlers
    closeBtn.addEventListener('click', () => this.hideInlineEditor());
    cancelBtn.addEventListener('click', () => this.hideInlineEditor());
    
    // Form submission
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveInlineElement();
    });
  }

  handleInlineTypeChange(type) {
    const triviaOptions = document.getElementById('inline-trivia-options');
    const pollOptions = document.getElementById('inline-poll-options');
    const staticContent = document.getElementById('inline-static-content');
    const pointsTimer = document.getElementById('inline-points-timer');
    
    // Hide all sections
    triviaOptions.style.display = 'none';
    pollOptions.style.display = 'none';
    staticContent.style.display = 'none';
    
    // Show relevant section and handle points/timer
    switch (type) {
      case 'trivia_question':
        triviaOptions.style.display = 'block';
        pointsTimer.style.display = 'flex';
        break;
      case 'poll':
        pollOptions.style.display = 'block';
        pointsTimer.style.display = 'flex';
        break;
      case 'static_text':
        staticContent.style.display = 'block';
        pointsTimer.style.display = 'none';
        break;
    }
  }

  showInlineEditor(element = null) {
    const editor = document.getElementById('inline-element-editor');
    const title = document.getElementById('editor-title');
    
    if (!editor) {
      console.error('❌ Inline editor element not found');
      return;
    }
    
    if (!title) {
      console.error('❌ Editor title element not found');
      return;
    }
    
    // Set editor content based on whether we're editing or adding
    if (element) {
      title.textContent = 'Edit Element';
      this.populateInlineEditor(element);
    } else {
      title.textContent = 'Add New Element';
      this.clearInlineEditor();
    }
    
    editor.style.display = 'block';
    this.currentEditingElement = element;
  }

  hideInlineEditor() {
    const editor = document.getElementById('inline-element-editor');
    if (editor) {
      editor.style.display = 'none';
    }
    this.currentEditingElement = null;
  }

  populateInlineEditor(element) {
    // Set element type
    document.getElementById('inline-question-type').value = element.type || 'trivia_question';
    
    // Set question text
    document.getElementById('inline-question-text').value = element.question || element.title || '';
    
    // Set points and timer
    document.getElementById('inline-question-points').value = element.points || 1000;
    document.getElementById('inline-question-timer').value = element.displayTime || 15;
    
    // Set explanation
    document.getElementById('inline-question-explanation').value = element.explanation || '';
    
    // Handle type-specific fields
    this.handleInlineTypeChange(element.type || 'trivia_question');
    
    setTimeout(() => {
      switch (element.type) {
        case 'trivia_question':
          if (element.options) {
            const optionInputs = document.querySelectorAll('#inline-trivia-options .option-text');
            element.options.forEach((option, index) => {
              if (optionInputs[index]) {
                optionInputs[index].value = option.text;
              }
            });
            
            // Set correct answer
            const correctIndex = element.options.findIndex(opt => opt.correct);
            if (correctIndex >= 0) {
              const correctRadio = document.querySelector(`input[name="correct-answer"][value="${correctIndex}"]`);
              if (correctRadio) correctRadio.checked = true;
            }
          }
          break;
          
        case 'poll':
          if (element.options) {
            const pollInputs = document.querySelectorAll('#inline-poll-options .poll-option-text');
            element.options.forEach((option, index) => {
              if (pollInputs[index]) {
                pollInputs[index].value = option.text;
              }
            });
          }
          break;
          
        case 'static_text':
          document.getElementById('inline-static-title').value = element.title || element.question || '';
          document.getElementById('inline-static-body').value = element.content || '';
          break;
      }
    }, 100);
  }

  clearInlineEditor() {
    // Clear all form fields
    document.getElementById('inline-question-type').value = 'trivia_question';
    document.getElementById('inline-question-text').value = '';
    document.getElementById('inline-question-points').value = 1000;
    document.getElementById('inline-question-timer').value = 15;
    document.getElementById('inline-question-explanation').value = '';
    
    // Clear type-specific fields
    document.querySelectorAll('#inline-trivia-options .option-text').forEach(input => input.value = '');
    document.querySelectorAll('#inline-poll-options .poll-option-text').forEach(input => input.value = '');
    document.getElementById('inline-static-title').value = '';
    document.getElementById('inline-static-body').value = '';
    
    // Reset correct answer
    const correctRadios = document.querySelectorAll('input[name="correct-answer"]');
    correctRadios.forEach(radio => radio.checked = false);
    
    // Show default type
    this.handleInlineTypeChange('trivia_question');
  }

  async saveInlineElement() {
    if (!this.currentPlaylist) {
      this.showError('No playlist selected');
      return;
    }

    try {
      const questionText = document.getElementById('inline-question-text').value.trim();
      const points = parseInt(document.getElementById('inline-question-points').value) || 1000;
      const timeLimit = parseInt(document.getElementById('inline-question-timer').value) || 15;
      const explanation = document.getElementById('inline-question-explanation').value.trim();
      const type = document.getElementById('inline-question-type').value;

      if (!questionText) {
        this.showError('Question text is required');
        return;
      }

      const element = {
        type: type,
        question: questionText,
        points: points,
        displayTime: timeLimit,
        explanation: explanation,
        createdAt: Date.now()
      };

      // Handle type-specific data
      switch (type) {
        case 'trivia_question':
          const optionInputs = document.querySelectorAll('#inline-trivia-options .option-text');
          const correctAnswerRadio = document.querySelector('input[name="correct-answer"]:checked');
          
          if (!correctAnswerRadio) {
            this.showError('Please select the correct answer');
            return;
          }

          const triviaOptions = Array.from(optionInputs)
            .map((input, index) => ({
              id: String.fromCharCode(97 + index),
              text: input.value.trim(),
              correct: index === parseInt(correctAnswerRadio.value)
            }))
            .filter(opt => opt.text);

          if (triviaOptions.length < 2) {
            this.showError('At least 2 options are required');
            return;
          }

          element.options = triviaOptions;
          break;

        case 'poll':
          const pollInputs = document.querySelectorAll('#inline-poll-options .poll-option-text');
          const pollOptions = Array.from(pollInputs)
            .map((input, index) => ({
              id: String.fromCharCode(97 + index),
              text: input.value.trim()
            }))
            .filter(opt => opt.text);

          if (pollOptions.length < 2) {
            this.showError('At least 2 options are required for polls');
            return;
          }

          element.question = questionText;
          element.options = pollOptions;
          element.allowMultiple = false;
          break;

        case 'static_text':
          const title = document.getElementById('inline-static-title').value.trim();
          const content = document.getElementById('inline-static-body').value.trim();
          
          element.title = title || questionText;
          element.content = content || questionText;
          element.points = 0;
          element.displayTime = null;
          break;
      }

      console.log('💾 Saving element:', element);

      if (this.currentEditingElement) {
        // Update existing element
        element.id = this.currentEditingElement.id;
        await this.firebaseClient.updateElement(this.currentPlaylist.id, element);
        console.log('✅ Element updated in Firebase');
      } else {
        // Add new element - don't set ID here, let Cloud Function handle it
        await this.firebaseClient.addElement(this.currentPlaylist.id, element);
        console.log('✅ Element added to Firebase');
      }

      // Refresh playlist display with fresh data from Firebase
      console.log('🔄 Refreshing playlist display...');
      await this.refreshCurrentPlaylist();
      console.log('✅ Playlist refreshed');
      
      // Hide the editor
      this.hideInlineEditor();
      
      this.showSuccess(this.currentEditingElement ? 'Element updated successfully!' : 'Element added successfully!');
    } catch (error) {
      console.error('Error saving element:', error);
      this.showError('Failed to save element: ' + error.message);
    }
  }

  async deletePlaylist(playlistId) {
    // Use custom confirmation modal instead of browser confirm
    const confirmed = await this.showConfirmation(
      'Confirm Deletion',
      'Are you sure you want to delete this playlist? This action cannot be undone.'
    );
    
    if (!confirmed) {
      return;
    }

    try {
      await this.firebaseClient.deletePlaylist(playlistId);
      
      // Refresh playlists from server to ensure we have the latest data
      await this.loadPlaylists();
      
      this.showSuccess('Playlist deleted successfully');
      
      // If this was the current playlist, clear it
      if (this.currentPlaylist && this.currentPlaylist.id === playlistId) {
        this.currentPlaylist = null;
        this.closePlaylistEditor();
      }
    } catch (error) {
      console.error('Error deleting playlist:', error);
      this.showError('Failed to delete playlist: ' + error.message);
    }
  }

  showConfirmation(title, message) {
    return new Promise((resolve) => {
      const modal = document.getElementById('confirmation-modal');
      const titleEl = document.getElementById('confirmation-title');
      const messageEl = document.getElementById('confirmation-message');
      const cancelBtn = document.getElementById('confirmation-cancel');
      const confirmBtn = document.getElementById('confirmation-confirm');

      titleEl.textContent = title;
      messageEl.textContent = message;
      
      // Show modal
      modal.classList.remove('hidden');
      
      // Handle cancel
      const handleCancel = () => {
        modal.classList.add('hidden');
        cancelBtn.removeEventListener('click', handleCancel);
        confirmBtn.removeEventListener('click', handleConfirm);
        resolve(false);
      };
      
      // Handle confirm
      const handleConfirm = () => {
        modal.classList.add('hidden');
        cancelBtn.removeEventListener('click', handleCancel);
        confirmBtn.removeEventListener('click', handleConfirm);
        resolve(true);
      };
      
      cancelBtn.addEventListener('click', handleCancel);
      confirmBtn.addEventListener('click', handleConfirm);
      
      // Close on overlay click
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          handleCancel();
        }
      });
    });
  }

  async duplicatePlaylist(playlistId) {
    try {
      const originalPlaylist = this.playlists[playlistId];
      if (!originalPlaylist) {
        this.showError('Playlist not found');
        return;
      }

      const duplicatedPlaylist = {
        ...originalPlaylist,
        id: Date.now().toString(),
        title: `${originalPlaylist.title} (Copy)`,
        createdAt: Date.now(),
        status: 'draft'
      };

      await this.firebaseClient.savePlaylist(duplicatedPlaylist);
      this.playlists[duplicatedPlaylist.id] = duplicatedPlaylist;
      this.updatePlaylistsDisplay();
      this.showSuccess('Playlist duplicated successfully');
    } catch (error) {
      console.error('Error duplicating playlist:', error);
      this.showError('Failed to duplicate playlist: ' + error.message);
    }
  }
}

// Initialize the producer application
document.addEventListener('DOMContentLoaded', () => {
  window.producer = new TriviaWizardProducer();
});
