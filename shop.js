import { renderBreadcrumb } from "./components.js"
import { db, collection, getDocs } from "./firebase-config.js"

// Render breadcrumb
const breadcrumbContainer = document.getElementById("breadcrumb-container")
if (breadcrumbContainer) {
  breadcrumbContainer.innerHTML = renderBreadcrumb([
    { label: "Home", link: "index.html" },
    { label: "Shop", link: null },
  ])
}

let allProducts = []
let filteredProducts = []

// Load products from Firestore
async function loadProducts() {
  try {
    const productsRef = collection(db, "products")
    const querySnapshot = await getDocs(productsRef)

    allProducts = []
    querySnapshot.forEach((doc) => {
      allProducts.push({ id: doc.id, ...doc.data() })
    })

    // If no products in Firestore, use sample data
    if (allProducts.length === 0) {
      allProducts = getSampleProducts()
    }

    filteredProducts = [...allProducts]
    displayProducts(filteredProducts)
    updateResultsSummary()
  } catch (error) {
    console.error("Error loading products:", error)
    // Use sample data on error
    allProducts = getSampleProducts()
    filteredProducts = [...allProducts]
    displayProducts(filteredProducts)
    updateResultsSummary()
  }
}

// Enhanced sample products
function getSampleProducts() {
  return [
    {
      id: "1",
      name: "MacBook Pro 14",
      price: 89999,
      category: "laptop",
      description: "Powerful M3 Pro chip with stunning Liquid Retina XDR display. Perfect for creative professionals.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23333' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EMacBook Pro%3C/text%3E%3C/svg%3E",
      featured: true,
      stock: 15
    },
    {
      id: "2",
      name: "Dell XPS 15",
      price: 79999,
      category: "laptop",
      description: "Premium laptop with InfinityEdge display and Intel Core i7. Built for productivity.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23555' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EDell XPS%3C/text%3E%3C/svg%3E",
      featured: true,
      stock: 8
    },
    {
      id: "3",
      name: "Lenovo ThinkPad X1",
      price: 69999,
      category: "laptop",
      description: "Business-class laptop with legendary keyboard and enterprise security features.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23000' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='%23ff0000' text-anchor='middle' dy='.3em'%3EThinkPad X1%3C/text%3E%3C/svg%3E",
      featured: false,
      stock: 12
    },
    {
      id: "4",
      name: "iPhone 15 Pro Max",
      price: 69990,
      category: "phone",
      description: "Latest iPhone with titanium design, A17 Pro chip, and advanced camera system.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23667' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EiPhone 15 Pro%3C/text%3E%3C/svg%3E",
      featured: true,
      stock: 20
    },
    {
      id: "5",
      name: "Samsung Galaxy S24 Ultra",
      price: 64990,
      category: "phone",
      description: "Premium Android flagship with S Pen, AI features, and stunning display.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23434' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EGalaxy S24%3C/text%3E%3C/svg%3E",
      featured: true,
      stock: 18
    },
    {
      id: "6",
      name: "Google Pixel 8 Pro",
      price: 54990,
      category: "phone",
      description: "Pure Android experience with incredible camera and Google AI integration.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23ea4335' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EPixel 8 Pro%3C/text%3E%3C/svg%3E",
      featured: false,
      stock: 10
    },
    {
      id: "7",
      name: "Tech Lover Gift Set",
      price: 12999,
      category: "gift",
      description: "Complete gift set with wireless earbuds, power bank, and premium accessories.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%23ff6b6b' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EGift Set%3C/text%3E%3C/svg%3E",
      featured: false,
      stock: 25
    },
    {
      id: "8",
      name: "Gamer's Paradise Bundle",
      price: 24999,
      category: "gift",
      description: "Ultimate gaming accessories bundle with RGB keyboard, mouse, and headset.",
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect fill='%234ecdc4' width='400' height='400'/%3E%3Ctext x='50%25' y='50%25' font-size='20' fill='white' text-anchor='middle' dy='.3em'%3EGamer Bundle%3C/text%3E%3C/svg%3E",
      featured: true,
      stock: 15
    },
  ]
}

// Display products with animation
function displayProducts(products) {
  const container = document.getElementById("products-container")
  const emptyState = document.getElementById("empty-state")

  // Hide loading spinner
  const loadingSpinner = container.querySelector(".loading-spinner")
  if (loadingSpinner) {
    loadingSpinner.remove()
  }

  if (products.length === 0) {
    container.style.display = "none"
    emptyState.style.display = "flex"
    return
  }

  container.style.display = ""
  emptyState.style.display = "none"

  container.innerHTML = products
    .map(
      (product, index) => `
    <div class="product-card" data-product-id="${product.id}" style="animation-delay: ${index * 0.05}s">
      <div class="product-image-wrapper" onclick="window.location.href='product-detail.html?id=${product.id}'">
        <img src="${product.image}" alt="${product.name}" class="product-image" loading="lazy">
        ${product.stock < 10 ? '<span class="badge badge-warning">Low Stock</span>' : ''}
        ${product.featured ? '<span class="badge badge-featured">Featured</span>' : ''}
      </div>
      <div class="product-info">
        <h3 class="product-name" onclick="window.location.href='product-detail.html?id=${product.id}'">${product.name}</h3>
        <p class="product-category">${formatCategory(product.category)}</p>
        <p class="product-description">${product.description.substring(0, 80)}...</p>
        <div class="product-footer">
          <p class="product-price">₱${product.price.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <button class="btn-add-cart" onclick="addToCart('${product.id}')" ${product.stock === 0 ? 'disabled' : ''}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M0 1.5A.5.5 0 0 1 .5 1H2a.5.5 0 0 1 .485.379L2.89 3H14.5a.5.5 0 0 1 .491.592l-1.5 8A.5.5 0 0 1 13 12H4a.5.5 0 0 1-.491-.408L2.01 3.607 1.61 2H.5a.5.5 0 0 1-.5-.5zM5 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-7 1a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/>
            </svg>
            ${product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </div>
  `,
    )
    .join("")
}

