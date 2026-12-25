import os
import io
import uuid
import re
import time
import json
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://nhiqjhskepffduwmrggs.supabase.co").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = "openai/gpt-oss-20b"
ALLOWED_TABLES = {
    "businesses", "branches", "profiles", "memberships", "categories",
    "products", "product_variants", "suppliers", "customers",
    "stock_locations", "inventory_balances", "inventory_movements",
    "purchase_orders", "purchase_order_items", "goods_receipts",
    "goods_receipt_items", "sales", "sale_items", "payments",
    "receipts", "expenses", "audit_logs",
}

app = FastAPI(title="Clothing Retail OS API", version="0.1.0")
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "RETAILOS_WEB_ORIGIN",
        "http://localhost:8000,https://clothing-retail-os.vercel.app",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)

AUTH_ATTEMPTS: dict[str, list[float]] = defaultdict(list)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if os.getenv("ENVIRONMENT") == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


def auth_rate_limit(request: Request, limit: int = 5, window_seconds: int = 900) -> None:
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "unknown").split(",")[0].strip()
    now = time.monotonic()
    events = [timestamp for timestamp in AUTH_ATTEMPTS[ip] if now - timestamp < window_seconds]
    if len(events) >= limit:
        raise HTTPException(status_code=429, detail="Too many authentication attempts. Try again later.")
    events.append(now)
    AUTH_ATTEMPTS[ip] = events


def validate_email(email: str) -> str:
    email = email.strip().lower()
    if len(email) > 254 or not re.fullmatch(r"^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$", email):
        raise HTTPException(status_code=422, detail="Enter a valid email address")
    return email


def validate_password(password: str) -> None:
    if (
        len(password) < 12
        or not re.search(r"[a-z]", password)
        or not re.search(r"[A-Z]", password)
        or not re.search(r"\d", password)
        or not re.search(r"[^A-Za-z0-9]", password)
    ):
        raise HTTPException(
            status_code=422,
            detail="Password must be 12+ characters with uppercase, lowercase, number and symbol",
        )


async def read_json(request: Request) -> dict[str, Any]:
    try:
        body = await request.json()
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise HTTPException(status_code=422, detail="Request body must be valid JSON")
    if not isinstance(body, dict):
        raise HTTPException(status_code=422, detail="Request body must be a JSON object")
    return body


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "environment": os.getenv("ENVIRONMENT", "development"),
        "supabase_configured": bool(SUPABASE_ANON_KEY),
        "groq_configured": bool(GROQ_API_KEY),
    }


async def authenticated_user(authorization: str = Header(...)) -> dict[str, Any]:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Bearer authentication required")
    if not SUPABASE_ANON_KEY:
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")
    token = authorization.removeprefix("Bearer ").strip()
    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"},
        )
    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return response.json()


@app.get("/api/v1/me")
async def me(user: dict[str, Any] = Depends(authenticated_user)) -> dict[str, Any]:
    return {"id": user["id"], "email": user.get("email"), "aud": user.get("aud")}


@app.get("/api/v1/config")
async def public_config() -> dict[str, str]:
    if not SUPABASE_ANON_KEY:
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")
    return {"supabase_url": SUPABASE_URL, "supabase_anon_key": SUPABASE_ANON_KEY}


@app.post("/api/v1/auth/login")
async def auth_login(request: Request) -> dict[str, Any]:
    auth_rate_limit(request)
    body = await read_json(request)
    email = validate_email(str(body.get("email", "")))
    password = str(body.get("password", ""))
    if not password or len(password) > 128:
        raise HTTPException(status_code=422, detail="Enter your password")
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
            headers={
                "apikey": SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
            },
            json={"email": email, "password": password},
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    return response.json()


@app.post("/api/v1/auth/signup")
async def auth_signup(request: Request) -> dict[str, Any]:
    auth_rate_limit(request)
    body = await read_json(request)
    email = validate_email(str(body.get("email", "")))
    password = str(body.get("password", ""))
    validate_password(password)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{SUPABASE_URL}/auth/v1/signup",
            headers={
                "apikey": SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
            },
            json={"email": email, "password": password},
        )
    if response.status_code >= 400:
        provider = response.json() if response.headers.get("content-type", "").startswith("application/json") else {}
        code = provider.get("error_code")
        if response.status_code == 429:
            raise HTTPException(status_code=429, detail="Account creation is temporarily rate limited. Try again shortly.")
        if code in {"email_address_invalid", "weak_password", "signup_disabled"}:
            raise HTTPException(status_code=400, detail="The account could not be created")
        raise HTTPException(status_code=400, detail="The account could not be created")
    payload = response.json()
    return {
        "message": "Account created. Continue to shop setup.",
        "user": payload.get("user"),
        "access_token": payload.get("access_token"),
        "refresh_token": payload.get("refresh_token"),
    }


