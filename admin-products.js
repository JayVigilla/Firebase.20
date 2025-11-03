import { db, collection, getDocs, addDoc, doc, updateDoc, deleteDoc, getDoc } from "./firebase-config.js"

// Check admin authentication
const adminUser = JSON.parse(localStorage.getItem("adminUser"))
if (!adminUser) {
  window.location.href = "admin-login.html"
}

// Profile Picture Upload with localStorage persistence (PERMANENT)
document.getElementById('admin-avatar-input').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        if (file.size > 2 * 1024 * 1024) {
            alert('Image size should be less than 2MB');
            return;
        }
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('admin-profile-pic').src = e.target.result;
            document.getElementById('admin-profile-pic').style.display = 'block';
            document.getElementById('admin-profile-placeholder').style.display = 'none';
            localStorage.setItem('adminProfilePicture', e.target.result);
            showSuccessNotification('✅ Profile picture uploaded successfully!');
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

function showSuccessNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'success-notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #8B7355, #A0826D);
        color: white;
        padding: 16px 24px;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
        z-index: 10001;
        animation: slideIn 0.3s ease-out;
        font-weight: 600;
        border: 1px solid rgba(222, 184, 135, 0.5);
    `;
    document.body.appendChild(notification);
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => document.body.removeChild(notification), 300);
    }, 3000);
}

let currentProductId = null
let deleteProductId = null

// Load all products
async function loadProducts() {
  try {
    const productsSnapshot = await getDocs(collection(db, "products"))
    const tbody = document.getElementById("products-tbody")

    if (productsSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No products found</td></tr>'
      return
    }

    tbody.innerHTML = ""

    productsSnapshot.forEach((docSnapshot) => {
      const product = { id: docSnapshot.id, ...docSnapshot.data() }
      const imageCount = product.images ? product.images.length : 1
      
      tbody.innerHTML += `
        <tr>
          <td><img src="${product.image}" alt="${product.name}" class="product-image-thumb"></td>
          <td>${product.name}</td>
          <td>${product.category.toUpperCase()}</td>
          <td>₱${product.price.toFixed(2)}</td>
          <td><span class="image-count-badge">${imageCount} ${imageCount === 1 ? 'image' : 'images'}</span></td>
          <td>
            <div class="action-buttons">
              <button class="btn-edit" data-product-id="${product.id}">Edit</button>
              <button class="btn-delete" data-product-id="${product.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
    })
    
    // Attach event listeners to edit and delete buttons
    attachProductEventListeners()
  } catch (error) {
    console.error("Error loading products:", error)
  }
}

function attachProductEventListeners() {
  // Edit buttons
  document.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', function() {
      const productId = this.getAttribute('data-product-id');
      editProduct(productId);
    });
  });
  
  // Delete buttons
  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', function() {
      const productId = this.getAttribute('data-product-id');
      openDeleteModal(productId);
    });
  });
}

// Add image input field
function addImageInput() {
  const container = document.getElementById("image-inputs")
  const inputGroups = container.querySelectorAll(".image-input-group")
  
  if (inputGroups.length >= 5) {
    alert("Maximum 5 images allowed")
    return
  }
  
  const newGroup = document.createElement("div")
  newGroup.className = "image-input-group"
  newGroup.innerHTML = `
    <input type="file" class="image-file-input" accept="image/*">
    <button type="button" class="btn-remove-image">Remove</button>
  `
  
  container.appendChild(newGroup)
  
  // Attach event listeners to new elements
  const fileInput = newGroup.querySelector('.image-file-input');
  fileInput.addEventListener('change', function() {
    handleImageUpload(this);
  });
  
  const removeBtn = newGroup.querySelector('.btn-remove-image');
  removeBtn.addEventListener('click', function() {
    removeImageInput(this);
  });
  
  updateImageCount()
  updateRemoveButtons()
}

// Handle image file upload and convert to base64
function handleImageUpload(input) {
  const file = input.files[0]
  if (!file) return
  
  if (file.size > 2 * 1024 * 1024) {
    alert("Image size should be less than 2MB")
    input.value = ""
    return
  }
  
  const reader = new FileReader()
  reader.onload = (e) => {
    const base64 = e.target.result
    input.dataset.base64 = base64
    updateImagePreviews()
  }
  reader.readAsDataURL(file)
}

// Remove image input field
function removeImageInput(button) {
  const container = document.getElementById("image-inputs")
  const inputGroups = container.querySelectorAll(".image-input-group")
  
  if (inputGroups.length > 1) {
    button.closest(".image-input-group").remove()
    updateImageCount()
    updateRemoveButtons()
    updateImagePreviews()
  }
}

// Update remove button visibility
function updateRemoveButtons() {
  const container = document.getElementById("image-inputs")
  const inputGroups = container.querySelectorAll(".image-input-group")
  const removeButtons = container.querySelectorAll(".btn-remove-image")
  
  removeButtons.forEach((btn) => {
    btn.style.display = inputGroups.length > 1 ? "block" : "none"
  })
}

// Update image count badge
function updateImageCount() {
  const container = document.getElementById("image-inputs")
  const inputGroups = container.querySelectorAll(".image-input-group")
  const badge = document.getElementById("image-count")
  
  const count = inputGroups.length
  badge.textContent = `${count} ${count === 1 ? 'image' : 'images'}`
}