// Format category for display
function formatCategory(category) {
  const categoryMap = {
    laptop: "💻 Laptop",
    phone: "📱 Phone",
    gift: "🎁 Gift Set"
  }
  return categoryMap[category] || category
}

// Update results summary
function updateResultsSummary() {
  const summary = document.getElementById("results-summary")
  const count = filteredProducts.length
  const total = allProducts.length
  
  if (count === total) {
    summary.textContent = `Showing all ${total} products`
  } else {
    summary.textContent = `Showing ${count} of ${total} products`
  }
}

// Update active filters display
function updateActiveFilters() {
  const activeFiltersDiv = document.getElementById("active-filters")
  const category = document.getElementById("category-filter").value
  const searchTerm = document.getElementById("search-input").value.trim()
  
  let filters = []
  
  if (category !== "all") {
    filters.push(`<span class="filter-tag">Category: ${formatCategory(category)} <button onclick="clearCategoryFilter()">×</button></span>`)
  }
  
  if (searchTerm) {
    filters.push(`<span class="filter-tag">Search: "${searchTerm}" <button onclick="clearSearchFilter()">×</button></span>`)
  }
  
  if (filters.length > 0) {
    activeFiltersDiv.innerHTML = filters.join('') + '<button class="clear-all-filters" onclick="clearAllFilters()">Clear All</button>'
    activeFiltersDiv.style.display = 'flex'
  } else {
    activeFiltersDiv.style.display = 'none'
  }
}

// Filter and sort products
function filterAndSortProducts() {
  const category = document.getElementById("category-filter").value
  const sortBy = document.getElementById("sort-filter").value
  const searchTerm = document.getElementById("search-input").value.toLowerCase().trim()

  filteredProducts = [...allProducts]

  // Filter by category
  if (category !== "all") {
    filteredProducts = filteredProducts.filter((p) => p.category === category)
  }

  // Filter by search term
  if (searchTerm) {
    filteredProducts = filteredProducts.filter((p) => 
      p.name.toLowerCase().includes(searchTerm) ||
      p.description.toLowerCase().includes(searchTerm) ||
      p.category.toLowerCase().includes(searchTerm)
    )
  }

  // Sort
  if (sortBy === "name") {
    filteredProducts.sort((a, b) => a.name.localeCompare(b.name))
  } else if (sortBy === "price-low") {
    filteredProducts.sort((a, b) => a.price - b.price)
  } else if (sortBy === "price-high") {
    filteredProducts.sort((a, b) => b.price - a.price)
  } else if (sortBy === "featured") {
    filteredProducts.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
  }

  displayProducts(filteredProducts)
  updateResultsSummary()
  updateActiveFilters()
}

// Event listeners
document.getElementById("category-filter").addEventListener("change", filterAndSortProducts)
document.getElementById("sort-filter").addEventListener("change", filterAndSortProducts)

// Search with debounce
let searchTimeout
const searchInput = document.getElementById("search-input")
const clearSearchBtn = document.getElementById("clear-search")

searchInput.addEventListener("input", function(e) {
  const value = e.target.value
  clearSearchBtn.style.display = value ? 'flex' : 'none'
  
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    filterAndSortProducts()
  }, 300)
})

clearSearchBtn.addEventListener("click", function() {
  searchInput.value = ""
  clearSearchBtn.style.display = 'none'
  filterAndSortProducts()
})

// View toggle functionality
document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'))
    this.classList.add('active')
    
    const view = this.dataset.view
    const productsContainer = document.getElementById('products-container')
    productsContainer.setAttribute('data-view', view)
  })
})

// Clear filter functions
window.clearCategoryFilter = () => {
  document.getElementById("category-filter").value = "all"
  filterAndSortProducts()
}

window.clearSearchFilter = () => {
  searchInput.value = ""
  clearSearchBtn.style.display = 'none'
  filterAndSortProducts()
}

window.clearAllFilters = () => {
  searchInput.value = ""
  clearSearchBtn.style.display = 'none'
  document.getElementById("category-filter").value = "all"
  document.getElementById("sort-filter").value = "featured"
  filterAndSortProducts()
}

// Clear filters button
document.getElementById("clear-filters-btn")?.addEventListener("click", clearAllFilters)

// Toast notification
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast')
  toast.textContent = message
  toast.className = `toast show ${type}`
  
  setTimeout(() => {
    toast.className = 'toast'
  }, 3000)
}

// Add to cart function with better feedback
window.addToCart = (productId) => {
  const product = allProducts.find(p => p.id === productId)
  
  if (!product) {
    showToast('Product not found', 'error')
    return
  }

  if (product.stock === 0) {
    showToast('Product is out of stock', 'error')
    return
  }

  const cart = JSON.parse(localStorage.getItem("cart") || "[]")
  const existingItem = cart.find((item) => item.productId === productId)

  if (existingItem) {
    existingItem.quantity += 1
  } else {
    cart.push({ 
      productId, 
      quantity: 1,
      name: product.name,
      price: product.price,
      image: product.image
    })
  }

  localStorage.setItem("cart", JSON.stringify(cart))
  showToast(`${product.name} added to cart!`, 'success')
  
  // Update cart count in header if function exists
  if (typeof window.updateCartCount === 'function') {
    window.updateCartCount()
  }
}

// Initialize
loadProducts()