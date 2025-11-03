// admin-dashboard.js - FIXED VERSION WITH WORKING PROFILE PICTURES
import { db, collection, getDocs, onSnapshot } from "./firebase-config.js"

// Check admin authentication
const adminUser = JSON.parse(localStorage.getItem("adminUser"))
if (!adminUser) {
  window.location.href = "admin-login.html"
}

// ============================================================================
// PROFILE PICTURE FUNCTIONALITY - FIXED
// ============================================================================
function initializeProfilePicture() {
  // Load saved profile picture if exists
  const savedPicture = localStorage.getItem('adminProfilePicture')
  if (savedPicture) {
    const img = document.getElementById('admin-profile-pic')
    const placeholder = document.getElementById('admin-profile-placeholder')
    if (img && placeholder) {
      img.src = savedPicture
      img.style.display = 'block'
      placeholder.style.display = 'none'
    }
  }

  // Setup file input change handler
  const avatarInput = document.getElementById('admin-avatar-input')
  if (avatarInput) {
    avatarInput.addEventListener('change', function(e) {
      const file = e.target.files[0]
      if (file) {
        // Check file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
          showNotification('❌ Image size should be less than 2MB', 'error')
          return
        }

        // Check file type
        if (!file.type.startsWith('image/')) {
          showNotification('❌ Please select an image file', 'error')
          return
        }

        const reader = new FileReader()
        reader.onload = function(e) {
          const img = document.getElementById('admin-profile-pic')
          const placeholder = document.getElementById('admin-profile-placeholder')
          
          if (img && placeholder) {
            img.src = e.target.result
            img.style.display = 'block'
            placeholder.style.display = 'none'
            
            // Save to localStorage
            localStorage.setItem('adminProfilePicture', e.target.result)
            showNotification('✅ Profile picture updated!', 'success')
          }
        }
        reader.readAsDataURL(file)
      }
    })
  }

  // Make avatar clickable
  const navProfileAvatar = document.getElementById('nav-profile-avatar')
  if (navProfileAvatar && avatarInput) {
    navProfileAvatar.style.cursor = 'pointer'
    navProfileAvatar.addEventListener('click', () => {
      avatarInput.click()
    })
  }
}

// ============================================================================
// LOAD ADMIN DATA
// ============================================================================
function loadAdminData() {
  const adminUser = JSON.parse(localStorage.getItem('adminUser') || '{}')
  
  if (adminUser.email) {
    // Extract name from email and capitalize
    const name = adminUser.email.split('@')[0]
    const displayName = name.charAt(0).toUpperCase() + name.slice(1)
    
    // Update all name elements
    const nameElements = [
      document.getElementById('admin-name'),
      document.getElementById('header-admin-name')
    ]
    
    nameElements.forEach(el => {
      if (el) el.textContent = displayName
    })
  }
}

// ============================================================================
// LOGOUT FUNCTIONALITY
// ============================================================================
function initializeLogout() {
  const logoutBtn = document.getElementById('logout-btn')
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function() {
      if (confirm('Are you sure you want to logout?')) {
        localStorage.removeItem('adminUser')
        window.location.href = 'admin-login.html'
      }
    })
  }
}

