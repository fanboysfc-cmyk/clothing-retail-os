import os
from typing import Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://nhiqjhskepffduwmrggs.supabase.co").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY")

app = FastAPI(title="Clothing Retail OS API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("RETAILOS_WEB_ORIGIN", "http://localhost:8000")],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "environment": os.getenv("ENVIRONMENT", "development")}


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


@app.post("/api/v1/sales")
async def create_sale(request: Request, user: dict[str, Any] = Depends(authenticated_user)) -> dict[str, Any]:
    authorization = request.headers.get("Authorization")
    idempotency_key = request.headers.get("Idempotency-Key")
    if not idempotency_key or len(idempotency_key) > 128:
        raise HTTPException(status_code=400, detail="A unique Idempotency-Key header is required")
    body = await request.json()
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
