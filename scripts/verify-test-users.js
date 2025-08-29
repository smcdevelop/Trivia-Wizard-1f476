/**
 * Verify and Create Test Users
 * Checks if test users exist and creates them if needed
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

const auth = admin.auth();

async function verifyAndCreateTestUsers() {
  console.log('🔍 Verifying test users...');
  
  const testUsers = [
    {
      email: 'testplayer@example.com',
      password: 'testpassword123',
      displayName: 'Test Player 1'
    },
    {
      email: 'testplayer2@example.com', 
      password: 'testpassword123',
      displayName: 'Test Player 2'
    }
  ];

  for (const user of testUsers) {
    try {
      // Check if user exists
      const userRecord = await auth.getUserByEmail(user.email);
      console.log(`✅ User ${user.email} exists`);
      console.log(`   - UID: ${userRecord.uid}`);
      console.log(`   - Email verified: ${userRecord.emailVerified}`);
      console.log(`   - Disabled: ${userRecord.disabled}`);
      console.log(`   - Created: ${new Date(userRecord.metadata.creationTime).toISOString()}`);
      
      // If user exists but email not verified, verify it
      if (!userRecord.emailVerified) {
        await auth.updateUser(userRecord.uid, { emailVerified: true });
        console.log(`   ✅ Email verified for ${user.email}`);
      }
      
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        console.log(`❌ User ${user.email} not found, creating...`);
        
        try {
          const newUser = await auth.createUser({
            email: user.email,
            password: user.password,
            displayName: user.displayName,
            emailVerified: true
          });
          
          console.log(`✅ Created user ${user.email}`);
          console.log(`   - UID: ${newUser.uid}`);
          
        } catch (createError) {
          console.error(`❌ Failed to create ${user.email}:`, createError.message);
        }
      } else {
        console.error(`❌ Error checking ${user.email}:`, error.message);
      }
    }
  }
  
  console.log('🎉 Test user verification completed!');
}

verifyAndCreateTestUsers()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