// ============================================================================
// NOTIFICATION SYSTEM
// ============================================================================
function showNotification(message, type = 'info', duration = 3000) {
  const notification = document.createElement('div')
  notification.className = 'notification'
  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 12px;">
      <span style="font-size: 20px;">
        ${type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️'}
      </span>
      <span>${message}</span>
    </div>
  `
  notification.style.cssText = `
    position: fixed;
    top: 90px;
    right: 20px;
    padding: 16px 24px;
    background: ${
      type === 'success' ? 'linear-gradient(135deg, #22c55e, #16a34a)' :
      type === 'error' ? 'linear-gradient(135deg, #ef4444, #dc2626)' :
      type === 'warning' ? 'linear-gradient(135deg, #f59e0b, #d97706)' :
      'linear-gradient(135deg, #3b82f6, #2563eb)'
    };
    color: white;
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
    z-index: 10001;
    animation: slideIn 0.3s ease-out;
    font-weight: 600;
    max-width: 400px;
  `
  
  document.body.appendChild(notification)
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out'
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification)
      }
    }, 300)
  }, duration)
}

// Real-time listener
let dashboardListener = null

// ============================================================================
// SETUP REAL-TIME DASHBOARD UPDATES
// ============================================================================
function setupRealtimeDashboard() {
  if (dashboardListener) {
    dashboardListener()
  }

  dashboardListener = onSnapshot(
    collection(db, "orders"),
    (ordersSnapshot) => {
      console.log("📊 Dashboard real-time update triggered")
      loadDashboardStats(ordersSnapshot)
      console.log("✅ Dashboard updated in real-time")
    },
    (error) => {
      console.error("❌ Dashboard listener error:", error)
      loadDashboardStatsOnce() // Fallback
    }
  )
}

// ============================================================================
// LOAD DASHBOARD STATISTICS (WITH SNAPSHOT)
// ============================================================================
function loadDashboardStats(ordersSnapshot) {
  try {
    console.log(`📋 Processing ${ordersSnapshot.size} orders`)
    
    // Total orders
    const totalOrders = ordersSnapshot.size
    document.getElementById("total-orders").textContent = totalOrders

    // Calculate total revenue (exclude cancelled orders)
    let totalRevenue = 0
    ordersSnapshot.forEach((doc) => {
      const order = doc.data()
      if (order.status !== "cancelled") {
        totalRevenue += order.total || 0
      }
    })
    document.getElementById("total-revenue").textContent = `₱${totalRevenue.toFixed(2)}`

    // Load recent orders
    loadRecentOrders(ordersSnapshot)

    // Load users and products separately
    loadUsersAndProducts()
    
    console.log("✅ Dashboard stats loaded successfully")
  } catch (error) {
    console.error("❌ Error loading dashboard stats:", error)
  }
}

// ============================================================================
// LOAD DASHBOARD STATISTICS ONCE (FALLBACK)
// ============================================================================
async function loadDashboardStatsOnce() {
  try {
    console.log("📋 Loading dashboard stats (fallback mode)...")
    const ordersSnapshot = await getDocs(collection(db, "orders"))
    loadDashboardStats(ordersSnapshot)
  } catch (error) {
    console.error("❌ Error loading dashboard:", error)
    showError("Failed to load dashboard data. Please refresh the page.")
  }
}

// ============================================================================
// LOAD USERS AND PRODUCTS COUNT
// ============================================================================
async function loadUsersAndProducts() {
  try {
    // Get total users
    const usersSnapshot = await getDocs(collection(db, "users"))
    document.getElementById("total-users").textContent = usersSnapshot.size

    // Get total products
    const productsSnapshot = await getDocs(collection(db, "products"))
    document.getElementById("total-products").textContent = productsSnapshot.size
  } catch (error) {
    console.error("❌ Error loading users/products:", error)
  }
}

// ============================================================================
// LOAD RECENT ORDERS
// ============================================================================
function loadRecentOrders(ordersSnapshot) {
  const recentOrdersContainer = document.getElementById("recent-orders")
  const orders = []

  ordersSnapshot.forEach((doc) => {
    const data = doc.data()
    orders.push({ 
      id: doc.id, 
      ...data,
      // Convert Firestore Timestamp to Date
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
    })
  })

  // Sort by date (newest first) and get last 5
  orders.sort((a, b) => b.createdAt - a.createdAt)
  const recentOrders = orders.slice(0, 5)

  if (recentOrders.length === 0) {
    recentOrdersContainer.innerHTML = `
      <div style="text-align: center; padding: 40px; color: #999;">
        <div style="font-size: 48px; margin-bottom: 16px;">📦</div>
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">No orders yet</div>
        <div style="font-size: 14px;">Orders will appear here when customers place them</div>
      </div>
    `
    return
  }

  recentOrdersContainer.innerHTML = recentOrders
    .map(order => `
      <div class="order-item">
        <div class="order-header">
          <strong>Order #${order.id.substring(0, 8)}</strong>
          <span class="status-badge status-${order.status}">${getStatusLabel(order.status)}</span>
        </div>
        <p style="font-size: 14px; color: #DEB887; margin: 4px 0;">
          ${order.fullName || 'Unknown'} - ₱${(order.total || 0).toFixed(2)}
        </p>
        <p style="font-size: 12px; color: #999;">
          ${order.createdAt.toLocaleDateString()}
        </p>
      </div>
    `)
    .join("")
}

// ============================================================================
// GET READABLE STATUS LABELS
// ============================================================================
function getStatusLabel(status) {
  const labels = {
    'pending': 'PENDING',
    'processing': 'PROCESSING',
    'ready': 'READY',
    'assigned': 'ASSIGNED',
    'picked_up': 'PICKED UP',
    'in_transit': 'IN TRANSIT',
    'delivered': 'DELIVERED',
    'done': 'COMPLETED',
    'cancelled': 'CANCELLED'
  }
  return labels[status] || status.toUpperCase()
}

// ============================================================================
// SHOW ERROR MESSAGE
// ============================================================================
function showError(message) {
  const notification = document.createElement('div')
  notification.className = 'error-notification'
  notification.innerHTML = `
    <div style="display: flex; align-items: center; gap: 12px;">
      <span style="font-size: 24px;">⚠️</span>
      <div>
        <div style="font-weight: 600; margin-bottom: 4px;">Error</div>
        <div style="font-size: 14px;">${message}</div>
      </div>
    </div>
  `
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 20px;
    background: linear-gradient(135deg, #f44336, #d32f2f);
    color: white;
    border-radius: 12px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.3);
    z-index: 10000;
    animation: slideIn 0.3s ease-out;
    max-width: 400px;
  `
  
  document.body.appendChild(notification)
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out'
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification)
      }
    }, 300)
  }, 5000)
}

// ============================================================================
// CLEANUP ON PAGE UNLOAD
// ============================================================================
window.addEventListener('beforeunload', () => {
  if (dashboardListener) {
    dashboardListener()
    console.log("✅ Dashboard listener cleaned up")
  }
})

// ============================================================================
// INITIALIZE ON DOM READY
// ============================================================================
window.addEventListener('DOMContentLoaded', function() {
  console.log("🚀 Initializing Admin Dashboard...")
  
  // Initialize profile picture functionality
  initializeProfilePicture()
  
  // Load admin data
  loadAdminData()
  
  // Initialize logout
  initializeLogout()
  
  // Setup real-time dashboard
  try {
    setupRealtimeDashboard()
    console.log("✅ Admin Dashboard Ready - Real-time Updates Active")
  } catch (error) {
    console.error("❌ Failed to setup real-time updates:", error)
    loadDashboardStatsOnce()
  }
})

// Add animation styles
const style = document.createElement('style')
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(400px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }

  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(400px); opacity: 0; }
  }
`
document.head.appendChild(style)