import { db, collection, getDocs, doc, updateDoc, deleteDoc } from "./firebase-config.js"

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

// Load profile picture on page load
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

let currentUserId = null
let currentAction = null

// Load all users
async function loadUsers() {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"))
    const tbody = document.getElementById("users-tbody")

    if (usersSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No users found</td></tr>'
      return
    }

    tbody.innerHTML = ""

    usersSnapshot.forEach((docSnapshot) => {
      const user = { id: docSnapshot.id, ...docSnapshot.data() }
      const status = user.banned ? "Banned" : "Active"
      const statusClass = user.banned ? "inactive" : "active"

      tbody.innerHTML += `
        <tr>
          <td>${user.fullName || "N/A"}</td>
          <td>${user.email}</td>
          <td>${user.phone || "N/A"}</td>
          <td>${new Date(user.createdAt).toLocaleDateString()}</td>
          <td><span class="status-badge ${statusClass}">${status}</span></td>
          <td>
            <div class="action-buttons">
              ${
                !user.banned
                  ? `<button class="btn-delete btn-ban-user" data-user-id="${docSnapshot.id}">Ban</button>`
                  : `<button class="btn-secondary btn-unban-user" data-user-id="${docSnapshot.id}">Unban</button>`
              }
              <button class="btn-delete btn-delete-user" data-user-id="${docSnapshot.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
    })
    
    // Attach event listeners
    attachUserEventListeners()
  } catch (error) {
    console.error("Error loading users:", error)
  }
}

function attachUserEventListeners() {
  // Ban buttons
  document.querySelectorAll('.btn-ban-user').forEach(btn => {
    btn.addEventListener('click', function() {
      const userId = this.getAttribute('data-user-id');
      openUserActionModal(userId, 'ban');
    });
  });
  
  // Unban buttons
  document.querySelectorAll('.btn-unban-user').forEach(btn => {
    btn.addEventListener('click', function() {
      const userId = this.getAttribute('data-user-id');
      openUserActionModal(userId, 'unban');
    });
  });
  
  // Delete buttons
  document.querySelectorAll('.btn-delete-user').forEach(btn => {
    btn.addEventListener('click', function() {
      const userId = this.getAttribute('data-user-id');
      openUserActionModal(userId, 'delete');
    });
  });
}

// Open user action modal
function openUserActionModal(userId, action) {
  currentUserId = userId
  currentAction = action
  const message = document.getElementById("delete-user-message")

  if (action === "ban") {
    message.textContent = "Are you sure you want to ban this user?"
  } else if (action === "unban") {
    message.textContent = "Are you sure you want to unban this user?"
  } else if (action === "delete") {
    message.textContent = "Are you sure you want to delete this user? This action cannot be undone."
  }

  document.getElementById("delete-user-modal").classList.add("active")
}

function closeDeleteUserModal() {
  document.getElementById("delete-user-modal").classList.remove("active")
  currentUserId = null
  currentAction = null
}

// Modal close buttons
document.getElementById('close-user-modal').addEventListener('click', closeDeleteUserModal);
document.getElementById('cancel-user-action').addEventListener('click', closeDeleteUserModal);

// Confirm user action
document.getElementById('confirm-user-action').addEventListener('click', async function() {
  if (!currentUserId || !currentAction) return

  try {
    if (currentAction === "delete") {
      await deleteDoc(doc(db, "users", currentUserId))
      alert("User deleted successfully!")
    } else if (currentAction === "ban") {
      await updateDoc(doc(db, "users", currentUserId), {
        banned: true,
        updatedAt: new Date().toISOString(),
      })
      alert("User banned successfully!")
    } else if (currentAction === "unban") {
      await updateDoc(doc(db, "users", currentUserId), {
        banned: false,
        updatedAt: new Date().toISOString(),
      })
      alert("User unbanned successfully!")
    }

    closeDeleteUserModal()
    loadUsers()
  } catch (error) {
    console.error("Error performing user action:", error)
    alert("Failed to perform action")
  }
});

// Initialize
loadUsers()