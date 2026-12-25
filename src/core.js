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
  return value.length >= 12
    && /[a-z]/.test(value)
    && /[A-Z]/.test(value)
    && /\d/.test(value)
    && /[^A-Za-z0-9]/.test(value);
}
