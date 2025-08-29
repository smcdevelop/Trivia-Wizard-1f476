// Firebase configuration for client-side (compat SDK)
const firebaseConfig = {
  apiKey: "AIzaSyDlzgcBRmlfgIUXInMNFnTa2tnplXH1TxQ",
  authDomain: "trivia-wizard-1f476.firebaseapp.com",
  databaseURL: "https://trivia-wizard-1f476-default-rtdb.firebaseio.com",
  projectId: "trivia-wizard-1f476",
  storageBucket: "trivia-wizard-1f476.firebasestorage.app",
  messagingSenderId: "1025256869092",
  appId: "1:1025256869092:web:ee2e24fa05793bf4aa30f1",
  measurementId: "G-NB5CR4S6TF"
};

// Initialize Firebase using compat SDK
firebase.initializeApp(firebaseConfig);

// Make Firebase instances available globally
window.firebaseApp = firebase.app();
window.firebaseAuth = firebase.auth();
window.firebaseDatabase = firebase.database();
window.firebaseFunctions = firebase.functions();

console.log('🔥 Firebase initialized successfully');
