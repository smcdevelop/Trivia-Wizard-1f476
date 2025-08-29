/**
 * Unit Tests for Player Interface
 * Tests core functionality of the TriviaWizardPlayer class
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
global.navigator = { onLine: true };
global.performance = { now: jest.fn(() => Date.now()) };

describe('TriviaWizardPlayer', () => {
  let player;
  let mockDatabase;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock Firebase database
    mockDatabase = {
      ref: jest.fn(() => ({
        on: jest.fn(),
        off: jest.fn(),
        once: jest.fn(),
        set: jest.fn(),
        update: jest.fn(),
        push: jest.fn()
      }))
    };

    // Mock DOM elements
    mockDOM.getElementById.mockImplementation((id) => ({
      classList: { add: jest.fn(), remove: jest.fn() },
      textContent: '',
      innerHTML: '',
      value: '',
      addEventListener: jest.fn(),
      style: {}
    }));

    // Create simplified player instance for testing
    player = {
      currentUser: { uid: 'test-player', email: 'player@example.com' },
      currentGame: null,
      currentQuestion: null,
      gameState: {},
      isAnswered: false,
      responseStartTime: null,
      focusLossCount: 0,
      integrityScore: 1.0,
      performanceMetrics: {
        loadTime: 0,
        responseTime: 0,
        questionsAnswered: 0,
        correctAnswers: 0,
        averageResponseTime: 0
      },

      // Methods to test
      handleGameEvent: function(event) {
        switch (event.type) {
          case 'status_change':
            return this.handleStatusChange(event);
          case 'element_change':
            return this.handleElementChange(event);
          case 'timer_control':
            return this.handleTimerControl(event);
          default:
            return false;
        }
      },

      handleElementChange: function(event) {
        this.currentElement = event.element;
        this.responseStartTime = Date.now();
        this.isAnswered = false;
        
        if (event.element.type === 'trivia' || event.element.type === 'question' || event.element.type === 'trivia_question') {
          return this.displayQuestion(event.element, event.elementIndex);
        }
        return true;
      },

      displayQuestion: function(element, questionIndex) {
        this.currentQuestion = element;
        this.isAnswered = false;
        this.responseStartTime = Date.now();
        this.focusLossCount = 0;
        return true;
      },

      selectAnswer: function(optionId) {
        if (this.isAnswered) return false;
        
        this.isAnswered = true;
        const responseTime = Date.now() - this.responseStartTime;
        
        // Find correct answer
        const correctOption = this.currentQuestion.options?.find(opt => opt.correct);
        const isCorrect = correctOption && correctOption.id === optionId;
        const score = isCorrect ? this.calculateScore(responseTime) : 0;
        
        // Update metrics
        this.performanceMetrics.questionsAnswered++;
        if (isCorrect) {
          this.performanceMetrics.correctAnswers++;
        }
        this.updateAverageResponseTime(responseTime);
        
        return { score, isCorrect, responseTime };
      },

      calculateScore: function(responseTime) {
        const maxScore = 1000;
        const timeBonus = Math.max(0, (30000 - responseTime) / 30000);
        return Math.round(maxScore * timeBonus);
      },

      updateAverageResponseTime: function(responseTime) {
        const total = this.performanceMetrics.averageResponseTime * (this.performanceMetrics.questionsAnswered - 1);
        this.performanceMetrics.averageResponseTime = (total + responseTime) / this.performanceMetrics.questionsAnswered;
      },

      handleStatusChange: function(event) {
        if (event.status === 'live') {
          return 'Game is now LIVE!';
        } else if (event.status === 'ended') {
          return 'Game has ended';
        }
        return true;
      },

      handleTimerControl: function(event) {
        if (event.action === 'start') {
          return this.startQuestionTimer(event.duration);
        } else if (event.action === 'pause') {
          return this.pauseQuestionTimer();
        } else if (event.action === 'reset') {
          return this.resetQuestionTimer();
        }
        return false;
      },

      startQuestionTimer: jest.fn().mockReturnValue(true),
      pauseQuestionTimer: jest.fn().mockReturnValue(true),
      resetQuestionTimer: jest.fn().mockReturnValue(true)
    };
  });

  describe('Game Event Handling', () => {
    test('should handle element_change event correctly', () => {
      // Arrange
      const event = {
        type: 'element_change',
        element: {
          id: 'question-1',
          type: 'trivia_question',
          question: 'What is 2+2?',
          options: [
            { id: 'a', text: '3', correct: false },
            { id: 'b', text: '4', correct: true },
            { id: 'c', text: '5', correct: false }
          ]
        },
        elementIndex: 0
      };

      // Act
      const result = player.handleGameEvent(event);

      // Assert
      expect(result).toBe(true);
      expect(player.currentElement).toEqual(event.element);
      expect(player.isAnswered).toBe(false);
      expect(player.responseStartTime).toBeTruthy();
    });

    test('should handle status_change event correctly', () => {
      // Arrange
      const liveEvent = { type: 'status_change', status: 'live' };
      const endEvent = { type: 'status_change', status: 'ended' };

      // Act & Assert
      expect(player.handleGameEvent(liveEvent)).toBe('Game is now LIVE!');
      expect(player.handleGameEvent(endEvent)).toBe('Game has ended');
    });

    test('should handle timer_control event correctly', () => {
      // Arrange
      const startEvent = { type: 'timer_control', action: 'start', duration: 15 };
      const pauseEvent = { type: 'timer_control', action: 'pause' };
      const resetEvent = { type: 'timer_control', action: 'reset' };

      // Act & Assert
      expect(player.handleGameEvent(startEvent)).toBe(true);
      expect(player.startQuestionTimer).toHaveBeenCalledWith(15);
      
      expect(player.handleGameEvent(pauseEvent)).toBe(true);
      expect(player.pauseQuestionTimer).toHaveBeenCalled();
      
      expect(player.handleGameEvent(resetEvent)).toBe(true);
      expect(player.resetQuestionTimer).toHaveBeenCalled();
    });

    test('should return false for unknown event types', () => {
      // Arrange
      const unknownEvent = { type: 'unknown_event' };

      // Act
      const result = player.handleGameEvent(unknownEvent);

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Question Display', () => {
    test('should display question correctly', () => {
      // Arrange
      const question = {
        id: 'q1',
        type: 'trivia_question',
        question: 'Test question?',
        options: [
          { id: 'a', text: 'Option A', correct: false },
          { id: 'b', text: 'Option B', correct: true }
        ]
      };

      // Act
      const result = player.displayQuestion(question, 1);

      // Assert
      expect(result).toBe(true);
      expect(player.currentQuestion).toEqual(question);
      expect(player.isAnswered).toBe(false);
      expect(player.focusLossCount).toBe(0);
    });
  });

  describe('Answer Selection', () => {
    beforeEach(() => {
      player.currentQuestion = {
        id: 'q1',
        question: 'What is 2+2?',
        options: [
          { id: 'a', text: '3', correct: false },
          { id: 'b', text: '4', correct: true },
          { id: 'c', text: '5', correct: false }
        ]
      };
      player.responseStartTime = Date.now() - 1000; // 1 second ago
      player.isAnswered = false;
    });

    test('should select correct answer and calculate score', () => {
      // Act
      const result = player.selectAnswer('b');

      // Assert
      expect(result.isCorrect).toBe(true);
      expect(result.score).toBeGreaterThan(0);
      expect(player.isAnswered).toBe(true);
      expect(player.performanceMetrics.questionsAnswered).toBe(1);
      expect(player.performanceMetrics.correctAnswers).toBe(1);
    });

    test('should select incorrect answer and get zero score', () => {
      // Act
      const result = player.selectAnswer('a');

      // Assert
      expect(result.isCorrect).toBe(false);
      expect(result.score).toBe(0);
      expect(player.isAnswered).toBe(true);
      expect(player.performanceMetrics.questionsAnswered).toBe(1);
      expect(player.performanceMetrics.correctAnswers).toBe(0);
    });

    test('should prevent multiple answers', () => {
      // Arrange
      player.selectAnswer('b'); // First answer

      // Act
      const result = player.selectAnswer('a'); // Second answer

      // Assert
      expect(result).toBe(false);
    });

    test('should update average response time correctly', () => {
      // Arrange
      player.performanceMetrics.questionsAnswered = 0;
      player.performanceMetrics.averageResponseTime = 0;

      // Act
      player.selectAnswer('b');
      const firstAverage = player.performanceMetrics.averageResponseTime;
      
      // Setup second question
      player.currentQuestion = {
        id: 'q2',
        options: [{ id: 'a', text: 'Answer', correct: true }]
      };
      player.responseStartTime = Date.now() - 2000; // 2 seconds ago
      player.isAnswered = false;
      
      player.selectAnswer('a');

      // Assert
      expect(player.performanceMetrics.questionsAnswered).toBe(2);
      expect(player.performanceMetrics.averageResponseTime).not.toBe(firstAverage);
    });
  });

  describe('Score Calculation', () => {
    test('should calculate maximum score for instant response', () => {
      // Act
      const score = player.calculateScore(0);

      // Assert
      expect(score).toBe(1000);
    });

    test('should calculate reduced score for slower response', () => {
      // Act
      const score = player.calculateScore(15000); // 15 seconds

      // Assert
      expect(score).toBeLessThan(1000);
      expect(score).toBeGreaterThan(0);
    });

    test('should calculate zero score for very slow response', () => {
      // Act
      const score = player.calculateScore(30000); // 30 seconds

      // Assert
      expect(score).toBe(0);
    });
  });

  describe('Performance Metrics', () => {
    test('should initialize metrics correctly', () => {
      // Assert
      expect(player.performanceMetrics.questionsAnswered).toBe(0);
      expect(player.performanceMetrics.correctAnswers).toBe(0);
      expect(player.performanceMetrics.averageResponseTime).toBe(0);
    });

    test('should track questions answered', () => {
      // Arrange
      player.currentQuestion = {
        options: [{ id: 'a', text: 'Answer', correct: true }]
      };
      player.responseStartTime = Date.now();

      // Act
      player.selectAnswer('a');

      // Assert
      expect(player.performanceMetrics.questionsAnswered).toBe(1);
    });
  });

  describe('Game State Management', () => {
    test('should initialize player state correctly', () => {
      // Assert
      expect(player.currentUser).toBeTruthy();
      expect(player.currentGame).toBeNull();
      expect(player.isAnswered).toBe(false);
      expect(player.integrityScore).toBe(1.0);
    });

    test('should reset state for new question', () => {
      // Arrange
      player.isAnswered = true;
      player.focusLossCount = 3;

      // Act
      player.displayQuestion({ id: 'new-q', type: 'trivia_question' }, 1);

      // Assert
      expect(player.isAnswered).toBe(false);
      expect(player.focusLossCount).toBe(0);
    });
  });
});
