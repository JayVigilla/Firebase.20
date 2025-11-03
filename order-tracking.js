import { renderBreadcrumb } from "./components.js"
import { 
  db, 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  getDoc, 
  Timestamp,
  auth,
  checkAuthState,
  onSnapshot
} from "./firebase-config.js"

// Render breadcrumb
const breadcrumbContainer = document.getElementById("breadcrumb-container")
if (breadcrumbContainer) {
  breadcrumbContainer.innerHTML = renderBreadcrumb([
    { label: "Home", link: "index.html" },
    { label: "Track Orders", link: null },
  ])
}

let currentUser = null
let refreshInterval = null
let riderMaps = {}
let mapUpdateIntervals = {}
let riderMarkers = {}
let unsubscribeSnapshot = null

// Initialize and check authentication
async function initializeAuth() {
  try {
    const firebaseUser = await checkAuthState()
    
    if (!firebaseUser) {
      const localUser = JSON.parse(localStorage.getItem("currentUser"))
      
      if (!localUser) {
        console.log("⚠️ No user found, showing empty state")
        showLoginPrompt()
        return null
      }
      
      console.warn("⚠️ User found in localStorage but not authenticated with Firebase")
      currentUser = localUser
      return localUser
    }
    
    currentUser = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName
    }
    
    localStorage.setItem("currentUser", JSON.stringify(currentUser))
    console.log("✅ User authenticated:", currentUser.email)
    
    return currentUser
  } catch (error) {
    console.error("❌ Auth initialization error:", error)
    return null
  }
}

