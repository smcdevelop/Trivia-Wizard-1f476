import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

const db = admin.database();

// SECURITY: Replace with your actual email address
const ADMIN_EMAIL = 'developedbyscott@gmail.com';

// Admin authentication and authorization functions
export const adminAuth = {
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
    } catch (error) {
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
    } catch (error) {
      throw new functions.https.HttpsError('internal', 'Failed to revoke sessions');
    }
  })
};

// Middleware function to verify admin access for other Cloud Functions
export const requireAdmin = async (context: functions.https.CallableContext) => {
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
  } catch (error) {
    throw new functions.https.HttpsError('permission-denied', 'Invalid admin user');
  }

  return true;
};
