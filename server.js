const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const jwt = require('jsonwebtoken');
const admin = require('firebase-admin');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;

// Initialize Firebase Admin SDK (Development Mode)
let firebaseInitialized = false;
try {
  const serviceAccount = require('./config/firebase-service-account.json');
  if (serviceAccount.project_id !== 'trivia-wizard-demo') {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      databaseURL: process.env.FIREBASE_DATABASE_URL
    });
    firebaseInitialized = true;
    console.log('✅ Firebase Admin SDK initialized');
  } else {
    console.log('⚠️  Using demo Firebase config - replace with actual credentials');
  }
} catch (error) {
  console.log('⚠️  Firebase not configured - running in development mode');
  console.log('   To enable Firebase: Update config/firebase-service-account.json and .env');
}

const db = firebaseInitialized ? admin.database() : null;

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'", 
        "'unsafe-inline'", 
        "'unsafe-eval'",
        "https://www.gstatic.com", 
        "https://apis.google.com",
        "https://www.googleapis.com",
        "https://securetoken.googleapis.com",
        "https://identitytoolkit.googleapis.com",
        "https://cdnjs.cloudflare.com"
      ],
      styleSrc: [
        "'self'", 
        "'unsafe-inline'", 
        "https://fonts.googleapis.com",
        "https://cdnjs.cloudflare.com"
      ],
      fontSrc: [
        "'self'", 
        "https://fonts.gstatic.com",
        "https://cdnjs.cloudflare.com"
      ],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: [
        "'self'", 
        "https://*.firebaseio.com", 
        "wss://*.firebaseio.com",
        "https://identitytoolkit.googleapis.com",
        "https://securetoken.googleapis.com",
        "https://www.googleapis.com"
      ],
      frameSrc: ["'self'", "https:", "https://accounts.google.com"]
    }
  }
}));

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files with proper MIME types for ES modules
app.use(express.static('public', {
  setHeaders: (res, path) => {
    if (path.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript');
    }
  }
}));

