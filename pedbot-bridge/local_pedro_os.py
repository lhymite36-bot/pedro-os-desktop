"""Local bridge so Pedro OS can chat through Ped Bot's own signed-in desktop session.

The Ped Bot window, once it has confirmed its own sign-in, tells this process
(with its normal Authorization header) that the desktop session is signed in.
Pedro OS never sees or stores that ticket. Chat from Pedro OS is accepted only
on 127.0.0.1, only while that signed-in desktop session is still marked active,
and is refused when Ped Bot is not signed in.
"""

from __future__ import annotations

import threading
import time
from typing import Any

_lock = threading.Lock()
_session: dict[str, Any] = {"active": False, "user_id": "", "at": 0.0}


def mark_signed_in(user: dict[str, Any] | None) -> None:
    uid = str((user or {}).get("id") or "")
    with _lock:
        _session["active"] = True
        _session["user_id"] = uid
        _session["at"] = time.time()


def mark_signed_out() -> None:
    with _lock:
        _session["active"] = False
        _session["user_id"] = ""
        _session["at"] = time.time()


def desktop_signed_in() -> bool:
    with _lock:
        return bool(_session["active"])


def loopback(handler: Any) -> bool:
    if getattr(handler, "remote", False):
        return False
    try:
        host = str(handler.client_address[0])
    except Exception:
        return False
    return host in {"127.0.0.1", "::1", "localhost"}


def local_origin_ok(handler: Any) -> bool:
    origin = handler.headers.get("Origin")
    if not origin:
        return True
    from urllib.parse import urlparse

    host = (urlparse(origin).hostname or "").casefold()
    return host in {"127.0.0.1", "localhost", "::1"}