@app.post("/api/v1/auth/reset")
async def auth_reset(request: Request) -> dict[str, str]:
    auth_rate_limit(request)
    body = await read_json(request)
    email = validate_email(str(body.get("email", "")))
    redirect_to = os.getenv("RETAILOS_WEB_ORIGIN", "https://clothing-retail-os.vercel.app").split(",")[0].strip()
    async with httpx.AsyncClient(timeout=15) as client:
        await client.post(
            f"{SUPABASE_URL}/auth/v1/recover",
            headers={
                "apikey": SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
            },
            json={"email": email, "redirect_to": redirect_to},
        )
    return {"message": "If the account exists, password reset instructions will be sent."}


def supabase_headers(authorization: str) -> dict[str, str]:
    return {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": authorization,
        "Content-Type": "application/json",
    }


@app.post("/api/v1/bootstrap")
async def bootstrap(request: Request, user: dict[str, Any] = Depends(authenticated_user)) -> dict[str, Any]:
    authorization = request.headers["Authorization"]
    body = await read_json(request)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{SUPABASE_URL}/rest/v1/rpc/bootstrap_business",
            headers=supabase_headers(authorization),
            json={
                "p_business_name": body.get("business_name"),
                "p_branch_name": body.get("branch_name"),
            },
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=400, detail=response.text)
    return response.json()


@app.post("/api/v1/rpc/{function_name}")
async def call_rpc(function_name: str, request: Request, user: dict[str, Any] = Depends(authenticated_user)) -> Any:
    allowed = {"complete_sale", "adjust_inventory", "receive_purchase", "refund_sale"}
    if function_name not in allowed:
        raise HTTPException(status_code=404, detail="Function not available")
    authorization = request.headers["Authorization"]
    body = await read_json(request)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{SUPABASE_URL}/rest/v1/rpc/{function_name}",
            headers=supabase_headers(authorization),
            json=body,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=400, detail=response.text)
    return response.json()


@app.get("/api/v1/data/{table}")
async def list_data(
    table: str,
    request: Request,
    select: str = Query("*"),
    order: str | None = None,
    limit: int = Query(1000, ge=1, le=1000),
    user: dict[str, Any] = Depends(authenticated_user),
) -> list[Any]:
    if table not in ALLOWED_TABLES:
        raise HTTPException(status_code=404, detail="Table not available")
    authorization = request.headers["Authorization"]
    params = dict(request.query_params)
    params.pop("select", None)
    params.pop("order", None)
    params.pop("limit", None)
    params["select"] = select
    if order:
        params["order"] = order
    params["limit"] = str(limit)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers=supabase_headers(authorization),
            params=params,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=400, detail=response.text)
    return response.json()


@app.post("/api/v1/data/{table}")
async def insert_data(
    table: str,
    request: Request,
    user: dict[str, Any] = Depends(authenticated_user),
) -> list[Any]:
    if table not in ALLOWED_TABLES:
        raise HTTPException(status_code=404, detail="Table not available")
    if table in {"sales", "sale_items", "payments", "receipts", "inventory_movements", "inventory_balances"}:
        raise HTTPException(status_code=403, detail="Use the server-confirmed transaction API")
    authorization = request.headers["Authorization"]
    body = await read_json(request)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers={**supabase_headers(authorization), "Prefer": "return=representation"},
            params={"select": "*"},
            json=body,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=400, detail=response.text)
    return response.json()


@app.patch("/api/v1/data/{table}")
async def update_data(
    table: str,
    request: Request,
    id: str = Query(...),
    user: dict[str, Any] = Depends(authenticated_user),
) -> list[Any]:
    if table not in ALLOWED_TABLES:
        raise HTTPException(status_code=404, detail="Table not available")
    if table in {"sales", "sale_items", "payments", "receipts", "inventory_movements", "inventory_balances"}:
        raise HTTPException(status_code=403, detail="Use the server-confirmed transaction API")
    authorization = request.headers["Authorization"]
    body = await read_json(request)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.patch(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers={**supabase_headers(authorization), "Prefer": "return=representation"},
            params={"id": f"eq.{id}", "select": "*"},
            json=body,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=400, detail=response.text)
    return response.json()


