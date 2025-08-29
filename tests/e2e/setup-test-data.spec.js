/**
 * E2E Test Data Setup Script
 * Creates test users and playlists for E2E testing
 */

const { test, expect } = require('@playwright/test');

test.describe('Test Data Setup', () => {
  test('setup test playlist for E2E testing', async ({ page }) => {
    console.log('🚀 Setting up test data for E2E tests...');
    
    // Navigate to producer interface
    await page.goto('/producer/');
    
    // Wait for page load
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('#login-form', { timeout: 10000 });
    
    // Login as admin to create test data
    await page.fill('#email', 'developedbyscott@gmail.com');
    await page.fill('#password', '987654');
    await page.click('#login-btn');
    
    // Wait for dashboard
    await page.waitForSelector('#main-dashboard', { timeout: 15000 });
    console.log('✅ Logged into producer dashboard');
    
    // Check if test playlist already exists
    const existingPlaylist = await page.locator('.playlist-card').filter({ hasText: 'E2E Test Playlist' }).first();
    const playlistExists = await existingPlaylist.isVisible().catch(() => false);
    
    if (playlistExists) {
      console.log('📋 Test playlist already exists, skipping creation');
      return;
    }
    
    // Create test playlist
    await page.click('#create-playlist-btn');
    
    // Wait for create playlist modal/form
    await page.waitForTimeout(1000);
    
    // Fill playlist details (assuming modal form)
    const playlistNameInput = page.locator('#playlist-name, input[placeholder*="playlist name"], input[placeholder*="name"]').first();
    const playlistDescInput = page.locator('#playlist-description, textarea[placeholder*="description"], input[placeholder*="description"]').first();
    
    await playlistNameInput.fill('E2E Test Playlist');
    await playlistDescInput.fill('Automated test playlist for E2E testing');
    
    // Save playlist
    const saveBtn = page.locator('#save-playlist-btn, button:has-text("Save"), button:has-text("Create")').first();
    await saveBtn.click();
    
    // Wait for playlist creation
    await page.waitForTimeout(3000);
    console.log('✅ Created test playlist');
    
    // Find and edit the newly created playlist
    const newPlaylist = await page.locator('.playlist-card').filter({ hasText: 'E2E Test Playlist' }).first();
    await newPlaylist.locator('button:has-text("Edit"), .edit-btn, [data-action="edit"]').first().click();
    
    // Wait for playlist editor
    await page.waitForSelector('#playlist-editing-interface:not(.hidden), .playlist-editor', { timeout: 5000 });
    console.log('✅ Opened playlist editor');
    
    // Add test questions
    const testQuestions = [
      {
        question: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correct: 1,
        points: 1000,
        timer: 15
      },
      {
        question: 'What is the capital of France?',
        options: ['London', 'Berlin', 'Paris', 'Madrid'],
        correct: 2,
        points: 1000,
        timer: 15
      },
      {
        question: 'Which planet is closest to the Sun?',
        options: ['Venus', 'Mercury', 'Earth', 'Mars'],
        correct: 1,
        points: 1000,
        timer: 15
      }
    ];
    
    // Add questions to the playlist
    for (let i = 0; i < testQuestions.length; i++) {
      const question = testQuestions[i];
      console.log(`📝 Adding question ${i + 1}: ${question.question}`);
      
      // Click add element button
      await page.click('#add-question-btn, .add-element-btn');
      
      // Wait for inline editor
      await page.waitForSelector('#inline-element-editor:not([style*="display: none"]), .inline-editor:not(.hidden)', { timeout: 5000 });
      
      // Set question type to trivia
      await page.selectOption('#inline-question-type', 'trivia_question');
      
      // Fill question text
      await page.fill('#inline-question-text', question.question);
      
      // Fill answer options
      await page.fill('#option-a', question.options[0]);
      await page.fill('#option-b', question.options[1]);
      await page.fill('#option-c', question.options[2]);
      await page.fill('#option-d', question.options[3]);
      
      // Select correct answer
      await page.click(`#correct-${['a', 'b', 'c', 'd'][question.correct]}`);
      
      // Set points and timer
      await page.fill('#inline-question-points', question.points.toString());
      await page.fill('#inline-question-timer', question.timer.toString());
      
      // Save question
      await page.click('#save-element-btn');
      
      // Wait for save to complete
      await page.waitForTimeout(2000);
    }
    
    console.log('✅ Test playlist created with 3 questions');
    console.log('📝 Test data setup complete!');
    console.log('⚠️  Manual step: Ensure test users exist in Firebase Auth:');
    console.log('   - testplayer@example.com (password: testpassword123)');
    console.log('   - testplayer2@example.com (password: testpassword123)');
  });
});
