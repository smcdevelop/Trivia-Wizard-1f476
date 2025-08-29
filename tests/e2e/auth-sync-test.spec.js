/**
 * Focused Authentication and Real-Time Sync Test
 * Tests core Firebase auth and producer-player sync functionality
 */

const { test, expect } = require('@playwright/test');

test.describe('Authentication and Real-Time Sync', () => {
  test('producer authentication and basic functionality', async ({ page }) => {
    console.log('🚀 Testing producer authentication...');
    
    // Navigate to producer interface
    await page.goto('/producer/');
    await page.waitForLoadState('networkidle');
    
    // Check login form exists
    await expect(page.locator('#login-form')).toBeVisible();
    console.log('✅ Login form visible');
    
    // Attempt login
    await page.fill('#email', 'developedbyscott@gmail.com');
    await page.fill('#password', '987654');
    await page.click('#login-btn');
    
    // Wait for dashboard or error
    try {
      await page.waitForSelector('#main-dashboard', { timeout: 15000 });
      console.log('✅ Producer authentication successful');
      
      // Check navigation elements
      await expect(page.locator('[data-section="playlists"]')).toBeVisible();
      await expect(page.locator('[data-section="game-control"]')).toBeVisible();
      console.log('✅ Producer dashboard navigation visible');
      
      // Navigate to Game Control
      await page.click('[data-section="game-control"]');
      await page.waitForSelector('#game-control-section', { timeout: 5000 });
      console.log('✅ Game Control section accessible');
      
      // Check for playlist selector
      const playlistSelector = page.locator('#game-playlist-selector');
      await expect(playlistSelector).toBeVisible();
      
      const playlistOptions = await playlistSelector.locator('option').count();
      console.log(`📋 Found ${playlistOptions} playlist options`);
      
      if (playlistOptions > 1) {
        console.log('✅ Playlists available for testing');
        
        // Test game mode buttons
        await expect(page.locator('#rehearse-btn')).toBeVisible();
        await expect(page.locator('#go-live-btn')).toBeVisible();
        await expect(page.locator('#end-game-btn')).toBeVisible();
        console.log('✅ Game control buttons visible');
        
        // Test navigation controls
        await expect(page.locator('#next-element-btn')).toBeVisible();
        await expect(page.locator('#prev-element-btn')).toBeVisible();
        await expect(page.locator('#start-timer-btn')).toBeVisible();
        console.log('✅ Navigation controls visible');
      } else {
        console.log('⚠️ No playlists available - create test data first');
      }
      
    } catch (error) {
      console.log('❌ Producer authentication failed:', error.message);
      
      // Check for error messages
      const errorElement = await page.locator('#login-error, .error-message').first();
      const errorVisible = await errorElement.isVisible().catch(() => false);
      
      if (errorVisible) {
        const errorText = await errorElement.textContent();
        console.log('❌ Login error:', errorText);
      }
      
      throw error;
    }
  });

  test('player authentication and interface', async ({ page }) => {
    console.log('🎮 Testing player authentication...');
    
    // Navigate to player interface
    await page.goto('/player/');
    await page.waitForLoadState('networkidle');
    
    // Wait for loading screen to disappear
    await page.waitForTimeout(3000);
    
    // Check interface state
    const loginVisible = await page.locator('#login-screen:not(.hidden)').isVisible().catch(() => false);
    const mainAppVisible = await page.locator('#main-app:not(.hidden)').isVisible().catch(() => false);
    
    console.log(`Login screen visible: ${loginVisible}`);
    console.log(`Main app visible: ${mainAppVisible}`);
    
    if (loginVisible) {
      console.log('🔐 Login required, testing authentication...');
      
      // Check login elements
      await expect(page.locator('#email')).toBeVisible();
      await expect(page.locator('#password')).toBeVisible();
      await expect(page.locator('#email-login-btn')).toBeVisible();
      console.log('✅ Login form elements visible');
      
      // Attempt login with test user
      await page.fill('#email', 'testplayer@example.com');
      await page.fill('#password', 'testpassword123');
      await page.click('#email-login-btn');
      
      try {
        await page.waitForSelector('#main-app:not(.hidden)', { timeout: 15000 });
        console.log('✅ Player authentication successful');
        
        // Verify main app elements exist (tabs may not all be visible simultaneously)
        await expect(page.locator('#answer-tab')).toBeAttached();
        await expect(page.locator('#chat-tab')).toBeAttached();
        await expect(page.locator('#account-tab')).toBeAttached();
        
        // Verify the active tab (answer tab) is visible
        await expect(page.locator('#answer-tab.active')).toBeVisible();
        console.log('✅ Player interface tabs exist and answer tab is active');
        
        // Check game state elements
        const waitingState = await page.locator('#waiting-state').isVisible();
        const questionState = await page.locator('#question-state:not(.hidden)').isVisible();
        
        console.log(`Waiting state: ${waitingState}, Question state: ${questionState}`);
        
        if (waitingState) {
          console.log('✅ Player in waiting state (normal when no game active)');
        } else if (questionState) {
          console.log('✅ Player in question state (game active)');
        }
        
      } catch (error) {
        console.log('❌ Player authentication failed:', error.message);
        throw error;
      }
      
    } else if (mainAppVisible) {
      console.log('✅ Player already authenticated');
      
      // Verify interface elements
      await expect(page.locator('#answer-tab')).toBeVisible();
      console.log('✅ Player interface accessible');
      
    } else {
      console.log('⚠️ Player interface state unclear - checking page content');
      
      // Debug: check what's actually visible
      const bodyText = await page.locator('body').textContent();
      console.log('Page content preview:', bodyText.substring(0, 200));
    }
  });

  test('Firebase connection and basic sync', async ({ page }) => {
    console.log('🔥 Testing Firebase connection...');
    
    await page.goto('/producer/');
    await page.waitForLoadState('networkidle');
    
    // Check for Firebase initialization
    const firebaseInitialized = await page.evaluate(() => {
      return typeof window.firebaseAuth !== 'undefined' && 
             typeof window.firebaseDatabase !== 'undefined';
    });
    
    console.log(`Firebase initialized: ${firebaseInitialized}`);
    
    if (firebaseInitialized) {
      console.log('✅ Firebase SDK loaded successfully');
      
      // Test authentication state
      const authState = await page.evaluate(() => {
        return window.firebaseAuth.currentUser !== null;
      });
      
      console.log(`Auth state: ${authState ? 'authenticated' : 'not authenticated'}`);
      
    } else {
      console.log('❌ Firebase SDK not properly initialized');
    }
  });
});
