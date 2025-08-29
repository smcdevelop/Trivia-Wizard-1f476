import * as admin from 'firebase-admin';
import {onRequest} from "firebase-functions/v2/https";
import {logger} from "firebase-functions";

// Initialize Firebase Admin
admin.initializeApp();

// Import and export all function modules
export * from './gameState';
export * from './scoring';
export * from './playlist';
export * from './realTimeSync';
export * from './adminAuth';

// Producer API endpoints
export const createPlaylist = onRequest({cors: true}, async (request, response) => {
  if (request.method !== 'POST') {
    response.status(405).send('Method not allowed');
    return;
  }

  try {
    const playlist = request.body;
    
    // Save to Firebase Realtime Database
    const db = admin.database();
    await db.ref(`triviaPlaylists/${playlist.id}`).set(playlist);
    
    logger.info("Playlist created", {playlistId: playlist.id});
    response.json({success: true, id: playlist.id});
  } catch (error) {
    logger.error("Error creating playlist", error);
    response.status(500).json({error: "Failed to create playlist"});
  }
});

export const getPlaylists = onRequest({cors: true}, async (request, response) => {
  if (request.method !== 'GET') {
    response.status(405).send('Method not allowed');
    return;
  }

  try {
    const db = admin.database();
    const snapshot = await db.ref('triviaPlaylists').once('value');
    const playlists = snapshot.val() || {};
    
    response.json(playlists);
  } catch (error) {
    logger.error("Error fetching playlists", error);
    response.status(500).json({error: "Failed to fetch playlists"});
  }
});
