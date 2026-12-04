// FASE 1: Correo de recepción de solicitudes
const STORE_EMAIL = "pedidos@outcourtstore.com"; // Cámbialo por tu correo real

// FASE 2: Cuando tengas el Web App de Google Apps Script / AppSheet, pega aquí la URL y cambia USE_WEBHOOK a true
const USE_WEBHOOK = false;
const APPS_SCRIPT_WEBHOOK_URL = "";

const orderForm = document.getElementById("order-form");
const orderStatusEl = document.getElementById("order-status");
const submitOrderBtn = document.getElementById("submit-order-btn");

function setOrderStatus(message, type = "info") {
  if (!orderStatusEl) return;
  orderStatusEl.textContent = message || "";
  orderStatusEl.className = message ? `order-status is-${type}` : "order-status";
}

function setSubmittingState(isSubmitting) {
  if (!submitOrderBtn) return;
  submitOrderBtn.disabled = isSubmitting;
  submitOrderBtn.textContent = isSubmitting
    ? "Enviando solicitud..."
    : USE_WEBHOOK && APPS_SCRIPT_WEBHOOK_URL
      ? "Enviar solicitud"
      : "Enviar solicitud por correo";
}

function generateOrderId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OCS-${datePart}-${randPart}`;
}

function getCheckoutSummary() {
  if (typeof getCartSummary === "function") {
    return getCartSummary();
  }

  const safeCart = Array.isArray(cart) ? cart : [];
  let totalQty = 0;
  let subtotalCents = 0;

  const items = safeCart.map((item) => {
    const qty = Math.max(1, Math.floor(Number(item.qty) || 0));
    const price = Number(item.price) || 0;
    const lineCents = Math.round(price * 100) * qty;
    totalQty += qty;
    subtotalCents += lineCents;
    return {
      ...item,
      qty,
      price,
      subtotal: lineCents / 100,
    };
  });

  const total = subtotalCents / 100;
  return { totalQty, subtotal: total, total, items };
}

function buildOrderPayload(formData, summary) {
  const customer = {
    name: String(formData.get("customerName") || "").trim(),
    email: String(formData.get("customerEmail") || "").trim(),
    phone: String(formData.get("customerPhone") || "").trim(),
    notes: String(formData.get("notes") || "").trim(),
  };

  return {
    orderId: generateOrderId(),
    source: "outcourtstore-web",
    currency: typeof STORE_CURRENCY !== "undefined" ? STORE_CURRENCY : "USD",
    createdAt: new Date().toISOString(),
    customer,
    items: summary.items.map((item) => ({
      id: item.id,
      name: item.name,
      variant: item.variant,
      unitPrice: item.price,
      qty: item.qty,
      subtotal: item.subtotal,
    })),
    summary: {
      totalItems: summary.totalQty,
      subtotal: summary.subtotal,
      total: summary.total,
    },
    total: summary.total,
  };
}

function validateOrderInput(payload) {
  if (!payload.items || payload.items.length === 0) {
    return "Agrega al menos un producto a tu solicitud.";
  }
  if (!payload.customer.name) {
    return "Ingresa tu nombre y apellido.";
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(payload.customer.email)) {
    return "Ingresa un correo electrónico válido.";
  }
  if (!payload.customer.phone) {
    return "Ingresa un teléfono o WhatsApp de contacto.";
  }
  return null;
}

/**
 * Envía el pedido en JSON hacia un Web App de Google Apps Script.
 * Usa `text/plain;charset=utf-8` para evitar errores de preflight CORS en Apps Script
 * manteniendo el JSON legible en `JSON.parse(e.postData.contents)`.
 */
async function enviarPedidoWebhook(payload, webhookUrl = APPS_SCRIPT_WEBHOOK_URL) {
  const targetUrl = String(webhookUrl || "").trim();
  if (!targetUrl) {
    throw new Error("Falta configurar APPS_SCRIPT_WEBHOOK_URL.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error("La URL del webhook no es válida.");
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("La URL del webhook debe usar http o https.");
  }

  const response = await fetch(parsedUrl.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(payload),
    redirect: "follow",
  });

  if (response.type !== "opaque" && !response.ok) {
    throw new Error(`El servidor respondió con estado ${response.status}.`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const data = await response.json();
    if (data && data.ok === false) {
      throw new Error(data.error || "El webhook rechazó la solicitud.");
    }
    return { ok: true, data };
  }

  return { ok: true, data: null };
}

function abrirSolicitudPorCorreo(payload) {
  const format =
    typeof formatPrice === "function"
      ? formatPrice
      : (value) => `$${(Number(value) || 0).toFixed(2)}`;

  const lines = [
    `NUEVA SOLICITUD - OUT COURT STORE (${payload.orderId})`,
    `Cliente: ${payload.customer.name}`,
    `Correo: ${payload.customer.email}`,
    `Teléfono: ${payload.customer.phone}`,
    payload.customer.notes ? `Notas: ${payload.customer.notes}` : null,
    ``,
    `Productos (${payload.summary.totalItems} uds.):`,
    ...payload.items.map(
      (i) =>
        `- ${i.qty}x ${i.name} (${i.variant}) @ ${format(i.unitPrice)} = ${format(i.subtotal)}`,
    ),
    ``,
    `Subtotal: ${format(payload.summary.subtotal)}`,
    `Total estimado: ${format(payload.summary.total)}`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const mailtoLink = `mailto:${encodeURIComponent(STORE_EMAIL)}?subject=${encodeURIComponent(
    `Solicitud Out Court Store - ${payload.customer.name} (${payload.orderId})`,
  )}&body=${encodeURIComponent(lines)}`;

  window.location.href = mailtoLink;
}

window.enviarPedidoWebhook = enviarPedidoWebhook;

if (orderForm) {
  setSubmittingState(false);

  orderForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setOrderStatus("", "info");

    const summary = getCheckoutSummary();
    const formData = new FormData(orderForm);
    const payload = buildOrderPayload(formData, summary);

    const validationError = validateOrderInput(payload);
    if (validationError) {
      setOrderStatus(validationError, "error");
      return;
    }

    if (USE_WEBHOOK && APPS_SCRIPT_WEBHOOK_URL) {
      setSubmittingState(true);
      try {
        await enviarPedidoWebhook(payload, APPS_SCRIPT_WEBHOOK_URL);
        if (typeof clearCart === "function") {
          clearCart();
        } else {
          cart = [];
          saveCart();
        }
        orderForm.reset();
        setOrderStatus(
          `¡Solicitud ${payload.orderId} enviada y registrada correctamente!`,
          "success",
        );
      } catch (err) {
        console.error("Error al enviar pedido al webhook:", err);
        setOrderStatus(
          "No se pudo enviar la solicitud al servidor. Verifica tu conexión e intenta nuevamente.",
          "error",
        );
      } finally {
        setSubmittingState(false);
      }
      return;
    }

    abrirSolicitudPorCorreo(payload);
    setOrderStatus(
      `Se abrió tu cliente de correo con el resumen (${payload.orderId}).`,
      "info",
    );
  });
}
