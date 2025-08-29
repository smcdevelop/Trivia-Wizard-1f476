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
exports.playlistManager = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const db = admin.database();
// Playlist and content management functions
exports.playlistManager = {
    // Create new playlist
    createPlaylist: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { title, description, category, elements } = data;
        const playlistId = `playlist_${Date.now()}`;
        const playlist = {
            id: playlistId,
            title,
            description,
            category,
            createdBy: context.auth.uid,
            createdAt: admin.database.ServerValue.TIMESTAMP,
            updatedAt: admin.database.ServerValue.TIMESTAMP,
            elementCount: elements ? elements.length : 0,
            elements: elements || [],
            isPublic: false,
            tags: []
        };
        await db.ref(`playlists/${playlistId}`).set(playlist);
        return { playlistId, playlist };
    }),
    // Update playlist
    updatePlaylist: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { playlistId, updates } = data;
        // Verify ownership
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || playlist.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized to update this playlist');
        }
        const updateData = Object.assign(Object.assign({}, updates), { updatedAt: admin.database.ServerValue.TIMESTAMP });
        await db.ref(`playlists/${playlistId}`).update(updateData);
        return { success: true, playlistId };
    }),
    // Add element to playlist
    addElement: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { playlistId, element } = data;
        // Verify ownership
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || playlist.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized to modify this playlist');
        }
        const elementId = `element_${Date.now()}`;
        const newElement = Object.assign(Object.assign({ id: elementId }, element), { createdAt: admin.database.ServerValue.TIMESTAMP });
        // Add element to playlist
        await db.ref(`playlists/${playlistId}/elements`).push(newElement);
        // Update element count
        await db.ref(`playlists/${playlistId}/elementCount`).transaction((count) => {
            return (count || 0) + 1;
        });
        return { success: true, elementId, element: newElement };
    }),
    // Get playlist with elements
    getPlaylist: functions.https.onCall(async (data, context) => {
        const { playlistId } = data;
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist) {
            throw new functions.https.HttpsError('not-found', 'Playlist not found');
        }
        // Check if user has access (public or owner)
        if (!playlist.isPublic && (!context.auth || playlist.createdBy !== context.auth.uid)) {
            throw new functions.https.HttpsError('permission-denied', 'Access denied');
        }
        return playlist;
    }),
    // List user's playlists
    getUserPlaylists: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const playlistsSnapshot = await db.ref('playlists')
            .orderByChild('createdBy')
            .equalTo(context.auth.uid)
            .once('value');
        const playlists = playlistsSnapshot.val() || {};
        // Convert to array and sort by creation date
        const playlistArray = Object.values(playlists).sort((a, b) => {
            return b.createdAt - a.createdAt;
        });
        return playlistArray;
    }),
    // Update element in playlist
    updateElement: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { playlistId, element } = data;
        // Verify ownership
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || playlist.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized to modify this playlist');
        }
        // Find and update the element
        const elementsSnapshot = await db.ref(`playlists/${playlistId}/elements`).once('value');
        const elements = elementsSnapshot.val() || {};
        let elementKey = null;
        for (const [key, el] of Object.entries(elements)) {
            if (el.id === element.id) {
                elementKey = key;
                break;
            }
        }
        if (!elementKey) {
            throw new functions.https.HttpsError('not-found', 'Element not found');
        }
        const updatedElement = Object.assign(Object.assign({}, element), { updatedAt: admin.database.ServerValue.TIMESTAMP });
        await db.ref(`playlists/${playlistId}/elements/${elementKey}`).set(updatedElement);
        return { success: true, element: updatedElement };
    }),
    // Delete element from playlist
    deleteElement: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { playlistId, elementId } = data;
        // Verify ownership
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || playlist.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized to modify this playlist');
        }
        // Find and delete the element
        const elementsSnapshot = await db.ref(`playlists/${playlistId}/elements`).once('value');
        const elements = elementsSnapshot.val() || {};
        let elementKey = null;
        for (const [key, el] of Object.entries(elements)) {
            if (el.id === elementId) {
                elementKey = key;
                break;
            }
        }
        if (!elementKey) {
            throw new functions.https.HttpsError('not-found', 'Element not found');
        }
        await db.ref(`playlists/${playlistId}/elements/${elementKey}`).remove();
        // Update element count
        await db.ref(`playlists/${playlistId}/elementCount`).transaction((count) => {
            return Math.max((count || 1) - 1, 0);
        });
        return { success: true };
    }),
    // Update playlist element order
    updatePlaylistOrder: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { playlistId, elements } = data;
        // Verify ownership
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || playlist.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized to modify this playlist');
        }
        // Replace entire elements array with new order
        await db.ref(`playlists/${playlistId}/elements`).set(elements);
        await db.ref(`playlists/${playlistId}/updatedAt`).set(admin.database.ServerValue.TIMESTAMP);
        return { success: true };
    }),
    // Create sample trivia content
    createSampleContent: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const samplePlaylist = {
            id: `sample_${Date.now()}`,
            title: "Sample Trivia Game",
            description: "A sample trivia playlist to get you started",
            category: "General Knowledge",
            createdBy: context.auth.uid,
            createdAt: admin.database.ServerValue.TIMESTAMP,
            updatedAt: admin.database.ServerValue.TIMESTAMP,
            elementCount: 5,
            isPublic: false,
            tags: ["sample", "demo"],
            elements: [
                {
                    id: "q1",
                    type: "trivia_question",
                    question: "What is the capital of France?",
                    options: [
                        { id: "a", text: "London" },
                        { id: "b", text: "Berlin" },
                        { id: "c", text: "Paris" },
                        { id: "d", text: "Madrid" }
                    ],
                    correctAnswer: "c",
                    explanation: "Paris is the capital and most populous city of France.",
                    category: "Geography",
                    difficulty: "easy",
                    points: 1000,
                    timeLimit: 15
                },
                {
                    id: "q2",
                    type: "trivia_question",
                    question: "Which planet is known as the Red Planet?",
                    options: [
                        { id: "a", text: "Venus" },
                        { id: "b", text: "Mars" },
                        { id: "c", text: "Jupiter" },
                        { id: "d", text: "Saturn" }
                    ],
                    correctAnswer: "b",
                    explanation: "Mars is called the Red Planet due to its reddish appearance from iron oxide on its surface.",
                    category: "Science",
                    difficulty: "easy",
                    points: 1000,
                    timeLimit: 15
                },
                {
                    id: "q3",
                    type: "trivia_question",
                    question: "Who painted the Mona Lisa?",
                    options: [
                        { id: "a", text: "Vincent van Gogh" },
                        { id: "b", text: "Pablo Picasso" },
                        { id: "c", text: "Leonardo da Vinci" },
                        { id: "d", text: "Michelangelo" }
                    ],
                    correctAnswer: "c",
                    explanation: "The Mona Lisa was painted by Leonardo da Vinci between 1503 and 1519.",
                    category: "Art",
                    difficulty: "medium",
                    points: 1000,
                    timeLimit: 15
                },
                {
                    id: "poll1",
                    type: "poll",
                    question: "What's your favorite type of trivia?",
                    options: [
                        { id: "a", text: "Science & Technology" },
                        { id: "b", text: "History & Geography" },
                        { id: "c", text: "Sports & Entertainment" },
                        { id: "d", text: "Art & Literature" }
                    ],
                    allowMultiple: false,
                    timeLimit: 10
                },
                {
                    id: "text1",
                    type: "static_text",
                    title: "Great Job!",
                    content: "Thanks for playing our sample trivia game. You're ready to create your own questions!",
                    displayTime: 5
                }
            ]
        };
        await db.ref(`playlists/${samplePlaylist.id}`).set(samplePlaylist);
        return { success: true, playlist: samplePlaylist };
    }),
    // Delete playlist
    deletePlaylist: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const { playlistId } = data;
        // Verify ownership
        const playlistSnapshot = await db.ref(`playlists/${playlistId}`).once('value');
        const playlist = playlistSnapshot.val();
        if (!playlist || playlist.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized to delete this playlist');
        }
        await db.ref(`playlists/${playlistId}`).remove();
        return { success: true, playlistId };
    })
};
//# sourceMappingURL=playlist.js.map