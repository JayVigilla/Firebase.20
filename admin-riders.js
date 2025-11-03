import { db, collection, getDocs, addDoc, doc, updateDoc, onSnapshot, Timestamp, query, where, getDoc } from "./firebase-config.js"

// Check admin authentication
const adminUser = JSON.parse(localStorage.getItem("adminUser"))
if (!adminUser) {
  window.location.href = "admin-login.html"
}

// Profile Picture Upload with PERMANENT localStorage persistence
document.getElementById('admin-avatar-input').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file && file.size <= 2 * 1024 * 1024) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('admin-profile-pic').src = e.target.result;
            document.getElementById('admin-profile-pic').style.display = 'block';
            document.getElementById('admin-profile-placeholder').style.display = 'none';
            localStorage.setItem('adminProfilePicture', e.target.result);
        };
        reader.readAsDataURL(file);
    }
});

// Load saved profile picture on page load
window.addEventListener('DOMContentLoaded', function() {
    const savedPicture = localStorage.getItem('adminProfilePicture');
    
    if (savedPicture) {
        const img = document.getElementById('admin-profile-pic');
        const placeholder = document.getElementById('admin-profile-placeholder');
        img.src = savedPicture;
        img.style.display = 'block';
        placeholder.style.display = 'none';
    }

    const adminUser = JSON.parse(localStorage.getItem('adminUser') || '{}');
    if (adminUser.email) {
        const name = adminUser.email.split('@')[0];
        document.getElementById('admin-name').textContent = name.charAt(0).toUpperCase() + name.slice(1);
    }
});

// Logout button
document.getElementById('logout-btn').addEventListener('click', function() {
    if (confirm('Are you sure you want to logout?')) {
        localStorage.removeItem('adminUser');
        window.location.href = 'admin-login.html';
    }
});

let riderListeners = []

// Setup real-time rider updates
function setupRealtimeRiders() {
  riderListeners.forEach(unsubscribe => unsubscribe())
  riderListeners = []

  const unsubscribe = onSnapshot(collection(db, "riders"), 
    (snapshot) => {
      const riders = []
      snapshot.forEach((doc) => {
        riders.push({ id: doc.id, ...doc.data() })
      })
      
      riders.sort((a, b) => {
        if (a.status === 'online' && b.status !== 'online') return -1
        if (a.status !== 'online' && b.status === 'online') return 1
        return (a.name || '').localeCompare(b.name || '')
      })
      
      displayRiders(riders)
      console.log(`Real-time riders update: ${riders.length} riders`)
    },
    (error) => {
      console.error("Error with real-time riders:", error)
      loadRiders()
    }
  )
  
  riderListeners.push(unsubscribe)
}

// Load all riders (fallback)
async function loadRiders() {
  try {
    const ridersSnapshot = await getDocs(collection(db, "riders"))
    const riders = []

    ridersSnapshot.forEach((doc) => {
      riders.push({ id: doc.id, ...doc.data() })
    })
    
    displayRiders(riders)
  } catch (error) {
    console.error("Error loading riders:", error)
    showError("Failed to load riders. Please refresh the page.")
  }
}

