"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.gameStateManager = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const adminAuth_1 = require("./adminAuth");
const db = admin.database();
// Game state management functions
exports.gameStateManager = {
    // Start a new game session
    startGame: functions.https.onCall(async (data, context) => {
        await (0, adminAuth_1.requireAdmin)(context);
        const { playlistId, producerId } = data;
        const gameId = `game_${Date.now()}`;
        const gameState = {
            id: gameId,
            playlistId,
            producerId,
            status: 'rehearse',
            currentElementIndex: 0,
            startTime: admin.database.ServerValue.TIMESTAMP,
            playerCount: 0,
            settings: {
                timerDuration: 15,
                doublePoints: false,
                showResults: true,
                autoAdvance: false
            }
        };
        await db.ref(`games/${gameId}`).set(gameState);
        await db.ref(`activeGame`).set(gameId);
        return { gameId, gameState };
    }),
    // Update game status (rehearse -> live -> ended)
    updateGameStatus: functions.https.onCall(async (data, context) => {
        await (0, adminAuth_1.requireAdmin)(context);
        const { gameId, status } = data;
        console.log('🎮 updateGameStatus called:', { gameId, status });
        const updates = {
            status,
            lastUpdated: admin.database.ServerValue.TIMESTAMP
        };
        if (status === 'live') {
            updates.liveStartTime = admin.database.ServerValue.TIMESTAMP;
            console.log('🔴 Setting game to LIVE with liveStartTime');
        }
        else if (status === 'ended') {
            updates.endTime = admin.database.ServerValue.TIMESTAMP;
        }
        console.log('📝 Updating game with:', updates);
        await db.ref(`games/${gameId}`).update(updates);
        // Also update activeGame reference when going live
        if (status === 'live') {
            console.log('📡 Setting activeGame reference to:', gameId);
            await db.ref('activeGame').set(gameId);
        }
        else if (status === 'ended') {
            console.log('🛑 Removing activeGame reference');
            await db.ref('activeGame').remove();
        }
        // Broadcast status change to all connected players
        console.log('📢 Broadcasting status_change event');
        await db.ref(`gameEvents/${gameId}`).push({
            type: 'status_change',
            status,
            timestamp: admin.database.ServerValue.TIMESTAMP
        });
        console.log('✅ updateGameStatus completed successfully');
        return { success: true, status };
    }),
    // Navigate to next/previous element
    navigateElement: functions.https.onCall(async (data, context) => {
        await (0, adminAuth_1.requireAdmin)(context);
        const { gameId, direction, elementIndex } = data; // direction: 'next' | 'previous' | 'current'
        const gameRef = db.ref(`games/${gameId}`);
        const gameSnapshot = await gameRef.once('value');
        const game = gameSnapshot.val();
        if (!game) {
            throw new functions.https.HttpsError('not-found', 'Game not found');
        }
        // Get playlist to check bounds
        console.log('🔍 Looking for playlist:', game.playlistId, 'at path: playlists/' + game.playlistId);
        const playlistSnapshot = await db.ref(`playlists/${game.playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        console.log('📋 Playlist found:', !!playlist, 'Elements:', !!(playlist === null || playlist === void 0 ? void 0 : playlist.elements));
        if (!playlist || !playlist.elements) {
            console.error('❌ Playlist not found or no elements. Game data:', game);
            throw new functions.https.HttpsError('not-found', 'Playlist not found');
        }
        const elementsArray = Array.isArray(playlist.elements) ? playlist.elements : Object.values(playlist.elements);
        const maxIndex = elementsArray.length - 1;
        let newIndex = game.currentElementIndex || 0;
        if (direction === 'next' && newIndex < maxIndex) {
            newIndex++;
        }
        else if (direction === 'previous' && newIndex > 0) {
            newIndex--;
        }
        else if (direction === 'current' && elementIndex !== undefined) {
            newIndex = Math.max(0, Math.min(elementIndex, maxIndex));
        }
        await gameRef.update({
            currentElementIndex: newIndex,
            currentElement: elementsArray[newIndex],
            lastUpdated: admin.database.ServerValue.TIMESTAMP
        });
        // Broadcast element change
        console.log('📡 Creating gameEvent at path:', `gameEvents/${gameId}`);
        const eventData = {
            type: 'element_change',
            elementIndex: newIndex,
            element: elementsArray[newIndex],
            timestamp: admin.database.ServerValue.TIMESTAMP
        };
        console.log('📡 Event data:', eventData);
        try {
            const eventRef = await db.ref(`gameEvents/${gameId}`).push(eventData);
            console.log('✅ GameEvent created successfully:', eventRef.key);
        }
        catch (error) {
            console.error('❌ Failed to create gameEvent:', error);
            throw error;
        }
        return {
            success: true,
            elementIndex: newIndex,
            element: elementsArray[newIndex]
        };
    }),
    // Start/stop timer for current question
    controlTimer: functions.https.onCall(async (data, context) => {
        await (0, adminAuth_1.requireAdmin)(context);
        const { gameId, action, duration } = data; // action: 'start' | 'pause' | 'reset'
        const timerState = {
            action,
            duration: duration || 15,
            startTime: action === 'start' ? admin.database.ServerValue.TIMESTAMP : null,
            timestamp: admin.database.ServerValue.TIMESTAMP
        };
        await db.ref(`games/${gameId}/timer`).set(timerState);
        // Broadcast timer event
        await db.ref(`gameEvents/${gameId}`).push({
            type: 'timer_control',
            action,
            duration: timerState.duration,
            timestamp: admin.database.ServerValue.TIMESTAMP
        });
        return { success: true, timerState };
    }),
    // Clear all game data (for testing/cleanup)
    clearAllGames: functions.https.onCall(async (data, context) => {
        await (0, adminAuth_1.requireAdmin)(context);
        console.log('🧹 Clearing all game data...');
        // Remove activeGame reference
        await db.ref('activeGame').remove();
        console.log('✅ Cleared activeGame reference');
        // Get all games and mark them as ended
        const gamesSnapshot = await db.ref('games').once('value');
        const games = gamesSnapshot.val();
        if (games) {
            const updates = {};
            Object.keys(games).forEach(gameId => {
                updates[`games/${gameId}/status`] = 'ended';
                updates[`games/${gameId}/endTime`] = admin.database.ServerValue.TIMESTAMP;
            });
            await db.ref().update(updates);
            console.log('✅ Marked all games as ended');
        }
        console.log('🎯 All game data cleared successfully');
        return { success: true, message: 'All games cleared' };
    }),
    // Get current active game
    getCurrentGame: functions.https.onCall(async (data, context) => {
        const activeGameSnapshot = await db.ref('activeGame').once('value');
        const gameId = activeGameSnapshot.val();
        if (!gameId) {
            console.log('⏳ No activeGame reference found');
            return { gameId: null, game: null };
        }
        const gameSnapshot = await db.ref(`games/${gameId}`).once('value');
        const game = gameSnapshot.val();
        // Check if game exists and is actually live (and recent)
        const now = Date.now();
        const gameAge = now - ((game === null || game === void 0 ? void 0 : game.liveStartTime) || 0);
        const maxGameAge = 60 * 60 * 1000; // 1 hour (reasonable timeout)
        console.log('🕐 Game age check:', {
            now,
            liveStartTime: game === null || game === void 0 ? void 0 : game.liveStartTime,
            gameAge: Math.round(gameAge / 60000),
            maxAgeMinutes: Math.round(maxGameAge / 60000),
            shouldClear: gameAge > maxGameAge,
            gameStatus: game === null || game === void 0 ? void 0 : game.status
        });
        // Only clear if game doesn't exist, isn't live, or is genuinely old
        if (!game || game.status !== 'live' || (game.liveStartTime && gameAge > maxGameAge)) {
            console.log('🧹 Clearing stale activeGame reference:', gameId, 'Status:', game === null || game === void 0 ? void 0 : game.status, 'Age:', Math.round(gameAge / 60000), 'minutes');
            await db.ref('activeGame').remove();
            // Also update the game status to ended if it exists
            if (game && game.status === 'live') {
                await db.ref(`games/${gameId}`).update({ status: 'ended' });
            }
            return { gameId: null, game: null };
        }
        console.log('✅ Found active live game:', gameId);
        return { gameId, game };
    })
};
//# sourceMappingURL=gameState.js.map