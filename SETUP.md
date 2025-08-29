# TRIVIA-WIZARD Setup Instructions

## Prerequisites

- Node.js 16+ and npm
- Firebase account
- Modern web browser

## Initial Setup

### 1. Firebase Configuration

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or use existing one
3. Enable Authentication with providers:
   - Google
   - Facebook  
   - Apple (optional)
   - Email/Password
4. Enable Realtime Database
5. Get your Firebase configuration:
   - Go to Project Settings > General
   - Scroll to "Your apps" section
   - Copy the Firebase config object

### 2. Configure Firebase Credentials

1. **Client Configuration:**
   ```bash
   # Edit config/firebase-config.js
   # Replace placeholder values with your Firebase config
   ```

2. **Server Configuration:**
   ```bash
   # Download service account key from Firebase Console
   # Go to Project Settings > Service Accounts
   # Generate new private key
   # Save as config/firebase-service-account.json
   ```

3. **Environment Variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your Firebase and other configuration
   ```

### 3. Database Security Rules

Apply these rules in Firebase Console > Realtime Database > Rules:

```json
{
  "rules": {
    "gameProducers": {
      ".read": "auth != null && auth.token.role == 'producer'",
      ".write": "auth != null && auth.token.role == 'producer'"
    },
    "showProjects": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.role == 'producer'"
    },
    "triviaPlaylists": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.role == 'producer'"
    },
    "playlistElements": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.role == 'producer'"
    },
    "players": {
      ".read": "auth != null",
      ".write": "auth != null",
      "$playerId": {
        ".validate": "newData.hasChildren(['username', 'email']) && auth.uid == $playerId"
      }
    },
    "gameState": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.role == 'producer'"
    },
    "scores": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "chat": {
      ".read": "auth != null",
      ".write": "auth != null",
      "$messageId": {
        ".validate": "newData.hasChildren(['playerId', 'text', 'timestamp'])"
      }
    },
    "presence": {
      ".read": "auth != null",
      ".write": "auth != null && auth.uid == $uid",
      "$uid": {
        ".validate": "newData.hasChildren(['online', 'lastSeen'])"
      }
    },
    "playerCount": {
      ".read": true,
      ".write": false
    },
    "leaderboard": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.role == 'producer'"
    },
    "pollResults": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "angelNumbers": {
      ".read": "auth != null",
      ".write": "auth != null && auth.token.role == 'producer'"
    }
  }
}
```

## Running the Application

### Development Mode

```bash
# Install dependencies (already done)
npm install

# Start the development server
npm run dev
```

The application will be available at:
- **Player Interface:** http://localhost:3000/
- **Producer Interface:** http://localhost:3000/producer
- **Browser Sources:**
  - Chat: http://localhost:3000/chat
  - Playlist: http://localhost:3000/playlist
  - Lower Third: http://localhost:3000/lower-third
  - Scoreboard: http://localhost:3000/scoreboard

### Production Deployment

```bash
# Build for production
npm run build

# Deploy to Firebase Hosting
npm run deploy
```

## Creating Your First Game

### 1. Producer Setup

1. Access the Producer Interface at `/producer`
2. Sign in with producer credentials
3. Create a new playlist
4. Add questions, polls, and content slides
5. Configure game settings (timer, scoring, etc.)

### 2. Content Types

**Trivia Questions:**
- Multiple choice (2-4 options)
- Timer: 5-20 seconds
- Image support
- Sponsor logo overlay

**Polls:**
- 2-4 voting options
- Real-time results display
- Percentage calculations

**Static Content:**
- Text slides
- Image slides
- Category headers

### 3. Game Flow

1. **REHEARSE Mode:** Test with small group (0-10 players)
2. **GO LIVE Mode:** Open to all players
3. **END Mode:** Archive results and export data

## Browser Sources for Streaming

### OBS Studio Setup

1. Add Browser Source
2. Use the provided URLs (with JWT tokens)
3. Set appropriate dimensions:
   - Chat: 400x600
   - Playlist: 1920x1080
   - Lower Third: 1920x1080 (transparent)
   - Scoreboard: 600x800

### vMIX Setup

1. Add Web Browser input
2. Use the provided URLs
3. Configure chroma key for lower third overlay

## Player Experience

### Mobile PWA

- Install as app on mobile devices
- Offline capability for basic functions
- Real-time sync when online
- Anti-cheat monitoring

### Desktop Browser

- Full feature access
- Responsive design
- Real-time updates
- Chat moderation

## Security Features

### Anti-Cheat Measures

- Focus loss tracking
- Dev tools detection
- Copy/paste prevention
- Integrity scoring
- Automatic ejection

### Data Protection

- JWT authentication
- Rate limiting
- Input validation
- Secure Firebase rules

## Troubleshooting

### Common Issues

1. **Firebase Connection Errors:**
   - Check configuration in `config/firebase-config.js`
   - Verify service account key
   - Check database rules

2. **Authentication Issues:**
   - Enable auth providers in Firebase Console
   - Check domain whitelist
   - Verify API keys

3. **Real-time Sync Problems:**
   - Check network connectivity
   - Verify database rules
   - Monitor Firebase usage quotas

### Performance Optimization

- Monitor concurrent player count
- Optimize database queries
- Use CDN for static assets
- Enable compression

## Support

For technical issues or feature requests, contact the development team.

## License

This project is proprietary software. All rights reserved.
