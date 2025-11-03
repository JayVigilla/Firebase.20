import { db, collection, getDocs, doc, updateDoc, getDoc } from "./firebase-config.js"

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
            
            // Save PERMANENTLY to localStorage (survives logout)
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

// Close modal button
document.getElementById('close-payment-modal').addEventListener('click', function() {
    closePaymentModal();
});

// Load all payments
async function loadPayments() {
  try {
    const ordersSnapshot = await getDocs(collection(db, "orders"))
    const tbody = document.getElementById("payments-tbody")

    if (ordersSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align: center;">No payments found</td></tr>'
      return
    }

    tbody.innerHTML = ""

    const orders = []
    ordersSnapshot.forEach((doc) => {
      orders.push({ id: doc.id, ...doc.data() })
    })

    // Sort by date (newest first)
    orders.sort((a, b) => {
      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt)
      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt)
      return dateB - dateA
    })

    orders.forEach((order) => {
      const paymentStatus =
        order.status === "done" ? "Verified" : order.status === "cancelled" ? "Cancelled" : "Pending"
      const statusClass = order.status === "done" ? "verified" : order.status === "cancelled" ? "cancelled" : "pending"
      
      const createdDate = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt)

      tbody.innerHTML += `
        <tr>
          <td>#${order.id.substring(0, 8)}</td>
          <td>${order.fullName}</td>
          <td>₱${order.total.toFixed(2)}</td>
          <td>${order.receiptNumber || "N/A"}</td>
          <td><span class="status-badge ${statusClass}">${paymentStatus}</span></td>
          <td>${createdDate.toLocaleDateString()}</td>
          <td>
            <div class="action-buttons">
              <button class="btn-view btn-view-payment" data-order-id="${order.id}">View</button>
              ${order.status === "pending" || order.status === "processing" ? 
                `<button class="btn-primary btn-mark-done" data-order-id="${order.id}">Mark Done</button>` : ""}
            </div>
          </td>
        </tr>
      `
    })
    
    // Attach event listeners to the newly created buttons
    attachPaymentEventListeners()
  } catch (error) {
    console.error("Error loading payments:", error)
  }
}

function attachPaymentEventListeners() {
  // View payment buttons
  document.querySelectorAll('.btn-view-payment').forEach(btn => {
    btn.addEventListener('click', function() {
      const orderId = this.getAttribute('data-order-id');
      viewPayment(orderId);
    });
  });
  
  // Mark done buttons
  document.querySelectorAll('.btn-mark-done').forEach(btn => {
    btn.addEventListener('click', function() {
      const orderId = this.getAttribute('data-order-id');
      markPaymentDone(orderId);
    });
  });
}

// View payment details
async function viewPayment(orderId) {
  try {
    const orderDoc = await getDoc(doc(db, "orders", orderId))

    if (orderDoc.exists()) {
      const order = { id: orderDoc.id, ...orderDoc.data() }
      const content = document.getElementById("payment-details-content")
      
      const createdDate = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt)

      content.innerHTML = `
        <div style="margin-bottom: 24px;">
          <h3>Payment Information</h3>
          <p><strong>Order ID:</strong> ${order.id}</p>
          <p><strong>Payment Method:</strong> ${order.paymentMethod}</p>
          <p><strong>Receipt Number:</strong> ${order.receiptNumber || "N/A"}</p>
          <p><strong>Amount:</strong> ₱${order.total.toFixed(2)}</p>
          <p><strong>Date:</strong> ${createdDate.toLocaleDateString()}</p>
        </div>
        
        <div style="margin-bottom: 24px;">
          <h3>Customer Information</h3>
          <p><strong>Name:</strong> ${order.fullName}</p>
          <p><strong>Email:</strong> ${order.email}</p>
          <p><strong>Phone:</strong> ${order.phone}</p>
        </div>
        
        ${
          order.receiptImageUrl
            ? `
          <div style="margin-bottom: 24px;">
            <h3>Receipt Image</h3>
            <img src="${order.receiptImageUrl}" alt="Receipt" style="max-width: 100%; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2);">
          </div>
        `
            : ""
        }
      `

      document.getElementById("payment-modal").classList.add("active")
    }
  } catch (error) {
    console.error("Error loading payment:", error)
  }
}

function closePaymentModal() {
  document.getElementById("payment-modal").classList.remove("active")
}

// Mark payment as done
async function markPaymentDone(orderId) {
  if (!confirm("Mark this payment as verified and complete?")) return

  try {
    await updateDoc(doc(db, "orders", orderId), {
      status: "done",
      updatedAt: new Date().toISOString(),
    })

    alert("Payment marked as done!")
    loadPayments()
  } catch (error) {
    console.error("Error updating payment:", error)
    alert("Failed to update payment")
  }
}

// Initialize
loadPayments()