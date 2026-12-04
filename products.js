const STORE_CURRENCY = "USD";

const PRODUCT_CATEGORIES = {
  paletas: {
    label: "Paletas de Pádel",
    shortLabel: "Paletas",
  },
  grips: {
    label: "Grips",
    shortLabel: "Grips",
  },
  shorts: {
    label: "Shorts",
    shortLabel: "Shorts",
  },
  gorras: {
    label: "Gorras",
    shortLabel: "Gorras",
  },
};

const PRODUCT_STATUS_LABELS = {
  available: "Disponible",
  low_stock: "Últimas unidades",
  out_of_stock: "Agotado",
  coming_soon: "Próximamente",
};

/**
 * Catálogo base.
 * Para conectar fotos reales, coloca el archivo en una carpeta pública (ej. "assets/products/...")
 * y asigna esa ruta en la propiedad `image` de cada producto.
 */
const PRODUCTS = [
  {
    id: "paleta-pro-carbon",
    sku: "OCS-PAL-001",
    name: "Paleta Carbon 12K Control",
    category: "paletas",
    price: 145,
    status: "available",
    badge: "Control 12K",
    image: "",
    imageAlt: "Paleta de pádel Carbon 12K Control",
    description:
      "Forma redonda, núcleo EVA Soft y balance medio para control preciso.",
    variants: ["355g - Negro/Lima", "365g - Negro/Blanco"],
  },
  {
    id: "paleta-power-diamond",
    sku: "OCS-PAL-002",
    name: "Paleta Diamond Attack 3K",
    category: "paletas",
    price: 160,
    status: "available",
    badge: "Potencia 3K",
    image: "",
    imageAlt: "Paleta de pádel Diamond Attack 3K",
    description:
      "Formato diamante para máxima potencia en remates y salidas rápidas.",
    variants: ["365g - Carbón/Gris", "370g - Carbón/Rojo"],
  },
  {
    id: "grip-overgrip-x3",
    sku: "OCS-GRP-001",
    name: "Pack Overgrips Perforados x3",
    category: "grips",
    price: 12,
    status: "available",
    badge: "Pack x3",
    image: "",
    imageAlt: "Pack de 3 overgrips perforados para pádel",
    description:
      "Alta absorción de sudor y tacto antideslizante para partidos intensos.",
    variants: ["Blanco", "Negro", "Lima"],
  },
  {
    id: "short-court-flex",
    sku: "OCS-SHR-001",
    name: "Short Court Flex Pro",
    category: "shorts",
    price: 34,
    status: "available",
    badge: "Dry-Fit",
    image: "",
    imageAlt: "Short deportivo Out Court Flex Pro",
    description:
      "Tejido elástico de secado rápido con bolsillos amplios para pelotas.",
    variants: ["Talla S", "Talla M", "Talla L", "Talla XL"],
  },
  {
    id: "gorra-outcourt-cap",
    sku: "OCS-CAP-001",
    name: "Gorra Out Court Performance",
    category: "gorras",
    price: 24,
    status: "available",
    badge: "Transpirable",
    image: "",
    imageAlt: "Gorra deportiva Out Court Performance",
    description:
      "Paneles transpirables y ajuste trasero para jugar al aire libre.",
    variants: ["Única - Negro", "Única - Blanco"],
  },
];

function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function formatPrice(value) {
  return `$${roundCurrency(value).toFixed(2)}`;
}

function getCategoryLabel(category) {
  return PRODUCT_CATEGORIES[category]?.label || category || "Producto";
}

function getProductStatusInfo(product) {
  const rawStatus = product?.status || "available";
  const status = PRODUCT_STATUS_LABELS[rawStatus] ? rawStatus : "available";
  const isAvailable = status === "available" || status === "low_stock";
  return {
    status,
    label: PRODUCT_STATUS_LABELS[status],
    isAvailable,
  };
}

function normalizeProductVariants(product) {
  const basePrice = roundCurrency(product?.price ?? 0);
  const { isAvailable } = getProductStatusInfo(product);
  const rawVariants = Array.isArray(product?.variants) ? product.variants : [];

  if (rawVariants.length === 0) {
    return [{ label: "Única", price: basePrice, available: isAvailable }];
  }

  return rawVariants.map((variant) => {
    if (typeof variant === "string") {
      return {
        label: variant,
        price: basePrice,
        available: isAvailable,
      };
    }

    const label = String(variant?.label || variant?.name || "Única");
    const price = Number.isFinite(Number(variant?.price))
      ? roundCurrency(variant.price)
      : basePrice;
    const available =
      typeof variant?.available === "boolean"
        ? isAvailable && variant.available
        : isAvailable;

    return { label, price, available };
  });
}
