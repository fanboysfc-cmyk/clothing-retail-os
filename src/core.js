export const NAVIGATION = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "products", label: "Products", icon: "tag" },
  { id: "inventory", label: "Inventory", icon: "boxes" },
  { id: "pos", label: "POS", icon: "shopping-bag" },
  { id: "purchasing", label: "Purchasing", icon: "truck" },
  { id: "receipts", label: "Receipts", icon: "receipt" },
  { id: "suppliers", label: "Suppliers", icon: "users" },
  { id: "customers", label: "Customers", icon: "user" },
  { id: "reports", label: "Reports", icon: "chart" },
  { id: "assistant", label: "AI Assistant", icon: "sparkles" },
  { id: "settings", label: "Settings", icon: "settings" }
];

export const POS_TEST_CATEGORY = "RetailOS POS Test Data";
export const POS_TEST_STOCK_TARGET = 8;
export const POS_TEST_PRODUCTS = [
  {
    name: "POS Test Classic Tee",
    baseSku: "POS-TEST-TEE",
    description: "Fictional clothing sample for testing the point of sale.",
    variants: [
      { sku: "POS-TEST-TEE-BLK-S", size: "S", colour: "Black", retailPrice: 89.9, costPrice: 42 },
      { sku: "POS-TEST-TEE-WHT-M", size: "M", colour: "White", retailPrice: 89.9, costPrice: 42 }
    ]
  },
  {
    name: "POS Test Everyday Hoodie",
    baseSku: "POS-TEST-HOODIE",
    description: "Fictional clothing sample for testing the point of sale.",
    variants: [
      { sku: "POS-TEST-HOODIE-GRY-M", size: "M", colour: "Grey", retailPrice: 199.9, costPrice: 108 },
      { sku: "POS-TEST-HOODIE-BLK-L", size: "L", colour: "Black", retailPrice: 199.9, costPrice: 108 }
    ]
  },
  {
    name: "POS Test Straight Jeans",
    baseSku: "POS-TEST-JEANS",
    description: "Fictional clothing sample for testing the point of sale.",
    variants: [
      { sku: "POS-TEST-JEANS-IND-32", size: "32", colour: "Indigo", retailPrice: 249.9, costPrice: 137 },
      { sku: "POS-TEST-JEANS-IND-34", size: "34", colour: "Indigo", retailPrice: 249.9, costPrice: 137 }
    ]
  }
];

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export function filterRows(rows, query, fields) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return rows;

  return rows.filter((row) =>
    fields.some((field) =>
      String(row[field] ?? "").toLocaleLowerCase().includes(normalizedQuery)
    )
  );
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    maximumFractionDigits: 2
  }).format(amount).replace("GHS", "GH₵");
}

export function getCurrentPage(hash) {
  const requestedPage = hash.replace(/^#\/?/, "");
  return NAVIGATION.some(({ id }) => id === requestedPage) ? requestedPage : "overview";
}

export function isValidEmail(email) {
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(String(email).trim());
}

export function isStrongPassword(password) {
  const value = String(password);
  return value.length >= 8
    && /[a-z]/.test(value)
    && /[A-Z]/.test(value)
    && /\d/.test(value)
    && /[^A-Za-z0-9]/.test(value);
}
