# TRIVIA-WIZARD-AUG2025

A real-time trivia game platform supporting 3,000+ concurrent mobile players with desktop game producer controls.

## Overview

TRIVIA-WIZARD enables game producers to control live trivia shows synchronized with livestreams, broadcasts, or in-person events. Mobile players participate in real-time through a PWA interface with chat, scoring, and leaderboards.

## Key Features

### Game Producer Interface
- Build and edit unlimited trivia playlists
- Real-time game control (REHEARSE → GO LIVE → END)
- Advanced controls with current/next element previews
- Multiple content types: MCQ, polls, static text/images
- Sponsor logo integration
- Chat moderation tools

### Player Interface (Mobile PWA)
- Real-time question answering with Kahoot-style scoring
- Live chat functionality
- Personal account management
- Prize viewing and attendance points
- Embedded livestream viewing
- Cross-platform compatibility

### Real-time Features
- Firebase Realtime Database backend
- ≤500ms latency for 3,000+ concurrent users
- Live leaderboards and player count
- Auto-reconnect and offline persistence
- Anti-cheating measures and behavior analytics

### Output Browser Sources
- `/chat` - Full-screen live chat
- `/playlist` - Question slides with player counter
- `/lower-third` - Chroma-key overlay
- `/scoreboard` - Top-5 + Angel Numbers
- JWT-protected with regeneration per session

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Node.js with Express
- **Database**: Firebase Realtime Database
- **Authentication**: Firebase Auth (Google, Apple, FB, Email, SMS)
- **Real-time**: Firebase Cloud Functions
- **Hosting**: Firebase Hosting
- **Security**: JWT tokens, rate limiting, behavior analytics

## Getting Started

### Prerequisites
- Node.js 16+ and npm
- Firebase CLI
- Modern web browser

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd TRIVIA-WIZARD
```

2. Install dependencies:
```bash
npm install
```

3. Configure Firebase:
```bash
firebase login
firebase init
```

4. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your Firebase configuration
```

5. Start development server:
```bash
npm run dev
```

6. Access the application:
- Producer Interface: http://localhost:3000/producer
- Player Interface: http://localhost:3000/
- Chat Output: http://localhost:3000/chat
- Playlist Output: http://localhost:3000/playlist
- Lower Third: http://localhost:3000/lower-third
- Scoreboard: http://localhost:3000/scoreboard

## Project Structure

```
TRIVIA-WIZARD/
├── public/                 # Static assets and PWA files
│   ├── producer/          # Game producer interface
│   ├── player/            # Mobile player PWA
│   ├── outputs/           # Browser source outputs
│   └── assets/            # Images, fonts, icons
├── functions/             # Firebase Cloud Functions
├── src/                   # Source code
│   ├── shared/            # Shared utilities and constants
│   ├── producer/          # Producer interface logic
│   ├── player/            # Player interface logic
│   └── outputs/           # Output source logic
├── config/                # Configuration files
└── docs/                  # Documentation
```

## Development Workflow

1. **Core Game Flow** - Question display, answer submission, scoring
2. **Real-time Sync** - Firebase optimization for concurrent players
3. **User Management** - Authentication and player profiles
4. **Content Management** - Playlist and question management
5. **Security Features** - Anti-cheating and behavior analytics
6. **Output Sources** - Browser sources for streaming/broadcast

## Security Features

- Client-side deterrents (focus tracking, dev tools detection)
- Session controls (single session, VPN detection)
- Server-side behavior analytics
- Integrity scoring and auto-banning
- Rate limiting and geo-consistency checks

## Contributing

Please read our contributing guidelines and code of conduct before submitting pull requests.

## License

This project is proprietary software. All rights reserved.

## Support

For technical support or questions, please contact the development team.
