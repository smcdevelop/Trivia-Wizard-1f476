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
exports.requireAdmin = exports.adminAuth = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const db = admin.database();
// SECURITY: Replace with your actual email address
const ADMIN_EMAIL = 'developedbyscott@gmail.com';
// Admin authentication and authorization functions
exports.adminAuth = {
    // Verify if user is the authorized admin
    verifyAdmin: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
        }
        const userEmail = context.auth.token.email;
        const userId = context.auth.uid;
        // Check if email matches admin email
        if (userEmail !== ADMIN_EMAIL) {
            throw new functions.https.HttpsError('permission-denied', 'Access denied: Not authorized admin');
        }
        // Double-check user record in Firebase Auth
        try {
            const userRecord = await admin.auth().getUser(userId);
            if (userRecord.email !== ADMIN_EMAIL || !userRecord.emailVerified) {
                throw new functions.https.HttpsError('permission-denied', 'Access denied: Email not verified or incorrect');
            }
        }
        catch (error) {
            throw new functions.https.HttpsError('permission-denied', 'Access denied: Invalid user');
        }
        // Log admin access for security monitoring
        await db.ref('adminAccess').push({
            userId,
            email: userEmail,
            timestamp: admin.database.ServerValue.TIMESTAMP,
            ip: context.rawRequest.ip,
            userAgent: context.rawRequest.get('user-agent')
        });
        return {
            authorized: true,
            role: 'admin',
            email: userEmail
        };
    }),
    // Check if admin is currently logged in (for session validation)
    checkAdminSession: functions.https.onCall(async (data, context) => {
        if (!context.auth) {
            return { authorized: false, reason: 'Not authenticated' };
        }
        const userEmail = context.auth.token.email;
        if (userEmail !== ADMIN_EMAIL) {
            return { authorized: false, reason: 'Not authorized admin' };
        }
        return {
            authorized: true,
            email: userEmail,
            uid: context.auth.uid
        };
    }),
    // Revoke all admin sessions (emergency logout)
    revokeAdminSessions: functions.https.onCall(async (data, context) => {
        if (!context.auth || context.auth.token.email !== ADMIN_EMAIL) {
            throw new functions.https.HttpsError('permission-denied', 'Access denied');
        }
        try {
            // Revoke all refresh tokens for the admin user
            await admin.auth().revokeRefreshTokens(context.auth.uid);
            // Log security action
            await db.ref('securityActions').push({
                action: 'revoke_admin_sessions',
                userId: context.auth.uid,
                timestamp: admin.database.ServerValue.TIMESTAMP
            });
            return { success: true, message: 'All admin sessions revoked' };
        }
        catch (error) {
            throw new functions.https.HttpsError('internal', 'Failed to revoke sessions');
        }
    })
};
// Middleware function to verify admin access for other Cloud Functions
const requireAdmin = async (context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
    }
    const userEmail = context.auth.token.email;
    if (userEmail !== ADMIN_EMAIL) {
        throw new functions.https.HttpsError('permission-denied', 'Admin access required');
    }
    // Verify email is verified
    try {
        const userRecord = await admin.auth().getUser(context.auth.uid);
        if (!userRecord.emailVerified) {
            throw new functions.https.HttpsError('permission-denied', 'Email verification required');
        }
    }
    catch (error) {
        throw new functions.https.HttpsError('permission-denied', 'Invalid admin user');
    }
    return true;
};
exports.requireAdmin = requireAdmin;
//# sourceMappingURL=adminAuth.js.map