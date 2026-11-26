// FASE 1: Correo de recepción de solicitudes
const STORE_EMAIL = "pedidos@outcourtstore.com"; // Cámbialo por tu correo real

// FASE 2: Cuando tengas el Web App de Google Apps Script / AppSheet, pon aquí la URL y cambia USE_WEBHOOK a true
const USE_WEBHOOK = false;
const APPS_SCRIPT_WEBHOOK_URL = "";

const orderForm = document.getElementById("order-form");

orderForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (cart.length === 0) {
    alert("Agrega al menos un producto a tu solicitud.");
    return;
  }

  const formData = new FormData(orderForm);
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const payload = {
    source: "outcourtstore-web",
    createdAt: new Date().toISOString(),
    customer: {
      name: formData.get("customerName").trim(),
      email: formData.get("customerEmail").trim(),
      phone: formData.get("customerPhone").trim(),
      notes: formData.get("notes").trim(),
    },
    items: cart,
    total,
  };

  if (USE_WEBHOOK && APPS_SCRIPT_WEBHOOK_URL) {
    try {
      await fetch(APPS_SCRIPT_WEBHOOK_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      alert("¡Solicitud enviada y registrada correctamente!");
      cart = [];
      saveCart();
      orderForm.reset();
      closeCart();
    } catch (err) {
      alert("Hubo un problema enviando la solicitud. Intenta nuevamente.");
    }
    return;
  }

  // Fase 1: abre el cliente de correo con el resumen del pedido
  const lines = [
    `NUEVA SOLICITUD - OUT COURT STORE`,
    `Cliente: ${payload.customer.name}`,
    `Correo: ${payload.customer.email}`,
    `Teléfono: ${payload.customer.phone}`,
    payload.customer.notes ? `Notas: ${payload.customer.notes}` : "",
    ``,
    `Productos:`,
    ...payload.items.map(
      (i) =>
        `- ${i.qty}x ${i.name} (${i.variant}) = $${(i.price * i.qty).toFixed(2)}`,
    ),
    ``,
    `Total estimado: $${total.toFixed(2)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const mailtoLink = `mailto:${encodeURIComponent(STORE_EMAIL)}?subject=${encodeURIComponent(
    `Solicitud Out Court Store - ${payload.customer.name}`,
  )}&body=${encodeURIComponent(lines)}`;

  window.location.href = mailtoLink;
});
