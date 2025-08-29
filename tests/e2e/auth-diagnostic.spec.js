/**
 * Authentication Diagnostic Test
 * Checks Firebase Auth status and user verification requirements
 */

const { test, expect } = require('@playwright/test');

test.describe('Authentication Diagnostics', () => {
  test('diagnose Firebase Auth configuration', async ({ page }) => {
    console.log('🔍 Diagnosing Firebase Authentication...');
    
    await page.goto('/player/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);
    
    // Check Firebase initialization
    const firebaseStatus = await page.evaluate(() => {
      return {
        firebaseLoaded: typeof firebase !== 'undefined',
        authInitialized: typeof firebase !== 'undefined' && firebase.auth() !== null,
        currentUser: firebase.auth()?.currentUser?.email || null,
        authDomain: firebase.auth()?.app?.options?.authDomain || null
      };
    });
    
    console.log('Firebase Status:', firebaseStatus);
    
    // Check if login screen is visible
    const loginVisible = await page.locator('#login-screen:not(.hidden)').isVisible();
    console.log(`Login screen visible: ${loginVisible}`);
    
    if (loginVisible) {
      // Test with known admin credentials first
      console.log('🔐 Testing with admin credentials...');
      
      await page.fill('#email', 'developedbyscott@gmail.com');
      await page.fill('#password', '987654');
      
      // Capture any console errors during login
      const consoleMessages = [];
      page.on('console', msg => {
        if (msg.type() === 'error') {
          consoleMessages.push(msg.text());
        }
      });
      
      await page.click('#email-login-btn');
      await page.waitForTimeout(5000);
      
      const adminLoginSuccess = await page.locator('#main-app:not(.hidden)').isVisible().catch(() => false);
      console.log(`Admin login successful: ${adminLoginSuccess}`);
      
      if (consoleMessages.length > 0) {
        console.log('Console errors during admin login:', consoleMessages);
      }
      
      if (adminLoginSuccess) {
        // Admin login worked, now test with test user
        await page.click('#header-signout, #logout-btn');
        await page.waitForTimeout(2000);
        
        console.log('🧪 Testing with test user credentials...');
        
        await page.fill('#email', 'testplayer@example.com');
        await page.fill('#password', 'testpassword123');
        
        const testConsoleMessages = [];
        page.on('console', msg => {
          if (msg.type() === 'error') {
            testConsoleMessages.push(msg.text());
          }
        });
        
        await page.click('#email-login-btn');
        await page.waitForTimeout(5000);
        
        const testLoginSuccess = await page.locator('#main-app:not(.hidden)').isVisible().catch(() => false);
        console.log(`Test user login successful: ${testLoginSuccess}`);
        
        if (testConsoleMessages.length > 0) {
          console.log('Console errors during test user login:', testConsoleMessages);
        }
        
        // Check for specific error messages
        const errorElement = await page.locator('.error-message, #login-error').first();
        const errorVisible = await errorElement.isVisible().catch(() => false);
        
        if (errorVisible) {
          const errorText = await errorElement.textContent();
          console.log('Login error message:', errorText);
          
          if (errorText.includes('not registered') || errorText.includes('user-not-found')) {
            console.log('❌ User does not exist in Firebase Auth');
          } else if (errorText.includes('password') || errorText.includes('wrong-password')) {
            console.log('❌ Password mismatch - user exists but wrong password');
          } else if (errorText.includes('verification') || errorText.includes('verify')) {
            console.log('❌ Email verification required');
          }
        }
        
        if (!testLoginSuccess) {
          // Try to get more detailed Firebase auth error
          const authError = await page.evaluate(async () => {
            try {
              await firebase.auth().signInWithEmailAndPassword('testplayer@example.com', 'testpassword123');
              return null;
            } catch (error) {
              return {
                code: error.code,
                message: error.message
              };
            }
          });
          
          if (authError) {
            console.log('Firebase Auth Error:', authError);
            
            if (authError.code === 'auth/user-not-found') {
              console.log('❌ DIAGNOSIS: User testplayer@example.com does not exist in Firebase Auth');
            } else if (authError.code === 'auth/wrong-password') {
              console.log('❌ DIAGNOSIS: User exists but password is incorrect');
            } else if (authError.code === 'auth/invalid-credential') {
              console.log('❌ DIAGNOSIS: Invalid credentials - user may not exist or password wrong');
            } else if (authError.code === 'auth/user-disabled') {
              console.log('❌ DIAGNOSIS: User account is disabled');
            } else if (authError.code === 'auth/too-many-requests') {
              console.log('❌ DIAGNOSIS: Too many failed login attempts');
            }
          }
        }
        
      } else {
        console.log('❌ Admin login failed - Firebase Auth may have issues');
      }
    } else {
      console.log('⚠️ Login screen not visible - user may already be logged in');
    }
  });

  test('check Firebase Auth users via Admin SDK', async ({ page }) => {
    console.log('👥 Checking Firebase Auth users...');
    
    // This test will check server-side if users exist
    await page.goto('/api/health');
    
    // We could add an admin endpoint to list users, but for now just log what we know
    console.log('📝 Expected test users:');
    console.log('  - testplayer@example.com');
    console.log('  - testplayer2@example.com');
    console.log('');
    console.log('💡 To verify users exist in Firebase Auth:');
    console.log('  1. Go to Firebase Console > Authentication > Users');
    console.log('  2. Check if testplayer@example.com and testplayer2@example.com are listed');
    console.log('  3. Check their "Email verified" status');
    console.log('  4. If not verified, you can manually verify them in the console');
  });
});