@app.delete("/api/v1/data/{table}")
async def delete_data(
    table: str,
    request: Request,
    id: str = Query(...),
    user: dict[str, Any] = Depends(authenticated_user),
) -> dict[str, bool]:
    if table not in ALLOWED_TABLES:
        raise HTTPException(status_code=404, detail="Table not available")
    if table in {"sales", "sale_items", "payments", "receipts", "inventory_movements", "inventory_balances"}:
        raise HTTPException(status_code=403, detail="Financial and inventory records cannot be deleted")
    authorization = request.headers["Authorization"]
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.delete(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers=supabase_headers(authorization),
            params={"id": f"eq.{id}"},
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=400, detail=response.text)
    return {"deleted": True}


async def get_business_context(authorization: str) -> dict[str, Any]:
    headers = supabase_headers(authorization)
    endpoints = {
        "products": "products?select=id,name,base_sku,is_active&is_active=eq.true",
        "variants": "product_variants?select=id,sku,size,colour,retail_price,is_active&is_active=eq.true",
        "inventory": "inventory_balances?select=quantity,variant_id,location_id",
        "sales": "sales?select=id,status,subtotal,discount,total,completed_at&status=eq.completed&order=completed_at.desc&limit=100",
    }
    context: dict[str, Any] = {}
    async with httpx.AsyncClient(timeout=15) as client:
        for key, endpoint in endpoints.items():
            response = await client.get(
                f"{SUPABASE_URL}/rest/v1/{endpoint}",
                headers=headers,
            )
            if response.status_code == 200:
                context[key] = response.json()
            else:
                context[key] = []
    return context


@app.post("/api/v1/ai")
async def ai_assistant(request: Request, user: dict[str, Any] = Depends(authenticated_user)) -> dict[str, Any]:
    if not GROQ_API_KEY:
        raise HTTPException(status_code=503, detail="Groq AI is not configured")
    body = await read_json(request)
    prompt = str(body.get("message", "")).strip()
    if not prompt:
        raise HTTPException(status_code=422, detail="A question is required")
    if len(prompt) > 2000:
        raise HTTPException(status_code=422, detail="Question is too long")

    context = await get_business_context(request.headers["Authorization"])
    sales = context["sales"]
    sales_total = sum(float(s.get("total") or 0) for s in sales)
    inventory = context["inventory"]
    low_stock = [item for item in inventory if int(item.get("quantity") or 0) <= 5]
    compact_context = {
        "active_product_count": len(context["products"]),
        "active_variant_count": len(context["variants"]),
        "completed_sales_count": len(sales),
        "completed_sales_total": round(sales_total, 2),
        "low_stock_variant_count": len(low_stock),
    }

    groq_payload = {
        "model": GROQ_MODEL,
        "temperature": 0.2,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are the RetailOS business assistant. Use only the provided aggregate business context. "
                    "Never invent sales, stock, customer or payment data. Never claim to perform financial or inventory "
                    "transactions. If data is insufficient, state exactly what is unavailable. Keep responses concise."
                ),
            },
            {
                "role": "user",
                "content": f"Business context: {compact_context}\n\nQuestion: {prompt}",
            },
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json=groq_payload,
            )
    except httpx.RequestError:
        raise HTTPException(status_code=502, detail="The AI service is temporarily unavailable")
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="The AI provider could not process the request")
    payload = response.json()
    answer = payload.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
    if not answer:
        raise HTTPException(status_code=502, detail="The AI provider returned an empty response")
    return {"answer": answer, "model": GROQ_MODEL}


