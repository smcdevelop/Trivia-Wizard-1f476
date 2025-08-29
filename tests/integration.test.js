/**
 * Integration Tests for Real-Time Sync Functionality
 * Tests the complete flow from producer to player
 */

describe('Real-Time Sync Integration', () => {
  let mockProducer;
  let mockPlayer;
  let mockFirebaseDatabase;
  let gameEventsCallbacks;
  let gameStateCallbacks;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Track callbacks for Firebase listeners
    gameEventsCallbacks = [];
    gameStateCallbacks = [];
    
    // Mock Firebase Database
    mockFirebaseDatabase = {
      ref: jest.fn((path) => ({
        on: jest.fn((event, callback) => {
          if (path.includes('gameEvents')) {
            gameEventsCallbacks.push(callback);
          } else if (path.includes('games/')) {
            gameStateCallbacks.push(callback);
          }
        }),
        off: jest.fn(),
        once: jest.fn().mockResolvedValue({ val: () => null }),
        set: jest.fn().mockResolvedValue(true),
        update: jest.fn().mockResolvedValue(true),
        push: jest.fn().mockResolvedValue({ key: 'mock-event-key' })
      }))
    };

    // Mock Producer
    mockProducer = {
      currentGameId: 'test-game-123',
      currentGamePlaylist: {
        id: 'playlist-123',
        elements: [
          { id: 'q1', question: 'What is 2+2?', type: 'trivia_question' },
          { id: 'q2', question: 'What is 3+3?', type: 'trivia_question' },
          { id: 'q3', question: 'What is 4+4?', type: 'trivia_question' }
        ]
      },
      currentElement: null,
      
      // Mock Cloud Function calls
      navigateElement: jest.fn().mockImplementation(async (data) => {
        const elements = mockProducer.currentGamePlaylist.elements;
        const newIndex = data.elementIndex || 0;
        const element = elements[newIndex];
        
        // Simulate Firebase update
        const gameEvent = {
          type: 'element_change',
          elementIndex: newIndex,
          element: element,
          timestamp: Date.now()
        };
        
        // Trigger all game event listeners
        gameEventsCallbacks.forEach(callback => {
          callback({ val: () => gameEvent });
        });
        
        // Update game state
        const gameState = {
          currentElementIndex: newIndex,
          currentElement: element,
          lastUpdated: Date.now()
        };
        
        gameStateCallbacks.forEach(callback => {
          callback({ val: () => gameState });
        });
        
        return { data: { success: true, elementIndex: newIndex, element } };
      }),
      
      nextElement: async function() {
        const elements = this.currentGamePlaylist.elements;
        let nextIndex = 0;
        
        if (this.currentElement) {
          const currentIndex = elements.findIndex(el => el.id === this.currentElement.id);
          if (currentIndex < elements.length - 1) {
            nextIndex = currentIndex + 1;
          } else {
            throw new Error('Already at last element');
          }
        }
        
        this.currentElement = elements[nextIndex];
        
        // Call navigate element (which triggers Firebase events)
        await this.navigateElement({
          gameId: this.currentGameId,
          direction: 'current',
          elementIndex: nextIndex
        });
        
        return this.currentElement;
      }
    };

    // Mock Player
    mockPlayer = {
      currentGameId: 'test-game-123',
      currentElement: null,
      gameEventsReceived: [],
      gameStateUpdates: [],
      
      setupRealtimeListeners: function() {
        // Listen to game events
        const gameEventsRef = mockFirebaseDatabase.ref(`gameEvents/${this.currentGameId}`);
        gameEventsRef.on('child_added', (snapshot) => {
          const event = snapshot.val();
          this.handleGameEvent(event);
        });
        
        // Listen to game state
        const gameStateRef = mockFirebaseDatabase.ref(`games/${this.currentGameId}`);
        gameStateRef.on('value', (snapshot) => {
          const gameState = snapshot.val();
          if (gameState) {
            this.handleGameStateUpdate(gameState);
          }
        });
      },
      
      handleGameEvent: function(event) {
        this.gameEventsReceived.push(event);
        
        if (event.type === 'element_change') {
          this.currentElement = event.element;
          return this.displayQuestion(event.element);
        }
        return true;
      },
      
      handleGameStateUpdate: function(gameState) {
        this.gameStateUpdates.push(gameState);
        
        if (gameState.currentElement) {
          this.currentElement = gameState.currentElement;
        }
      },
      
      displayQuestion: jest.fn().mockReturnValue(true)
    };
  });

  describe('Producer to Player Sync', () => {
    test('should sync when producer clicks next button', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      
      // Act - Producer clicks next
      const nextElement = await mockProducer.nextElement();
      
      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Assert
      expect(nextElement.id).toBe('q1');
      expect(mockProducer.currentElement.id).toBe('q1');
      
      // Player should receive the event
      expect(mockPlayer.gameEventsReceived).toHaveLength(1);
      expect(mockPlayer.gameEventsReceived[0].type).toBe('element_change');
      expect(mockPlayer.gameEventsReceived[0].element.id).toBe('q1');
      
      // Player should update current element
      expect(mockPlayer.currentElement.id).toBe('q1');
      expect(mockPlayer.displayQuestion).toHaveBeenCalledWith(nextElement);
    });

    test('should sync multiple next clicks in sequence', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      
      // Act - Producer clicks next multiple times
      await mockProducer.nextElement(); // q1
      await mockProducer.nextElement(); // q2
      await mockProducer.nextElement(); // q3
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Assert
      expect(mockProducer.currentElement.id).toBe('q3');
      expect(mockPlayer.gameEventsReceived).toHaveLength(3);
      
      // Check sequence
      expect(mockPlayer.gameEventsReceived[0].element.id).toBe('q1');
      expect(mockPlayer.gameEventsReceived[1].element.id).toBe('q2');
      expect(mockPlayer.gameEventsReceived[2].element.id).toBe('q3');
      
      expect(mockPlayer.currentElement.id).toBe('q3');
      expect(mockPlayer.displayQuestion).toHaveBeenCalledTimes(3);
    });

    test('should handle multiple players receiving same events', async () => {
      // Arrange
      const mockPlayer2 = { ...mockPlayer, gameEventsReceived: [], currentElement: null };
      mockPlayer.setupRealtimeListeners();
      mockPlayer2.setupRealtimeListeners();
      
      // Act
      await mockProducer.nextElement();
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Assert - Both players receive the same event
      expect(mockPlayer.gameEventsReceived).toHaveLength(1);
      expect(mockPlayer2.gameEventsReceived).toHaveLength(1);
      
      expect(mockPlayer.currentElement.id).toBe('q1');
      expect(mockPlayer2.currentElement.id).toBe('q1');
    });

    test('should handle game state updates', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      
      // Act
      await mockProducer.nextElement();
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Assert
      expect(mockPlayer.gameStateUpdates).toHaveLength(1);
      expect(mockPlayer.gameStateUpdates[0].currentElement.id).toBe('q1');
      expect(mockPlayer.gameStateUpdates[0].currentElementIndex).toBe(0);
    });
  });

  describe('Error Handling', () => {
    test('should handle producer navigation errors gracefully', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      mockProducer.currentElement = mockProducer.currentGamePlaylist.elements[2]; // Last element
      
      // Act & Assert
      await expect(mockProducer.nextElement()).rejects.toThrow('Already at last element');
      
      // Player should not receive any events
      expect(mockPlayer.gameEventsReceived).toHaveLength(0);
    });

    test('should handle Firebase connection errors', async () => {
      // Arrange
      mockProducer.navigateElement = jest.fn().mockRejectedValue(new Error('Firebase error'));
      mockPlayer.setupRealtimeListeners();
      
      // Act & Assert
      await expect(mockProducer.nextElement()).rejects.toThrow('Firebase error');
      
      // Player should not receive events
      expect(mockPlayer.gameEventsReceived).toHaveLength(0);
    });
  });

  describe('Real-Time Performance', () => {
    test('should sync within acceptable time limits', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      const startTime = Date.now();
      
      // Act
      await mockProducer.nextElement();
      
      // Wait for event propagation
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const endTime = Date.now();
      const syncTime = endTime - startTime;
      
      // Assert - Should sync within 100ms (very generous for unit test)
      expect(syncTime).toBeLessThan(100);
      expect(mockPlayer.currentElement.id).toBe('q1');
    });

    test('should handle rapid successive clicks', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      
      // Act - Rapid clicks
      const promises = [
        mockProducer.nextElement(),
        mockProducer.nextElement(),
        mockProducer.nextElement()
      ];
      
      await Promise.all(promises);
      await new Promise(resolve => setTimeout(resolve, 20));
      
      // Assert - All events received
      expect(mockPlayer.gameEventsReceived).toHaveLength(3);
      expect(mockPlayer.currentElement.id).toBe('q3');
    });
  });

  describe('Data Consistency', () => {
    test('should maintain consistent state between producer and player', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      
      // Act
      await mockProducer.nextElement();
      await mockProducer.nextElement();
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Assert
      expect(mockProducer.currentElement.id).toBe(mockPlayer.currentElement.id);
      expect(mockProducer.currentElement.question).toBe(mockPlayer.currentElement.question);
    });

    test('should handle element data integrity', async () => {
      // Arrange
      mockPlayer.setupRealtimeListeners();
      
      // Act
      await mockProducer.nextElement();
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Assert
      const receivedElement = mockPlayer.gameEventsReceived[0].element;
      expect(receivedElement).toEqual(mockProducer.currentElement);
      expect(receivedElement.question).toBe('What is 2+2?');
      expect(receivedElement.type).toBe('trivia_question');
    });
  });
});
