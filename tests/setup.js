// Jest setup file
require('@testing-library/jest-dom');

// Mock Firebase
global.firebase = {
  auth: jest.fn(() => ({
    onAuthStateChanged: jest.fn(),
    signInWithEmailAndPassword: jest.fn(),
    signOut: jest.fn()
  })),
  database: jest.fn(() => ({
    ref: jest.fn(() => ({
      on: jest.fn(),
      off: jest.fn(),
      once: jest.fn(),
      set: jest.fn(),
      update: jest.fn(),
      push: jest.fn()
    }))
  })),
  functions: jest.fn(() => ({
    httpsCallable: jest.fn()
  }))
};

// Mock window.firebaseAuth, window.firebaseDatabase, etc.
global.window = {
  firebaseAuth: global.firebase.auth(),
  firebaseDatabase: global.firebase.database(),
  firebaseFunctions: global.firebase.functions(),
  httpsCallable: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  onAuthStateChanged: jest.fn(),
  localStorage: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn()
  }
};

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};
