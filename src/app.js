import { NAVIGATION, escapeHtml, filterRows, formatCurrency, getCurrentPage } from "./core.js";

const icons = {
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"></rect><rect x="13.5" y="3.5" width="7" height="7" rx="1"></rect><rect x="3.5" y="13.5" width="7" height="7" rx="1"></rect><rect x="13.5" y="13.5" width="7" height="7" rx="1"></rect>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"></path><circle cx="7.5" cy="7.5" r="1"></circle>',
  boxes: '<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"></path><path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21"></path>',
  "shopping-bag": '<path d="M5 8h14l1 13H4L5 8Z"></path><path d="M9 9V6a3 3 0 0 1 6 0v3"></path>',
  truck: '<path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"></path><circle cx="7.5" cy="18" r="1.5"></circle><circle cx="17.5" cy="18" r="1.5"></circle>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z"></path><path d="M8 8h8M8 12h8M8 16h4"></path>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"></path><circle cx="9.5" cy="7" r="4"></circle><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"></path>',
  user: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  chart: '<path d="M3 3v18h18"></path><path d="m7 14 4-4 4 3 6-7"></path>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"></path><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"></path>',
  settings: '<circle cx="12" cy="12" r="3"></circle><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9L16 21h-3l-.4-2.1a8 8 0 0 1-1.5-.9l-1.7.6L8 16.2 9.4 15a8 8 0 0 1 0-1.8L8 12l1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9L13 7h3l.4 2.1a8 8 0 0 1 1.5.9l1.7-.6L21 11.8 19.6 13a8 8 0 0 1-.2 2Z"></path>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.2 4.2"></path>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"></path>',
  clock: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>',
  alert: '<path d="m10.3 4.2-7 12.1A2 2 0 0 0 5 19.3h14a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"></path><path d="M12 9v4M12 16h.01"></path>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"></path>'
};

const preview = {
  products: [
    { name: "Classic T-Shirt", category: "Men's Clothing", sku: "TS001-M-BLK", variant: "M · Black", stock: 8, price: 120 },
    { name: "Linen Shirt", category: "Women's Clothing", sku: "LN014-S-WHT", variant: "S · White", stock: 14, price: 260 },
    { name: "Straight-Leg Trousers", category: "Women's Clothing", sku: "TR022-M-BRN", variant: "M · Brown", stock: 3, price: 340 },
    { name: "Everyday Hoodie", category: "Unisex", sku: "HD009-L-GRN", variant: "L · Green", stock: 6, price: 390 },
    { name: "Canvas Tote", category: "Accessories", sku: "AC031-OS-NAT", variant: "One size · Natural", stock: 21, price: 95 }
  ],
  receipts: [
    { name: "RC-2026-0042", category: "Completed", sku: "25 Dec 2026, 14:32", variant: "Cash", stock: 3, price: 480 },
    { name: "RC-2026-0041", category: "Completed", sku: "25 Dec 2026, 14:18", variant: "Mobile money", stock: 2, price: 720 },
    { name: "RC-2026-0040", category: "Refunded", sku: "25 Dec 2026, 13:51", variant: "Card", stock: 1, price: 260 }
  ],
  purchasing: [
    { name: "PO-2026-0018", category: "In transit", sku: "Nyansa Textiles", variant: "Expected 28 Dec", stock: "12 / 20 units", price: 3840 },
    { name: "PO-2026-0017", category: "Part received", sku: "Accra Apparel Co.", variant: "Due 26 Dec", stock: "18 / 30 units", price: 5610 },
    { name: "PO-2026-0016", category: "Received", sku: "Northern Loom", variant: "Received 22 Dec", stock: "24 / 24 units", price: 4320 }
  ],
  customers: [
    { name: "Ama Mensah", category: "Customer", sku: "ama.mensah@example.test", variant: "Last visit 24 Dec", stock: "4 orders", price: 1060 },
    { name: "Kojo Osei", category: "Customer", sku: "kojo.osei@example.test", variant: "Last visit 21 Dec", stock: "2 orders", price: 540 },
    { name: "Esi Boateng", category: "Customer", sku: "esi.boateng@example.test", variant: "Last visit 20 Dec", stock: "7 orders", price: 1840 }
  ],
  suppliers: [
    { name: "Nyansa Textiles", category: "Active", sku: "orders@nyansa.example.test", variant: "Accra", stock: "3 orders", price: 12840 },
    { name: "Accra Apparel Co.", category: "Active", sku: "sales@accraapparel.example.test", variant: "Tema", stock: "2 orders", price: 9610 },
    { name: "Northern Loom", category: "Active", sku: "trade@northernloom.example.test", variant: "Tamale", stock: "1 order", price: 4320 }
  ]
};