// Update image previews
function updateImagePreviews() {
  const inputs = document.querySelectorAll(".image-file-input")
  const previewContainer = document.getElementById("image-previews")
  
  previewContainer.innerHTML = ""
  
  inputs.forEach((input) => {
    if (input.dataset.base64) {
      const img = document.createElement("img")
      img.src = input.dataset.base64
      img.className = "image-preview"
      previewContainer.appendChild(img)
    }
  })
}

// Open add product modal
function openAddProductModal() {
  currentProductId = null
  document.getElementById("modal-title").textContent = "➕ Add Product"
  document.getElementById("product-form").reset()
  document.getElementById("product-id").value = ""
  
  const container = document.getElementById("image-inputs")
  container.innerHTML = `
    <div class="image-input-group">
      <input type="file" class="image-file-input" accept="image/*" required>
      <button type="button" class="btn-remove-image" style="display: none;">Remove</button>
    </div>
  `
  
  // Attach event listeners to the initial input
  const fileInput = container.querySelector('.image-file-input');
  fileInput.addEventListener('change', function() {
    handleImageUpload(this);
  });
  
  const removeBtn = container.querySelector('.btn-remove-image');
  removeBtn.addEventListener('click', function() {
    removeImageInput(this);
  });
  
  updateImageCount()
  document.getElementById("image-previews").innerHTML = ""
  document.getElementById("product-modal").classList.add("active")
}

// Close product modal
function closeProductModal() {
  document.getElementById("product-modal").classList.remove("active")
}

// Modal buttons
document.getElementById('open-add-product-modal').addEventListener('click', openAddProductModal);
document.getElementById('close-product-modal').addEventListener('click', closeProductModal);
document.getElementById('add-image-btn').addEventListener('click', addImageInput);

// Edit product
async function editProduct(productId) {
  try {
    const productDoc = await getDoc(doc(db, "products", productId))

    if (productDoc.exists()) {
      const product = productDoc.data()
      currentProductId = productId

      document.getElementById("modal-title").textContent = "✏️ Edit Product"
      document.getElementById("product-id").value = productId
      document.getElementById("product-name").value = product.name
      document.getElementById("product-category").value = product.category
      document.getElementById("product-price").value = product.price
      document.getElementById("product-description").value = product.description

      const container = document.getElementById("image-inputs")
      container.innerHTML = ""
      
      const images = product.images || [product.image]
      images.forEach((imageData, index) => {
        const group = document.createElement("div")
        group.className = "image-input-group"
        group.innerHTML = `
          <input type="file" class="image-file-input" accept="image/*" ${index === 0 ? 'required' : ''}>
          <button type="button" class="btn-remove-image" ${index === 0 && images.length === 1 ? 'style="display: none;"' : ''}>Remove</button>
        `
        const input = group.querySelector('.image-file-input')
        input.dataset.base64 = imageData
        
        // Attach event listeners
        input.addEventListener('change', function() {
          handleImageUpload(this);
        });
        
        const removeBtn = group.querySelector('.btn-remove-image');
        removeBtn.addEventListener('click', function() {
          removeImageInput(this);
        });
        
        container.appendChild(group)
      })
      
      updateImageCount()
      updateRemoveButtons()
      updateImagePreviews()

      document.getElementById("product-modal").classList.add("active")
    }
  } catch (error) {
    console.error("Error loading product:", error)
  }
}

// Handle product form submission
document.getElementById("product-form").addEventListener("submit", async (e) => {
  e.preventDefault()

  const imageInputs = document.querySelectorAll(".image-file-input")
  const images = []
  
  imageInputs.forEach((input) => {
    if (input.dataset.base64) {
      images.push(input.dataset.base64)
    }
  })
  
  if (images.length === 0) {
    alert("Please add at least one image")
    return
  }

  const productData = {
    name: document.getElementById("product-name").value,
    category: document.getElementById("product-category").value,
    price: Number.parseFloat(document.getElementById("product-price").value),
    description: document.getElementById("product-description").value,
    image: images[0],
    images: images,
    updatedAt: new Date().toISOString(),
  }

  try {
    if (currentProductId) {
      await updateDoc(doc(db, "products", currentProductId), productData)
      alert("Product updated successfully!")
    } else {
      productData.createdAt = new Date().toISOString()
      await addDoc(collection(db, "products"), productData)
      alert("Product added successfully!")
    }

    closeProductModal()
    loadProducts()
  } catch (error) {
    console.error("Error saving product:", error)
    alert("Failed to save product")
  }
})

// Open delete modal
function openDeleteModal(productId) {
  deleteProductId = productId
  document.getElementById("delete-modal").classList.add("active")
}

// Close delete modal
function closeDeleteModal() {
  document.getElementById("delete-modal").classList.remove("active")
  deleteProductId = null
}

// Delete modal buttons
document.getElementById('close-delete-modal').addEventListener('click', closeDeleteModal);
document.getElementById('cancel-delete-btn').addEventListener('click', closeDeleteModal);

// Confirm delete
document.getElementById('confirm-delete-btn').addEventListener('click', async function() {
  if (!deleteProductId) return

  try {
    await deleteDoc(doc(db, "products", deleteProductId))
    alert("Product deleted successfully!")
    closeDeleteModal()
    loadProducts()
  } catch (error) {
    console.error("Error deleting product:", error)
    alert("Failed to delete product")
  }
});

// Add animation styles
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(400px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(400px); opacity: 0; }
  }
`;
document.head.appendChild(style);

// Initialize
loadProducts()