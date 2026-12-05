from collections import defaultdict, deque
import hmac
import os
from threading import Lock
import time

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from app.models.schemas import ContextRequest, ContextResponse
from app.services.gemini_service import generate_context

router = APIRouter()

_rate_lock = Lock()
_request_timestamps: dict[str, deque[float]] = defaultdict(deque)


def _extract_token(x_api_key: str | None, authorization: str | None) -> str:
    if x_api_key:
        return x_api_key.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return ""


def verify_access_and_rate_limit(
    request: Request,
    x_api_key: str | None = Header(default=None),
    authorization: str | None = Header(default=None),
) -> None:
    """Enforce optional API_ACCESS_TOKEN auth and per-IP sliding-window rate limits."""
    expected_token = (os.getenv("API_ACCESS_TOKEN") or "").strip()
    if expected_token:
        provided = _extract_token(x_api_key, authorization)
        if not provided or not hmac.compare_digest(provided, expected_token):
            raise HTTPException(status_code=401, detail="Invalid or missing access token.")

    try:
        limit = int((os.getenv("RATE_LIMIT_PER_MINUTE") or "20").strip())
    except ValueError:
        limit = 20

    if limit <= 0:
        return

    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    cutoff = now - 60.0

    with _rate_lock:
        timestamps = _request_timestamps[client_ip]
        while timestamps and timestamps[0] <= cutoff:
            timestamps.popleft()
        if len(timestamps) >= limit:
            raise HTTPException(status_code=429, detail="Rate limit exceeded. Please try again shortly.")
        timestamps.append(now)


@router.get("/health")
def health_check():
    return {"status": "ok", "message": "Memora Backend is running!"}


@router.post(
    "/context/generate",
    response_model=ContextResponse,
    dependencies=[Depends(verify_access_and_rate_limit)],
)
def generate_context_route(request: ContextRequest):
    try:
        return generate_context(request)
    except ValueError as ve:
        raise HTTPException(status_code=500, detail=str(ve))
    except Exception as e:
        print(f"Server Error: {e}")
        raise HTTPException(status_code=500, detail="Internal Server Error")
