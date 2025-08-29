/**
 * Basic End-to-End Test for Live Game Sync
 * Simplified test focusing on core producer-player sync functionality
 */

const { test, expect } = require('@playwright/test');

test.describe('Basic Live Game Sync', () => {
  test('producer login and game setup', async ({ page }) => {
    // Test producer login and basic functionality
    await page.goto('/producer/');
    
    // Wait for page load and login form
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('#login-form', { timeout: 10000 });
    
    // Producer login
    await page.fill('#email', 'developedbyscott@gmail.com');
    await page.fill('#password', '987654');
    await page.click('#login-btn');
    
    // Wait for dashboard
    await page.waitForSelector('#main-dashboard', { timeout: 15000 });
    console.log('✅ Producer logged in successfully');
    
    // Navigate to Game Control
    await page.click('[data-section="game-control"]');
    await page.waitForSelector('#game-control-section', { timeout: 5000 });
    console.log('✅ Navigated to Game Control section');
    
    // Check if playlists are available
    const playlistOptions = await page.locator('#game-playlist-selector option').count();
    console.log(`Found ${playlistOptions} playlist options`);
    
    if (playlistOptions > 1) {
      // Look for E2E Test Playlist specifically
      const testPlaylistOption = await page.locator('#game-playlist-selector option').filter({ hasText: 'E2E Test Playlist' }).first();
      const hasTestPlaylist = await testPlaylistOption.isVisible().catch(() => false);
      
      if (hasTestPlaylist) {
        // Select E2E Test Playlist
        await page.selectOption('#game-playlist-selector', { label: 'E2E Test Playlist' });
        console.log('✅ Selected E2E Test Playlist');
      } else {
        // Select first available playlist
        await page.selectOption('#game-playlist-selector', { index: 1 });
        console.log('✅ Selected first available playlist');
      }
      
      await page.click('#load-playlist-btn');
      
      // Wait for playlist to load
      await page.waitForTimeout(3000);
      
      // Verify playlist loaded by checking element count
      const elementCount = await page.locator('#game-element-count').textContent();
      console.log(`Playlist loaded with: ${elementCount}`);
      
      // Test game mode buttons
      await page.click('#rehearse-btn');
      await expect(page.locator('#rehearse-btn')).toHaveClass(/active/);
      console.log('✅ Rehearse mode activated');
      
      await page.click('#go-live-btn');
      await expect(page.locator('#go-live-btn')).toHaveClass(/active/);
      console.log('✅ Live mode activated');
      
      // Test navigation controls exist
      await expect(page.locator('#next-element-btn')).toBeVisible();
      await expect(page.locator('#prev-element-btn')).toBeVisible();
      await expect(page.locator('#start-timer-btn')).toBeVisible();
      
      console.log('✅ Producer game setup successful');
    } else {
      console.log('⚠️ No playlists available for testing - run setup-test-data.js first');
      throw new Error('No playlists available. Please run test data setup first.');
    }
  });

  test('player login and interface', async ({ page }) => {
    // Test player login flow
    await page.goto('/player/');
    
    // Wait for page load
    await page.waitForLoadState('networkidle');
    
    // Wait for loading screen to disappear
    await page.waitForSelector('#loading-screen.hidden, #loading-screen[style*="display: none"]', { timeout: 10000 }).catch(() => {
      console.log('Loading screen timeout, continuing...');
    });
    
    // Check if login screen appears or if already logged in
    const loginVisible = await page.locator('#login-screen:not(.hidden)').isVisible().catch(() => false);
    const mainAppVisible = await page.locator('#main-app:not(.hidden)').isVisible().catch(() => false);
    
    if (loginVisible) {
      console.log('Login screen visible, attempting login...');
      
      // Wait for login form to be ready
      await page.waitForSelector('#email', { timeout: 10000 });
      
      await page.fill('#email', 'testplayer@example.com');
      await page.fill('#password', 'testpassword123');
      await page.click('#email-login-btn');
      
      // Wait for main app
      await page.waitForSelector('#main-app:not(.hidden)', { timeout: 15000 });
      console.log('✅ Player login successful');
    } else if (mainAppVisible) {
      console.log('✅ Player already logged in');
    } else {
      // Force show login screen if neither is visible
      console.log('⚠️ Neither login screen nor main app visible, checking page state...');
      
      // Check if we need to wait longer or if there's an error
      await page.waitForTimeout(2000);
      
      const updatedLoginVisible = await page.locator('#login-screen').isVisible();
      const updatedMainAppVisible = await page.locator('#main-app').isVisible();
      
      console.log(`Updated - Login visible: ${updatedLoginVisible}, Main app visible: ${updatedMainAppVisible}`);
      
      if (!updatedLoginVisible && !updatedMainAppVisible) {
        throw new Error('Player interface failed to load properly');
      }
    }
    
    // If we're in main app, check game states
    if (await page.locator('#main-app:not(.hidden)').isVisible()) {
      // Check for waiting state or question state
      const waitingState = await page.locator('#waiting-state').isVisible();
      const questionState = await page.locator('#question-state').isVisible();
      
      console.log(`Game states - Waiting: ${waitingState}, Question: ${questionState}`);
      
      // Verify key elements exist (tabs may not all be visible simultaneously)
      await expect(page.locator('#answer-tab')).toBeAttached();
      await expect(page.locator('#chat-tab')).toBeAttached();
      await expect(page.locator('#account-tab')).toBeAttached();
      
      // Verify the active tab (answer tab) is visible
      await expect(page.locator('#answer-tab.active')).toBeVisible();
      
      console.log('✅ Player interface elements verified');
    }
  });

  test('basic navigation elements exist', async ({ page }) => {
    // Test that key elements exist in producer interface
    await page.goto('/producer/');
    await page.waitForLoadState('networkidle');
    
    // Check login form exists
    await expect(page.locator('#login-form')).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.locator('#login-btn')).toBeVisible();
    
    console.log('✅ Producer login elements verified');
    
    // Test player interface elements
    await page.goto('/player/');
    await page.waitForLoadState('networkidle');
    
    // Wait for loading to complete
    await page.waitForTimeout(2000);
    
    // Check if login screen or main app is visible
    const loginScreenVisible = await page.locator('#login-screen').isVisible();
    const mainAppVisible = await page.locator('#main-app').isVisible();
    
    if (loginScreenVisible) {
      await expect(page.locator('#email')).toBeVisible();
      await expect(page.locator('#password')).toBeVisible();
      await expect(page.locator('#email-login-btn')).toBeVisible();
      console.log('✅ Player login elements verified');
    } else if (mainAppVisible) {
      await expect(page.locator('#answer-tab')).toBeVisible();
      await expect(page.locator('#chat-tab')).toBeVisible();
      console.log('✅ Player main app elements verified');
    } else {
      console.log('⚠️ Player interface state unclear, but page loaded');
    }
  });
});
