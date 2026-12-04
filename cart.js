const CART_KEY = "outcourt_cart_v1";
const CATALOG_LIST = typeof PRODUCTS !== "undefined" && Array.isArray(PRODUCTS) ? PRODUCTS : [];

let cart = loadCart();
let activeCategory = "all";

const catalogEl = document.getElementById("catalog");
const cartDrawer = document.getElementById("cart-drawer");
const backdrop = document.getElementById("backdrop");
const cartItemsEl = document.getElementById("cart-items");
const cartCountEl = document.getElementById("cart-count");
const cartItemsCountEl = document.getElementById("cart-items-count");
const cartSubtotalEl = document.getElementById("cart-subtotal");
const cartTotalEl = document.getElementById("cart-total");
const openCartBtn = document.getElementById("open-cart-btn");
const closeCartBtn = document.getElementById("close-cart-btn");
const filterButtons = document.querySelectorAll(".filter-btn");

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function moneyRound(value) {
  if (typeof roundCurrency === "function") return roundCurrency(value);
  const num = Number(value);
  return Number.isFinite(num) ? Math.round((num + Number.EPSILON) * 100) / 100 : 0;
}

function moneyFormat(value) {
  if (typeof formatPrice === "function") return formatPrice(value);
  return `$${moneyRound(value).toFixed(2)}`;
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item) => sanitizeCartItem(item))
      .filter(Boolean);
  } catch (error) {
    console.warn("No se pudo leer el carrito guardado, se reiniciará:", error);
    return [];
  }
}

function sanitizeCartItem(item) {
  if (!item || typeof item !== "object") return null;
  const id = String(item.id || "").trim();
  if (!id) return null;

  const product = CATALOG_LIST.find((p) => p.id === id);
  const qty = Math.floor(Number(item.qty));
  if (!Number.isFinite(qty) || qty <= 0) return null;

  const variant = String(item.variant || "Única").trim() || "Única";
  let price = moneyRound(item.price);

  if (product) {
    const variants =
      typeof normalizeProductVariants === "function"
        ? normalizeProductVariants(product)
        : [];
    const matchedVariant = variants.find((v) => v.label === variant);
    price = matchedVariant ? matchedVariant.price : moneyRound(product.price);
  }

  if (!Number.isFinite(price) || price < 0) return null;

  return {
    id,
    name: product ? product.name : String(item.name || id),
    variant,
    price,
    qty,
  };
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (error) {
    console.warn("No se pudo guardar el carrito en localStorage:", error);
  }
  renderCart();
}

function getCartSummary() {
  let totalQty = 0;
  let subtotalCents = 0;

  const items = cart.map((item) => {
    const qty = Math.max(1, Math.floor(Number(item.qty) || 0));
    const unitPrice = moneyRound(item.price);
    const lineCents = Math.round(unitPrice * 100) * qty;
    totalQty += qty;
    subtotalCents += lineCents;

    return {
      ...item,
      qty,
      price: unitPrice,
      subtotal: lineCents / 100,
    };
  });

  const subtotal = subtotalCents / 100;
  return {
    totalQty,
    subtotal,
    total: subtotal,
    items,
  };
}

function addToCart(productId, variantLabel) {
  const product = CATALOG_LIST.find((p) => p.id === productId);
  if (!product) return;

  const statusInfo =
    typeof getProductStatusInfo === "function"
      ? getProductStatusInfo(product)
      : { isAvailable: true };

  if (!statusInfo.isAvailable) return;

  const variants =
    typeof normalizeProductVariants === "function"
      ? normalizeProductVariants(product)
      : [{ label: String(variantLabel || "Única"), price: moneyRound(product.price), available: true }];

  const selected =
    variants.find((v) => v.label === variantLabel) ||
    variants.find((v) => v.available) ||
    variants[0];

  if (!selected || !selected.available) return;

  const existing = cart.find(
    (item) => item.id === product.id && item.variant === selected.label,
  );

  if (existing) {
    existing.qty += 1;
    existing.price = selected.price;
    existing.name = product.name;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      variant: selected.label,
      price: selected.price,
      qty: 1,
    });
  }

  saveCart();
  openCart();
}

function updateQty(index, delta) {
  const item = cart[index];
  if (!item) return;

  const nextQty = Math.floor(Number(item.qty) || 0) + Number(delta);
  if (nextQty <= 0) {
    cart.splice(index, 1);
  } else {
    item.qty = nextQty;
  }
  saveCart();
}

