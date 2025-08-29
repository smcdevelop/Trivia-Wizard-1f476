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
exports.scoringEngine = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const db = admin.database();
// Scoring engine functions
exports.scoringEngine = {
    // Submit and calculate answer score
    submitAnswer: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { gameId, elementId, answerId, responseTime, integrityScore } = data;
        const playerId = context.auth.uid;
        // Get game and element data
        const gameSnapshot = await db.ref(`games/${gameId}`).once('value');
        const game = gameSnapshot.val();
        if (!game || game.status !== 'live') {
            throw new functions.https.HttpsError('failed-precondition', 'Game not active');
        }
        // Get playlist and current element
        const playlistSnapshot = await db.ref(`playlists/${game.playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || !playlist.elements) {
            throw new functions.https.HttpsError('not-found', 'Playlist or elements not found');
        }
        // Handle both array and object element storage
        const elements = Array.isArray(playlist.elements) ? playlist.elements : Object.values(playlist.elements);
        const element = elements[game.currentElementIndex];
        if (!element || element.id !== elementId) {
            throw new functions.https.HttpsError('failed-precondition', 'Element mismatch');
        }
        // Calculate score
        const score = calculateScore(element, answerId, responseTime, integrityScore, game.settings);
        // Record answer
        const answerRecord = {
            playerId,
            gameId,
            elementId,
            answerId,
            responseTime,
            score,
            integrityScore,
            timestamp: admin.database.ServerValue.TIMESTAMP,
            correct: answerId === (element.correctAnswer || element.correct || 0)
        };
        await db.ref(`answers/${gameId}/${elementId}/${playerId}`).set(answerRecord);
        // Update player score
        await db.ref(`playerScores/${gameId}/${playerId}`).transaction((currentScore) => {
            return (currentScore || 0) + score;
        });
        // Update player stats
        await updatePlayerStats(playerId, answerRecord);
        return {
            score,
            correct: answerRecord.correct,
            totalScore: await getPlayerTotalScore(gameId, playerId)
        };
    }),
    // Get leaderboard for current game
    getLeaderboard: functions.https.onCall(async (data, context) => {
        const { gameId, limit = 10 } = data;
        const scoresSnapshot = await db.ref(`playerScores/${gameId}`)
            .orderByValue()
            .limitToLast(limit)
            .once('value');
        const scores = scoresSnapshot.val() || {};
        const leaderboard = [];
        // Get player details for each score
        for (const [playerId, score] of Object.entries(scores)) {
            const playerSnapshot = await db.ref(`players/${playerId}`).once('value');
            const player = playerSnapshot.val();
            leaderboard.push({
                playerId,
                username: (player === null || player === void 0 ? void 0 : player.username) || 'Anonymous',
                score: score,
                rank: 0 // Will be calculated after sorting
            });
        }
        // Sort by score descending and assign ranks
        leaderboard.sort((a, b) => b.score - a.score);
        leaderboard.forEach((entry, index) => {
            entry.rank = index + 1;
        });
        return leaderboard;
    }),
    // Calculate final results and prizes
    calculateFinalResults: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { gameId } = data;
        // Get final leaderboard directly
        const scoresSnapshot = await db.ref(`playerScores/${gameId}`)
            .orderByValue()
            .limitToLast(100)
            .once('value');
        const scores = scoresSnapshot.val() || {};
        const leaderboard = [];
        // Get player details for each score
        for (const [playerId, score] of Object.entries(scores)) {
            const playerSnapshot = await db.ref(`players/${playerId}`).once('value');
            const player = playerSnapshot.val();
            leaderboard.push({
                playerId,
                username: (player === null || player === void 0 ? void 0 : player.username) || 'Anonymous',
                score: score,
                rank: 0
            });
        }
        // Sort by score descending and assign ranks
        leaderboard.sort((a, b) => b.score - a.score);
        leaderboard.forEach((entry, index) => {
            entry.rank = index + 1;
        });
        // Calculate attendance points (100 points per game)
        const attendancePromises = leaderboard.map(async (player) => {
            await db.ref(`players/${player.playerId}/attendancePoints`).transaction((points) => {
                return (points || 0) + 100;
            });
        });
        await Promise.all(attendancePromises);
        // Store final results
        const results = {
            gameId,
            leaderboard,
            totalPlayers: leaderboard.length,
            completedAt: admin.database.ServerValue.TIMESTAMP
        };
        await db.ref(`gameResults/${gameId}`).set(results);
        return results;
    })
};
// Helper functions
function calculateScore(element, answerId, responseTime, integrityScore, gameSettings) {
    // Base scoring logic (Kahoot-style)
    const isCorrect = answerId === element.correctAnswer;
    if (!isCorrect)
        return 0;
    const maxPoints = gameSettings.doublePoints ? 2000 : 1000;
    const timerDuration = gameSettings.timerDuration || 15;
    // Time bonus calculation
    const timeRatio = Math.max(0, (timerDuration * 1000 - responseTime) / (timerDuration * 1000));
    const timeBonus = Math.round(maxPoints * 0.5 * timeRatio);
    // Base points for correct answer
    const basePoints = Math.round(maxPoints * 0.5);
    // Integrity penalty
    const integrityMultiplier = Math.max(0.1, integrityScore);
    return Math.round((basePoints + timeBonus) * integrityMultiplier);
}
async function updatePlayerStats(playerId, answerRecord) {
    const statsRef = db.ref(`players/${playerId}/stats`);
    await statsRef.transaction((stats) => {
        if (!stats) {
            stats = {
                gamesPlayed: 0,
                totalAnswers: 0,
                correctAnswers: 0,
                totalScore: 0,
                averageResponseTime: 0,
                bestRank: null
            };
        }
        stats.totalAnswers++;
        if (answerRecord.correct) {
            stats.correctAnswers++;
        }
        stats.totalScore += answerRecord.score;
        // Update average response time
        stats.averageResponseTime = ((stats.averageResponseTime * (stats.totalAnswers - 1) + answerRecord.responseTime) /
            stats.totalAnswers);
        return stats;
    });
}
async function getPlayerTotalScore(gameId, playerId) {
    const scoreSnapshot = await db.ref(`playerScores/${gameId}/${playerId}`).once('value');
    return scoreSnapshot.val() || 0;
}
//# sourceMappingURL=scoring.js.map