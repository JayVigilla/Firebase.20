// Shared Components - Header, Footer, Breadcrumb

export function renderHeader() {
  const user = JSON.parse(localStorage.getItem("currentUser"))
  const cartCount = JSON.parse(localStorage.getItem("cart") || "[]").length

  return `
  
      <div class="header-main">
        <a href="index.html" class="logo">
          <span>💻</span>Gadget
        </a>
        <div class="header-actions">
          <div class="cart-icon" onclick="window.location.href='cart.html'" title="Shopping Cart">
            <span>🛒</span>
            ${cartCount > 0 ? `<span class="cart-badge">${cartCount}</span>` : ""}
          </div>
          <div class="profile-dropdown">
            <div class="profile-icon" onclick="toggleProfileDropdown()" title="User Profile">
              <span>👤</span>
            </div>
            <div class="dropdown-menu" id="profile-dropdown">
              ${
                user
                  ? `
                <a href="profile.html">
                  <span>👤</span> My Profile
                </a>
                <a href="order-tracking.html">
                  <span>📦</span> Track Orders
                </a>
                <button onclick="handleLogout()">
                  <span>🚪</span> Logout
                </button>
              `
                  : `
                <a href="login.html">
                  <span>🔐</span> Login
                </a>
                <a href="register.html">
                  <span>📝</span> Register
                </a>
              `
              }
            </div>
          </div>
        </div>
      </div>
    </header>
    
    <!-- Sidebar Navigation -->
    <nav class="sidebar-nav" id="sidebar-nav" aria-label="Main navigation">
      <div class="sidebar-header">
        <h3>Menu</h3>
        <button class="sidebar-toggle" onclick="toggleSidebar()" aria-label="Close menu">✕</button>
      </div>
      <ul class="sidebar-menu">
        <li>
          <a href="index.html" class="sidebar-link">
            <span class="sidebar-icon">🏠</span>
            <span class="sidebar-text">Home</span>
          </a>
        </li>
        <li>
          <a href="shop.html" class="sidebar-link">
            <span class="sidebar-icon">🛍️</span>
            <span class="sidebar-text">Shop</span>
          </a>
        </li>
        <li>
          <a href="contact.html" class="sidebar-link">
            <span class="sidebar-icon">📞</span>
            <span class="sidebar-text">Contact</span>
          </a>
        </li>
        ${user ? `
        <li>
          <a href="profile.html" class="sidebar-link">
            <span class="sidebar-icon">👤</span>
            <span class="sidebar-text">Profile</span>
          </a>
        </li>
        <li>
          <a href="order-tracking.html" class="sidebar-link">
            <span class="sidebar-icon">📦</span>
            <span class="sidebar-text">Orders</span>
          </a>
        </li>
        ` : ''}
      </ul>
      
      <div class="sidebar-footer">
        ${user ? `
          <div class="sidebar-user">
            <span>👤 ${user.name || user.email}</span>
          </div>
        ` : `
          <a href="login.html" class="sidebar-login-btn">
            <span>🔐</span> Login / Register
          </a>
        `}
      </div>
    </nav>
    
    <!-- Sidebar Toggle Button (Mobile) -->
    <button class="mobile-menu-btn" onclick="toggleSidebar()" aria-label="Open menu">
      ☰
    </button>
    
    <!-- Sidebar Overlay -->
    <div class="sidebar-overlay" id="sidebar-overlay" onclick="toggleSidebar()"></div>
  `
}

export function renderBreadcrumb(items) {
  if (!items || items.length === 0) return ""

  return `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <ul class="breadcrumb-list">
        ${items
          .map(
            (item, index) => `
          <li ${index === items.length - 1 ? 'aria-current="page"' : ""}>
            ${
              item.link && index !== items.length - 1
                ? `<a href="${item.link}">${item.label}</a>`
                : `<span>${item.label}</span>`
            }
          </li>
        `
          )
          .join("")}
      </ul>
    </nav>
  `
}

export function renderFooter() {
  const currentYear = new Date().getFullYear()

  return `
    <footer class="footer">
      <div class="footer-content">
        <div class="footer-section">
          <h3>💻 About Gadget</h3>
          <p>Your trusted source for the latest gadgets and electronics. Quality products, great prices, and excellent customer service.</p>
          <div class="social-links">
            <a href="#" aria-label="Facebook" title="Facebook">📘</a>
            <a href="#" aria-label="Instagram" title="Instagram">📷</a>
            <a href="#" aria-label="Twitter" title="Twitter">🐦</a>
            <a href="#" aria-label="YouTube" title="YouTube">🎥</a>
          </div>
        </div>
        <div class="footer-section">
          <h3>🔗 Quick Links</h3>
          <ul>
            <li><a href="index.html">Home</a></li>
            <li><a href="shop.html">Shop All Products</a></li>
            <li><a href="shop.html?category=laptops">Laptops</a></li>
            <li><a href="shop.html?category=phones">Phones</a></li>
            <li><a href="contact.html">Contact Us</a></li>
          </ul>
        </div>
        <div class="footer-section">
          <h3>ℹ️ Customer Service</h3>
          <ul>
            <li><a href="#">Shipping Information</a></li>
            <li><a href="#">Returns & Exchanges</a></li>
            <li><a href="#">Warranty Policy</a></li>
            <li><a href="#">FAQ</a></li>
            <li><a href="#">Terms & Conditions</a></li>
          </ul>
        </div>
        <div class="footer-section">
          <h3>📧 Contact Us</h3>
          <p><strong>Email:</strong><br>cristeljadepescador289@gmail.com</p>
          <p><strong>Phone:</strong><br>+63 123 456 7890</p>
          <p><strong>Hours:</strong><br>Mon-Fri: 9AM - 6PM<br>Sat-Sun: 10AM - 4PM</p>
        </div>
      </div>
      <div class="footer-bottom">
        <p>&copy; ${currentYear} Gadget Shop. All rights reserved.</p>
      </div>
    </footer>
  `
}

