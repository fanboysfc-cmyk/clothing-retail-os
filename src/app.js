import { NAVIGATION, escapeHtml, formatCurrency, getCurrentPage, isStrongPassword, POS_TEST_CATEGORY, POS_TEST_PRODUCTS, POS_TEST_STOCK_TARGET } from "./core.js";

const API_BASE = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
  ? "http://127.0.0.1:8001"
  : "https://clothing-retail-os-api.onrender.com";

const icons = {
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"></rect><rect x="13.5" y="3.5" width="7" height="7" rx="1"></rect><rect x="3.5" y="13.5" width="7" height="7" rx="1"></rect><rect x="13.5" y="13.5" width="7" height="7" rx="1"></rect>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"></path><circle cx="7.5" cy="7.5" r="1"></circle>',
  boxes: '<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"></path><path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21"></path>',
  "shopping-bag": '<path d="M5 8h14l1 13H4L5 8Z"></path><path d="M9 9V6a3 3 0 0 1 6 0v3"></path>',
  truck: '<path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"></path><circle cx="7.5" cy="18" r="1.5"></circle><circle cx="17.5" cy="18" r="1.5"></circle>',
  receipt: '<path d="M5 3h18v18l-3-2-4 2-4-2-3 2V3Z"></path><path d="M8 8h8M8 12h8M8 16h4"></path>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"></path><circle cx="9.5" cy="7" r="4"></circle><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"></path>',
  user: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  chart: '<path d="M3 3v18h18"></path><path d="m7 14 4-4 4 3 6-7"></path>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"></path>',
  settings: '<circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3"></path>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.2 4.2"></path>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"></path>',
  alert: '<path d="m10.3 4.2-7 12.1A2 2 0 0 0 5 19.3h14a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"></path><path d="M12 9v4M12 16h.01"></path>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"></path>',
  plus: '<path d="M12 5v14M5 12h14"></path>',
  edit: '<path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>',
  trash: '<path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6M10 10v7M14 10v7"></path>',
};

const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] ?? icons.grid}</svg>`;
const main = document.querySelector("#main-content");
const toastRegion = document.querySelector("#toast-region");
const recordDialog = document.querySelector("#record-dialog");
const recordForm = document.querySelector("#record-form");

let supabase;
let session;
let membership;
let business;
let branch;
let location;

function toast(message, kind = "success") {
  const node = document.createElement("div");
  node.className = `toast toast-${kind}`;
  node.textContent = message;
  toastRegion.replaceChildren(node);
  window.setTimeout(() => node.remove(), 4200);
}

function userFacingError(error, fallback = "The action could not be completed. Please check the details and try again.") {
  const message = String(error?.message || "").trim();
  const safeMessages = [
    "Email or password is incorrect",
    "Password must be 8+ characters with uppercase, lowercase, number and symbol",
    "Passwords do not match",
    "Too many authentication attempts. Try again later.",
    "Account creation is temporarily rate limited. Try again shortly.",
    "The account could not be created",
    "If the account exists, password reset instructions will be sent.",
    "Account created. Continue to shop setup.",
    "A unique Idempotency-Key header is required",
    "Allow pop-ups to print the receipt",
  ];
  return safeMessages.includes(message) ? message : fallback;
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await response.text();
  let body = {};
  if (text) {
    try { body = JSON.parse(text); } catch { body = { detail: text }; }
  }
  if (!response.ok) throw new Error(body.detail || `Request failed (${response.status})`);
  return body;
}

async function data(table, params = {}) {
  const search = new URLSearchParams(params);
  return api(`/api/v1/data/${table}?${search}`);
}

async function rpc(name, body) {
  return api(`/api/v1/rpc/${name}`, { method: "POST", body: JSON.stringify(body) });
}

async function insertRecord(table, values) {
  return api(`/api/v1/data/${table}`, { method: "POST", body: JSON.stringify(values) });
}

async function updateRecord(table, id, values) {
  return api(`/api/v1/data/${table}?id=${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(values) });
}

