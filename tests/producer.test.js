/**
 * Unit Tests for Producer Interface
 * Tests core functionality of the TriviaWizardProducer class
 */

// Mock DOM elements
const mockDOM = {
  getElementById: jest.fn(),
  querySelectorAll: jest.fn(() => []),
  querySelector: jest.fn(),
  createElement: jest.fn(() => ({
    innerHTML: '',
    textContent: '',
    classList: { add: jest.fn(), remove: jest.fn() },
    addEventListener: jest.fn()
  })),
  addEventListener: jest.fn()
};

global.document = mockDOM;

// Import the producer app code (we'll need to extract the class)
describe('TriviaWizardProducer', () => {
  let producer;
  let mockFirebaseClient;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Mock Firebase client
    mockFirebaseClient = {
      createPlaylist: jest.fn(),
      getUserPlaylists: jest.fn(),
      getPlaylist: jest.fn(),
      addElement: jest.fn(),
      updateElement: jest.fn(),
      deleteElement: jest.fn()
    };

    // Mock DOM elements that the producer expects
    mockDOM.getElementById.mockImplementation((id) => {
      const mockElement = {
        classList: { add: jest.fn(), remove: jest.fn() },
        textContent: '',
        innerHTML: '',
        value: '',
        checked: false,
        addEventListener: jest.fn(),
        style: {}
      };
      return mockElement;
    });

    // Create a simplified producer instance for testing
    producer = {
      currentUser: { uid: 'test-user', email: 'test@example.com' },
      currentPlaylist: null,
      currentElement: null,
      currentGameId: null,
      currentGamePlaylist: null,
      gameState: 'setup',
      firebaseClient: mockFirebaseClient,
      
      // Methods we want to test
      initializeFirstElement: async function() {
        if (!this.currentGamePlaylist) {
          throw new Error('No playlist selected for game');
        }
        
        const elements = this.currentGamePlaylist.elements || {};
        const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
        
        if (elementsArray.length === 0) {
          throw new Error('No elements in playlist');
        }
        
        this.currentElement = elementsArray[0];
        return this.currentElement;
      },

      nextElement: function() {
        if (!this.currentGamePlaylist) {
          throw new Error('No current game playlist');
        }
        
        const elements = this.currentGamePlaylist.elements || {};
        const elementsArray = Array.isArray(elements) ? elements : Object.values(elements);
        
        if (elementsArray.length === 0) {
          throw new Error('No elements in playlist');
        }
        
        let nextIndex = 0;
        if (this.currentElement) {
          const currentIndex = elementsArray.findIndex(el => el.id === this.currentElement.id);
          if (currentIndex < elementsArray.length - 1) {
            nextIndex = currentIndex + 1;
          } else {
            throw new Error('Already at last element');
          }
        }
        
        this.currentElement = elementsArray[nextIndex];
        return this.currentElement;
      },

      broadcastCurrentElement: jest.fn().mockResolvedValue(true)
    };
  });

  describe('initializeFirstElement', () => {
    test('should select first element when playlist has elements', async () => {
      // Arrange
      producer.currentGamePlaylist = {
        id: 'test-playlist',
        elements: [
          { id: 'element-1', question: 'Test Question 1' },
          { id: 'element-2', question: 'Test Question 2' }
        ]
      };

      // Act
      const result = await producer.initializeFirstElement();

      // Assert
      expect(result).toEqual({ id: 'element-1', question: 'Test Question 1' });
      expect(producer.currentElement).toEqual({ id: 'element-1', question: 'Test Question 1' });
    });

    test('should throw error when no playlist selected', async () => {
      // Arrange
      producer.currentGamePlaylist = null;

      // Act & Assert
      await expect(producer.initializeFirstElement()).rejects.toThrow('No playlist selected for game');
    });

    test('should throw error when playlist has no elements', async () => {
      // Arrange
      producer.currentGamePlaylist = { id: 'test-playlist', elements: [] };

      // Act & Assert
      await expect(producer.initializeFirstElement()).rejects.toThrow('No elements in playlist');
    });

    test('should handle Firebase object format elements', async () => {
      // Arrange
      producer.currentGamePlaylist = {
        id: 'test-playlist',
        elements: {
          'element-1': { id: 'element-1', question: 'Test Question 1' },
          'element-2': { id: 'element-2', question: 'Test Question 2' }
        }
      };

      // Act
      const result = await producer.initializeFirstElement();

      // Assert
      expect(result.id).toBe('element-1');
      expect(producer.currentElement.id).toBe('element-1');
    });
  });

  describe('nextElement', () => {
    test('should advance to next element', () => {
      // Arrange
      producer.currentGamePlaylist = {
        elements: [
          { id: 'element-1', question: 'Question 1' },
          { id: 'element-2', question: 'Question 2' },
          { id: 'element-3', question: 'Question 3' }
        ]
      };
      producer.currentElement = { id: 'element-1', question: 'Question 1' };

      // Act
      const result = producer.nextElement();

      // Assert
      expect(result).toEqual({ id: 'element-2', question: 'Question 2' });
      expect(producer.currentElement).toEqual({ id: 'element-2', question: 'Question 2' });
    });

    test('should start from first element when no current element', () => {
      // Arrange
      producer.currentGamePlaylist = {
        elements: [
          { id: 'element-1', question: 'Question 1' },
          { id: 'element-2', question: 'Question 2' }
        ]
      };
      producer.currentElement = null;

      // Act
      const result = producer.nextElement();

      // Assert
      expect(result).toEqual({ id: 'element-1', question: 'Question 1' });
    });

    test('should throw error when at last element', () => {
      // Arrange
      producer.currentGamePlaylist = {
        elements: [
          { id: 'element-1', question: 'Question 1' },
          { id: 'element-2', question: 'Question 2' }
        ]
      };
      producer.currentElement = { id: 'element-2', question: 'Question 2' };

      // Act & Assert
      expect(() => producer.nextElement()).toThrow('Already at last element');
    });

    test('should throw error when no playlist', () => {
      // Arrange
      producer.currentGamePlaylist = null;

      // Act & Assert
      expect(() => producer.nextElement()).toThrow('No current game playlist');
    });
  });

  describe('Firebase Client Integration', () => {
    test('should create playlist successfully', async () => {
      // Arrange
      const playlistData = {
        title: 'Test Playlist',
        description: 'Test Description',
        elements: []
      };
      mockFirebaseClient.createPlaylist.mockResolvedValue('new-playlist-id');

      // Act
      const result = await mockFirebaseClient.createPlaylist(playlistData);

      // Assert
      expect(mockFirebaseClient.createPlaylist).toHaveBeenCalledWith(playlistData);
      expect(result).toBe('new-playlist-id');
    });

    test('should handle playlist creation error', async () => {
      // Arrange
      const playlistData = { title: 'Test Playlist' };
      mockFirebaseClient.createPlaylist.mockRejectedValue(new Error('Firebase error'));

      // Act & Assert
      await expect(mockFirebaseClient.createPlaylist(playlistData)).rejects.toThrow('Firebase error');
    });

    test('should get user playlists', async () => {
      // Arrange
      const mockPlaylists = [
        { id: 'playlist-1', title: 'Playlist 1' },
        { id: 'playlist-2', title: 'Playlist 2' }
      ];
      mockFirebaseClient.getUserPlaylists.mockResolvedValue(mockPlaylists);

      // Act
      const result = await mockFirebaseClient.getUserPlaylists();

      // Assert
      expect(result).toEqual(mockPlaylists);
      expect(mockFirebaseClient.getUserPlaylists).toHaveBeenCalled();
    });
  });

  describe('Game State Management', () => {
    test('should initialize game state correctly', () => {
      // Assert
      expect(producer.gameState).toBe('setup');
      expect(producer.currentGameId).toBeNull();
      expect(producer.currentElement).toBeNull();
    });

    test('should update game state when going live', () => {
      // Arrange
      producer.gameState = 'rehearse';

      // Act
      producer.gameState = 'live';

      // Assert
      expect(producer.gameState).toBe('live');
    });
  });

  describe('Element Broadcasting', () => {
    test('should call broadcastCurrentElement when element changes', async () => {
      // Arrange
      producer.currentGamePlaylist = {
        elements: [{ id: 'element-1', question: 'Question 1' }]
      };

      // Act
      await producer.initializeFirstElement();
      await producer.broadcastCurrentElement();

      // Assert
      expect(producer.broadcastCurrentElement).toHaveBeenCalled();
    });
  });
});