const pageMeta = {
  overview: { title: "Overview", eyebrow: "Workspace", subtitle: "Your shop at a glance." },
  products: { title: "Products", eyebrow: "Catalogue", subtitle: "Products, variants and identifiers." },
  inventory: { title: "Inventory", eyebrow: "Stock management", subtitle: "Variant-level stock and low-stock monitoring." },
  pos: { title: "Point of sale", eyebrow: "Sales", subtitle: "Sales are unavailable until a verified backend is connected." },
  purchasing: { title: "Purchasing", eyebrow: "Procurement", subtitle: "Purchase orders and incoming deliveries." },
  receipts: { title: "Receipts", eyebrow: "Transactions", subtitle: "Find and review transaction records." },
  suppliers: { title: "Suppliers", eyebrow: "Relationships", subtitle: "Supplier contacts and purchase history." },
  customers: { title: "Customers", eyebrow: "Relationships", subtitle: "Customer profiles and purchase history." },
  reports: { title: "Reports", eyebrow: "Business intelligence", subtitle: "Sales and stock reporting." },
  assistant: { title: "AI Assistant", eyebrow: "Business assistant", subtitle: "Business data answers will be available when the secure backend is connected." },
  settings: { title: "Settings", eyebrow: "Administration", subtitle: "Access, configuration and environment status." }
};

