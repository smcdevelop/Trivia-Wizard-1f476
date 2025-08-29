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
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPlaylists = exports.createPlaylist = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
// Initialize Firebase Admin
admin.initializeApp();
// Import and export all function modules
__exportStar(require("./gameState"), exports);
__exportStar(require("./scoring"), exports);
__exportStar(require("./playlist"), exports);
__exportStar(require("./realTimeSync"), exports);
__exportStar(require("./adminAuth"), exports);
// Producer API endpoints
exports.createPlaylist = (0, https_1.onRequest)({ cors: true }, async (request, response) => {
    if (request.method !== 'POST') {
        response.status(405).send('Method not allowed');
        return;
    }
    try {
        const playlist = request.body;
        // Save to Firebase Realtime Database
        const db = admin.database();
        await db.ref(`triviaPlaylists/${playlist.id}`).set(playlist);
        firebase_functions_1.logger.info("Playlist created", { playlistId: playlist.id });
        response.json({ success: true, id: playlist.id });
    }
    catch (error) {
        firebase_functions_1.logger.error("Error creating playlist", error);
        response.status(500).json({ error: "Failed to create playlist" });
    }
});
exports.getPlaylists = (0, https_1.onRequest)({ cors: true }, async (request, response) => {
    if (request.method !== 'GET') {
        response.status(405).send('Method not allowed');
        return;
    }
    try {
        const db = admin.database();
        const snapshot = await db.ref('triviaPlaylists').once('value');
        const playlists = snapshot.val() || {};
        response.json(playlists);
    }
    catch (error) {
        firebase_functions_1.logger.error("Error fetching playlists", error);
        response.status(500).json({ error: "Failed to fetch playlists" });
    }
});
//# sourceMappingURL=index.js.map