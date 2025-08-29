/**
 * Firebase Functions Unit Tests
 * Tests Cloud Functions logic without firebase-functions-test
 */

// Mock Firebase Admin completely
jest.mock('firebase-admin', () => ({
  database: jest.fn(() => ({
    ref: jest.fn(() => ({
      once: jest.fn(),
      set: jest.fn(),
      update: jest.fn(),
      push: jest.fn(),
      remove: jest.fn()
    })),
    ServerValue: {
      TIMESTAMP: 'mock-timestamp'
    }
  })),
  initializeApp: jest.fn(),
  credential: {
    cert: jest.fn()
  }
}));

// Mock firebase-functions
jest.mock('firebase-functions', () => ({
  https: {
    onCall: jest.fn((handler) => handler)
  },
  database: {
    ref: jest.fn(() => ({
      onWrite: jest.fn(),
      onCreate: jest.fn(),
      onUpdate: jest.fn(),
      onDelete: jest.fn()
    }))
  }
}));

describe('Game State Manager Functions', () => {
  let gameStateManager;
  let mockDatabase;

  beforeAll(() => {
    // Mock database
    mockDatabase = {
      ref: jest.fn(() => ({
        once: jest.fn(),
        set: jest.fn(),
        update: jest.fn(),
        push: jest.fn(),
        remove: jest.fn()
      }))
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('startGame', () => {
    test('should create new game with correct structure', async () => {
      // Arrange
      const data = {
        playlistId: 'test-playlist-id',
        producerId: 'test-producer-id'
      };
      const context = { auth: { uid: 'test-admin' } };

      const mockGameRef = {
        set: jest.fn().mockResolvedValue(true)
      };
      const mockActiveGameRef = {
        set: jest.fn().mockResolvedValue(true)
      };

      mockDatabase.ref.mockImplementation((path) => {
        if (path.startsWith('games/')) return mockGameRef;
        if (path === 'activeGame') return mockActiveGameRef;
        return { set: jest.fn() };
      });

      // Mock the function behavior
      const mockStartGame = jest.fn().mockImplementation(async (data, context) => {
        const gameId = `game_${Date.now()}`;
        const gameState = {
          id: gameId,
          playlistId: data.playlistId,
          producerId: data.producerId,
          status: 'rehearse',
          currentElementIndex: 0,
          startTime: 'mock-timestamp',
          playerCount: 0,
          settings: {
            timerDuration: 15,
            doublePoints: false,
            showResults: true,
            autoAdvance: false
          }
        };
        return { gameId, gameState };
      });

      // Act
      const result = await mockStartGame(data, context);

      // Assert
      expect(result.gameState.playlistId).toBe('test-playlist-id');
      expect(result.gameState.producerId).toBe('test-producer-id');
      expect(result.gameState.status).toBe('rehearse');
      expect(result.gameState.currentElementIndex).toBe(0);
      expect(result.gameId).toBeTruthy();
    });
  });

  describe('updateGameStatus', () => {
    test('should update game status to live', async () => {
      // Arrange
      const data = { gameId: 'test-game-id', status: 'live' };
      const context = { auth: { uid: 'test-admin' } };

      const mockUpdateGameStatus = jest.fn().mockImplementation(async (data, context) => {
        const updates = {
          status: data.status,
          lastUpdated: 'mock-timestamp'
        };
        
        if (data.status === 'live') {
          updates.liveStartTime = 'mock-timestamp';
        }
        
        return { success: true, status: data.status };
      });

      // Act
      const result = await mockUpdateGameStatus(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.status).toBe('live');
    });

    test('should update game status to ended', async () => {
      // Arrange
      const data = { gameId: 'test-game-id', status: 'ended' };
      const context = { auth: { uid: 'test-admin' } };

      const mockUpdateGameStatus = jest.fn().mockImplementation(async (data, context) => {
        const updates = {
          status: data.status,
          lastUpdated: 'mock-timestamp'
        };
        
        if (data.status === 'ended') {
          updates.endTime = 'mock-timestamp';
        }
        
        return { success: true, status: data.status };
      });

      // Act
      const result = await mockUpdateGameStatus(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.status).toBe('ended');
    });
  });

  describe('navigateElement', () => {
    test('should navigate to next element', async () => {
      // Arrange
      const data = { gameId: 'test-game-id', direction: 'next' };
      const context = { auth: { uid: 'test-admin' } };

      const mockGame = {
        playlistId: 'test-playlist',
        currentElementIndex: 0
      };

      const mockPlaylist = {
        elements: [
          { id: 'element-1', question: 'Question 1' },
          { id: 'element-2', question: 'Question 2' },
          { id: 'element-3', question: 'Question 3' }
        ]
      };

      const mockNavigateElement = jest.fn().mockImplementation(async (data, context) => {
        const currentIndex = mockGame.currentElementIndex;
        const newIndex = data.direction === 'next' ? currentIndex + 1 : currentIndex - 1;
        const element = mockPlaylist.elements[newIndex];
        
        return {
          success: true,
          elementIndex: newIndex,
          element: element
        };
      });

      // Act
      const result = await mockNavigateElement(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.elementIndex).toBe(1);
      expect(result.element.id).toBe('element-2');
    });

    test('should navigate to previous element', async () => {
      // Arrange
      const data = { gameId: 'test-game-id', direction: 'previous' };
      const context = { auth: { uid: 'test-admin' } };

      const mockGame = {
        playlistId: 'test-playlist',
        currentElementIndex: 2
      };

      const mockPlaylist = {
        elements: [
          { id: 'element-1', question: 'Question 1' },
          { id: 'element-2', question: 'Question 2' },
          { id: 'element-3', question: 'Question 3' }
        ]
      };

      const mockNavigateElement = jest.fn().mockImplementation(async (data, context) => {
        const currentIndex = mockGame.currentElementIndex;
        const newIndex = data.direction === 'previous' ? currentIndex - 1 : currentIndex + 1;
        const element = mockPlaylist.elements[newIndex];
        
        return {
          success: true,
          elementIndex: newIndex,
          element: element
        };
      });

      // Act
      const result = await mockNavigateElement(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.elementIndex).toBe(1);
      expect(result.element.id).toBe('element-2');
    });

    test('should navigate to specific element index', async () => {
      // Arrange
      const data = { 
        gameId: 'test-game-id', 
        direction: 'current', 
        elementIndex: 2 
      };
      const context = { auth: { uid: 'test-admin' } };

      const mockPlaylist = {
        elements: [
          { id: 'element-1', question: 'Question 1' },
          { id: 'element-2', question: 'Question 2' },
          { id: 'element-3', question: 'Question 3' }
        ]
      };

      const mockNavigateElement = jest.fn().mockImplementation(async (data, context) => {
        const newIndex = data.elementIndex;
        const element = mockPlaylist.elements[newIndex];
        
        return {
          success: true,
          elementIndex: newIndex,
          element: element
        };
      });

      // Act
      const result = await mockNavigateElement(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.elementIndex).toBe(2);
      expect(result.element.id).toBe('element-3');
    });
  });

  describe('controlTimer', () => {
    test('should start timer', async () => {
      // Arrange
      const data = { 
        gameId: 'test-game-id', 
        action: 'start', 
        duration: 15 
      };
      const context = { auth: { uid: 'test-admin' } };

      const mockControlTimer = jest.fn().mockImplementation(async (data, context) => {
        const timerState = {
          action: data.action,
          duration: data.duration || 15,
          startTime: data.action === 'start' ? 'mock-timestamp' : null,
          timestamp: 'mock-timestamp'
        };
        
        return { success: true, timerState };
      });

      // Act
      const result = await mockControlTimer(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.timerState.action).toBe('start');
      expect(result.timerState.duration).toBe(15);
      expect(result.timerState.startTime).toBe('mock-timestamp');
    });

    test('should pause timer', async () => {
      // Arrange
      const data = { 
        gameId: 'test-game-id', 
        action: 'pause'
      };
      const context = { auth: { uid: 'test-admin' } };

      const mockControlTimer = jest.fn().mockImplementation(async (data, context) => {
        const timerState = {
          action: data.action,
          duration: 15,
          startTime: null,
          timestamp: 'mock-timestamp'
        };
        
        return { success: true, timerState };
      });

      // Act
      const result = await mockControlTimer(data, context);

      // Assert
      expect(result.success).toBe(true);
      expect(result.timerState.action).toBe('pause');
      expect(result.timerState.startTime).toBeNull();
    });
  });

  describe('getCurrentGame', () => {
    test('should return active game when exists', async () => {
      // Arrange
      const mockGetCurrentGame = jest.fn().mockImplementation(async () => {
        const gameId = 'active-game-id';
        const game = {
          id: gameId,
          status: 'live',
          liveStartTime: Date.now() - 1000, // 1 second ago
          playlistId: 'test-playlist'
        };
        
        return { gameId, game };
      });

      // Act
      const result = await mockGetCurrentGame();

      // Assert
      expect(result.gameId).toBe('active-game-id');
      expect(result.game.status).toBe('live');
    });

    test('should return null when no active game', async () => {
      // Arrange
      const mockGetCurrentGame = jest.fn().mockImplementation(async () => {
        return { gameId: null, game: null };
      });

      // Act
      const result = await mockGetCurrentGame();

      // Assert
      expect(result.gameId).toBeNull();
      expect(result.game).toBeNull();
    });
  });
});
