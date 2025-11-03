// Firebase Configuration
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js"
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-analytics.js"
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js"
import {
  initializeFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  getDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  Timestamp,
  onSnapshot,
  enableNetwork,
  disableNetwork,
  connectFirestoreEmulator,
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js"
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  connectStorageEmulator,
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-storage.js"

// Firebase configuration - UPDATED
const firebaseConfig = {
  apiKey: "AIzaSyAuT5vuOOCBeat_QzItrIdUV-5Ud6ydYYI",
  authDomain: "final-1stsem.firebaseapp.com",
  projectId: "final-1stsem",
  storageBucket: "final-1stsem.firebasestorage.app",
  messagingSenderId: "282459971907",
  appId: "1:282459971907:web:866aec2cdbf4df71ec8ff6",
  measurementId: "G-P0F8C1F8P7",
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const analytics = getAnalytics(app)
const auth = getAuth(app)

// Initialize Firestore with persistent local cache and optimized settings
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentSingleTabManager(),
  }),
  experimentalAutoDetectLongPolling: true, // Automatically detect and use long polling when needed
})

const storage = getStorage(app)

// Admin credentials (consider moving to environment variables)
const ADMIN_EMAIL = "admin@jade.com"
const ADMIN_PASSWORD = "123123"

// Helper function for password reset
const resetPassword = async (email) => {
  try {
    await sendPasswordResetEmail(auth, email)
    return { success: true, message: "Password reset email sent successfully!" }
  } catch (error) {
    return { success: false, error: error.code, message: error.message }
  }
}

// Helper function to check if user is admin
const isAdmin = (email) => {
  return email === ADMIN_EMAIL
}

// Helper function to get current user
const getCurrentUser = () => {
  return auth.currentUser
}

// Helper function to check auth state
const checkAuthState = () => {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe()
      resolve(user)
    })
  })
}

// Helper function to manage network connectivity
const toggleFirestoreNetwork = async (enabled) => {
  try {
    if (enabled) {
      await enableNetwork(db)
    } else {
      await disableNetwork(db)
    }
  } catch (error) {
    console.error("Network toggle error:", error)
  }
}

// Listen to online/offline events
if (typeof window !== "undefined") {
  window.addEventListener("online", () => toggleFirestoreNetwork(true))
  window.addEventListener("offline", () => toggleFirestoreNetwork(false))
}

export {
  // Firebase instances
  auth,
  db,
  storage,
  analytics,
  app,
  // Authentication functions
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  // Firestore functions
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  getDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  Timestamp,
  onSnapshot,
  enableNetwork,
  disableNetwork,
  // Storage functions
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  // Helper functions
  resetPassword,
  isAdmin,
  getCurrentUser,
  checkAuthState,
  toggleFirestoreNetwork,
  // Constants
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
}