function displayRiders(riders) {
  const ridersGrid = document.getElementById("riders-grid")

  if (riders.length === 0) {
    ridersGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1; text-align: center; padding: 40px;">
        <h3>No riders found</h3>
        <p>Add your first delivery rider!</p>
        <button class="btn btn-primary" id="add-rider-from-empty" style="margin-top: 15px;">
          Add Rider
        </button>
      </div>
    `
    
    // Add event listener for the button
    const addBtn = document.getElementById('add-rider-from-empty');
    if (addBtn) {
      addBtn.addEventListener('click', openAddRiderModal);
    }
    return
  }

  ridersGrid.innerHTML = riders.map(rider => createRiderCard(rider)).join('')
  
  // Add event listeners to all rider action buttons
  attachRiderEventListeners()
}

function createRiderCard(rider) {
  const statusIcon = rider.status === "online" || rider.isOnline ? "🟢" : "🔴"
  const statusText = rider.status === "online" || rider.isOnline ? "Online" : "Offline"
  const statusClass = rider.status === "online" || rider.isOnline ? "online" : "offline"
  
  let lastActiveText = ''
  if (rider.lastActive) {
    const lastActive = rider.lastActive.toDate ? rider.lastActive.toDate() : new Date(rider.lastActive)
    const now = new Date()
    const diffMinutes = Math.floor((now - lastActive) / (1000 * 60))
    
    if (diffMinutes < 1) {
      lastActiveText = 'Active now'
    } else if (diffMinutes < 60) {
      lastActiveText = `Active ${diffMinutes}m ago`
    } else if (diffMinutes < 1440) {
      lastActiveText = `Active ${Math.floor(diffMinutes / 60)}h ago`
    } else {
      lastActiveText = lastActive.toLocaleDateString()
    }
  }

  return `
    <div class="rider-card status-${statusClass}">
      <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 16px;">
        <div>
          <h3 style="margin: 0 0 8px 0;">${rider.name}</h3>
          ${lastActiveText ? `<p style="font-size: 12px; color: #666; margin: 0;">${lastActiveText}</p>` : ''}
        </div>
        <span style="font-size: 32px;" title="${statusText}">${statusIcon}</span>
      </div>
      
      <div style="margin-bottom: 16px;">
        <p style="margin: 6px 0;"><strong>📱 Phone:</strong> ${rider.phone}</p>
        <p style="margin: 6px 0;"><strong>🏍️ Vehicle:</strong> ${rider.vehicle}</p>
        <p style="margin: 6px 0;"><strong>Status:</strong> 
          <span class="status-badge ${statusClass}">${statusText}</span>
        </p>
      </div>
      
      ${rider.location ? `
        <div style="margin: 12px 0; padding: 12px; background: #e8f5e9; border-radius: 8px; font-size: 13px;">
          <strong>📍 Location:</strong><br>
          Last updated: ${new Date(rider.location.updatedAt.toDate()).toLocaleString()}
        </div>
      ` : ''}
      
      <div style="display: flex; gap: 8px; margin-top: 16px;">
        <button 
          class="btn-toggle-status btn-${statusClass === 'online' ? 'secondary' : 'primary'}" 
          style="flex: 1; font-size: 14px;" 
          data-rider-id="${rider.id}"
          data-current-status="${rider.status || (rider.isOnline ? 'online' : 'offline')}"
        >
          ${statusClass === 'online' ? '🔴 Set Offline' : '🟢 Set Online'}
        </button>
        <button 
          class="btn-view-rider btn-edit" 
          style="padding: 8px 16px;" 
          data-rider-id="${rider.id}"
          title="View Details"
        >
          👁️
        </button>
      </div>
    </div>
  `
}

function attachRiderEventListeners() {
  // Toggle status buttons
  document.querySelectorAll('.btn-toggle-status').forEach(btn => {
    btn.addEventListener('click', function() {
      const riderId = this.getAttribute('data-rider-id');
      const currentStatus = this.getAttribute('data-current-status');
      toggleRiderStatus(riderId, currentStatus);
    });
  });
  
  // View details buttons
  document.querySelectorAll('.btn-view-rider').forEach(btn => {
    btn.addEventListener('click', function() {
      const riderId = this.getAttribute('data-rider-id');
      viewRiderDetails(riderId);
    });
  });
}

// Open add rider modal
function openAddRiderModal() {
  document.getElementById("add-rider-form").reset()
  document.getElementById("rider-add-modal").classList.add("active")
}

function closeAddRiderModal() {
  document.getElementById("rider-add-modal").classList.remove("active")
}

// Modal open/close buttons
document.getElementById('open-add-rider-modal').addEventListener('click', openAddRiderModal);
document.getElementById('close-add-rider-modal').addEventListener('click', closeAddRiderModal);

// Add new rider
document.getElementById("add-rider-form").addEventListener("submit", async (e) => {
  e.preventDefault()

  const riderData = {
    name: document.getElementById("rider-name").value.trim(),
    phone: document.getElementById("rider-phone").value.trim(),
    vehicle: document.getElementById("rider-vehicle").value,
    status: "offline",
    isOnline: false,
    createdAt: new Date().toISOString(),
    lastActive: Timestamp.now()
  }

  const submitBtn = e.target.querySelector('button[type="submit"]')
  submitBtn.disabled = true
  submitBtn.textContent = 'Adding...'

  try {
    const docRef = await addDoc(collection(db, "riders"), riderData)
    
    showNotification(`Rider ${riderData.name} added successfully! ID: ${docRef.id.substring(0, 8)}`, 'success')
    closeAddRiderModal()
  } catch (error) {
    console.error("Error adding rider:", error)
    showNotification('Failed to add rider. Please try again.', 'error')
    submitBtn.disabled = false
    submitBtn.textContent = '✓ Add Rider'
  }
})

// Toggle rider status
async function toggleRiderStatus(riderId, currentStatus) {
  const newStatus = currentStatus === "online" ? "offline" : "online"
  const isOnline = newStatus === "online"

  try {
    await updateDoc(doc(db, "riders", riderId), {
      status: newStatus,
      isOnline: isOnline,
      lastActive: Timestamp.now(),
      updatedAt: new Date().toISOString()
    })

    showNotification(`Rider status updated to ${newStatus}`, 'success')
  } catch (error) {
    console.error("Error updating rider status:", error)
    showNotification('Failed to update rider status', 'error')
  }
}

// View rider details
async function viewRiderDetails(riderId) {
  try {
    const riderDoc = await getDoc(doc(db, "riders", riderId))
    
    if (!riderDoc.exists()) {
      showNotification('Rider not found', 'error')
      return
    }
    
    const rider = { id: riderDoc.id, ...riderDoc.data() }
    
    const ordersSnapshot = await getDocs(
      query(collection(db, "orders"), where("riderId", "==", riderId))
    )
    
    const orders = []
    ordersSnapshot.forEach(doc => {
      orders.push({ id: doc.id, ...doc.data() })
    })
    
    alert(`
Rider Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Name: ${rider.name}
Phone: ${rider.phone}
Vehicle: ${rider.vehicle}
Status: ${rider.status || (rider.isOnline ? 'online' : 'offline')}

Total Orders: ${orders.length}
Active Orders: ${orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled').length}
Completed: ${orders.filter(o => o.status === 'delivered').length}

Created: ${new Date(rider.createdAt).toLocaleDateString()}
Last Active: ${rider.lastActive ? new Date(rider.lastActive.toDate()).toLocaleString() : 'N/A'}
    `)
  } catch (error) {
    console.error("Error viewing rider details:", error)
    showNotification('Failed to load rider details', 'error')
  }
}

// Show notification
function showNotification(message, type = 'info') {
  const notification = document.createElement('div')
  notification.className = `notification notification-${type}`
  notification.textContent = message
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3'};
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    z-index: 10000;
    animation: slideIn 0.3s ease-out;
  `
  
  document.body.appendChild(notification)
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out'
    setTimeout(() => document.body.removeChild(notification), 300)
  }, 3000)
}

function showError(message) {
  const ridersGrid = document.getElementById("riders-grid")
  ridersGrid.innerHTML = `
    <div class="empty-state" style="grid-column: 1/-1; text-align: center; padding: 40px; color: #dc3545;">
      <h3>⚠️ Error</h3>
      <p>${message}</p>
      <button class="btn btn-primary" onclick="location.reload()" style="margin-top: 15px;">
        Refresh Page
      </button>
    </div>
  `
}

// Add styles
const style = document.createElement('style')
style.textContent = `
  .rider-card {
    transition: all 0.3s ease;
    border-left: 4px solid #ddd;
  }
  
  .rider-card.status-online {
    border-left-color: #4CAF50;
  }
  
  .rider-card.status-offline {
    border-left-color: #f44336;
  }
  
  .rider-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 20px rgba(0,0,0,0.12);
  }
  
  .riders-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 20px;
  }
  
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

// Initialize with real-time updates
try {
  setupRealtimeRiders()
} catch (error) {
  console.error("Real-time updates not available:", error)
  loadRiders()
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  riderListeners.forEach(unsubscribe => unsubscribe())
})