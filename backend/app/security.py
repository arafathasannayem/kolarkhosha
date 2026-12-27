import base64
import hashlib
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import User


def _password_bytes(password: str) -> bytes:
    # Pre-hash with SHA-256 so bcrypt never silently truncates long/Unicode passwords.
    digest = hashlib.sha256(password.encode("utf-8")).digest()
    return base64.b64encode(digest)


def hash_password(password: str) -> str:
    hashed = bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt(rounds=12))
    return hashed.decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(_password_bytes(password), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(minutes=settings.jwt_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        return None


def set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        max_age=settings.jwt_expire_minutes * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def clear_auth_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def _user_from_request(request: Request, db: Session) -> User | None:
    token = request.cookies.get(settings.cookie_name)
    if not token:
        return None
    user_id = decode_access_token(token)
    if user_id is None:
        return None
    return db.get(User, user_id)


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(settings.cookie_name)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")
    user = _user_from_request(request, db)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    if user.is_banned:
        raise HTTPException(
            status_code=403,
            detail="Your account has been banned. Please contact an administrator.",
        )
    return user


def get_optional_catalog_viewer(
    request: Request, db: Session = Depends(get_db)
) -> User | None:
    """Optional session lookup for public catalog endpoints.

    Guests and customers may browse; seller/admin sessions are blocked.
    """
    user = _user_from_request(request, db)
    if user is None:
        return None
    if user.is_banned:
        raise HTTPException(
            status_code=403,
            detail="Your account has been banned. Please contact an administrator.",
        )
    if user.role != "customer":
        raise HTTPException(
            status_code=403,
            detail="Marketplace browsing is not available for seller or admin accounts",
        )
    return user


def require_roles(*roles: str):
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to perform this action",
            )
        return user

    return dependency


class RateLimiter:
    """Small in-process sliding-window limiter for auth endpoints (single instance MVP)."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self._max = max_requests
        self._window = window_seconds
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            bucket = self._hits.setdefault(key, deque())
            while bucket and now - bucket[0] > self._window:
                bucket.popleft()
            if len(bucket) >= self._max:
                return False
            bucket.append(now)
            if len(self._hits) > 5000:
                self._cleanup(now)
            return True

    def _cleanup(self, now: float) -> None:
        stale = [
            key
            for key, bucket in self._hits.items()
            if not bucket or now - bucket[-1] > self._window
        ]
        for key in stale:
            self._hits.pop(key, None)


auth_limiter = RateLimiter(
    settings.auth_rate_limit_max, settings.auth_rate_limit_window_seconds
)


def client_key(request: Request) -> str:
    if settings.trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
