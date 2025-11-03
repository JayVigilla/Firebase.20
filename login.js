// ============================================
// login.js - Direct Login (NO OTP VERIFICATION)
// ============================================

import { renderBreadcrumb } from "./components.js"
import { 
  auth, 
  signInWithEmailAndPassword, 
  db, 
  doc, 
  getDoc, 
  setDoc,
  isAdmin
} from "./firebase-config.js"

// Render breadcrumb
const breadcrumbContainer = document.getElementById("breadcrumb-container")
if (breadcrumbContainer) {
  breadcrumbContainer.innerHTML = renderBreadcrumb([
    { label: "Home", link: "index.html" },
    { label: "Login", link: null },
  ])
}

const loginForm = document.getElementById("login-form")
const errorMessage = document.getElementById("error-message")

// Direct login - No OTP verification
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault()

  const email = document.getElementById("email").value.trim()
  const password = document.getElementById("password").value

  // Check if trying to login as admin
  if (isAdmin(email)) {
    showError("Admin users must login through the admin portal.")
    return
  }

  const submitBtn = loginForm.querySelector('button[type="submit"]')
  const originalText = submitBtn.textContent
  
  try {
    submitBtn.textContent = "Logging in..."
    submitBtn.disabled = true

    // Direct Firebase authentication
    console.log("Authenticating user...")
    const userCredential = await signInWithEmailAndPassword(auth, email, password)
    const user = userCredential.user
    
    console.log("✅ User authenticated:", user.uid)

    // Get user data from Firestore
    const userDoc = await getDoc(doc(db, "users", user.uid))

    let userData = {}
    
    if (userDoc.exists()) {
      userData = userDoc.data()
      console.log("✅ User data found in Firestore")
    } else {
      // Create basic user data if it doesn't exist
      console.warn("⚠️ User data not found, creating basic profile...")
      userData = {
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        role: 'customer',
        createdAt: new Date()
      }
      
      // Save the basic user data to Firestore
      await setDoc(doc(db, "users", user.uid), userData)
      console.log("✅ Basic user profile created")
    }

    // Store user in localStorage
    localStorage.setItem(
      "currentUser",
      JSON.stringify({
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        ...userData,
      }),
    )

    // Redirect to home page
    console.log("✅ Login successful! Redirecting...")
    showSuccess("Login successful! Redirecting...")
    
    setTimeout(() => {
      window.location.href = "index.html"
    }, 500)
    
  } catch (error) {
    console.error("Login error:", error)
    
    // Handle specific auth errors
    let message = "Login failed. Please try again."
    
    if (error.code === 'auth/wrong-password') {
      message = "Incorrect password. Please try again."
    } else if (error.code === 'auth/user-not-found') {
      message = "No account found with this email."
    } else if (error.code === 'auth/invalid-email') {
      message = "Invalid email address."
    } else if (error.code === 'auth/too-many-requests') {
      message = "Too many failed attempts. Please try again later."
    } else if (error.code === 'auth/invalid-credential') {
      message = "Invalid email or password."
    }
    
    showError(message)
    
    submitBtn.textContent = originalText
    submitBtn.disabled = false
  }
})

// Helper functions
function showError(message) {
  errorMessage.textContent = message
  errorMessage.classList.add("active")
  errorMessage.style.display = "block"
  
  setTimeout(() => hideError(), 8000)
}

function hideError() {
  errorMessage.classList.remove("active")
  errorMessage.style.display = "none"
}

function showSuccess(message) {
  const existingSuccess = document.querySelector('.success-message')
  if (existingSuccess) {
    existingSuccess.remove()
  }
  
  const successMsg = document.createElement('div')
  successMsg.className = 'success-message active'
  successMsg.textContent = message
  
  loginForm.parentElement.insertBefore(successMsg, loginForm)
  
  setTimeout(() => successMsg.remove(), 5000)
}