// Initialize components on page load
document.addEventListener("DOMContentLoaded", () => {
  const headerContainer = document.getElementById("header-container")
  const footerContainer = document.getElementById("footer-container")

  if (headerContainer) {
    headerContainer.innerHTML = renderHeader()
    initializeSearchFeatures()
  }

  if (footerContainer) {
    footerContainer.innerHTML = renderFooter()
  }
})

// Initialize search features
function initializeSearchFeatures() {
  const searchInput = document.getElementById("search-input")
  
  if (searchInput) {
    // Enable search on Enter key
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        performSearch()
      }
    })

    // Clear search on Escape key
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        searchInput.value = ""
        searchInput.blur()
      }
    })
  }
}

// Global functions
window.toggleSidebar = () => {
  const sidebar = document.getElementById("sidebar-nav")
  const overlay = document.getElementById("sidebar-overlay")
  
  if (sidebar && overlay) {
    sidebar.classList.toggle("active")
    overlay.classList.toggle("active")
    document.body.classList.toggle("sidebar-open")
  }
}

window.toggleProfileDropdown = () => {
  const dropdown = document.getElementById("profile-dropdown")
  if (dropdown) {
    dropdown.classList.toggle("active")
  }
}

window.handleLogout = async () => {
  if (!confirm("Are you sure you want to logout?")) {
    return
  }

  try {
    const { signOut, auth } = await import("./firebase-config.js")
    await signOut(auth)
    localStorage.removeItem("currentUser")
    localStorage.removeItem("cart")
    
    // Show success message
    showNotification("Logged out successfully!", "success")
    
    setTimeout(() => {
      window.location.href = "index.html"
    }, 1000)
  } catch (error) {
    console.error("Logout error:", error)
    showNotification("Error logging out. Please try again.", "error")
  }
}

window.performSearch = () => {
  const searchInput = document.getElementById("search-input")
  const searchTerm = searchInput?.value.trim()
  
  if (searchTerm && searchTerm.length >= 2) {
    window.location.href = `shop.html?search=${encodeURIComponent(searchTerm)}`
  } else if (searchTerm.length > 0) {
    showNotification("Please enter at least 2 characters to search", "warning")
  } else {
    showNotification("Please enter a search term", "warning")
    searchInput?.focus()
  }
}

// Notification function
function showNotification(message, type = "info") {
  // Remove existing notification if any
  const existing = document.querySelector(".notification-toast")
  if (existing) {
    existing.remove()
  }

  const notification = document.createElement("div")
  notification.className = `notification-toast notification-${type}`
  notification.textContent = message
  
  document.body.appendChild(notification)
  
  // Trigger animation
  setTimeout(() => notification.classList.add("show"), 10)
  
  // Auto remove after 3 seconds
  setTimeout(() => {
    notification.classList.remove("show")
    setTimeout(() => notification.remove(), 300)
  }, 3000)
}

// Close dropdown when clicking outside
document.addEventListener("click", (e) => {
  const dropdown = document.getElementById("profile-dropdown")
  const profileIcon = document.querySelector(".profile-icon")

  if (dropdown && profileIcon && 
      !profileIcon.contains(e.target) && 
      !dropdown.contains(e.target)) {
    dropdown.classList.remove("active")
  }
})

// Handle navigation active state
document.addEventListener("DOMContentLoaded", () => {
  const currentPage = window.location.pathname.split("/").pop() || "index.html"
  const sidebarLinks = document.querySelectorAll(".sidebar-link")
  
  sidebarLinks.forEach((link) => {
    if (link.getAttribute("href") === currentPage) {
      link.classList.add("active")
    }
  })
})

// Close sidebar when clicking on a link
document.addEventListener("click", (e) => {
  if (e.target.closest(".sidebar-link")) {
    const sidebar = document.getElementById("sidebar-nav")
    const overlay = document.getElementById("sidebar-overlay")
    
    if (sidebar && overlay) {
      sidebar.classList.remove("active")
      overlay.classList.remove("active")
      document.body.classList.remove("sidebar-open")
    }
  }
})

// Add smooth scroll behavior for anchor links
document.addEventListener("click", (e) => {
  if (e.target.matches('a[href^="#"]')) {
    e.preventDefault()
    const targetId = e.target.getAttribute("href").slice(1)
    const targetElement = document.getElementById(targetId)
    
    if (targetElement) {
      targetElement.scrollIntoView({
        behavior: "smooth",
        block: "start"
      })
    }
  }
})

// Export for use in other modules
export { showNotification }