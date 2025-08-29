/**
 * Create Test Users for E2E Testing
 * Uses Firebase Admin SDK to create test user accounts
 */

const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin SDK
const serviceAccount = require('../config/firebase-service-account.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://trivia-wizard-1f476-default-rtdb.firebaseio.com"
});

const auth = admin.auth();

async function createTestUsers() {
  console.log('🚀 Creating test users for E2E testing...');
  
  const testUsers = [
    {
      email: 'testplayer@example.com',
      password: 'testpassword123',
      displayName: 'Test Player 1',
      uid: 'test-player-1'
    },
    {
      email: 'testplayer2@example.com', 
      password: 'testpassword123',
      displayName: 'Test Player 2',
      uid: 'test-player-2'
    }
  ];

  for (const user of testUsers) {
    try {
      // Check if user already exists
      let userRecord;
      try {
        userRecord = await auth.getUserByEmail(user.email);
        console.log(`✅ User ${user.email} already exists`);
        continue;
      } catch (error) {
        if (error.code !== 'auth/user-not-found') {
          throw error;
        }
      }

      // Create new user
      userRecord = await auth.createUser({
        uid: user.uid,
        email: user.email,
        password: user.password,
        displayName: user.displayName,
        emailVerified: true
      });

      console.log(`✅ Created user: ${user.email} (${userRecord.uid})`);
      
    } catch (error) {
      console.error(`❌ Failed to create user ${user.email}:`, error.message);
    }
  }
  
  console.log('🎉 Test user creation completed!');
  process.exit(0);
}

createTestUsers().catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});