function removeFromCart(index) {
  if (index < 0 || index >= cart.length) return;
  cart.splice(index, 1);
  saveCart();
}

function clearCart() {
  cart = [];
  saveCart();
}

function renderProductMedia(product, categoryLabel) {
  const badgeHtml = product.badge
    ? `<span class="card__badge">${escapeHtml(product.badge)}</span>`
    : "";

  const placeholderHtml = `
    <div class="card__placeholder">
      <span class="card__placeholder-icon">OUT COURT</span>
      <span class="card__placeholder-text">${escapeHtml(categoryLabel)} · Foto próximamente</span>
    </div>
  `;

  if (product.image) {
    const alt = escapeHtml(product.imageAlt || product.name);
    return `
      <div class="card__media">
        ${badgeHtml}
        <img
          src="${escapeHtml(product.image)}"
          alt="${alt}"
          class="card__img"
          loading="lazy"
          decoding="async"
        />
      </div>
    `;
  }

  return `
    <div class="card__media card__media--placeholder">
      ${badgeHtml}
      ${placeholderHtml}
    </div>
  `;
}

function renderCatalog() {
  if (!catalogEl) return;

  const filtered =
    activeCategory === "all"
      ? CATALOG_LIST
      : CATALOG_LIST.filter((p) => p.category === activeCategory);

  if (filtered.length === 0) {
    catalogEl.innerHTML = `
      <div class="catalog-empty">
        No hay productos disponibles en esta categoría por el momento.
      </div>
    `;
    return;
  }

  catalogEl.innerHTML = filtered
    .map((product) => {
      const categoryLabel =
        typeof getCategoryLabel === "function"
          ? getCategoryLabel(product.category)
          : product.category;
      const statusInfo =
        typeof getProductStatusInfo === "function"
          ? getProductStatusInfo(product)
          : { status: "available", label: "Disponible", isAvailable: true };
      const variants =
        typeof normalizeProductVariants === "function"
          ? normalizeProductVariants(product)
          : [];
      const firstAvailable = variants.find((v) => v.available) || variants[0];
      const displayPrice = firstAvailable ? firstAvailable.price : moneyRound(product.price);
      const safeId = escapeHtml(product.id);

      return `
        <article class="card ${statusInfo.isAvailable ? "" : "card--out"}" data-product-id="${safeId}">
          ${renderProductMedia(product, categoryLabel)}
          <div class="card__body">
            <div class="card__meta-row">
              <span class="card__cat">${escapeHtml(categoryLabel)}</span>
              <span class="card__status card__status--${escapeHtml(statusInfo.status)}">
                ${escapeHtml(statusInfo.label)}
              </span>
            </div>
            <h3 class="card__title">${escapeHtml(product.name)}</h3>
            <p class="card__desc">${escapeHtml(product.description)}</p>
          </div>
          <div class="card__footer">
            <div class="card__price-row">
              <span class="card__price" data-card-price>${moneyFormat(displayPrice)}</span>
              ${product.sku ? `<span class="card__sku">${escapeHtml(product.sku)}</span>` : ""}
            </div>
            <select
              class="card__variant"
              id="var-${safeId}"
              aria-label="Seleccionar variante de ${escapeHtml(product.name)}"
              ${statusInfo.isAvailable ? "" : "disabled"}
            >
              ${variants
                .map(
                  (v) => `
                    <option
                      value="${escapeHtml(v.label)}"
                      data-price="${v.price}"
                      ${v.available ? "" : "disabled"}
                    >
                      ${escapeHtml(v.label)}${v.available ? "" : " (Agotado)"}
                    </option>
                  `,
                )
                .join("")}
            </select>
            <button
              type="button"
              class="btn-primary add-to-cart-btn"
              data-product-id="${safeId}"
              ${statusInfo.isAvailable ? "" : "disabled"}
            >
              ${statusInfo.isAvailable ? "Agregar a solicitud" : statusInfo.label}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderCart() {
  const summary = getCartSummary();

  if (cartCountEl) cartCountEl.textContent = String(summary.totalQty);
  if (cartItemsCountEl) {
    cartItemsCountEl.textContent = `${summary.totalQty} ${summary.totalQty === 1 ? "ud." : "uds."}`;
  }
  if (cartSubtotalEl) cartSubtotalEl.textContent = moneyFormat(summary.subtotal);
  if (cartTotalEl) cartTotalEl.textContent = moneyFormat(summary.total);

  if (!cartItemsEl) return;

  if (summary.items.length === 0) {
    cartItemsEl.innerHTML = `<p class="cart-empty">Aún no has agregado productos.</p>`;
    return;
  }

  cartItemsEl.innerHTML = summary.items
    .map(
      (item, idx) => `
        <div class="cart-item">
          <div class="cart-item__info">
            <strong>${escapeHtml(item.name)}</strong>
            <div class="cart-item__meta">${escapeHtml(item.variant)} · ${moneyFormat(item.price)} c/u</div>
            <div class="cart-item__subtotal">Subtotal: ${moneyFormat(item.subtotal)}</div>
          </div>
          <div class="cart-item__actions">
            <div class="qty-controls">
              <button
                type="button"
                class="qty-btn"
                data-action="qty"
                data-index="${idx}"
                data-delta="-1"
                aria-label="Disminuir cantidad de ${escapeHtml(item.name)}"
              >-</button>
              <span>${item.qty}</span>
              <button
                type="button"
                class="qty-btn"
                data-action="qty"
                data-index="${idx}"
                data-delta="1"
                aria-label="Aumentar cantidad de ${escapeHtml(item.name)}"
              >+</button>
            </div>
            <button
              type="button"
              class="cart-item__remove"
              data-action="remove"
              data-index="${idx}"
            >Quitar</button>
          </div>
        </div>
      `,
    )
    .join("");
}

function openCart() {
  if (!cartDrawer || !backdrop) return;
  cartDrawer.classList.add("open");
  backdrop.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  if (openCartBtn) openCartBtn.setAttribute("aria-expanded", "true");
}

function closeCart() {
  if (!cartDrawer || !backdrop) return;
  cartDrawer.classList.remove("open");
  backdrop.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  if (openCartBtn) openCartBtn.setAttribute("aria-expanded", "false");
}

if (catalogEl) {
  catalogEl.addEventListener("click", (event) => {
    const button = event.target.closest(".add-to-cart-btn");
    if (!button || button.disabled) return;

    const productId = button.dataset.productId;
    const card = button.closest(".card");
    const select = card ? card.querySelector(".card__variant") : null;
    const variantLabel = select ? select.value : "";
    addToCart(productId, variantLabel);
  });

  catalogEl.addEventListener("change", (event) => {
    const select = event.target.closest(".card__variant");
    if (!select) return;

    const selectedOption = select.options[select.selectedIndex];
    const price = Number(selectedOption?.dataset?.price);
    const card = select.closest(".card");
    const priceEl = card ? card.querySelector("[data-card-price]") : null;
    if (priceEl && Number.isFinite(price)) {
      priceEl.textContent = moneyFormat(price);
    }
  });

  catalogEl.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains("card__img")) return;
      const media = img.closest(".card__media");
      const card = img.closest(".card");
      const product = CATALOG_LIST.find((p) => p.id === card?.dataset?.productId);
      const categoryLabel =
        typeof getCategoryLabel === "function"
          ? getCategoryLabel(product?.category)
          : product?.category || "Producto";

      if (media) {
        media.classList.add("card__media--placeholder");
        img.remove();
        const fallback = document.createElement("div");
        fallback.className = "card__placeholder";
        fallback.innerHTML = `
          <span class="card__placeholder-icon">OUT COURT</span>
          <span class="card__placeholder-text">${escapeHtml(categoryLabel)} · Foto próximamente</span>
        `;
        media.appendChild(fallback);
      }
    },
    true,
  );
}

if (cartItemsEl) {
  cartItemsEl.addEventListener("click", (event) => {
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) return;

    const index = Number(actionEl.dataset.index);
    if (!Number.isInteger(index)) return;

    if (actionEl.dataset.action === "qty") {
      const delta = Number(actionEl.dataset.delta);
      if (Number.isFinite(delta)) updateQty(index, delta);
    } else if (actionEl.dataset.action === "remove") {
      removeFromCart(index);
    }
  });
}

if (openCartBtn) openCartBtn.addEventListener("click", openCart);
if (closeCartBtn) closeCartBtn.addEventListener("click", closeCart);
if (backdrop) backdrop.addEventListener("click", closeCart);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && cartDrawer?.classList.contains("open")) {
    closeCart();
  }
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-pressed", "false");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
    activeCategory = btn.dataset.category || "all";
    renderCatalog();
  });
});

renderCatalog();
renderCart();