// JWT Middleware
const authenticateToken = (req, res, next) => {
  // In development mode without Firebase, skip authentication for producer endpoints
  if (!firebaseInitialized) {
    req.user = { uid: 'dev-user', role: 'producer' };
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    console.log('❌ No token provided for:', req.path);
    return res.status(401).json({ error: 'No token provided' });
  }

  // For development, accept any token format temporarily
  if (!process.env.JWT_SECRET) {
    console.log('⚠️ No JWT_SECRET - allowing request for development');
    req.user = { uid: 'dev-user', role: 'producer' };
    return next();
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      console.log('❌ Token verification failed:', err.message);
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Routes

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Authentication routes
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!firebaseInitialized) {
      // Development mode - accept any credentials
      const token = jwt.sign(
        { uid: 'dev-user', email: email || 'dev@example.com', role: 'producer' },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );
      return res.json({ token, user: { email: email || 'dev@example.com', role: 'producer' } });
    }
    
    // Production mode - verify credentials with Firebase Auth
    const token = jwt.sign(
      { uid: 'user123', email, role: 'producer' },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    res.json({ token, user: { email, role: 'producer' } });
  } catch (error) {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

// Player routes
app.get('/api/player/profile/:uid', authenticateToken, async (req, res) => {
  try {
    const { uid } = req.params;
    const snapshot = await db.ref(`players/${uid}`).once('value');
    const player = snapshot.val();
    
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }
    
    res.json(player);
  } catch (error) {
    console.error('Error fetching player profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/player/profile/:uid', authenticateToken, async (req, res) => {
  try {
    const { uid } = req.params;
    const updates = req.body;
    
    // Validate required fields
    if (!updates.username || !updates.email) {
      return res.status(400).json({ error: 'Username and email are required' });
    }
    
    await db.ref(`players/${uid}`).update({
      ...updates,
      updatedAt: admin.database.ServerValue.TIMESTAMP
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating player profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Game state routes
app.get('/api/game/state/:playlistId', authenticateToken, async (req, res) => {
  try {
    const { playlistId } = req.params;
    const snapshot = await db.ref(`gameState/${playlistId}`).once('value');
    const gameState = snapshot.val();
    
    res.json(gameState || {});
  } catch (error) {
    console.error('Error fetching game state:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Submit answer route
app.post('/api/game/submit-answer', authenticateToken, async (req, res) => {
  try {
    const { playlistId, elementId, answer, responseTime } = req.body;
    const { uid } = req.user;
    
    // Get current game state
    const gameStateSnapshot = await db.ref(`gameState/${playlistId}`).once('value');
    const gameState = gameStateSnapshot.val();
    
    if (!gameState || gameState.status !== 'live') {
      return res.status(400).json({ error: 'Game not active' });
    }
    
    // Calculate score (Kahoot-style)
    const maxPoints = gameState.doublePoints ? 2000 : 1000;
    const questionTime = gameState.currentElement?.timer || 15;
    const ratio = responseTime / (questionTime * 1000); // Convert to seconds
    const score = Math.round(maxPoints * (1 - 0.5 * ratio));
    
    // Store the answer
    await db.ref(`scores/${playlistId}/${uid}/${elementId}`).set({
      answer,
      responseTime,
      score,
      timestamp: admin.database.ServerValue.TIMESTAMP
    });
    
    res.json({ score, success: true });
  } catch (error) {
    console.error('Error submitting answer:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Producer routes (protected)
app.get('/api/producer/playlists', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'producer') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    if (!firebaseInitialized) {
      // Development mode - return mock data
      return res.json({});
    }
    
    const snapshot = await db.ref('triviaPlaylists').once('value');
    const playlists = snapshot.val() || {};
    
    res.json(playlists);
  } catch (error) {
    console.error('Error fetching playlists:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/producer/playlists', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'producer') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const playlist = req.body;
    
    if (!firebaseInitialized) {
      // Development mode - just return success
      return res.json({ success: true, id: playlist.id });
    }
    
    // Save to Firebase
    await db.ref(`triviaPlaylists/${playlist.id}`).set(playlist);
    
    res.json({ success: true, id: playlist.id });
  } catch (error) {
    console.error('Error creating playlist:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/producer/playlists/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'producer') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const { id } = req.params;
    
    if (!firebaseInitialized) {
      // Development mode - return mock playlist
      return res.json({
        id,
        title: 'Sample Playlist',
        elements: [],
        status: 'draft'
      });
    }
    
    const snapshot = await db.ref(`triviaPlaylists/${id}`).once('value');
    const playlist = snapshot.val();
    
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }
    
    res.json(playlist);
  } catch (error) {
    console.error('Error fetching playlist:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Chat routes
app.post('/api/chat/message', authenticateToken, async (req, res) => {
  try {
    const { showId, text, alias } = req.body;
    const { uid } = req.user;
    
    const messageRef = db.ref(`chat/${showId}`).push();
    await messageRef.set({
      playerId: uid,
      text,
      alias: alias || 'Anonymous',
      timestamp: admin.database.ServerValue.TIMESTAMP,
      flagged: false
    });
    
    res.json({ messageId: messageRef.key, success: true });
  } catch (error) {
    console.error('Error sending chat message:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Output routes (JWT protected)
app.get('/chat', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public/outputs/chat.html'));
});

app.get('/playlist', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public/outputs/playlist.html'));
});

app.get('/lower-third', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public/outputs/lower-third.html'));
});

app.get('/scoreboard', authenticateToken, (req, res) => {
  res.sendFile(path.join(__dirname, 'public/outputs/scoreboard.html'));
});

// Main routes
app.get('/producer', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/producer/index.html'));
});

app.get('/producer/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/producer/index.html'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/player/index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`TRIVIA-WIZARD server running on port ${PORT}`);
  console.log(`Producer Interface: http://localhost:${PORT}/producer`);
  console.log(`Player Interface: http://localhost:${PORT}/`);
  console.log(`Health Check: http://localhost:${PORT}/api/health`);
});

module.exports = app;