async function deleteRecord(table, id) {
  return api(`/api/v1/data/${table}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
}

function navLink(item, active) {
  return `<a class="nav-link${active === item.id ? " is-active" : ""}" href="#${item.id}" data-page="${item.id}"${active === item.id ? ' aria-current="page"' : ""}>
    ${icon(item.icon)}<span class="nav-label">${escapeHtml(item.label)}</span>
  </a>`;
}

function setNavigation(page) {
  document.querySelector("#desktop-navigation").innerHTML = NAVIGATION.map((item) => navLink(item, page)).join("");
  document.querySelector("#mobile-menu-links").innerHTML = NAVIGATION.map((item) => navLink(item, page)).join("");
  const mobileItems = ["overview", "pos", "inventory"];
  document.querySelector("#mobile-navigation").innerHTML =
    NAVIGATION.filter((item) => mobileItems.includes(item.id)).map((item) => navLink(item, page)).join("") +
    `<button class="mobile-more" type="button" data-open-mobile-menu aria-haspopup="dialog">${icon("menu")}<span>More</span></button>`;
}

function pageHeader(title, eyebrow, subtitle, action = "") {
  return `<div class="page-heading">
    <div><div class="eyebrow">${escapeHtml(eyebrow)}</div><h1 tabindex="-1">${escapeHtml(title)}</h1><p class="page-subtitle">${escapeHtml(subtitle)}</p></div>
    ${action}
  </div>`;
}

function openRecord(title, fields, initial, submit) {
  recordForm.innerHTML = `<div class="sheet-heading"><h2 id="record-dialog-title">${escapeHtml(title)}</h2><button class="icon-button" type="button" data-close-record aria-label="Close">×</button></div>
    <div class="record-fields">${fields.map((field) => {
      let value = initial?.[field.name] ?? "";
      if (field.type === "datetime-local" && value) {
        const date = new Date(value);
        if (!Number.isNaN(date.getTime())) value = date.toISOString().slice(0, 16);
      }
      if (field.type === "select") {
        return `<label>${escapeHtml(field.label)}<select name="${escapeHtml(field.name)}" ${field.required ? "required" : ""}>
          <option value="">Select ${escapeHtml(field.label.toLowerCase())}</option>
          ${field.options.map((option) => `<option value="${escapeHtml(option.value)}" ${String(option.value) === String(value) ? "selected" : ""}>${escapeHtml(option.label)}</option>`).join("")}
        </select></label>`;
      }
      if (field.type === "textarea") return `<label>${escapeHtml(field.label)}<textarea name="${escapeHtml(field.name)}" ${field.required ? "required" : ""}>${escapeHtml(value)}</textarea></label>`;
      if (field.type === "file") return `<label>${escapeHtml(field.label)}<input type="file" name="${escapeHtml(field.name)}" accept="image/jpeg,image/png,image/webp"></label>`;
      return `<label>${escapeHtml(field.label)}<input name="${escapeHtml(field.name)}" type="${field.type || "text"}" value="${escapeHtml(value)}" ${field.required ? "required" : ""} ${field.min !== undefined ? `min="${field.min}"` : ""} step="${field.step || "1"}"></label>`;
    }).join("")}</div>
    <div class="dialog-actions"><button class="button secondary" type="button" data-close-record>Cancel</button><button class="button primary" type="submit">${escapeHtml(initial ? "Save changes" : "Create")}</button></div>`;
  recordDialog.showModal();
  recordForm.querySelectorAll("[data-close-record]").forEach((button) => {
    button.addEventListener("click", () => recordDialog.close());
  });
  recordForm.onsubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(recordForm);
    const values = Object.fromEntries(formData.entries());
    fields.forEach((field) => {
      if (field.type === "number" && values[field.name] !== "") values[field.name] = Number(values[field.name]);
    });
    try {
      await submit(values, formData);
      recordDialog.close();
      await renderPage();
      toast(initial ? "Changes saved" : "Record created");
    } catch (error) {
      toast(userFacingError(error), "error");
    }
  };
}

async function authScreen() {
  function renderAuth(mode) {
    const isSignUp = mode === "signup";
    const isReset = mode === "reset";
    main.setAttribute("aria-busy", "false");
    main.innerHTML = `<section class="auth-card">
      <div class="auth-brand"><span class="brand-mark">SP</span><strong>RetailOS</strong></div>
      <h1>${isSignUp ? "Create account" : isReset ? "Reset password" : "Sign in"}</h1>
      <p>${isSignUp ? "Create your secure RetailOS employee account." : isReset ? "Enter your account email to receive reset instructions." : "Use your authorised employee account."}</p>
      <form id="auth-form">
        <label>Email<input id="auth-email" name="email" type="email" autocomplete="email" maxlength="254" required></label>
        ${isReset ? "" : `<div class="auth-password-group"><label for="auth-password">Password</label><div class="auth-password-field"><input id="auth-password" name="password" type="password" autocomplete="${isSignUp ? "new-password" : "current-password"}" minlength="${isSignUp ? "8" : "1"}" maxlength="128" required><button class="auth-password-toggle" type="button" data-password-toggle aria-controls="auth-password" aria-label="Show password" aria-pressed="false">Show</button></div></div>`}
        ${isSignUp ? `<div class="auth-password-group"><label for="auth-password-confirm">Confirm password</label><div class="auth-password-field"><input id="auth-password-confirm" name="password_confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required><button class="auth-password-toggle" type="button" data-password-toggle aria-controls="auth-password-confirm" aria-label="Show confirmation password" aria-pressed="false">Show</button></div></div>
          <p class="auth-password-hint">Passwords require 8+ characters, uppercase, lowercase, number and symbol.</p>` : ""}
        <button class="button primary auth-primary" type="submit">${isSignUp ? "Create account" : isReset ? "Send reset email" : "Sign in securely"}</button>
      </form>
      <div class="auth-actions">
        ${isSignUp ? `<button type="button" id="auth-back-signin">Back to sign in</button>` : `<button type="button" id="auth-create">Create account</button>`}
        ${isReset ? `<button type="button" id="auth-back-signin-reset">Back to sign in</button>` : `<button type="button" id="auth-reset">Reset password</button>`}
      </div>
    </section>`;

    document.querySelector("#auth-create")?.addEventListener("click", () => renderAuth("signup"));
    document.querySelector("#auth-reset")?.addEventListener("click", () => renderAuth("reset"));
    document.querySelector("#auth-back-signin")?.addEventListener("click", () => renderAuth("signin"));
    document.querySelector("#auth-back-signin-reset")?.addEventListener("click", () => renderAuth("signin"));

    document.querySelectorAll("[data-password-toggle]").forEach((toggle) => {
      const input = document.getElementById(toggle.getAttribute("aria-controls"));
      if (!input) return;
      toggle.addEventListener("click", () => {
        const isVisible = input.type === "password";
        input.type = isVisible ? "text" : "password";
        toggle.textContent = isVisible ? "Hide" : "Show";
        toggle.setAttribute("aria-label", `${isVisible ? "Hide" : "Show"} ${input.name === "password_confirm" ? "confirmation password" : "password"}`);
        toggle.setAttribute("aria-pressed", String(isVisible));
      });
    });

    document.querySelector("#auth-form").onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const email = String(form.get("email")).trim();
      const password = String(form.get("password") || "");
      const passwordConfirm = String(form.get("password_confirm") || "");
      const button = event.currentTarget.querySelector("button");

      if (isSignUp && password !== passwordConfirm) {
        toast("Passwords do not match.", "error");
        document.querySelector("#auth-password-confirm")?.focus();
        return;
      }
      if (isSignUp) {
        if (!isStrongPassword(password)) {
          toast("Password must be 8+ characters with uppercase, lowercase, number and symbol.", "error");
          document.querySelector("#auth-password")?.focus();
          return;
        }
      }

      button.disabled = true;
      button.textContent = isSignUp ? "Creating account…" : isReset ? "Sending…" : "Signing in…";
      try {
        if (isReset) {
          const response = await api("/api/v1/auth/reset", {
            method: "POST",
            body: JSON.stringify({ email }),
          });
          toast(response.message);
          return;
        }

        if (isSignUp) {
          const response = await api("/api/v1/auth/signup", {
            method: "POST",
            body: JSON.stringify({ email, password }),
          });
          toast(response.message);
          if (response.access_token && response.refresh_token) {
            await supabase.auth.setSession({
              access_token: response.access_token,
              refresh_token: response.refresh_token,
            });
            session = await supabase.auth.getSession().then((result) => result.data.session);
            await loadWorkspace();
            await renderPage();
          }
          return;
        }

        const response = await api("/api/v1/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        await supabase.auth.setSession({
          access_token: response.access_token,
          refresh_token: response.refresh_token,
        });
        session = await supabase.auth.getSession().then((result) => result.data.session);
        await loadWorkspace();
        await renderPage();
        toast("Signed in securely");
      } catch (error) {
        toast(userFacingError(error), "error");
      } finally {
        button.disabled = false;
        button.textContent = isSignUp ? "Create account" : isReset ? "Send reset email" : "Sign in securely";
        const passwordInput = document.querySelector("#auth-password");
        if (passwordInput) passwordInput.value = "";
        const confirmInput = document.querySelector("#auth-password-confirm");
        if (confirmInput) confirmInput.value = "";
        document.querySelectorAll("[data-password-toggle]").forEach((toggle) => {
          const input = document.getElementById(toggle.getAttribute("aria-controls"));
          if (!input) return;
          input.type = "password";
          toggle.textContent = "Show";
          toggle.setAttribute("aria-label", input.name === "password_confirm" ? "Show confirmation password" : "Show password");
          toggle.setAttribute("aria-pressed", "false");
        });
      }
    };
  }

  renderAuth("signin");
}

async function onboardingScreen() {
  main.setAttribute("aria-busy", "false");
  main.innerHTML = `<section class="panel onboarding"><h1>Set up your shop</h1><p>Create the first business and branch. This creates the owner account and a main stock location.</p>
    <form id="onboarding-form"><label>Business name<input name="business_name" required minlength="2"></label>
    <label>First branch<input name="branch_name" required minlength="2"></label>
    <button class="button primary" type="submit">Create shop</button></form></section>`;
  document.querySelector("#onboarding-form").onsubmit = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api("/api/v1/bootstrap", { method:"POST", body:JSON.stringify(values) });
      await loadWorkspace();
      await renderPage();
      toast("Shop setup complete");
    } catch (error) {
      toast(userFacingError(error), "error");
    }
  };
}

async function loadWorkspace() {
  membership = (await data("memberships", { select: "*", is_active: "eq.true", limit: "1" }))[0] || null;
  if (!membership) {
    business = null;
    branch = null;
    location = null;
    return;
  }
  const businesses = await data("businesses", { id: `eq.${membership.business_id}` });
  const branches = await data("branches", { id: `eq.${membership.branch_id}` });
  const locations = await data("stock_locations", { branch_id: `eq.${membership.branch_id}` });
  business = businesses[0] || null;
  branch = branches[0] || null;
  location = locations[0] || null;
}

async function renderOverview() {
  const [products, variants, sales, movements, lowStock] = await Promise.all([
    data("products", { select: "id", is_active: "eq.true" }),
    data("product_variants", { select: "id", is_active: "eq.true" }),
    data("sales", { select: "id,total,status", status: "eq.completed" }),
    data("inventory_movements", { select: "id", order: "created_at.desc", limit: "8" }),
    data("inventory_balances", { select: "quantity", quantity: "lte.5" }),
  ]);
  const salesTotal = sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  const metrics = [
    ["Sales", formatCurrency(salesTotal)],
    ["Orders", String(sales.length)],
    ["Products", String(products.length)],
    ["Low stock", String(lowStock.length)],
  ];
  return `<section class="metric-grid">${metrics.map(([label, value]) => `<article class="metric-card"><div class="metric-top"><span>${label}</span>${icon(label === "Low stock" ? "alert" : "chart")}</div><strong class="metric-value">${value}</strong></article>`).join("")}</section>
    <section class="content-grid"><article class="panel"><div class="panel-heading"><div><h2>Recent stock movements</h2><p>Server-recorded inventory ledger</p></div></div>
      ${movements.length ? `<div class="activity-list">${movements.map((movement) => `<div class="activity-item"><span class="activity-icon">${icon("boxes")}</span><div><strong>Stock event</strong><span>Movement ${escapeHtml(movement.id)}</span></div></div>`).join("")}</div>` : `<p class="inline-notice">No stock movements yet.</p>`}
    </article></section>`;
}

async function renderProducts() {
  const [products, categories, variants] = await Promise.all([
    data("products", { select: "*", order: "name.asc" }),
    data("categories", { select: "*", order: "name.asc" }),
    data("product_variants", { select: "*", order: "sku.asc" }),
  ]);
  const productsWithImages = await Promise.all(products.map(async (product) => {
    if (!product.image_path) return { ...product, signed_image_url: "" };
    const { data: signed } = await supabase.storage.from("product-images").createSignedUrl(product.image_path, 3600);
    return { ...product, signed_image_url: signed?.signedUrl || "" };
  }));
  const productFields = (initial = null) => [
    { name: "name", label: "Product name", required: true },
    { name: "base_sku", label: "Base SKU", required: true },
    { name: "category_id", label: "Category", type: "select", options: categories.map((item) => ({ value: item.id, label: item.name })) },
    { name: "description", label: "Description", type: "textarea" },
    { name: "image", label: "Product image", type: "file" },
  ];
  const addProduct = () => openRecord("Add product", productFields(), null, async (values, formData) => {
    const image = formData.get("image");
    values.business_id = membership.business_id;
    delete values.image;
    const created = await insertRecord("products", values);
    const product = created[0];
    if (image instanceof File && image.size) {
      const path = `${membership.business_id}/${product.id}/${crypto.randomUUID()}-${image.name}`;
      const { error: uploadError } = await supabase.storage.from("product-images").upload(path, image, { upsert: false });
      if (uploadError) throw new Error(uploadError.message);
      await updateRecord("products", product.id, { image_path: path });
    }
  });
  const addVariant = () => openRecord("Add variant", [
    { name: "product_id", label: "Product", type: "select", required: true, options: products.map((item) => ({ value: item.id, label: item.name })) },
    { name: "sku", label: "SKU", required: true },
    { name: "barcode", label: "Barcode" },
    { name: "size", label: "Size" },
    { name: "colour", label: "Colour" },
    { name: "retail_price", label: "Retail price", type: "number", required: true, min: 0, step: "0.01" },
    { name: "cost_price", label: "Cost price", type: "number", min: 0, step: "0.01" },
  ], null, async (values) => {
    values.business_id = membership.business_id;
    await insertRecord("product_variants", values);
  });
  const action = `<div class="heading-actions"><button class="button secondary" id="add-variant" type="button">${icon("plus")} Variant</button><button class="button primary" id="add-product" type="button">${icon("plus")} Product</button></div>`;
  return `${pageHeader("Products", "Catalogue", "Manage products and clothing variants.", action)}
    <section class="panel listing-panel"><div class="listing-toolbar"><label class="table-search">${icon("search")}<input id="table-search" type="search" placeholder="Search products" autocomplete="off"></label><span class="table-count">${products.length} products</span></div>
      ${productsWithImages.length ? `<div class="product-photo-grid">${productsWithImages.map((product)=>`<article class="product-photo-card">${product.signed_image_url ? `<img src="${escapeHtml(product.signed_image_url)}" alt="${escapeHtml(product.name)}">` : `<div class="product-photo-placeholder">${icon("tag")}</div>`}<div><strong>${escapeHtml(product.name)}</strong><span><code>${escapeHtml(product.base_sku)}</code></span></div></article>`).join("")}</div>` : ""}
      ${renderRows(products, ["name", "base_sku"], [
        ["Name", "name"], ["Base SKU", "base_sku"], ["Status", "is_active"],
      ], "products", (row) => openRecord("Edit product", productFields(row), row, async (values) => {
        delete values.image;
        await updateRecord("products", row.id, { ...values, business_id: membership.business_id });
      }))}
      <h2 class="subsection-title">Variants</h2>
      ${renderRows(variants, ["sku", "size", "colour"], [
        ["SKU", "sku"], ["Size", "size"], ["Colour", "colour"], ["Retail", "retail_price"],
      ], "product_variants", (row) => openRecord("Edit variant", [
        { name: "sku", label: "SKU", required: true },
        { name: "barcode", label: "Barcode" },
        { name: "size", label: "Size" },
        { name: "colour", label: "Colour" },
        { name: "retail_price", label: "Retail price", type: "number", required: true, min: 0, step: "0.01" },
        { name: "cost_price", label: "Cost price", type: "number", min: 0, step: "0.01" },
      ], row, async (values) => updateRecord("product_variants", row.id, values)))}
    </section>`;
  }

function renderRows(rows, searchableFields, columns, table, editRow) {
  if (!rows.length) return `<p class="empty-cell">No records yet.</p>`;
  const includeActions = typeof editRow === "function";
  return `<div class="table-scroll"><table><thead><tr>${columns.map(([label]) => `<th>${escapeHtml(label)}</th>`).join("")}${includeActions ? `<th><span class="visually-hidden">Actions</span></th>` : ""}</tr></thead><tbody>
    ${rows.map((row) => `<tr>${columns.map(([, key]) => {
      let value = row[key];
      if (key === "retail_price" || key === "total" || key === "amount") value = formatCurrency(Number(value || 0));
      if (key === "is_active") value = value ? "Active" : "Inactive";
      return `<td>${escapeHtml(value ?? "")}</td>`;
    }).join("")}${includeActions ? `<td class="row-actions"><button class="icon-button" type="button" data-edit="${escapeHtml(row.id)}" data-table="${escapeHtml(table)}" aria-label="Edit record">${icon("edit")}</button><button class="icon-button destructive" type="button" data-delete="${escapeHtml(row.id)}" data-table="${escapeHtml(table)}" aria-label="Delete record">${icon("trash")}</button></td>` : ""}</tr>`).join("")}
  </tbody></table></div>`;
}

async function renderInventory() {
  const [variants, balances] = await Promise.all([
    data("product_variants", { select: "*", order: "sku.asc" }),
    data("inventory_balances", { select: "*", location_id: `eq.${location.id}` }),
  ]);
  const balanceMap = new Map(balances.map((item) => [item.variant_id, item.quantity]));
  const action = `<button class="button primary" id="inventory-adjust" type="button">${icon("plus")} Stock adjustment</button>`;
  return `${pageHeader("Inventory", "Stock management", "Track variant quantities and append-only movements.", action)}
    <section class="panel listing-panel">${renderRows(variants.map((variant) => ({ ...variant, quantity: balanceMap.get(variant.id) ?? 0 })), ["sku", "size", "colour"], [
      ["SKU", "sku"], ["Size", "size"], ["Colour", "colour"], ["Quantity", "quantity"],
    ], "product_variants", null)}</section>`;
}

async function renderPos() {
  const [variants, balances, products] = await Promise.all([
    data("product_variants", { select: "*", is_active: "eq.true", order: "sku.asc" }),
    data("inventory_balances", { select: "*", location_id: `eq.${location.id}` }),
    data("products", { select: "id,name" }),
  ]);
  const balanceMap = new Map(balances.map((item) => [item.variant_id, item.quantity]));
  const productNames = new Map(products.map((product) => [product.id, product.name]));
  const inStock = variants.filter((variant) => (balanceMap.get(variant.id) ?? 0) > 0);
  const canManageStock = membership.role === "owner" || membership.role === "manager";
  const testCatalogAction = canManageStock
    ? `<button class="button secondary" id="load-pos-test-data" type="button">Load / restore POS test catalog</button>`
    : "";
  const testCatalogNotice = canManageStock
    ? `<p class="inline-notice pos-test-note">Adds fictional products and audited stock to this branch only; it does not create a sale. Use a test branch.</p>`
    : "";
  return `${pageHeader("Point of sale", "Sales", "Select an available variant and confirm a server-checked sale.", testCatalogAction)}${testCatalogNotice}
    <section class="pos-layout"><article class="panel pos-products"><div class="listing-toolbar"><label class="table-search">${icon("search")}<input id="pos-search" type="search" placeholder="Search product or SKU" autocomplete="off"></label></div><div id="pos-catalog">${renderPosCatalog(inStock, balanceMap, productNames)}</div></article>
    <aside class="panel pos-cart"><h2>Sale</h2><div id="pos-cart-items"><p class="empty-cell">No items in this sale.</p></div><label>Discount (GH₵)<input id="pos-discount" type="number" min="0" step="0.01" value="0"></label>
    <label>Payment method<select id="pos-payment-method"><option value="cash">Cash</option><option value="mobile_money">Mobile money</option><option value="card">Card</option></select></label>
    <div class="pos-total"><span>Total</span><strong id="pos-total">GH₵ 0.00</strong></div><button class="button primary pos-submit" id="complete-sale" type="button" disabled>Complete sale</button></aside></section>`;
}

function renderPosCatalog(variants, balanceMap, productNames, query = "") {
  const normalized = query.trim().toLowerCase();
  const rows = variants.filter((variant) => `${productNames.get(variant.product_id) || ""} ${variant.sku} ${variant.size || ""} ${variant.colour || ""}`.toLowerCase().includes(normalized));
  if (!rows.length) return `<p class="empty-cell">No available matching variants.</p>`;
  return `<div class="pos-grid">${rows.map((variant) => `<button class="pos-product" type="button" data-pos-variant="${variant.id}" data-pos-price="${variant.retail_price}" data-pos-sku="${escapeHtml(variant.sku)}" data-pos-product="${escapeHtml(productNames.get(variant.product_id) || "Clothing item")}">
    <strong>${escapeHtml(productNames.get(variant.product_id) || "Clothing item")}</strong><span>${escapeHtml([variant.size, variant.colour].filter(Boolean).join(" · ") || "Standard")}</span><span class="pos-variant-sku">${escapeHtml(variant.sku)}</span><span>${formatCurrency(Number(variant.retail_price))}</span><small>${balanceMap.get(variant.id) ?? 0} available</small>
  </button>`).join("")}</div>`;
}

async function renderCustomers() {
  return renderSimpleEntity("Customers", "Customer profiles and purchase history", "customers", [
    ["Name", "name"], ["Email", "email"], ["Phone", "phone"],
  ], [
    { name: "name", label: "Customer name", required: true },
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone" },
  ]);
}

async function renderSuppliers() {
  return renderSimpleEntity("Suppliers", "Supplier details and procurement history", "suppliers", [
    ["Name", "name"], ["Contact", "contact_name"], ["Email", "email"], ["Phone", "phone"],
  ], [
    { name: "name", label: "Supplier name", required: true },
    { name: "contact_name", label: "Contact name" },
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone" },
    { name: "address", label: "Address", type: "textarea" },
  ]);
}

async function renderSimpleEntity(title, subtitle, table, columns, fields) {
  const rows = await data(table, { select: "*", order: "name.asc" });
  const action = `<button class="button primary" id="add-record" type="button">${icon("plus")} Add</button>`;
  const add = () => openRecord(`Add ${title.toLowerCase().replace(/s$/, "")}`, fields, null, async (values) => {
    await insertRecord(table, { ...values, business_id: membership.business_id });
  });
  return `${pageHeader(title, "Relationships", subtitle, action)}
    <section class="panel listing-panel">${renderRows(rows, ["name", "email", "phone"], columns, table, (row) => openRecord(`Edit ${title.toLowerCase().replace(/s$/, "")}`, fields, row, async (values) => updateRecord(table, row.id, values)))}</section>`;
}

async function renderPurchasing() {
  const [orders, suppliers, variants, orderItems] = await Promise.all([
    data("purchase_orders", { select: "*", order: "created_at.desc" }),
    data("suppliers", { select:"*", order:"name.asc" }),
    data("product_variants", { select:"*", order:"sku.asc" }),
    data("purchase_order_items", { select:"*" }),
  ]);
  const action = `<button class="button primary" id="add-purchase-order" type="button">${icon("plus")} Purchase order</button>`;
  return `${pageHeader("Purchasing", "Procurement", "Create purchase orders and record partial or complete deliveries.", action)}
    <section class="panel listing-panel">${renderRows(orders, ["reference", "status"], [
      ["Reference", "reference"], ["Status", "status"], ["Total", "total_amount"],
    ], "purchase_orders", (row) => openRecord("Edit purchase order", [
      { name:"reference", label:"Reference", required:true },
      { name:"status", label:"Status", type:"select", required:true, options:["draft","ordered","part_received","received","cancelled"].map((value)=>({value,label:value})) },
      { name:"total_amount", label:"Total", type:"number", min:0, step:"0.01" },
    ], row, async (values) => updateRecord("purchase_orders", row.id, values)))}
    <h2 class="subsection-title">Order lines</h2>
    ${orders.length ? `<button class="button secondary" id="add-order-line" type="button">${icon("plus")} Add order line</button>` : ""}
    ${orders.length ? `<button class="button secondary" id="receive-order" type="button">Record delivery</button>` : ""}
    ${renderRows(orderItems.map((item) => ({
      ...item,
      order_reference: orders.find((order) => order.id === item.purchase_order_id)?.reference || "",
      variant_sku: variants.find((variant) => variant.id === item.variant_id)?.sku || "",
    })), ["order_reference", "variant_sku"], [
      ["Order", "order_reference"],
      ["Variant", "variant_sku"],
      ["Ordered", "ordered_quantity"],
      ["Received", "received_quantity"],
      ["Unit cost", "unit_cost"],
    ], "purchase_order_items", (row) => openRecord("Edit order line", [
      { name:"ordered_quantity", label:"Ordered quantity", type:"number", required:true, min:1, step:"1" },
      { name:"unit_cost", label:"Unit cost", type:"number", required:true, min:0, step:"0.01" },
    ], row, async (values) => updateRecord("purchase_order_items", row.id, {
      ordered_quantity:Number(values.ordered_quantity),
      unit_cost:Number(values.unit_cost),
    })))}
    </section>`;
}

async function renderReports() {
  const [sales, expenses, inventory] = await Promise.all([
    data("sales", { select:"status,total,completed_at", status:"eq.completed" }),
    data("expenses", { select:"*", order:"incurred_at.desc" }),
    data("inventory_balances", { select:"quantity" }),
  ]);
  const salesTotal = sales.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const expenseTotal = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const units = inventory.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const action = `<button class="button primary" id="add-expense" type="button">${icon("plus")} Expense</button>`;
  return `${pageHeader("Reports", "Business intelligence", "Reporting based only on current business records.", action)}
    <section class="report-cards"><div><span>Gross sales</span><strong>${formatCurrency(salesTotal)}</strong></div><div><span>Expenses</span><strong>${formatCurrency(expenseTotal)}</strong></div><div><span>Units in stock</span><strong>${units}</strong></div></section>
    <section class="panel listing-panel"><h2>Expenses</h2>${renderRows(expenses, ["category","description"], [
      ["Category","category"],["Description","description"],["Amount","amount"],["Incurred","incurred_at"],
    ], "expenses", (row) => openRecord("Edit expense",[
      {name:"category",label:"Category",required:true},
      {name:"description",label:"Description",type:"textarea"},
      {name:"amount",label:"Amount",type:"number",required:true,min:0,step:"0.01"},
      {name:"incurred_at",label:"Incurred date",type:"datetime-local"},
    ], row, async(values)=>{
      if (values.incurred_at) values.incurred_at=new Date(values.incurred_at).toISOString();
      await updateRecord("expenses",row.id,{...values,amount:Number(values.amount)});
    }))}</section>`;
}

async function renderAssistant() {
  return `${pageHeader("AI Assistant", "Business assistant", "Ask about the current shop data. Responses use only server-supplied aggregates and cannot execute transactions.", "")}
    <section class="panel assistant-panel"><div class="assistant-intro"><span class="assistant-mark">${icon("sparkles")}</span><div><h2>RetailOS assistant</h2><p>Powered by openai/gpt-oss-20b through Groq.</p></div></div>
      <div id="assistant-messages" class="assistant-messages" aria-live="polite"></div>
      <form id="assistant-form" class="assistant-form"><label class="visually-hidden" for="assistant-input">Question</label><input id="assistant-input" name="message" maxlength="2000" placeholder="Ask about sales or stock…" required><button class="button primary" type="submit">Send</button></form></section>`;
}

async function renderSettings() {
  const me = await api("/api/v1/me");
  const memberships = await data("memberships", { select:"*", order:"created_at.asc" });
  const profiles = await data("profiles", { select:"id,display_name" });
  const profileMap = new Map(profiles.map((profile) => [profile.id, profile.display_name]));
  return `${pageHeader("Settings", "Administration", "Account and environment status.", "")}
    <section class="panel settings-panel"><h2>Account</h2><div class="setting-row"><div><strong>Email</strong><span>${escapeHtml(me.email || "")}</span></div></div>
    <div class="setting-row"><div><strong>Business</strong><span>${escapeHtml(business?.name || "Not configured")}</span></div></div>
    <div class="setting-row"><div><strong>Branch</strong><span>${escapeHtml(branch?.name || "Not configured")}</span></div></div>
    <h2 class="subsection-title">Access control</h2>
    ${renderRows(memberships.map((item)=>({
      ...item,
      employee_name: profileMap.get(item.user_id) || item.user_id,
    })), ["employee_name","role"], [
      ["Employee","employee_name"],["Role","role"],["Active","is_active"],
    ], "memberships", membership.role==="owner" ? (row)=>openRecord("Edit employee access",[
      {name:"role",label:"Role",type:"select",required:true,options:[
        {value:"owner",label:"Owner"},
        {value:"manager",label:"Manager"},
        {value:"cashier",label:"Cashier"},
      ]},
      {name:"is_active",label:"Active",type:"select",required:true,options:[
        {value:"true",label:"Active"},
        {value:"false",label:"Inactive"},
      ]},
    ], {...row,is_active:String(row.is_active)},async(values)=>updateRecord("memberships",row.id,{
      role:values.role,
      is_active:values.is_active==="true",
    })) : null)}
    <div class="settings-actions">
      <button class="button secondary" id="open-system-guide" type="button">Open system guide</button>
      <button class="button secondary" id="sign-out" type="button">Sign out</button>
    </div></section>`;
}

async function renderPage() {
  if (!session) return authScreen();
  if (!membership) return onboardingScreen();
  const page = getCurrentPage(window.location.hash);
  setNavigation(page);
  document.querySelector("#topbar-date").textContent = new Intl.DateTimeFormat("en-GH", { weekday:"short", day:"numeric", month:"short", year:"numeric" }).format(new Date());
  main.setAttribute("aria-busy", "true");
  main.innerHTML = pageSkeleton(page);
  try {
    let html;
    if (page === "overview") html = pageHeader("Overview", "Workspace", "Live shop summary.") + await renderOverview();
    else if (page === "products") html = await renderProducts();
    else if (page === "inventory") html = await renderInventory();
    else if (page === "pos") html = await renderPos();
    else if (page === "purchasing") html = await renderPurchasing();
    else if (page === "receipts") html = await renderReceipts();
    else if (page === "customers") html = await renderCustomers();
    else if (page === "suppliers") html = await renderSuppliers();
    else if (page === "reports") html = await renderReports();
    else if (page === "assistant") html = await renderAssistant();
    else html = await renderSettings();
    main.innerHTML = html;
    main.setAttribute("aria-busy", "false");
    document.title = `${pageMetaTitle(page)} · RetailOS`;
    bindPage(page);
  } catch (error) {
    main.innerHTML = `<section class="panel error-state"><h1>Could not load this page</h1><p>This page could not be loaded. Please try again.</p><button class="button secondary" type="button" id="retry-page">Try again</button></section>`;
    main.setAttribute("aria-busy", "false");
    document.querySelector("#retry-page")?.addEventListener("click", renderPage);
  }
}

function pageMetaTitle(page) {
  return NAVIGATION.find((item) => item.id === page)?.label || "Overview";
}

function pageSkeleton(page) {
  const skeleton = (size) => `<span class="skeleton skeleton-${size}"></span>`;
  const header = `<div class="skeleton-page-heading" aria-hidden="true">${skeleton("eyebrow")} ${skeleton("heading")} ${skeleton("copy")}</div>`;
  const metrics = `<div class="skeleton-metrics" aria-hidden="true">${Array.from({ length: 4 }, () => `<div class="skeleton-metric">${skeleton("copy")} ${skeleton("value")}</div>`).join("")}</div>`;
  const rows = Array.from({ length: 5 }, () => `<div class="skeleton-table-row">${skeleton("cell")} ${skeleton("cell")} ${skeleton("cell")} ${skeleton("cell")}</div>`).join("");
  const table = `<section class="panel skeleton-table" aria-hidden="true"><div class="skeleton-toolbar">${skeleton("search")}</div>${rows}</section>`;

  if (page === "pos") {
    return `<section class="loading-surface" role="status" aria-label="Loading point of sale">
      <span class="visually-hidden">Loading point of sale…</span>${header}
      <div class="skeleton-pos-layout" aria-hidden="true"><section class="panel skeleton-pos-catalog">
        <div class="skeleton-toolbar">${skeleton("search")}</div>
        <div class="skeleton-pos-grid">${Array.from({ length: 6 }, () => `<div class="skeleton-pos-card">${skeleton("copy")} ${skeleton("copy")} ${skeleton("cell")}</div>`).join("")}</div>
      </section><aside class="panel skeleton-pos-cart">${skeleton("heading")} ${skeleton("cell")} ${skeleton("cell")} ${skeleton("value")} ${skeleton("search")}</aside></div>
    </section>`;
  }
  if (page === "overview") {
    return `<section class="loading-surface" role="status" aria-label="Loading overview">
      <span class="visually-hidden">Loading overview…</span>${header}${metrics}
      <section class="panel skeleton-overview-panel" aria-hidden="true">${skeleton("heading")} ${skeleton("copy")}${rows}</section>
    </section>`;
  }
  return `<section class="loading-surface" role="status" aria-label="Loading ${escapeHtml(pageMetaTitle(page))}">
    <span class="visually-hidden">Loading ${escapeHtml(pageMetaTitle(page))}…</span>${header}${table}
  </section>`;
}

function bindPage(page) {
  const tableSearch = document.querySelector("#table-search");
  tableSearch?.addEventListener("input", () => {
    const query = tableSearch.value.trim().toLowerCase();
    document.querySelectorAll(".table-scroll tbody tr").forEach((row) => {
      row.hidden = Boolean(query) && !row.textContent.toLowerCase().includes(query);
    });
  });

  if (page === "products") bindProductActions();
  if (page === "inventory") bindInventoryActions();
  if (page === "pos") bindPosActions();
  if (page === "purchasing") bindPurchasingActions();
  if (page === "receipts") bindReceiptActions();
  if (page === "customers" || page === "suppliers") bindSimpleActions(page);
  if (page === "assistant") bindAssistantActions();
  if (page === "reports") bindReportsActions();
  if (page === "settings") bindSettingsActions();
}

function bindProductActions() {
  document.querySelector("#add-product")?.addEventListener("click", async () => {
    const categories = await data("categories", { select: "*", order: "name.asc" });
    openRecord("Add product", [
      { name:"name", label:"Product name", required:true },
      { name:"base_sku", label:"Base SKU", required:true },
      { name:"category_id", label:"Category", type:"select", options:categories.map((item)=>({value:item.id,label:item.name})) },
      { name:"description", label:"Description", type:"textarea" },
      { name:"image", label:"Product image", type:"file" },
    ], null, async (values, formData) => {
      const image = formData.get("image");
      delete values.image;
      values.business_id = membership.business_id;
      const created = await insertRecord("products", values);
      if (image instanceof File && image.size) {
        const path = `${membership.business_id}/${created[0].id}/${crypto.randomUUID()}-${image.name}`;
        const uploaded = await supabase.storage.from("product-images").upload(path, image);
        if (uploaded.error) throw new Error("The image could not be uploaded.");
        await updateRecord("products", created[0].id, { image_path:path });
      }
    });
  });
  document.querySelector("#add-variant")?.addEventListener("click", async () => {
    const products = await data("products", { select:"*", is_active:"eq.true", order:"name.asc" });
    openRecord("Add variant", [
      { name:"product_id", label:"Product", type:"select", required:true, options:products.map((item)=>({value:item.id,label:item.name})) },
      { name:"sku", label:"SKU", required:true },
      { name:"barcode", label:"Barcode" },
      { name:"size", label:"Size" },
      { name:"colour", label:"Colour" },
      { name:"retail_price", label:"Retail price", type:"number", required:true, min:0, step:"0.01" },
      { name:"cost_price", label:"Cost price", type:"number", min:0, step:"0.01" },
    ], null, async (values) => insertRecord("product_variants", { ...values, business_id:membership.business_id }));
  });
  bindRowActions(async (table, id) => {
    const rows = await data(table, { select:"*", id:`eq.${id}` });
    const row = rows[0];
    if (!row) throw new Error("Record not found");
    if (table === "products") {
      const categories = await data("categories", { select:"*", order:"name.asc" });
      openRecord("Edit product", [
        { name:"name", label:"Product name", required:true },
        { name:"base_sku", label:"Base SKU", required:true },
        { name:"category_id", label:"Category", type:"select", options:categories.map((item)=>({value:item.id,label:item.name})) },
        { name:"description", label:"Description", type:"textarea" },
      ], row, async (values) => updateRecord(table, id, values));
    } else {
      openRecord("Edit variant", [
        { name:"sku", label:"SKU", required:true },
        { name:"barcode", label:"Barcode" },
        { name:"size", label:"Size" },
        { name:"colour", label:"Colour" },
        { name:"retail_price", label:"Retail price", type:"number", required:true, min:0, step:"0.01" },
        { name:"cost_price", label:"Cost price", type:"number", min:0, step:"0.01" },
      ], row, async (values) => updateRecord(table, id, values));
    }
  });
}

function bindRowActions(editHandler) {
  document.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", async () => {
    try { await editHandler(button.dataset.table, button.dataset.edit); }
    catch (error) { toast(userFacingError(error), "error"); }
  }));
  document.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", async () => {
    if (!window.confirm("Delete this record? This cannot be undone.")) return;
    try {
      await deleteRecord(button.dataset.table, button.dataset.delete);
      toast("Record deleted");
      await renderPage();
    } catch (error) { toast(userFacingError(error), "error"); }
  }));
}

function bindInventoryActions() {
  document.querySelector("#inventory-adjust")?.addEventListener("click", async () => {
    const variants = await data("product_variants", { select:"*", order:"sku.asc" });
    openRecord("Adjust stock", [
      { name:"variant_id", label:"Variant", type:"select", required:true, options:variants.map((item)=>({value:item.id,label:item.sku})) },
      { name:"quantity_delta", label:"Quantity change", type:"number", required:true, step:"1" },
      { name:"reason", label:"Reason", required:true },
    ], null, async (values) => rpc("adjust_inventory", {
      p_business_id:membership.business_id,
      p_location_id:location.id,
      p_variant_id:values.variant_id,
      p_quantity_delta:Number(values.quantity_delta),
      p_reason:values.reason,
    }));
  });
}

let posCart = new Map();

async function loadPosTestCatalog() {
  const categories = await data("categories", { name: `eq.${POS_TEST_CATEGORY}` });
  const category = categories[0] || (await insertRecord("categories", {
    business_id: membership.business_id,
    name: POS_TEST_CATEGORY,
  }))[0];

  for (const sample of POS_TEST_PRODUCTS) {
    const existingProducts = await data("products", { base_sku: `eq.${sample.baseSku}` });
    const product = existingProducts[0] || (await insertRecord("products", {
      business_id: membership.business_id,
      category_id: category.id,
      name: sample.name,
      base_sku: sample.baseSku,
      description: sample.description,
    }))[0];

    for (const sampleVariant of sample.variants) {
      const existingVariants = await data("product_variants", { sku: `eq.${sampleVariant.sku}` });
      const variant = existingVariants[0] || (await insertRecord("product_variants", {
        business_id: membership.business_id,
        product_id: product.id,
        sku: sampleVariant.sku,
        size: sampleVariant.size,
        colour: sampleVariant.colour,
        retail_price: sampleVariant.retailPrice,
        cost_price: sampleVariant.costPrice,
      }))[0];
      const balances = await data("inventory_balances", {
        variant_id: `eq.${variant.id}`,
        location_id: `eq.${location.id}`,
      });
      const currentQuantity = Number(balances[0]?.quantity || 0);
      const replenishment = POS_TEST_STOCK_TARGET - currentQuantity;
      if (replenishment > 0) {
        await rpc("adjust_inventory", {
          p_business_id: membership.business_id,
          p_location_id: location.id,
          p_variant_id: variant.id,
          p_quantity_delta: replenishment,
          p_reason: "POS test sample stock",
        });
      }
    }
  }
}

function bindPosActions() {
  posCart = new Map();
  document.querySelector("#load-pos-test-data")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Loading test catalog…";
    try {
      await loadPosTestCatalog();
      await renderPage();
      toast("POS test catalog ready with sample stock");
    } catch (error) {
      button.disabled = false;
      button.textContent = "Load / restore POS test catalog";
      toast(userFacingError(error), "error");
    }
  });
  const search = document.querySelector("#pos-search");
  search?.addEventListener("input", async () => {
    try {
      const [variants, balances, products] = await Promise.all([
        data("product_variants", { select:"*", is_active:"eq.true", order:"sku.asc" }),
        data("inventory_balances", { select:"*", location_id:`eq.${location.id}` }),
        data("products", { select:"id,name" }),
      ]);
      const balanceMap = new Map(balances.map((item)=>[item.variant_id,item.quantity]));
      const productNames = new Map(products.map((product)=>[product.id,product.name]));
      document.querySelector("#pos-catalog").innerHTML = renderPosCatalog(
        variants.filter((variant)=>(balanceMap.get(variant.id)??0)>0),
        balanceMap,
        productNames,
        search.value,
      );
      bindPosCatalog();
    } catch (error) {
      toast(userFacingError(error), "error");
    }
  });
  bindPosCatalog();
  document.querySelector("#pos-discount")?.addEventListener("input", updatePosTotal);

  document.querySelector("#complete-sale")?.addEventListener("click", async () => {
    if (!posCart.size) return;
    const button = document.querySelector("#complete-sale");
    button.disabled = true;
    button.textContent = "Confirming…";
    try {
      const discount = Number(document.querySelector("#pos-discount").value || 0);
      const method = document.querySelector("#pos-payment-method").value;
      const items = [...posCart.values()].map((item)=>({variant_id:item.id, quantity:item.quantity}));
      let total = [...posCart.values()].reduce((sum,item)=>sum + item.price*item.quantity,0) - discount;
      total = Math.max(total,0);
      const response = await rpc("complete_sale", {
        p_business_id:membership.business_id,
        p_branch_id:membership.branch_id,
        p_location_id:location.id,
        p_customer_id:null,
        p_receipt_number:`RC-${Date.now()}`,
        p_idempotency_key:crypto.randomUUID(),
        p_discount:discount,
        p_items:items,
        p_payments:[{method,amount:total,external_reference:null}],
      });
      posCart.clear();
      await renderPage();
      toast(`Sale complete · ${response.receipt_number}`);
      if (response.sale_id) openReceipt(response.sale_id);
    } catch (error) {
      toast(userFacingError(error), "error");
      button.disabled = false;
      button.textContent = "Complete sale";
    }
  });
}

function bindPosCatalog() {
  document.querySelectorAll("[data-pos-variant]").forEach((button) => button.addEventListener("click", () => {
    const id = button.dataset.posVariant;
    const existing = posCart.get(id);
    posCart.set(id, {
      id,
      sku:button.dataset.posSku,
      productName:button.dataset.posProduct,
      price:Number(button.dataset.posPrice),
      quantity:(existing?.quantity || 0)+1,
    });
    renderPosCart();
  }));
}

function renderPosCart() {
  const container = document.querySelector("#pos-cart-items");
  if (!container) return;
  if (!posCart.size) {
    container.innerHTML = `<p class="empty-cell">No items in this sale.</p>`;
  } else {
    container.innerHTML = [...posCart.values()].map((item)=>`<div class="cart-row"><div><strong>${escapeHtml(item.productName)}</strong><small>${escapeHtml(item.sku)} · ${formatCurrency(item.price)} each</small></div><div class="cart-quantity"><button type="button" data-cart-minus="${item.id}" aria-label="Decrease quantity">−</button><span>${item.quantity}</span><button type="button" data-cart-plus="${item.id}" aria-label="Increase quantity">+</button></div></div>`).join("");
  }
  container.querySelectorAll("[data-cart-minus]").forEach((button)=>button.addEventListener("click",()=>{
    const item = posCart.get(button.dataset.cartMinus);
    if (item.quantity <= 1) posCart.delete(button.dataset.cartMinus);
    else item.quantity -= 1;
    renderPosCart();
  }));
  container.querySelectorAll("[data-cart-plus]").forEach((button)=>button.addEventListener("click",()=>{
    const item = posCart.get(button.dataset.cartPlus);
    item.quantity += 1;
    renderPosCart();
  }));
  updatePosTotal();
}

function updatePosTotal() {
  const discount = Number(document.querySelector("#pos-discount")?.value || 0);
  const subtotal = [...posCart.values()].reduce((sum,item)=>sum+item.price*item.quantity,0);
  const total = Math.max(subtotal-discount,0);
  document.querySelector("#pos-total").textContent = formatCurrency(total);
  document.querySelector("#complete-sale").disabled = posCart.size === 0;
  const testCatalogButton = document.querySelector("#load-pos-test-data");
  if (testCatalogButton) testCatalogButton.disabled = posCart.size > 0;
}

function bindPurchasingActions() {
  document.querySelector("#add-purchase-order")?.addEventListener("click", async () => {
    const suppliers = await data("suppliers", { select:"*", order:"name.asc" });
    openRecord("Add purchase order", [
      { name:"reference", label:"Order reference", required:true },
      { name:"supplier_id", label:"Supplier", type:"select", required:true, options:suppliers.map((item)=>({value:item.id,label:item.name})) },
      { name:"status", label:"Status", type:"select", required:true, options:["draft","ordered","part_received","received","cancelled"].map((value)=>({value,label:value})) },
      { name:"total_amount", label:"Total", type:"number", required:true, min:0, step:"0.01" },
    ], null, async (values) => insertRecord("purchase_orders", {
      ...values,
      business_id:membership.business_id,
      branch_id:membership.branch_id,
      created_by:session.user.id,
    }));
  });
  document.querySelector("#add-order-line")?.addEventListener("click", async () => {
    const [orders, variants] = await Promise.all([
      data("purchase_orders", { select:"*", order:"created_at.desc" }),
      data("product_variants", { select:"*", order:"sku.asc" }),
    ]);
    openRecord("Add order line", [
      { name:"purchase_order_id", label:"Purchase order", type:"select", required:true, options:orders.map((item)=>({value:item.id,label:item.reference})) },
      { name:"variant_id", label:"Variant", type:"select", required:true, options:variants.map((item)=>({value:item.id,label:item.sku})) },
      { name:"ordered_quantity", label:"Ordered quantity", type:"number", required:true, min:1, step:"1" },
      { name:"unit_cost", label:"Unit cost", type:"number", required:true, min:0, step:"0.01" },
    ], null, async (values) => insertRecord("purchase_order_items", {
      purchase_order_id:values.purchase_order_id,
      variant_id:values.variant_id,
      ordered_quantity:Number(values.ordered_quantity),
      unit_cost:Number(values.unit_cost),
    }));
  });
  document.querySelector("#receive-order")?.addEventListener("click", async () => {
    const [orders, items, variants] = await Promise.all([
      data("purchase_orders", { select:"*", order:"created_at.desc" }),
      data("purchase_order_items", { select:"*" }),
      data("product_variants", { select:"*", order:"sku.asc" }),
    ]);
    openRecord("Record delivery", [
      { name:"purchase_order_id", label:"Purchase order", type:"select", required:true, options:orders.map((item)=>({value:item.id,label:item.reference})) },
      { name:"receipt_reference", label:"Delivery reference", required:true },
      { name:"variant_id", label:"Variant", type:"select", required:true, options:variants.map((item)=>({value:item.id,label:item.sku})) },
      { name:"quantity", label:"Quantity received", type:"number", required:true, min:1, step:"1" },
    ], null, async (values) => {
      const orderItem = items.find((item)=>item.purchase_order_id===values.purchase_order_id && item.variant_id===values.variant_id);
      if (!orderItem) throw new Error("Add this variant to the purchase order before receiving it.");
      await rpc("receive_purchase", {
        p_business_id:membership.business_id,
        p_purchase_order_id:values.purchase_order_id,
        p_location_id:location.id,
        p_receipt_reference:values.receipt_reference,
        p_items:[{variant_id:values.variant_id,quantity:Number(values.quantity)}],
      });
    });
  });
  bindRowActions(async (table,id) => {
    const rows = await data(table, { id:`eq.${id}` });
    if (!rows[0]) throw new Error("Record not found");
    if (table === "purchase_order_items") {
      openRecord("Edit order line", [
        { name:"ordered_quantity", label:"Ordered quantity", type:"number", required:true, min:1, step:"1" },
        { name:"unit_cost", label:"Unit cost", type:"number", required:true, min:0, step:"0.01" },
      ], rows[0], async (values)=>updateRecord(table,id,{
        ordered_quantity:Number(values.ordered_quantity),
        unit_cost:Number(values.unit_cost),
      }));
      return;
    }
    openRecord("Edit purchase order", [
      { name:"reference", label:"Reference", required:true },
      { name:"status", label:"Status", type:"select", required:true, options:["draft","ordered","part_received","received","cancelled"].map((value)=>({value,label:value})) },
      { name:"total_amount", label:"Total", type:"number", min:0, step:"0.01" },
    ], rows[0], async (values)=>updateRecord(table,id,values));
  });
}

async function renderReceipts() {
  const receipts = await data("receipts", { select:"*,sales(*)", order:"issued_at.desc" });
  if (!receipts.length) return `${pageHeader("Receipts","Transactions","Find and review server-issued receipts.","")}<section class="panel"><p class="empty-cell">No receipts yet.</p></section>`;
  return `${pageHeader("Receipts","Transactions","Download or print server-issued receipts.","")}
    <section class="panel listing-panel"><div class="table-scroll"><table><thead><tr><th>Receipt</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead><tbody>
      ${receipts.map((receipt)=>`<tr><td><code>${escapeHtml(receipt.receipt_number)}</code></td><td>${escapeHtml(receipt.sales?.status||"")}</td><td class="numeric">${formatCurrency(Number(receipt.sales?.total||0))}</td><td class="row-actions"><button class="icon-button" type="button" data-download-receipt="${receipt.sale_id}" aria-label="Download PDF">${icon("receipt")}</button><button class="icon-button" type="button" data-print-receipt="${receipt.sale_id}" aria-label="Print receipt">${icon("menu")}</button>${receipt.sales?.status==="completed"?`<button class="button secondary" type="button" data-refund="${receipt.sale_id}">Refund</button>`:""}</td></tr>`).join("")}
    </tbody></table></div></section>`;
}

function bindReceiptActions() {
  document.querySelectorAll("[data-download-receipt]").forEach((button)=>button.addEventListener("click",()=>openReceipt(button.dataset.downloadReceipt,false)));
  document.querySelectorAll("[data-print-receipt]").forEach((button)=>button.addEventListener("click",()=>openReceipt(button.dataset.printReceipt,true)));
  document.querySelectorAll("[data-refund]").forEach((button)=>button.addEventListener("click",async()=>{
    if (!window.confirm("Refund this completed sale and restore its stock?")) return;
    const reason=window.prompt("Refund reason");
    if (!reason?.trim()) return;
    try {
      await rpc("refund_sale",{p_sale_id:button.dataset.refund,p_reason:reason.trim()});
      toast("Sale refunded and stock restored");
      await renderPage();
    } catch(error){toast(userFacingError(error),"error");}
  }));
}

function bindReportsActions() {
  document.querySelector("#add-expense")?.addEventListener("click",()=>{
    openRecord("Add expense",[
      {name:"category",label:"Category",required:true},
      {name:"description",label:"Description",type:"textarea"},
      {name:"amount",label:"Amount",type:"number",required:true,min:0,step:"0.01"},
      {name:"incurred_at",label:"Incurred date",type:"datetime-local"},
    ],null,async(values)=>{
      if (values.incurred_at) values.incurred_at=new Date(values.incurred_at).toISOString();
      await insertRecord("expenses",{...values,business_id:membership.business_id,branch_id:membership.branch_id,created_by:session.user.id});
    });
  });
  bindRowActions(async (table,id)=>{
    const rows=await data(table,{id:`eq.${id}`});
    if (!rows[0]) throw new Error("Expense not found");
    openRecord("Edit expense",[
      {name:"category",label:"Category",required:true},
      {name:"description",label:"Description",type:"textarea"},
      {name:"amount",label:"Amount",type:"number",required:true,min:0,step:"0.01"},
      {name:"incurred_at",label:"Incurred date",type:"datetime-local"},
    ],rows[0],async(values)=>{
      if (values.incurred_at) values.incurred_at=new Date(values.incurred_at).toISOString();
      await updateRecord(table,id,{...values,amount:Number(values.amount)});
    });
  });
}

function openSystemGuide() {
  const guide = [
    ["Overview", "Shows live counts and current shop activity. Its figures come from Supabase records; it does not use illustrative business totals."],
    ["Products", "Creates and edits the main catalogue record, base SKU, category, description and private clothing image. Product variants have separate SKUs, sizes, colours and prices."],
    ["Inventory", "Tracks stock by product variant and stock location. Managers can create audited adjustments; every change is written to the append-only inventory movements ledger."],
    ["POS", "Builds a sales basket, checks available quantity and calls the server-confirmed complete_sale transaction. Owners and managers can load clearly marked fictional POS test products with audited opening stock; loading them does not create sales."],
    ["Purchasing", "Creates supplier purchase orders, order lines and delivery receipts. Partial receiving updates the order and stock once per server-confirmed goods receipt."],
    ["Receipts", "Shows completed or refunded server-issued receipts. RetailOS generates a downloadable PDF and supports opening the document for printing."],
    ["Customers", "Stores customer names and contact details under the current business. Access is limited by RLS and the customer can be added, edited or deleted according to role."],
    ["Suppliers", "Stores supplier profiles and purchase relationships. Supplier records are business-scoped and managed through role-checked API operations."],
    ["Reports", "Calculates sales, expenses and stock totals from verified database records. It provides no fabricated chart or preview data."],
    ["AI Assistant", "Uses openai/gpt-oss-20b through Groq only from the backend. It receives aggregate, permission-checked context and cannot read arbitrary database tables or execute sales, refunds or stock changes."],
    ["Settings", "Shows account, business and branch status. Owners can review employee memberships and change role or active status. Sign-out ends the Supabase session."],
  ];
  const architecture = [
    ["Frontend", "HTML, CSS and JavaScript run on Vercel. It calls only the FastAPI backend for protected operations and Supabase Auth for identity sessions."],
    ["Backend", "FastAPI on Render validates authentication, rate limits auth operations, applies secure headers, allows only known API operations and communicates with Supabase."],
    ["Database", "Supabase PostgreSQL stores the business, branch, catalogue, ledger, sales, payments, receipts and audit records. Row-level security limits every read and write."],
    ["Storage", "Private product-images storage is used for clothing photography. Files are uploaded and signed only for authorized business users."],
    ["Transactions", "The inventory and sales RPCs run in PostgreSQL transactions. Idempotency keys prevent duplicate sales and append-only movements preserve stock history."],
    ["Security", "Strong passwords, rate limiting, secure headers, CORS allow-listing, RLS, RBAC, audit logs, private storage and server-confirmed financial operations protect the system."],
  ];
  document.querySelector("#guide-content").innerHTML = `
    <section class="guide-section"><h3>Business modules</h3>
      ${guide.map(([title, text]) => `<article class="guide-item"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(text)}</p></article>`).join("")}
    </section>
    <section class="guide-section"><h3>Technical components</h3>
      ${architecture.map(([title, text]) => `<article class="guide-item"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(text)}</p></article>`).join("")}
    </section>`;
  document.querySelector("#guide-dialog").showModal();
  document.querySelector("#guide-dialog").onclick = (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  };
}

function bindSettingsActions() {
  document.querySelector("#open-system-guide")?.addEventListener("click", openSystemGuide);
  document.querySelectorAll("[data-close-guide]").forEach((button) => {
    button.addEventListener("click", () => document.querySelector("#guide-dialog").close());
  });
  document.querySelector("#sign-out")?.addEventListener("click", async () => {
    await supabase.auth.signOut();
  });
  if (membership.role === "owner") {
    bindRowActions(async (table,id)=>{
      if (table !== "memberships") return;
      const rows=await data(table,{id:`eq.${id}`});
      if (!rows[0]) throw new Error("Employee access record not found");
      openRecord("Edit employee access",[
        {name:"role",label:"Role",type:"select",required:true,options:[
          {value:"owner",label:"Owner"},
          {value:"manager",label:"Manager"},
          {value:"cashier",label:"Cashier"},
        ]},
        {name:"is_active",label:"Active",type:"select",required:true,options:[
          {value:"true",label:"Active"},
          {value:"false",label:"Inactive"},
        ]},
      ], {...rows[0],is_active:String(rows[0].is_active)},async(values)=>updateRecord(table,id,{
        role:values.role,
        is_active:values.is_active==="true",
      }));
    });
  }
}

async function openReceipt(saleId, print) {
  try {
    const response = await fetch(`${API_BASE}/api/v1/receipts/${saleId}/pdf`, {
      headers:{Authorization:`Bearer ${session.access_token}`},
    });
    if (!response.ok) throw new Error("Receipt PDF could not be generated");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    if (print) {
      const win = window.open("", "_blank");
      if (!win) throw new Error("Allow pop-ups to print the receipt");
      win.document.write(`<iframe src="${url}" style="border:0;width:100%;height:100%"></iframe>`);
      win.document.close();
      win.onload = () => win.print();
    } else {
      const link = document.createElement("a");
      link.href=url;
      link.download=`RetailOS-${saleId}.pdf`;
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
  } catch (error) { toast(userFacingError(error, "The receipt could not be prepared. Please try again."),"error"); }
}

function bindSimpleActions(page) {
  const table = page === "customers" ? "customers" : "suppliers";
  const fields = page === "customers"
    ? [
        {name:"name",label:"Customer name",required:true},
        {name:"email",label:"Email",type:"email"},
        {name:"phone",label:"Phone"},
      ]
    : [
        {name:"name",label:"Supplier name",required:true},
        {name:"contact_name",label:"Contact name"},
        {name:"email",label:"Email",type:"email"},
        {name:"phone",label:"Phone"},
        {name:"address",label:"Address",type:"textarea"},
      ];
  document.querySelector("#add-record")?.addEventListener("click",()=>openRecord(page==="customers"?"Add customer":"Add supplier",fields,null,async(values)=>insertRecord(table,{...values,business_id:membership.business_id})));
  bindRowActions(async (rowTable,id)=>{
    const rows=await data(rowTable,{select:"*",id:`eq.${id}`});
    openRecord(page==="customers"?"Edit customer":"Edit supplier",fields,rows[0],async(values)=>updateRecord(rowTable,id,values));
  });
}

function bindAssistantActions() {
  document.querySelector("#assistant-form")?.addEventListener("submit", async (event)=>{
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const message=String(form.get("message")).trim();
    if (!message) return;
    const messages=document.querySelector("#assistant-messages");
    messages.insertAdjacentHTML("beforeend",`<div class="assistant-message assistant-user">${escapeHtml(message)}</div>`);
    const submitButton = formElement.querySelector("button");
    submitButton.disabled=true;
    try {
      const response=await api("/api/v1/ai",{method:"POST",body:JSON.stringify({message})});
      messages.insertAdjacentHTML("beforeend",`<div class="assistant-message assistant-answer">${escapeHtml(response.answer)}</div>`);
      formElement.reset();
    } catch(error) {
      messages.insertAdjacentHTML("beforeend",`<div class="assistant-message assistant-error">${escapeHtml(userFacingError(error, "The assistant is temporarily unavailable. Please try again."))}</div>`);
    } finally {
      submitButton.disabled=false;
    }
  });
}

async function initialize() {
  main.setAttribute("aria-busy", "true");
  main.innerHTML = pageSkeleton("overview");
  const config = await api("/api/v1/config");
  supabase = window.supabase.createClient(config.supabase_url, config.supabase_anon_key);
  const initial = await supabase.auth.getSession();
  session = initial.data.session;
  if (session) {
    await loadWorkspace();
  }
  await renderPage();

  supabase.auth.onAuthStateChange(async (_event, nextSession) => {
    session = nextSession;
    if (session) await loadWorkspace();
    else membership = null;
    await renderPage();
  });

  document.querySelector("#open-command-menu")?.addEventListener("click", openCommandMenu);
  document.querySelector("#sidebar-toggle")?.addEventListener("click", (event)=>{
    const collapsed=document.body.classList.toggle("sidebar-collapsed");
    localStorage.setItem("retailos-sidebar-collapsed",String(collapsed));
    event.currentTarget.setAttribute("aria-label",collapsed?"Expand sidebar":"Collapse sidebar");
  });
  document.body.addEventListener("click",(event)=>{
    if (event.target.closest("[data-open-mobile-menu]")) document.querySelector("#mobile-menu-dialog").showModal();
    if (event.target.closest("[data-close-mobile-menu]")) document.querySelector("#mobile-menu-dialog").close();
  });
  document.querySelectorAll("[data-close-record]").forEach((button)=>button.addEventListener("click",()=>recordDialog.close()));
  recordDialog?.addEventListener("click",(event)=>{ if(event.target===recordDialog) recordDialog.close(); });
  document.addEventListener("keydown",(event)=>{
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){
      event.preventDefault();
      openCommandMenu();
    }
  });
  window.addEventListener("hashchange",renderPage);
  if(localStorage.getItem("retailos-sidebar-collapsed")==="true") document.body.classList.add("sidebar-collapsed");
}

function openCommandMenu() {
  const dialog=document.querySelector("#command-dialog");
  const input=document.querySelector("#command-input");
  const results=document.querySelector("#command-results");
  dialog.showModal();
  input.value="";
  const render=(query="")=>{
    const normalized=query.trim().toLowerCase();
    results.innerHTML=NAVIGATION.filter((item)=>item.label.toLowerCase().includes(normalized)).map((item)=>`<a class="command-result" href="#${item.id}" data-close-command>${icon(item.icon)}<span>${escapeHtml(item.label)}</span><kbd>↵</kbd></a>`).join("") || `<p class="command-empty">No pages found.</p>`;
  };
  render();
  input.oninput=()=>render(input.value);
  dialog.onclick=(event)=>{ if(event.target===dialog) dialog.close(); };
  results.onclick=(event)=>{ if(event.target.closest("[data-close-command]")) dialog.close(); };
  input.focus();
}

initialize().catch((error)=>{
  main.setAttribute("aria-busy", "false");
  main.innerHTML=`<section class="panel error-state"><h1>RetailOS could not start</h1><p>The app could not connect to its secure services. Please try again.</p><button class="button secondary" type="button" onclick="location.reload()">Try again</button></section>`;
});

