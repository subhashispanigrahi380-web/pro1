import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from app.api.routes import router
from app.services.gemini_service import configure_gemini

app = FastAPI(title="Memora Backend")

raw_origins = (os.getenv("ALLOWED_ORIGINS") or "").strip()
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-API-Key"],
    )
else:
    # Allow local dev and unpacked/published Chrome extensions by default when ALLOWED_ORIGINS is unset.
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r"^(chrome-extension://.*|http://(localhost|127\.0\.0\.1)(:\d+)?)$",
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-API-Key"],
    )

try:
    configure_gemini()
    print("Gemini API configured successfully.")
except ValueError as e:
    print(f"WARNING: {e}")
    print("AI Mode will fail until GEMINI_API_KEY is set in backend/.env")

app.include_router(router, prefix="/api/v1")

if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8000"))
    reload = os.getenv("RELOAD", "false").lower() == "true"
    uvicorn.run("app.main:app", host=host, port=port, reload=reload)
