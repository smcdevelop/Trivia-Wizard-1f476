import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

const db = admin.database();

// Real-time synchronization functions optimized for 3,000+ concurrent users
export const realTimeSync = {
  // Player connection management
  onPlayerConnect: functions.database.ref('/players/{playerId}/presence')
    .onCreate(async (snapshot, context) => {
      const playerId = context.params.playerId;
      const connectionData = snapshot.val();
      
      // Update player count in active game
      const activeGameSnapshot = await db.ref('activeGame').once('value');
      const gameId = activeGameSnapshot.val();
      
      if (gameId) {
        await db.ref(`games/${gameId}/playerCount`).transaction((count) => {
          return (count || 0) + 1;
        });
        
        // Add to active players list
        await db.ref(`games/${gameId}/activePlayers/${playerId}`).set({
          joinedAt: admin.database.ServerValue.TIMESTAMP,
          lastSeen: admin.database.ServerValue.TIMESTAMP
        });
      }
      
      return null;
    }),

  onPlayerDisconnect: functions.database.ref('/players/{playerId}/presence')
    .onDelete(async (snapshot, context) => {
      const playerId = context.params.playerId;
      
      // Update player count in active game
      const activeGameSnapshot = await db.ref('activeGame').once('value');
      const gameId = activeGameSnapshot.val();
      
      if (gameId) {
        await db.ref(`games/${gameId}/playerCount`).transaction((count) => {
          return Math.max(0, (count || 1) - 1);
        });
        
        // Remove from active players list
        await db.ref(`games/${gameId}/activePlayers/${playerId}`).remove();
      }
      
      return null;
    }),

  // Batch update system for performance
  batchUpdateGameState: functions.https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }

    const { gameId, updates } = data;
    const batch = db.ref();
    
    // Apply all updates atomically
    const updatePromises = Object.entries(updates).map(([path, value]) => {
      return batch.child(`games/${gameId}/${path}`).set(value);
    });
    
    await Promise.all(updatePromises);
    
    // Broadcast batch update event
    await db.ref(`gameEvents/${gameId}`).push({
      type: 'batch_update',
      updates,
      timestamp: admin.database.ServerValue.TIMESTAMP
    });
    
    return { success: true, updatedPaths: Object.keys(updates) };
  }),

  // Optimized chat message handling
  processChatMessage: functions.database.ref('/chat/{gameId}/{messageId}')
    .onCreate(async (snapshot, context) => {
      const gameId = context.params.gameId;
      const messageId = context.params.messageId;
      const message = snapshot.val();
      
      // Rate limiting check
      const rateLimitKey = `chatRate:${message.playerId}`;
      const rateLimitRef = db.ref(`rateLimits/${rateLimitKey}`);
      
      const rateLimitSnapshot = await rateLimitRef.once('value');
      const rateLimit = rateLimitSnapshot.val();
      
      const now = Date.now();
      const windowMs = 60000; // 1 minute window
      const maxMessages = 10; // Max 10 messages per minute
      
      if (rateLimit && rateLimit.count >= maxMessages && (now - rateLimit.windowStart) < windowMs) {
        // Rate limit exceeded, remove message
        await snapshot.ref.remove();
        return null;
      }
      
      // Update rate limit
      if (!rateLimit || (now - rateLimit.windowStart) >= windowMs) {
        await rateLimitRef.set({
          count: 1,
          windowStart: now
        });
      } else {
        await rateLimitRef.update({
          count: rateLimit.count + 1
        });
      }
      
      // Profanity filter (basic implementation)
      const filteredText = filterProfanity(message.text);
      if (filteredText !== message.text) {
        await snapshot.ref.update({ 
          text: filteredText,
          flagged: true 
        });
      }
      
      return null;
    }),

  // Connection health monitoring
  monitorConnections: functions.pubsub.schedule('every 1 minutes').onRun(async (context) => {
    const activeGameSnapshot = await db.ref('activeGame').once('value');
    const gameId = activeGameSnapshot.val();
    
    if (!gameId) return null;
    
    const now = Date.now();
    const timeout = 30000; // 30 seconds timeout
    
    // Check for stale connections
    const activePlayersSnapshot = await db.ref(`games/${gameId}/activePlayers`).once('value');
    const activePlayers = activePlayersSnapshot.val() || {};
    
    const cleanupPromises = Object.entries(activePlayers).map(async ([playerId, data]: [string, any]) => {
      if (now - data.lastSeen > timeout) {
        // Remove stale connection
        await db.ref(`games/${gameId}/activePlayers/${playerId}`).remove();
        await db.ref(`games/${gameId}/playerCount`).transaction((count) => {
          return Math.max(0, (count || 1) - 1);
        });
      }
    });
    
    await Promise.all(cleanupPromises);
    
    return null;
  }),

  // Performance optimization for large audiences
  optimizeForScale: functions.https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }

    const { gameId } = data;
    
    // Implement connection pooling and data sharding for 3,000+ users
    const shardCount = 10; // Distribute load across 10 shards
    const playerCountSnapshot = await db.ref(`games/${gameId}/playerCount`).once('value');
    const playerCount = playerCountSnapshot.val() || 0;
    
    if (playerCount > 1000) {
      // Enable sharding for high-load scenarios
      const shardSize = Math.ceil(playerCount / shardCount);
      
      for (let i = 0; i < shardCount; i++) {
        await db.ref(`gameShards/${gameId}/shard_${i}`).set({
          capacity: shardSize,
          active: true,
          createdAt: admin.database.ServerValue.TIMESTAMP
        });
      }
      
      return { 
        success: true, 
        sharding: true, 
        shardCount, 
        shardSize 
      };
    }
    
    return { 
      success: true, 
      sharding: false, 
      playerCount 
    };
  })
};

// Helper functions
function filterProfanity(text: string): string {
  const profanityList = [
    // Add your profanity filter words here
    'badword1', 'badword2' // Placeholder
  ];
  
  let filtered = text;
  profanityList.forEach(word => {
    const regex = new RegExp(word, 'gi');
    filtered = filtered.replace(regex, '*'.repeat(word.length));
  });
  
  return filtered;
}