@app.get("/api/v1/receipts/{sale_id}/pdf")
async def receipt_pdf(sale_id: str, request: Request, user: dict[str, Any] = Depends(authenticated_user)) -> Response:
    authorization = request.headers["Authorization"]
    headers = supabase_headers(authorization)
    async with httpx.AsyncClient(timeout=15) as client:
        sale_response = await client.get(
            f"{SUPABASE_URL}/rest/v1/sales",
            headers=headers,
            params={"id": f"eq.{sale_id}", "select": "*"},
        )
        items_response = await client.get(
            f"{SUPABASE_URL}/rest/v1/sale_items",
            headers=headers,
            params={"sale_id": f"eq.{sale_id}", "select": "*,product_variants(sku,size,colour)"},
        )
        payments_response = await client.get(
            f"{SUPABASE_URL}/rest/v1/payments",
            headers=headers,
            params={"sale_id": f"eq.{sale_id}", "select": "*"},
        )
    if sale_response.status_code >= 400 or items_response.status_code >= 400 or payments_response.status_code >= 400:
        raise HTTPException(status_code=404, detail="Receipt data could not be loaded")
    sales = sale_response.json()
    if not sales:
        raise HTTPException(status_code=404, detail="Receipt not found")
    sale = sales[0]
    items = items_response.json()
    payments = payments_response.json()

    output = io.BytesIO()
    pdf = canvas.Canvas(output, pagesize=A4)
    width, height = A4
    left = 20 * mm
    y = height - 20 * mm

    pdf.setTitle(f"Receipt {sale['receipt_number']}")
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(left, y, "RetailOS")
    y -= 8 * mm
    pdf.setFont("Helvetica", 10)
    pdf.drawString(left, y, f"Receipt: {sale['receipt_number']}")
    y -= 6 * mm
    pdf.drawString(left, y, f"Status: {sale['status']}")
    y -= 6 * mm
    issued = sale.get("completed_at") or sale.get("created_at")
    pdf.drawString(left, y, f"Issued: {issued or 'Unavailable'}")
    y -= 12 * mm

    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(left, y, "Item")
    pdf.drawRightString(width - left, y, "Amount")
    y -= 5 * mm
    pdf.setFont("Helvetica", 9)
    for item in items:
        variant = item.get("product_variants") or {}
        name = " · ".join(
            str(value) for value in (
                variant.get("sku"), variant.get("size"), variant.get("colour")
            ) if value
        ) or "Product"
        pdf.drawString(left, y, f"{name} x {item['quantity']}")
        pdf.drawRightString(width - left, y, f"GH\u20b5 {float(item['line_total']):,.2f}")
        y -= 6 * mm

    y -= 4 * mm
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawRightString(width - left, y, f"Subtotal: GH\u20b5 {float(sale['subtotal']):,.2f}")
    y -= 6 * mm
    pdf.drawRightString(width - left, y, f"Discount: GH\u20b5 {float(sale['discount']):,.2f}")
    y -= 6 * mm
    pdf.drawRightString(width - left, y, f"Total: GH\u20b5 {float(sale['total']):,.2f}")
    y -= 10 * mm
    pdf.setFont("Helvetica", 9)
    for payment in payments:
        pdf.drawString(left, y, f"{payment['method']}: GH\u20b5 {float(payment['amount']):,.2f}")
        y -= 5 * mm
    pdf.setFont("Helvetica-Oblique", 8)
    pdf.drawString(left, 12 * mm, "Generated by RetailOS")
    pdf.save()

    output.seek(0)
    filename = f"{sale['receipt_number'].replace('/', '-')}.pdf"
    return Response(
        content=output.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/v1/sales")
async def create_sale(request: Request, user: dict[str, Any] = Depends(authenticated_user)) -> dict[str, Any]:
    authorization = request.headers.get("Authorization")
    idempotency_key = request.headers.get("Idempotency-Key")
    if not idempotency_key or len(idempotency_key) > 128:
        raise HTTPException(status_code=400, detail="A unique Idempotency-Key header is required")
    body = await read_json(request)
    required = {"business_id", "branch_id", "location_id", "receipt_number", "items", "payments"}
    missing = sorted(required.difference(body))
    if missing:
        raise HTTPException(status_code=422, detail=f"Missing required fields: {', '.join(missing)}")

    payload = {
        "p_business_id": body["business_id"],
        "p_branch_id": body["branch_id"],
        "p_location_id": body["location_id"],
        "p_customer_id": body.get("customer_id"),
        "p_receipt_number": body["receipt_number"],
        "p_idempotency_key": idempotency_key,
        "p_discount": body.get("discount", 0),
        "p_items": body["items"],
        "p_payments": body["payments"],
    }
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{SUPABASE_URL}/rest/v1/rpc/complete_sale",
            headers={
                "apikey": SUPABASE_ANON_KEY,
                "Authorization": authorization,
                "Content-Type": "application/json",
            },
            json=payload,
        )
    if response.status_code >= 400:
        detail = response.text
        if response.status_code == 401:
            raise HTTPException(status_code=401, detail="Sale session is not authorised")
        raise HTTPException(status_code=400, detail=f"Sale could not be completed: {detail}")
    return response.json()
