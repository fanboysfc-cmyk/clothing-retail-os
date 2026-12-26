import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { NAVIGATION, escapeHtml, filterRows, formatCurrency, getCurrentPage, isValidEmail, isStrongPassword } from "../src/core.js";

test("navigation includes the required operational areas", () => {
  const labels = NAVIGATION.map(({ label }) => label);
  for (const expected of ["Overview", "Products", "Inventory", "POS", "Purchasing", "Reports", "Receipts", "Customers", "Suppliers", "AI Assistant"]) {
    assert.ok(labels.includes(expected), `Missing navigation item: ${expected}`);
  }
});

test("page selection falls back safely for unknown routes", () => {
  assert.equal(getCurrentPage("#inventory"), "inventory");
  assert.equal(getCurrentPage("#/reports"), "reports");
  assert.equal(getCurrentPage("#/unknown"), "overview");
});

test("search is case-insensitive and safely handles apostrophes and missing fields", () => {
  const rows = [{ name: "Ama O'Neil", email: "Ama@example.test" }, { name: "Kojo", email: null }];
  assert.deepEqual(filterRows(rows, "AMA", ["name", "email"]), [rows[0]]);
  assert.deepEqual(filterRows(rows, "o'neil", ["name"]), [rows[0]]);
  assert.deepEqual(filterRows(rows, "no match", ["name", "email"]), []);
  assert.deepEqual(filterRows(rows, " ", ["name"]), rows);
});

test("HTML escaping protects text inserted into page templates", () => {
  assert.equal(escapeHtml(`<img src=x onerror='alert("x")'>`), "&lt;img src=x onerror=&#39;alert(&quot;x&quot;)&#39;&gt;");
});

test("Ghana cedi amounts are formatted with a stable currency marker", () => {
  assert.match(formatCurrency(4250), /GH₵/);
  assert.match(formatCurrency(4250), /4,250/);
});

test("authentication rejects invalid email and weak passwords", () => {
  assert.equal(isValidEmail("cashier@example.com"), true);
  assert.equal(isValidEmail("cashier@"), false);
  assert.equal(isValidEmail("AMA O'NEIL@example.com"), false);
  assert.equal(isStrongPassword("AllLowercase1"), false);
  assert.equal(isStrongPassword("StrongPassword1!"), true);
  assert.equal(isStrongPassword("Abc123!x"), true);
  assert.equal(isStrongPassword("Abc12!x"), false);
});

test("login screen exposes a dedicated create-account form", () => {
  const appSource = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(appSource, /isSignUp \? "Create account"/);
  assert.match(appSource, /name="password_confirm"/);
  assert.match(appSource, /type="email" autocomplete="email"/);
  assert.match(appSource, /minlength="8"/);
  assert.match(appSource, /data-password-toggle aria-controls="auth-password"/);
  assert.match(appSource, /input\.type = isVisible \? "text" : "password"/);
  assert.match(appSource, /aria-pressed", String\(isVisible\)/);
});

test("CRUD requests send an object and modal close handlers are present", () => {
  const appSource = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(appSource, /JSON\.stringify\(values\)/);
  assert.doesNotMatch(appSource, /JSON\.stringify\(\[values\]\)/);
  assert.match(appSource, /recordForm\.querySelectorAll\("\[data-close-record\]"\)/);
});

test("expense, order-line and employee access CRUD surfaces are wired", () => {
  const appSource = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(appSource, /<h2>Expenses<\/h2>/);
  assert.match(appSource, /purchase_order_items/);
  assert.match(appSource, /Access control/);
  assert.match(appSource, /bindSettingsActions/);
});

test("assistant form keeps a stable form reference across async requests", () => {
  const appSource = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(appSource, /const formElement = event\.currentTarget/);
  assert.match(appSource, /formElement\.reset\(\)/);
  assert.doesNotMatch(appSource, /event\.currentTarget\.reset\(\)/);
  assert.match(appSource, /The assistant is temporarily unavailable/);
});

test("system guide explains business and technical components", () => {
  const appSource = fs.readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  const htmlSource = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(appSource, /function openSystemGuide/);
  assert.match(appSource, /Technical components/);
  assert.match(htmlSource, /How RetailOS works/);
  assert.match(htmlSource, /id="guide-dialog"/);
});
