const CART_KEY = "outcourt_cart_v1";
let cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
let activeCategory = "all";

const catalogEl = document.getElementById("catalog");
const cartDrawer = document.getElementById("cart-drawer");
const backdrop = document.getElementById("backdrop");
const cartItemsEl = document.getElementById("cart-items");
const cartCountEl = document.getElementById("cart-count");
const cartTotalEl = document.getElementById("cart-total");

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCart();
}

function addToCart(productId, variant) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;
  const existing = cart.find(
    (item) => item.id === productId && item.variant === variant,
  );
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      variant,
      price: product.price,
      qty: 1,
    });
  }
  saveCart();
  openCart();
}

function updateQty(index, delta) {
  cart[index].qty += delta;
  if (cart[index].qty <= 0) cart.splice(index, 1);
  saveCart();
}

function renderCatalog() {
  const filtered =
    activeCategory === "all"
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === activeCategory);

  catalogEl.innerHTML = filtered
    .map(
      (p) => `
    <article class="card">
      <div>
        <div class="card__cat">${p.category}</div>
        <h3 class="card__title">${p.name}</h3>
        <p class="card__desc">${p.description}</p>
      </div>
      <div>
        <div class="card__price">$${p.price.toFixed(2)}</div>
        <select class="card__variant" id="var-${p.id}">
          ${p.variants.map((v) => `<option value="${v}">${v}</option>`).join("")}
        </select>
        <button class="btn-primary" style="margin-top:0.6rem" onclick="addToCart('${p.id}', document.getElementById('var-${p.id}').value)">
          Agregar a solicitud
        </button>
      </div>
    </article>
  `,
    )
    .join("");
}

function renderCart() {
  const totalQty = cart.reduce((acc, item) => acc + item.qty, 0);
  const totalPrice = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  cartCountEl.textContent = totalQty;
  cartTotalEl.textContent = `$${totalPrice.toFixed(2)}`;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p style="color:var(--muted)">Aún no has agregado productos.</p>`;
    return;
  }

  cartItemsEl.innerHTML = cart
    .map(
      (item, idx) => `
    <div class="cart-item">
      <div>
        <strong>${item.name}</strong>
        <div class="cart-item__meta">${item.variant} · $${item.price.toFixed(2)} c/u</div>
      </div>
      <div class="qty-controls">
        <button class="qty-btn" onclick="updateQty(${idx}, -1)">-</button>
        <span>${item.qty}</span>
        <button class="qty-btn" onclick="updateQty(${idx}, 1)">+</button>
      </div>
    </div>
  `,
    )
    .join("");
}

function openCart() {
  cartDrawer.classList.add("open");
  backdrop.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
}

function closeCart() {
  cartDrawer.classList.remove("open");
  backdrop.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
}

document.getElementById("open-cart-btn").addEventListener("click", openCart);
document.getElementById("close-cart-btn").addEventListener("click", closeCart);
backdrop.addEventListener("click", closeCart);

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".filter-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.category;
    renderCatalog();
  });
});

renderCatalog();
renderCart();
