"""
Password hashing + auth tokens.

Now that multiple organizers can log in, every protected request needs
to know WHICH organizer is calling -- that's what the token carries.
Implemented with plain hmac (no extra dependency) rather than pulling
in PyJWT for a 3-field payload: {organizer_id, expires_at}.
"""
import base64
import hashlib
import hmac
import json
import os
import time

from .config import settings

TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days


# ---------- password hashing (PBKDF2) ----------

def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100_000)
    return salt.hex() + ":" + dk.hex()


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, hash_hex = stored.split(":")
    except ValueError:
        return False
    salt = bytes.fromhex(salt_hex)
    expected = bytes.fromhex(hash_hex)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100_000)
    return hmac.compare_digest(dk, expected)


# ---------- signed session tokens ----------

def _b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(organizer_id: int) -> str:
    payload = {"organizer_id": organizer_id, "exp": int(time.time()) + TOKEN_TTL_SECONDS}
    payload_bytes = json.dumps(payload).encode()
    signature = hmac.new(settings.SECRET_KEY.encode(), payload_bytes, hashlib.sha256).digest()
    return f"{_b64encode(payload_bytes)}.{_b64encode(signature)}"


def decode_access_token(token: str) -> int | None:
    """Returns organizer_id if the token is valid and unexpired, else None."""
    try:
        payload_part, sig_part = token.split(".")
        payload_bytes = _b64decode(payload_part)
        signature = _b64decode(sig_part)

        expected_sig = hmac.new(settings.SECRET_KEY.encode(), payload_bytes, hashlib.sha256).digest()
        if not hmac.compare_digest(signature, expected_sig):
            return None

        payload = json.loads(payload_bytes)
        if payload["exp"] < time.time():
            return None
        return payload["organizer_id"]
    except Exception:  # noqa: BLE001 -- any malformed token is just "invalid"
        return None