function showLoginPrompt() {
  const ordersContainer = document.getElementById("orders-container")
  ordersContainer.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">🔒</div>
      <h2>Login Required</h2>
      <p>Please login to track your orders</p>
      <a href="login.html" class="action-btn primary" style="display: inline-flex; margin-top: 24px; text-decoration: none; max-width: 200px;">
        Go to Login
      </a>
    </div>
  `
}

// Setup real-time tracking with polling and snapshots
function setupRealtimeTracking() {
  loadOrders()
  
  // Setup real-time listener
  setupOrderSnapshot()
  
  if (refreshInterval) {
    clearInterval(refreshInterval)
  }
  
  // Backup polling every 15 seconds
  refreshInterval = setInterval(() => {
    loadOrdersQuietly()
  }, 15000)
  
  console.log("✓ Real-time tracking initialized (snapshot + 15s backup)")
}

// Setup Firestore snapshot listener
function setupOrderSnapshot() {
  if (!currentUser) return
  
  try {
    const ordersRef = collection(db, "orders")
    const q = query(ordersRef, where("userId", "==", currentUser.uid))
    
    unsubscribeSnapshot = onSnapshot(q, 
      (snapshot) => {
        console.log(`📡 Snapshot update: ${snapshot.size} orders`)
        
        const orders = []
        snapshot.forEach((doc) => {
          const data = doc.data()
          orders.push({ 
            id: doc.id, 
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
          })
        })
        
        orders.sort((a, b) => b.createdAt - a.createdAt)
        displayOrders(orders)
        
        // Load rider info for orders with riders
        orders.forEach(order => {
          if (order.riderId) {
            loadRiderInfo(order.id, order.riderId)
          }
        })
      },
      (error) => {
        console.error("❌ Snapshot listener error:", error)
        // Fallback to polling
        loadOrders()
      }
    )
  } catch (error) {
    console.error("❌ Error setting up snapshot:", error)
  }
}

// Load orders quietly (background refresh)
async function loadOrdersQuietly() {
  if (!currentUser) return
  
  try {
    const ordersRef = collection(db, "orders")
    const q = query(ordersRef, where("userId", "==", currentUser.uid))
    const querySnapshot = await getDocs(q)

    const orders = []
    querySnapshot.forEach((doc) => {
      const data = doc.data()
      orders.push({ 
        id: doc.id, 
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
      })
    })

    orders.sort((a, b) => b.createdAt - a.createdAt)
    displayOrders(orders)
    
    for (const order of orders) {
      if (order.riderId) {
        await updateRiderLocationQuietly(order.id, order.riderId)
      }
    }
  } catch (error) {
    console.error("Error refreshing orders:", error)
  }
}

// Update rider location quietly without re-rendering entire card
async function updateRiderLocationQuietly(orderId, riderId) {
  try {
    const riderDoc = await getDoc(doc(db, "riders", riderId))
    
    if (riderDoc.exists()) {
      const rider = riderDoc.data()
      
      if (rider.location && rider.location.latitude && rider.location.longitude) {
        const locationCoordsElement = document.getElementById(`location-coords-${orderId}`)
        if (locationCoordsElement) {
          const locationDisplay = `${rider.location.latitude.toFixed(5)}, ${rider.location.longitude.toFixed(5)}`
          locationCoordsElement.style.opacity = '0.5'
          setTimeout(() => {
            locationCoordsElement.textContent = locationDisplay
            locationCoordsElement.style.opacity = '1'
          }, 150)
        }
        
        const lastUpdate = rider.location.updatedAt?.toDate?.() || new Date()
        const timeElement = document.getElementById(`location-update-time-${orderId}`)
        if (timeElement) {
          timeElement.textContent = getTimeSince(lastUpdate)
        }
        
        if (riderMaps[orderId]) {
          updateMapLocation(orderId, rider.location.latitude, rider.location.longitude)
        }
      }
    }
  } catch (error) {
    console.error('Error updating rider location:', error)
  }
}

// Load user orders
async function loadOrders() {
  if (!currentUser) {
    console.error("No authenticated user found")
    showLoginPrompt()
    return
  }
  
  try {
    const ordersContainer = document.getElementById("orders-container")
    ordersContainer.innerHTML = `
      <div class="empty-state">
        <div class="spinner"></div>
        <p class="loading-text" style="margin-top: 20px;">Loading your orders...</p>
      </div>
    `

    let allOrders = []

    try {
      const ordersRef = collection(db, "orders")
      const q = query(ordersRef, where("userId", "==", currentUser.uid))
      const querySnapshot = await getDocs(q)

      querySnapshot.forEach((doc) => {
        const data = doc.data()
        allOrders.push({ 
          id: doc.id, 
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
        })
      })
      
      console.log(`✅ Loaded ${allOrders.length} orders from Firestore for user: ${currentUser.uid}`)
    } catch (firestoreError) {
      console.error("❌ Firestore error:", firestoreError)
      
      if (firestoreError.code === 'permission-denied') {
        console.error("Permission denied. Check Firestore rules.")
        showNotification('⚠️ Permission denied. Please login again.', 'warning')
      }
    }

    // Fallback to localStorage if Firestore fails
    if (allOrders.length === 0) {
      const localOrders = JSON.parse(localStorage.getItem("orders") || "[]")
      const userLocalOrders = localOrders.filter((order) => 
        order.userId === (currentUser.uid || currentUser.id || currentUser.email)
      )
      
      allOrders = userLocalOrders.map(order => ({
        ...order,
        createdAt: order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt)
      }))
      
      console.log(`📦 Loaded ${allOrders.length} orders from localStorage`)
    }

    const uniqueOrders = Array.from(new Map(allOrders.map((item) => [item.id, item])).values())
    uniqueOrders.sort((a, b) => b.createdAt - a.createdAt)

    displayOrders(uniqueOrders)
    
    for (const order of uniqueOrders) {
      if (order.riderId) {
        await loadRiderInfo(order.id, order.riderId)
      }
    }
  } catch (error) {
    console.error("❌ Error loading orders:", error)
    document.getElementById("orders-container").innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h2>Error loading orders</h2>
        <p>${error.message}</p>
        <button class="action-btn primary" onclick="location.reload()" style="margin-top: 15px;">
          🔄 Refresh Page
        </button>
      </div>
    `
  }
}

