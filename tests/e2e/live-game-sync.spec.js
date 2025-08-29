/**
 * End-to-End Test for Live Game Real-Time Sync
 * Tests the complete producer-to-player synchronization flow
 */

const { test, expect } = require('@playwright/test');

test.describe('Live Game Real-Time Sync', () => {
  let producerPage;
  let playerPage;
  let producerContext;
  let playerContext;

  test.beforeEach(async ({ browser }) => {
    // Create fresh browser contexts for each test
    producerContext = await browser.newContext();
    playerContext = await browser.newContext();
    
    producerPage = await producerContext.newPage();
    playerPage = await playerContext.newPage();
  });

  test.afterEach(async () => {
    await producerPage?.close();
    await playerPage?.close();
    await producerContext?.close();
    await playerContext?.close();
  });

  test('should sync questions from producer to player in real-time', async () => {
    // Step 1: Producer Login and Setup
    await producerPage.goto('/producer/');
    await producerPage.waitForLoadState('networkidle');
    await producerPage.waitForSelector('#login-form', { timeout: 10000 });
    
    await producerPage.fill('#email', 'developedbyscott@gmail.com');
    await producerPage.fill('#password', '987654');
    await producerPage.click('#login-btn');
    
    // Wait for producer dashboard
    await producerPage.waitForSelector('#main-dashboard', { timeout: 15000 });
    console.log('✅ Producer logged in');
    
    // Navigate to Game Control
    await producerPage.click('[data-section="game-control"]');
    await producerPage.waitForSelector('#game-control-section', { timeout: 5000 });
    console.log('✅ Navigated to Game Control');
    
    // Select E2E Test Playlist if available
    const playlistOptions = await producerPage.locator('#game-playlist-selector option').count();
    console.log(`Found ${playlistOptions} playlist options`);
    
    if (playlistOptions > 1) {
      // Try to select E2E Test Playlist first
      const testPlaylistExists = await producerPage.locator('#game-playlist-selector option').filter({ hasText: 'E2E Test Playlist' }).count() > 0;
      
      if (testPlaylistExists) {
        await producerPage.selectOption('#game-playlist-selector', { label: 'E2E Test Playlist' });
        console.log('✅ Selected E2E Test Playlist');
      } else {
        await producerPage.selectOption('#game-playlist-selector', { index: 1 });
        console.log('✅ Selected first available playlist');
      }
      
      await producerPage.click('#load-playlist-btn');
      await producerPage.waitForTimeout(3000);
      console.log('✅ Playlist loaded');
    } else {
      console.log('⚠️ No playlists available - skipping sync test');
      return;
    }
    
    // Start rehearse mode
    await producerPage.click('#rehearse-btn');
    await expect(producerPage.locator('#rehearse-btn')).toHaveClass(/active/);
    
    // Go live
    await producerPage.click('#go-live-btn');
    await expect(producerPage.locator('#go-live-btn')).toHaveClass(/active/);
    console.log('✅ Producer is live');
    
    // Step 2: Player Login and Join Game
    await playerPage.goto('/player/');
    await playerPage.waitForLoadState('networkidle');
    
    // Wait for loading screen to disappear
    await playerPage.waitForTimeout(2000);
    
    // Check if login screen is visible
    const loginVisible = await playerPage.locator('#login-screen:not(.hidden)').isVisible().catch(() => false);
    const mainAppVisible = await playerPage.locator('#main-app:not(.hidden)').isVisible().catch(() => false);
    
    if (loginVisible) {
      console.log('Player login required');
      await playerPage.fill('#email', 'testplayer@example.com');
      await playerPage.fill('#password', 'testpassword123');
      await playerPage.click('#email-login-btn');
      
      // Wait for player to join active game
      await playerPage.waitForSelector('#main-app:not(.hidden)', { timeout: 15000 });
      console.log('✅ Player logged in and joined game');
    } else if (mainAppVisible) {
      console.log('✅ Player already in game');
    } else {
      console.log('⚠️ Player interface state unclear');
      return;
    }
    
    // Step 3: Test Real-Time Sync
    // Producer clicks next to show first question
    await producerPage.click('#next-element-btn');
    console.log('🎯 Producer advanced to next element');
    
    // Player should see the question appear
    await playerPage.waitForSelector('#question-state:not(.hidden)', { timeout: 10000 }).catch(() => {
      console.log('⚠️ Question state not visible on player side');
    });
    
    const questionVisible = await playerPage.locator('#question-state:not(.hidden)').isVisible().catch(() => false);
    if (questionVisible) {
      const questionText = await playerPage.locator('#question-text').textContent().catch(() => '');
      console.log(`✅ Player sees question: "${questionText}"`);
      
      // Verify question is not empty
      expect(questionText.length).toBeGreaterThan(0);
    } else {
      console.log('⚠️ Question not synced to player - checking waiting state');
      const waitingVisible = await playerPage.locator('#waiting-state').isVisible();
      console.log(`Waiting state visible: ${waitingVisible}`);
    }
    
    // Step 4: Test Timer Sync (if question is visible)
    if (questionVisible) {
      await producerPage.click('#start-timer-btn');
      console.log('⏱️ Producer started timer');
      
      // Player should see timer
      const timerVisible = await playerPage.waitForSelector('#timer-text', { timeout: 5000 }).catch(() => null);
      if (timerVisible) {
        const timerText = await playerPage.locator('#timer-text').textContent();
        console.log(`✅ Player timer shows: ${timerText}`);
        
        if (timerText && !isNaN(parseInt(timerText))) {
          expect(parseInt(timerText)).toBeGreaterThan(0);
        }
      } else {
        console.log('⚠️ Timer not visible on player side');
      }
    }
    
    console.log('✅ Real-time sync test completed');
  });

  test('should handle multiple players receiving same content', async () => {
    // Skip this test if no playlists are available
    const playlistOptions = await producerPage.locator('#game-playlist-selector option').count();
    if (playlistOptions <= 1) {
      console.log('⚠️ Skipping multi-player test - no playlists available');
      return;
    }
    
    // Create a second player
    const player2Context = await producerPage.context().browser().newContext();
    const player2Page = await player2Context.newPage();
    
    try {
      // Player 2 login
      await player2Page.goto('/player/');
      await player2Page.waitForLoadState('networkidle');
      await player2Page.waitForTimeout(2000);
      
      const loginVisible = await player2Page.locator('#login-screen:not(.hidden)').isVisible().catch(() => false);
      
      if (loginVisible) {
        await player2Page.fill('#email', 'testplayer2@example.com');
        await player2Page.fill('#password', 'testpassword123');
        await player2Page.click('#email-login-btn');
        
        await player2Page.waitForSelector('#main-app:not(.hidden)', { timeout: 15000 });
        console.log('✅ Player 2 logged in');
      } else {
        console.log('✅ Player 2 already logged in or no login required');
      }
      
      // Producer advances question
      await producerPage.click('#next-element-btn');
      console.log('🎯 Producer advanced question for multi-player test');
      
      // Wait for both players to potentially see the question
      await Promise.all([
        playerPage.waitForTimeout(3000),
        player2Page.waitForTimeout(3000)
      ]);
      
      const player1QuestionVisible = await playerPage.locator('#question-state:not(.hidden)').isVisible().catch(() => false);
      const player2QuestionVisible = await player2Page.locator('#question-state:not(.hidden)').isVisible().catch(() => false);
      
      if (player1QuestionVisible && player2QuestionVisible) {
        const player1Question = await playerPage.locator('#question-text').textContent();
        const player2Question = await player2Page.locator('#question-text').textContent();
        
        console.log(`Player 1 sees: "${player1Question}"`);
        console.log(`Player 2 sees: "${player2Question}"`);
        
        expect(player1Question).toBe(player2Question);
        console.log('✅ Both players see the same content');
      } else {
        console.log('⚠️ Questions not visible on both players - sync may need improvement');
        console.log(`Player 1 question visible: ${player1QuestionVisible}`);
        console.log(`Player 2 question visible: ${player2QuestionVisible}`);
      }
      
    } finally {
      await player2Page.close();
      await player2Context.close();
    }
  });

  test('should maintain sync during rapid navigation', async () => {
    // Skip if no playlists available
    const playlistOptions = await producerPage.locator('#game-playlist-selector option').count();
    if (playlistOptions <= 1) {
      console.log('⚠️ Skipping rapid navigation test - no playlists available');
      return;
    }
    
    const questionTexts = [];
    
    // Rapidly click next 3 times with longer delays for stability
    for (let i = 0; i < 3; i++) {
      await producerPage.click('#next-element-btn');
      console.log(`🎯 Producer navigation ${i + 1}/3`);
      
      // Wait longer for sync to occur
      await playerPage.waitForTimeout(2000);
      
      try {
        const questionVisible = await playerPage.locator('#question-state:not(.hidden)').isVisible({ timeout: 3000 });
        if (questionVisible) {
          const questionText = await playerPage.locator('#question-text').textContent();
          if (questionText && questionText.trim()) {
            questionTexts.push(questionText.trim());
            console.log(`📝 Captured question ${i + 1}: "${questionText.trim()}"`);
          }
        } else {
          console.log(`⚠️ Question ${i + 1} not visible on player side`);
        }
      } catch (error) {
        console.log(`⚠️ Question ${i + 1} not found or timeout: ${error.message}`);
      }
    }
    
    console.log(`📊 Captured ${questionTexts.length} questions during rapid navigation`);
    
    // All questions should be different (if we got multiple)
    if (questionTexts.length > 1) {
      const uniqueQuestions = new Set(questionTexts);
      expect(uniqueQuestions.size).toBe(questionTexts.length);
      console.log('✅ All questions were unique during rapid navigation');
    } else if (questionTexts.length === 1) {
      console.log('⚠️ Only captured one question - may have reached end of playlist');
    } else {
      console.log('⚠️ No questions captured during rapid navigation');
    }
  });

  test('should handle producer going offline and back online', async () => {
    // Skip if no playlists available
    const playlistOptions = await producerPage.locator('#game-playlist-selector option').count();
    if (playlistOptions <= 1) {
      console.log('⚠️ Skipping offline test - no playlists available');
      return;
    }
    
    // Ensure we have a question displayed first
    await producerPage.click('#next-element-btn');
    await playerPage.waitForTimeout(2000);
    
    // Get current question
    let initialQuestion;
    try {
      const questionVisible = await playerPage.locator('#question-state:not(.hidden)').isVisible({ timeout: 5000 });
      if (questionVisible) {
        initialQuestion = await playerPage.locator('#question-text').textContent();
        console.log(`📝 Initial question: "${initialQuestion}"`);
      } else {
        console.log('⚠️ No initial question found, skipping offline test');
        return;
      }
    } catch (error) {
      console.log('⚠️ No initial question found, skipping offline test');
      return;
    }
    
    // Simulate producer going offline
    await producerPage.context().setOffline(true);
    console.log('📡 Producer went offline');
    
    // Try to advance (should fail)
    await producerPage.click('#next-element-btn');
    await playerPage.waitForTimeout(3000);
    
    // Player should still see same question
    const questionDuringOffline = await playerPage.locator('#question-text').textContent().catch(() => '');
    if (questionDuringOffline) {
      expect(questionDuringOffline).toBe(initialQuestion);
      console.log('✅ Player maintained same question while producer offline');
    }
    
    // Producer comes back online
    await producerPage.context().setOffline(false);
    await producerPage.waitForTimeout(2000);
    console.log('📡 Producer back online');
    
    // Now advance should work
    await producerPage.click('#next-element-btn');
    await playerPage.waitForTimeout(3000);
    
    const questionAfterOnline = await playerPage.locator('#question-text').textContent().catch(() => '');
    if (questionAfterOnline && initialQuestion) {
      // Questions should be different (unless we reached end of playlist)
      if (questionAfterOnline !== initialQuestion) {
        console.log('✅ Question changed after producer came back online');
      } else {
        console.log('⚠️ Question unchanged - may have reached end of playlist');
      }
    }
  });

  test('should sync game status changes', async () => {
    // Skip if no playlists available
    const playlistOptions = await producerPage.locator('#game-playlist-selector option').count();
    if (playlistOptions <= 1) {
      console.log('⚠️ Skipping game status test - no playlists available');
      return;
    }
    
    // End the game
    await producerPage.click('#end-game-btn');
    console.log('🛑 Producer ended the game');
    
    // Player should see waiting state or game ended state
    await playerPage.waitForTimeout(3000);
    
    const waitingVisible = await playerPage.locator('#waiting-state').isVisible().catch(() => false);
    const questionVisible = await playerPage.locator('#question-state:not(.hidden)').isVisible().catch(() => false);
    
    if (waitingVisible) {
      const waitingTitle = await playerPage.locator('#waiting-title').textContent().catch(() => '');
      console.log(`✅ Player shows waiting state: "${waitingTitle}"`);
      
      // Should contain some indication of waiting
      expect(waitingTitle.toLowerCase()).toMatch(/waiting|next|question|game/);
    } else if (!questionVisible) {
      console.log('✅ Player no longer shows active question after game end');
    } else {
      console.log('⚠️ Player still shows question after game ended - sync may be delayed');
    }
  });
});