const iconsSvg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] ?? icons.grid}</svg>`;
const navLink = ({ id, label, icon }, active) => `
  <a class="nav-link${active === id ? " is-active" : ""}" href="#${id}" data-page="${id}"${active === id ? ' aria-current="page"' : ""} aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">
    ${iconsSvg(icon)}<span class="nav-label">${escapeHtml(label)}</span>
  </a>`;

const desktopNav = document.querySelector("#desktop-navigation");
const mobileNav = document.querySelector("#mobile-navigation");
const mobileMenuLinks = document.querySelector("#mobile-menu-links");
const main = document.querySelector("#main-content");
const commandDialog = document.querySelector("#command-dialog");
const commandInput = document.querySelector("#command-input");
const toastRegion = document.querySelector("#toast-region");

function setNavigation(page) {
  desktopNav.innerHTML = NAVIGATION.map((item) => navLink(item, page)).join("");
  mobileMenuLinks.innerHTML = NAVIGATION.map((item) => navLink(item, page)).join("");
  const mobileItems = ["overview", "pos", "inventory"];
  mobileNav.innerHTML = NAVIGATION.filter(({ id }) => mobileItems.includes(id))
    .map((item) => navLink(item, page)).join("") +
    `<button class="mobile-more" type="button" data-open-mobile-menu aria-haspopup="dialog">${iconsSvg("menu")}<span>More</span></button>`;
}

function pageHeader(meta) {
  return `<div class="page-heading">
    <div><div class="eyebrow">${escapeHtml(meta.eyebrow)}</div><h1 tabindex="-1">${escapeHtml(meta.title)}</h1><p class="page-subtitle">${escapeHtml(meta.subtitle)}</p></div>
    <span class="preview-badge"><span aria-hidden="true"></span> Illustrative preview</span>
  </div>`;
}

function renderOverview() {
  const metrics = [
    { label: "Sales", value: "GH₵ 4,250", note: "Illustrative preview" },
    { label: "Orders", value: "32", note: "Illustrative preview" },
    { label: "Products", value: "248", note: "Illustrative preview" },
    { label: "Low stock", value: "7", note: "Illustrative preview", warning: true }
  ];
  const bars = [36, 50, 43, 68, 54, 78, 62, 88, 70, 94, 78, 100];
  return `<section class="metric-grid" aria-label="Illustrative overview metrics">
    ${metrics.map((metric) => `<article class="metric-card">
      <div class="metric-top"><span>${metric.label}</span>${iconsSvg(metric.warning ? "alert" : "chart")}</div>
      <strong class="metric-value${metric.warning ? " metric-warning" : ""}">${metric.value}</strong>
      <span class="metric-note">${metric.note}</span>
    </article>`).join("")}
  </section>
  <section class="content-grid">
    <article class="panel sales-panel">
      <div class="panel-heading"><div><h2>Sales performance</h2><p>Illustrative interface preview — not real business data.</p></div>
        <span class="select-control">This week</span>
      </div>
      <div class="chart-summary"><strong>GH₵ 4,250</strong><span>Preview total · GHS</span></div>
      <div class="chart" role="img" aria-label="Illustrative weekly sales chart, not real business data">
        ${bars.map((height, index) => `<div class="chart-column"><span class="chart-bar${index === 9 ? " is-highlighted" : ""}" style="height:${height}%"></span><span class="chart-label">${["M", "T", "W", "T", "F", "S", "S", "M", "T", "W", "T", "F"][index]}</span></div>`).join("")}
      </div>
    </article>
    <article class="panel activity-panel">
      <div class="panel-heading"><div><h2>Recent activity</h2><p>Example activity · Preview only</p></div></div>
      <div class="activity-list">
        <div class="activity-item"><span class="activity-icon">${iconsSvg("shopping-bag")}</span><div><strong>Sale recorded</strong><span>Receipt RC-2026-0042</span></div><time>2:32 PM</time></div>
        <div class="activity-item"><span class="activity-icon warning-icon">${iconsSvg("alert")}</span><div><strong>Low stock alert</strong><span>3 illustrative variants</span></div><time>1:48 PM</time></div>
        <div class="activity-item"><span class="activity-icon">${iconsSvg("truck")}</span><div><strong>Delivery updated</strong><span>PO-2026-0017 · part received</span></div><time>11:20 AM</time></div>
      </div>
    </article>
  </section>
  <section class="panel table-panel overview-table">
    <div class="panel-heading"><div><h2>Low-stock variants</h2><p>Illustrative preview data · variant-level quantities</p></div><a class="text-link" href="#inventory">View inventory ${iconsSvg("arrow")}</a></div>
    ${renderTable(preview.products.filter((product) => product.stock <= 8), "products")}
  </section>`;
}

function renderTable(rows, kind, query = "") {
  const searchable = filterRows(rows, query, ["name", "category", "sku", "variant"]);
  const columns = kind === "products"
    ? ["Product", "Category", "SKU", "Variant", "Stock", "Price"]
    : ["Name / reference", "Status", "Identifier", "Details", "Units", "Amount"];
  return `<div class="table-scroll"><table><thead><tr>${columns.map((column) => `<th scope="col">${column}</th>`).join("")}</tr></thead><tbody>
    ${searchable.length ? searchable.map((row) => `<tr>
      <th scope="row"><span class="product-name">${escapeHtml(row.name)}</span></th>
      <td><span class="status-pill ${row.category.toLowerCase().includes("refund") ? "status-error" : row.category.toLowerCase().includes("transit") ? "status-info" : ""}">${escapeHtml(row.category)}</span></td>
      <td><code>${escapeHtml(row.sku)}</code></td><td>${escapeHtml(row.variant)}</td>
      <td class="numeric${Number(row.stock) <= 8 ? " stock-low" : ""}">${escapeHtml(row.stock)}</td>
      <td class="numeric">${formatCurrency(row.price)}</td>
    </tr>`).join("") : `<tr><td class="empty-cell" colspan="6">No preview rows match your search.</td></tr>`}
    </tbody></table></div>`;
}

function renderListing(page) {
  const dataKey = page === "inventory" ? "products" : page;
  const rows = preview[dataKey] ?? [];
  const kind = ["products", "inventory"].includes(page) ? "products" : page;
  const searchHint = page === "customers" || page === "suppliers" ? "Search names or contact details" : "Search this preview";
  return `<section class="panel listing-panel">
    <div class="listing-toolbar">
      <label class="table-search">${iconsSvg("search")}<span class="visually-hidden">Search ${escapeHtml(page)}</span><input type="search" id="table-search" placeholder="${searchHint}" autocomplete="off"></label>
      <span class="table-count">${rows.length} illustrative records</span>
    </div>
    <div id="listing-table">${renderTable(rows, kind)}</div>
    <p class="table-disclaimer">Illustrative interface preview — not real business data.</p>
  </section>`;
}

function renderPos() {
  return `<section class="panel empty-state-panel">
    <span class="empty-state-icon">${iconsSvg("shopping-bag")}</span>
    <h2>Sales are safely disabled</h2>
    <p>Connect the authenticated RetailOS API before processing payments or changing stock. This preview will not create or simulate a sale.</p>
    <span class="system-status"><span aria-hidden="true"></span> Backend not connected</span>
  </section>`;
}

function renderReports() {
  return `<section class="panel reports-preview">
    <div class="panel-heading"><div><h2>Sales performance</h2><p>Illustrative interface preview — not real business data.</p></div>
      <span class="select-control" aria-label="Reporting period">This week</span>
    </div>
    <div class="report-cards"><div><span>Gross sales</span><strong>GH₵ 4,250</strong><small>Illustrative preview</small></div><div><span>Orders</span><strong>32</strong><small>Illustrative preview</small></div><div><span>Average order</span><strong>GH₵ 132.81</strong><small>Illustrative preview</small></div></div>
    <p class="inline-notice">Reporting periods are visual controls only until connected to the business API.</p>
  </section>`;
}

function renderAssistant() {
  return `<section class="panel assistant-panel">
    <div class="assistant-intro"><span class="assistant-mark">${iconsSvg("sparkles")}</span><div><h2>Business answers, grounded in your data</h2><p>The assistant needs the permission-checked backend to answer questions. No business data is sent to an AI service from this preview.</p></div></div>
    <div class="assistant-disabled" aria-disabled="true"><span>Ask about sales, stock or reports…</span><button type="button" disabled aria-describedby="assistant-disabled-note">Send</button></div>
    <p class="inline-notice" id="assistant-disabled-note">AI tools are unavailable until the secure API and server-side Groq integration are configured.</p>
  </section>`;
}

function renderSettings() {
  return `<section class="panel settings-panel"><h2>Environment status</h2>
    <div class="setting-row"><div><strong>Application</strong><span>Static frontend preview</span></div><span class="status-pill">Development</span></div>
    <div class="setting-row"><div><strong>Backend API</strong><span>Not connected</span></div><span class="status-pill status-warning">Unavailable</span></div>
    <div class="setting-row"><div><strong>Authentication</strong><span>Supabase Auth integration pending</span></div><span class="status-pill status-warning">Unavailable</span></div>
    <p class="inline-notice">Do not enter real customer, payment or business information in this preview.</p>
  </section>`;
}

function renderPage() {
  const page = getCurrentPage(window.location.hash);
  const meta = pageMeta[page];
  const content = page === "overview" ? renderOverview()
    : ["products", "inventory", "purchasing", "receipts", "customers", "suppliers"].includes(page) ? renderListing(page)
      : page === "pos" ? renderPos()
        : page === "reports" ? renderReports()
          : page === "assistant" ? renderAssistant() : renderSettings();

  const update = () => {
    main.innerHTML = `${pageHeader(meta)}${content}`;
    document.title = `${meta.title} · RetailOS`;
    setNavigation(page);
    document.querySelector("#topbar-date").textContent = new Intl.DateTimeFormat("en-GH", {
      weekday: "short", day: "numeric", month: "short", year: "numeric"
    }).format(new Date());
    bindPageControls(page);
  };

  if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(update);
  } else {
    update();
  }
}

function bindPageControls(page) {
  const search = document.querySelector("#table-search");
  search?.addEventListener("input", () => {
    const key = page === "inventory" ? "products" : page;
    const rows = preview[key] ?? [];
    const kind = ["products", "inventory"].includes(page) ? "products" : page;
    document.querySelector("#listing-table").innerHTML = renderTable(rows, kind, search.value);
  });
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  toastRegion.replaceChildren(toast);
  window.setTimeout(() => toast.remove(), 4200);
}

function openCommandMenu() {
  commandDialog.showModal();
  commandInput.value = "";
  renderCommandResults("");
  commandInput.focus();
}

function renderCommandResults(query) {
  const results = filterRows(NAVIGATION, query, ["label"]);
  document.querySelector("#command-results").innerHTML = results.length
    ? results.map((item) => `<a class="command-result" href="#${item.id}" data-close-command>${iconsSvg(item.icon)}<span>${escapeHtml(item.label)}</span><kbd>↵</kbd></a>`).join("")
    : `<p class="command-empty">No pages found.</p>`;
}

desktopNav.addEventListener("click", () => window.setTimeout(() => document.querySelector("#main-content h1")?.focus(), 0));
document.body.addEventListener("click", (event) => {
  const openMenu = event.target.closest("[data-open-mobile-menu]");
  const closeMenu = event.target.closest("[data-close-mobile-menu]");
  const commandLink = event.target.closest("[data-close-command]");
  if (openMenu) document.querySelector("#mobile-menu-dialog").showModal();
  if (closeMenu) document.querySelector("#mobile-menu-dialog").close();
  if (commandLink) commandDialog.close();
});
document.querySelector("[data-close-mobile-menu]").addEventListener("click", () => document.querySelector("#mobile-menu-dialog").close());
document.querySelector("#open-command-menu").addEventListener("click", openCommandMenu);
commandInput.addEventListener("input", () => renderCommandResults(commandInput.value));
document.querySelector("#sidebar-toggle").addEventListener("click", (event) => {
  const collapsed = document.body.classList.toggle("sidebar-collapsed");
  localStorage.setItem("retailos-sidebar-collapsed", String(collapsed));
  event.currentTarget.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
  event.currentTarget.title = collapsed ? "Expand sidebar" : "Collapse sidebar";
});
commandDialog.addEventListener("click", (event) => {
  if (event.target === commandDialog) commandDialog.close();
});
document.querySelector("#mobile-menu-dialog").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});
document.querySelector("#mobile-menu-dialog").addEventListener("touchstart", (event) => {
  document.querySelector("#mobile-menu-dialog").dataset.touchStartY = String(event.touches[0].clientY);
}, { passive: true });
document.querySelector("#mobile-menu-dialog").addEventListener("touchend", (event) => {
  const start = Number(event.currentTarget.dataset.touchStartY);
  if (start && event.changedTouches[0].clientY - start > 90) event.currentTarget.close();
}, { passive: true });
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openCommandMenu();
  }
  if (event.key === "Escape" && !commandDialog.open && document.querySelector("#mobile-menu-dialog").open) {
    document.querySelector("#mobile-menu-dialog").close();
  }
});

if (localStorage.getItem("retailos-sidebar-collapsed") === "true") {
  document.body.classList.add("sidebar-collapsed");
  document.querySelector("#sidebar-toggle").setAttribute("aria-label", "Expand sidebar");
}
window.addEventListener("hashchange", renderPage);
renderPage();