function displayOrders(orders) {
  const ordersContainer = document.getElementById("orders-container")

  if (orders.length === 0) {
    ordersContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📦</div>
        <h2>No orders yet</h2>
        <p>Start shopping to place your first order!</p>
        <a href="shop.html" class="action-btn primary" style="display: inline-flex; margin-top: 24px; text-decoration: none; max-width: 200px;">
          Go to Shop
        </a>
      </div>
    `
    return
  }

  ordersContainer.innerHTML = ""
  orders.forEach((order) => {
    ordersContainer.innerHTML += createOrderCard(order)
  })
  
  console.log(`✅ Displayed ${orders.length} orders`)
}

function createOrderCard(order) {
  const statusClass = order.status ? order.status.toLowerCase() : "pending"
  const statusText = getStatusLabel(order.status || "pending")
  const statusEmoji = getStatusEmoji(order.status || "pending")
  
  const orderDate = order.createdAt
  
  let pricingHTML = ''
  
  if (order.subtotal) {
    pricingHTML += `
      <div class="item-row" style="color: rgba(255, 255, 255, 0.6);">
        <span>Subtotal:</span>
        <span>₱${order.subtotal.toFixed(2)}</span>
      </div>
    `
  }
  
  if (order.discount && order.discount > 0) {
    const discountTiers = Math.floor(order.subtotal / 1000)
    pricingHTML += `
      <div class="item-row" style="color: #10b981; font-weight: 600;">
        <span>Discount (${discountTiers} × 20%):</span>
        <span>-₱${order.discount.toFixed(2)}</span>
      </div>
      <div class="item-row" style="color: rgba(255, 255, 255, 0.6);">
        <span>After Discount:</span>
        <span>₱${order.subtotalAfterDiscount.toFixed(2)}</span>
      </div>
    `
  }
  
  if (order.tax && order.tax > 0) {
    pricingHTML += `
      <div class="item-row" style="color: rgba(255, 255, 255, 0.6);">
        <span>Tax (12%):</span>
        <span>₱${order.tax.toFixed(2)}</span>
      </div>
    `
  }
  
  if (order.deliveryFee) {
    pricingHTML += `
      <div class="item-row" style="color: rgba(255, 255, 255, 0.6);">
        <span>Delivery Fee:</span>
        <span>₱${order.deliveryFee.toFixed(2)}</span>
      </div>
    `
  }

  const totalItems = (order.items || []).reduce((sum, item) => sum + item.quantity, 0)

  return `
    <div class="order-card" data-order-id="${order.id}" ${order.riderId ? `data-rider-id="${order.riderId}"` : ''}>
      <div class="order-top">
        <div class="order-id-section">
          <h2>Order #${order.id.substring(0, 8)}</h2>
          <div class="order-date">${orderDate.toLocaleDateString()} at ${orderDate.toLocaleTimeString()}</div>
        </div>
        <span class="status-pill ${statusClass}">${statusEmoji} ${statusText}</span>
      </div>
      
      <div class="items-section">
        <h3>🛒 Order Items (${totalItems} items)</h3>
        ${(order.items || [])
          .map(
            (item) => `
          <div class="item-row">
            <div class="item-name">${item.name || item.productName} <span style="opacity: 0.6;">(×${item.quantity})</span></div>
            <div class="item-price">₱${((item.price * item.quantity) || 0).toFixed(2)}</div>
          </div>
        `,
          )
          .join("")}
        
        ${pricingHTML}
      </div>
      
      <div class="total-section">
        <span>Total Amount:</span>
        <span>₱${(order.total || 0).toFixed(2)}</span>
      </div>
      
      ${order.discount && order.discount > 0 ? `
        <div class="discount-badge">
          🎉 You saved ₱${order.discount.toFixed(2)} on this order!
        </div>
      ` : ''}
      
      ${order.deliveryLat && order.deliveryLng ? `
        <div class="location-info">
          <p><strong>📍 Delivery Location:</strong> ${order.city || order.address || 'Location set'}</p>
          <p style="font-size: 12px; color: rgba(255, 255, 255, 0.5); margin-top: 4px;">
            Coordinates: ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)}
          </p>
        </div>
      ` : ''}
      
      ${order.riderId ? `
        <div class="rider-section">
          <h4>🛵 Delivery Rider</h4>
          <div id="rider-${order.id}">
            <div style="text-align: center; padding: 20px; color: rgba(255, 255, 255, 0.5);">
              <div class="spinner-small"></div>
              <p style="margin-top: 10px; font-size: 14px;">Loading rider info...</p>
            </div>
          </div>
        </div>
      ` : ''}
      
      <div class="timeline-section">
        <h3>📋 Order Progress</h3>
        ${createTimeline(order.status || "pending", order)}
      </div>
      
      ${getOrderActions(order)}
    </div>
  `
}

function getStatusLabel(status) {
  const labels = {
    'pending': 'Pending',
    'processing': 'Processing',
    'ready': 'Ready for Pickup',
    'assigned': 'Rider Assigned',
    'picked_up': 'Picked Up',
    'in_transit': 'Out for Delivery',
    'delivery': 'Delivered',
    'delivered': 'Delivered',
    'done': 'Completed',
    'completed': 'Completed',
    'cancelled': 'Cancelled'
  }
  return labels[status] || status.toUpperCase()
}

function getStatusEmoji(status) {
  const emojis = {
    'pending': '⏳',
    'processing': '🔄',
    'ready': '✅',
    'assigned': '🛵',
    'picked_up': '📦',
    'in_transit': '🚚',
    'delivery': '🎉',
    'delivered': '✅',
    'done': '🎉',
    'completed': '🎉',
    'cancelled': '❌'
  }
  return emojis[status] || '📦'
}

function getOrderActions(order) {
  const status = order.status || 'pending'
  
  if (status === 'in_transit' || status === 'picked_up') {
    return `
      <div class="action-buttons">
        <button class="action-btn primary" onclick="trackLiveLocation('${order.id}')" style="width: 100%;">
          🗺️ Track Live Location
        </button>
      </div>
    `
  }
  
  if (status === 'delivery' || status === 'delivered' || status === 'done' || status === 'completed') {
    return `
      <div class="action-buttons">
        <button class="action-btn secondary" onclick="downloadReceipt('${order.id}')" style="width: 100%;">
          📄 Download Receipt
        </button>
      </div>
    `
  }
  
  return ''
}

function createTimeline(status, order) {
  const stages = [
    { key: "pending", label: "Order Placed", desc: "Your order has been received", time: order.createdAt, icon: "📝" },
    { key: "processing", label: "Processing", desc: "We're preparing your order", time: order.updatedAt, icon: "🔄" },
    { key: "ready", label: "Ready for Pickup", desc: "Order is ready", time: null, icon: "✅" },
    { key: "assigned", label: "Rider Assigned", desc: "Delivery rider assigned", time: order.assignedAt, icon: "🛵" },
    { key: "picked_up", label: "Picked Up", desc: "Rider has picked up your order", time: order.pickedUpAt || order.acceptedAt, icon: "📦" },
    { key: "in_transit", label: "Out for Delivery", desc: "Your order is on the way", time: order.inTransitAt, icon: "🚚" },
    { key: "delivered", label: "Delivered", desc: "Order completed successfully", time: order.deliveredAt, icon: "🎉" }
  ]

  const normalizedStatus = status.toLowerCase()
  
  let statusKey = normalizedStatus
  if (normalizedStatus === 'delivery' || normalizedStatus === 'done' || normalizedStatus === 'completed') {
    statusKey = 'delivered'
  }

  const statusIndex = stages.findIndex((s) => s.key === statusKey)

  return stages
    .map((stage, index) => {
      let itemClass = ""
      if (index < statusIndex) itemClass = "completed"
      else if (index === statusIndex) itemClass = "active"

      let timeText = ''
      if (stage.time) {
        const timeDate = stage.time instanceof Date ? stage.time : (stage.time?.toDate?.() || new Date(stage.time))
        timeText = timeDate.toLocaleString()
      } else if (itemClass === 'active') {
        timeText = 'In Progress'
      } else if (itemClass === '') {
        timeText = 'Pending'
      }

      return `
      <div class="timeline-item ${itemClass}">
        <div class="timeline-icon">${stage.icon}</div>
        <div class="timeline-content">
          <h4>${stage.label}</h4>
          <p>${stage.desc}</p>
          ${timeText ? `<small class="timeline-time">${timeText}</small>` : ''}
        </div>
      </div>
    `
    })
    .join("")
}

async function loadRiderInfo(orderId, riderId) {
  try {
    const riderDoc = await getDoc(doc(db, "riders", riderId))
    const riderElement = document.getElementById(`rider-${orderId}`)
    
    if (riderDoc.exists() && riderElement) {
      const rider = riderDoc.data()
      
      let hasLocation = rider.location && rider.location.latitude && rider.location.longitude
      
      let locationInfo = ''
      if (hasLocation) {
        const lastUpdate = rider.location.updatedAt?.toDate?.() || new Date()
        const timeSince = getTimeSince(lastUpdate)
        const locationDisplay = `${rider.location.latitude.toFixed(5)}, ${rider.location.longitude.toFixed(5)}`
        
        locationInfo = `
          <div class="live-badge">
            <div class="pulse-dot"></div>
            <div style="flex: 1;">
              <div style="font-size: 14px;">📍 <span id="location-coords-${orderId}">${locationDisplay}</span></div>
              <div style="font-size: 12px; opacity: 0.8;">Updated <span id="location-update-time-${orderId}">${timeSince}</span></div>
            </div>
          </div>
          <button class="map-btn" onclick="showRiderMap('${orderId}', ${rider.location.latitude}, ${rider.location.longitude}, '${rider.name.replace(/'/g, "\\'")}')">
            <span style="font-size: 20px;">🗺️</span>
            <span>View Live Location on Map</span>
          </button>
        `
      } else {
        locationInfo = `
          <div class="warning-box">
            ⚠️ Rider location not available yet
          </div>
        `
      }
      
      riderElement.innerHTML = `
        <div class="rider-details">
          <p><strong>👤 Name:</strong> ${rider.name}</p>
          <p><strong>📱 Phone:</strong> <a href="tel:${rider.phone}">${rider.phone}</a></p>
          <p><strong>🛵 Vehicle:</strong> ${rider.vehicle}</p>
        </div>
        ${locationInfo}
        <div id="map-${orderId}" class="map-container"></div>
      `
    } else if (riderElement) {
      riderElement.innerHTML = '<p style="color: rgba(255, 255, 255, 0.5); text-align: center; padding: 20px;">Rider information unavailable</p>'
    }
  } catch (error) {
    console.error('❌ Error loading rider info:', error)
    const riderElement = document.getElementById(`rider-${orderId}`)
    if (riderElement) {
      riderElement.innerHTML = '<p style="color: #ef4444; text-align: center; padding: 20px;">⚠️ Unable to load rider information</p>'
    }
  }
}

function getTimeSince(date) {
  const seconds = Math.floor((new Date() - date) / 1000)
  
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 120) return '1 minute ago'
  if (seconds < 3600) return Math.floor(seconds / 60) + ' minutes ago'
  if (seconds < 7200) return '1 hour ago'
  if (seconds < 86400) return Math.floor(seconds / 3600) + ' hours ago'
  return date.toLocaleDateString()
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div')
  notification.className = `notification ${type}`
  notification.textContent = message
  document.body.appendChild(notification)
  setTimeout(() => notification.remove(), 4000)
}

// Map functions
window.showRiderMap = function(orderId, lat, lng, riderName) {
  const mapContainer = document.getElementById(`map-${orderId}`)
  
  if (!mapContainer) {
    console.error('Map container not found')
    return
  }
  
  if (typeof L === 'undefined') {
    console.error('Leaflet library not loaded')
    alert('Map library not loaded. Please refresh the page.')
    return
  }
  
  if (!mapContainer.classList.contains('active')) {
    mapContainer.classList.add('active')
    
    if (!riderMaps[orderId]) {
      initializeMap(orderId, lat, lng, riderName)
    } else {
      updateMapLocation(orderId, lat, lng)
    }
    
    const orderCard = document.querySelector(`[data-order-id="${orderId}"]`)
    if (orderCard) {
      startRealtimeTracking(orderId, orderCard)
    }
  } else {
    mapContainer.classList.remove('active')
    stopRealtimeTracking(orderId)
  }
}

function initializeMap(orderId, lat, lng, riderName) {
  setTimeout(() => {
    const mapContainer = document.getElementById(`map-${orderId}`)
    if (!mapContainer || !mapContainer.classList.contains('active')) return
    
    try {
      const map = L.map(`map-${orderId}`).setView([lat, lng], 16)
      
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 19
      }).addTo(map)
      
      const riderIcon = L.divIcon({
        html: `
          <div style="position: relative;">
            <div style="
              width: 40px;
              height: 40px;
              background: linear-gradient(135deg, #3b82f6, #8b5cf6);
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              box-shadow: 0 4px 12px rgba(0,0,0,0.3);
              border: 3px solid white;
            ">
              <span style="font-size: 20px;">🛵</span>
            </div>
            <div style="
              position: absolute;
              top: -5px;
              right: -5px;
              width: 14px;
              height: 14px;
              background: #10b981;
              border-radius: 50%;
              border: 2px solid white;
              animation: pulse-indicator 2s infinite;
            "></div>
          </div>
        `,
        className: 'rider-marker',
        iconSize: [40, 40],
        iconAnchor: [20, 40]
      })
      
      const marker = L.marker([lat, lng], { icon: riderIcon })
        .addTo(map)
        .bindPopup(`
          <div style="text-align: center; padding: 8px;">
            <strong style="font-size: 14px;">🛵 ${riderName}</strong><br>
            <span style="font-size: 12px; color: #10b981;">● Live Location</span>
          </div>
        `)
      
      riderMaps[orderId] = { map, marker }
      riderMarkers[orderId] = marker
      
      setTimeout(() => {
        map.invalidateSize()
        console.log(`✓ Map initialized for order ${orderId}`)
      }, 300)
      
    } catch (error) {
      console.error('Error initializing map:', error)
      mapContainer.innerHTML = `<p style="padding: 20px; text-align: center; color: #ef4444;">Failed to load map</p>`
    }
  }, 500)
}

function updateMapLocation(orderId, lat, lng) {
  if (!riderMaps[orderId] || !riderMarkers[orderId]) return
  
  try {
    const { map, marker } = riderMaps[orderId]
    const newLatLng = L.latLng(lat, lng)
    
    const currentLatLng = marker.getLatLng()
    animateMarker(marker, currentLatLng, newLatLng, 1000)
    
    map.panTo(newLatLng, { animate: true, duration: 1 })
    
    console.log(`📍 Map updated for order ${orderId}`)
  } catch (error) {
    console.error('Error updating map:', error)
  }
}

function animateMarker(marker, startLatLng, endLatLng, duration) {
  const startTime = Date.now()
  
  function update() {
    const elapsed = Date.now() - startTime
    const progress = Math.min(elapsed / duration, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    
    const lat = startLatLng.lat + (endLatLng.lat - startLatLng.lat) * eased
    const lng = startLatLng.lng + (endLatLng.lng - startLatLng.lng) * eased
    
    marker.setLatLng([lat, lng])
    
    if (progress < 1) {
      requestAnimationFrame(update)
    }
  }
  
  update()
}

function startRealtimeTracking(orderId, orderElement) {
  if (!orderElement) return
  
  if (mapUpdateIntervals[orderId]) {
    clearInterval(mapUpdateIntervals[orderId])
  }
  
  mapUpdateIntervals[orderId] = setInterval(async () => {
    try {
      const riderId = orderElement.getAttribute('data-rider-id')
      if (!riderId) return
      
      const riderDoc = await getDoc(doc(db, "riders", riderId))
      if (riderDoc.exists()) {
        const rider = riderDoc.data()
        if (rider.location && rider.location.latitude && rider.location.longitude) {
          updateMapLocation(orderId, rider.location.latitude, rider.location.longitude)
          
          const lastUpdate = rider.location.updatedAt?.toDate?.() || new Date()
          const timeElement = document.getElementById(`location-update-time-${orderId}`)
          if (timeElement) {
            timeElement.textContent = getTimeSince(lastUpdate)
          }
          
          const locationDisplay = `${rider.location.latitude.toFixed(5)}, ${rider.location.longitude.toFixed(5)}`
          const locationCoordsElement = document.getElementById(`location-coords-${orderId}`)
          if (locationCoordsElement) {
            locationCoordsElement.style.opacity = '0.5'
            setTimeout(() => {
              locationCoordsElement.textContent = locationDisplay
              locationCoordsElement.style.opacity = '1'
            }, 150)
          }
        }
      }
    } catch (error) {
      console.error('Error updating rider location:', error)
    }
  }, 10000)
  
  console.log(`🔄 Started real-time tracking for order ${orderId}`)
}

function stopRealtimeTracking(orderId) {
  if (mapUpdateIntervals[orderId]) {
    clearInterval(mapUpdateIntervals[orderId])
    delete mapUpdateIntervals[orderId]
    console.log(`⏹️ Stopped real-time tracking for order ${orderId}`)
  }
}

window.trackLiveLocation = function(orderId) {
  const trackingUrl = `rider-tracking.html?orderId=${orderId}`
  const trackingWindow = window.open(trackingUrl, 'tracking', 'width=1200,height=800,scrollbars=yes')
  
  if (!trackingWindow) {
    alert('Please disable your popup blocker to view live tracking')
  } else {
    trackingWindow.focus()
  }
}

window.downloadReceipt = async function(orderId) {
  try {
    let order = null
    
    try {
      const orderDoc = await getDoc(doc(db, "orders", orderId))
      if (orderDoc.exists()) {
        order = { id: orderDoc.id, ...orderDoc.data() }
      }
    } catch (error) {
      console.error('Firestore error, using localStorage:', error)
    }
    
    if (!order) {
      const localOrders = JSON.parse(localStorage.getItem("orders") || "[]")
      order = localOrders.find(o => o.id === orderId)
    }
    
    if (!order) {
      alert('Order not found!')
      return
    }
    
    const orderDate = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt)
    
    let pricingRows = `
      <tr><td>Subtotal</td><td></td><td>₱${order.subtotal.toFixed(2)}</td></tr>
    `
    
    if (order.discount && order.discount > 0) {
      const discountTiers = Math.floor(order.subtotal / 1000)
      pricingRows += `
        <tr style="color: #4caf50; font-weight: 600;">
          <td>Discount (${discountTiers} × 20%)</td>
          <td></td>
          <td>-₱${order.discount.toFixed(2)}</td>
        </tr>
        <tr>
          <td>After Discount</td>
          <td></td>
          <td>₱${order.subtotalAfterDiscount.toFixed(2)}</td>
        </tr>
      `
    }
    
    if (order.tax && order.tax > 0) {
      pricingRows += `
        <tr><td>Tax (12%)</td><td></td><td>₱${order.tax.toFixed(2)}</td></tr>
      `
    }
    
    pricingRows += `
      <tr><td>Delivery Fee</td><td></td><td>₱${order.deliveryFee.toFixed(2)}</td></tr>
    `
    
    const receiptHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - Order #${order.id.substring(0, 8)}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Courier New', monospace; padding: 40px; background: #f5f5f5; }
          .receipt { max-width: 600px; margin: 0 auto; background: white; padding: 40px; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
          .header { text-align: center; border-bottom: 2px dashed #333; padding-bottom: 20px; margin-bottom: 20px; }
          .header h1 { font-size: 28px; margin-bottom: 5px; }
          .info { margin: 20px 0; }
          .info p { margin: 5px 0; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { padding: 10px; text-align: left; border-bottom: 1px dotted #ccc; }
          th { background: #f5f5f5; }
          .total-row { border-top: 2px solid #333; font-size: 18px; font-weight: bold; }
          .savings { margin-top: 15px; padding: 15px; background: #d4edda; border-radius: 8px; text-align: center; color: #155724; font-weight: bold; }
          .footer { margin-top: 30px; text-align: center; color: #666; font-size: 12px; border-top: 2px dashed #333; padding-top: 20px; }
          @media print {
            body { padding: 0; background: white; }
            .receipt { box-shadow: none; }
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">
            <h1>🏪 Gadget Shop</h1>
            <p>Thank you for your order!</p>
          </div>
          
          <div class="info">
            <p><strong>Order ID:</strong> #${order.id.substring(0, 8)}</p>
            <p><strong>Date:</strong> ${orderDate.toLocaleDateString()} ${orderDate.toLocaleTimeString()}</p>
            <p><strong>Customer:</strong> ${order.fullName || 'N/A'}</p>
            <p><strong>Status:</strong> ${getStatusLabel(order.status)}</p>
          </div>
          
          <table>
            <thead>
              <tr><th>Item</th><th>Qty</th><th>Price</th></tr>
            </thead>
            <tbody>
              ${(order.items || []).map(item => `
                <tr>
                  <td>${item.name || item.productName}</td>
                  <td>${item.quantity}</td>
                  <td>₱${(item.price * item.quantity).toFixed(2)}</td>
                </tr>
              `).join('')}
              <tr style="height: 10px;"><td colspan="3"></td></tr>
              ${pricingRows}
              <tr class="total-row">
                <td colspan="2">Total</td>
                <td>₱${(order.total || 0).toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
          
          ${order.discount && order.discount > 0 ? `
            <div class="savings">
              🎉 You saved ₱${order.discount.toFixed(2)} on this order!
            </div>
          ` : ''}
          
          <div class="footer">
            <p>For inquiries, please contact our customer service</p>
            <p>Thank you for shopping with us!</p>
          </div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          }
        </script>
      </body>
      </html>
    `
    
    const printWindow = window.open('', '_blank', 'width=800,height=600')
    printWindow.document.write(receiptHTML)
    printWindow.document.close()
    
  } catch (error) {
    console.error('Error generating receipt:', error)
    alert('Failed to generate receipt. Please try again.')
  }
}

// Initialize
initializeAuth().then(user => {
  if (user) {
    setupRealtimeTracking()
  }
})

// Cleanup
window.addEventListener('beforeunload', () => {
  if (refreshInterval) clearInterval(refreshInterval)
  if (unsubscribeSnapshot) unsubscribeSnapshot()
  Object.keys(mapUpdateIntervals).forEach(orderId => stopRealtimeTracking(orderId))
})

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && currentUser) {
    loadOrdersQuietly()
  }
})

console.log("✅ Order tracking system loaded - Real-time snapshot + 15s backup")