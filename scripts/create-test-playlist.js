/**
 * Create Test Playlist via Firebase Admin SDK
 * Creates a test playlist with questions for E2E testing
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
const serviceAccount = require('../config/firebase-service-account.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://trivia-wizard-1f476-default-rtdb.firebaseio.com"
  });
}

const db = admin.database();

async function createTestPlaylist() {
  console.log('📋 Creating test playlist...');
  
  const testPlaylist = {
    name: 'E2E Test Playlist',
    description: 'Automated test playlist for E2E testing',
    createdAt: Date.now(),
    createdBy: 'developedbyscott@gmail.com',
    elements: {
      element1: {
        type: 'trivia_question',
        question: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswer: 1,
        points: 1000,
        timer: 15,
        explanation: 'Basic arithmetic: 2 + 2 = 4'
      },
      element2: {
        type: 'trivia_question',
        question: 'What is the capital of France?',
        options: ['London', 'Berlin', 'Paris', 'Madrid'],
        correctAnswer: 2,
        points: 1000,
        timer: 15,
        explanation: 'Paris is the capital and largest city of France.'
      },
      element3: {
        type: 'trivia_question',
        question: 'Which planet is closest to the Sun?',
        options: ['Venus', 'Mercury', 'Earth', 'Mars'],
        correctAnswer: 1,
        points: 1000,
        timer: 15,
        explanation: 'Mercury is the smallest planet and closest to the Sun.'
      }
    }
  };

  try {
    // Save to Firebase Realtime Database
    const playlistRef = db.ref('playlists').push();
    await playlistRef.set(testPlaylist);
    
    console.log(`✅ Test playlist created with ID: ${playlistRef.key}`);
    console.log('📊 Playlist contains 3 trivia questions');
    console.log('🎯 Ready for E2E testing');
    
  } catch (error) {
    console.error('❌ Failed to create test playlist:', error.message);
  }
}

createTestPlaylist()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
