
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import sys

MODE = sys.argv[1] if len(sys.argv) > 1 else "ok"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8765

class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"
    def log_message(self, fmt, *args):
        pass
    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path == "/api/status":
            self._json(200, {"busy": False, "paused": False})
        elif self.path == "/api/auth/config":
            if MODE == "signin":
                self._json(200, {"configured": True, "bypass": False})
            else:
                self._json(200, {"configured": False, "bypass": True})
        else:
            self._json(404, {})
    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n)
        data = json.loads(raw or b"{}")
        if self.path != "/api/chat":
            self._json(404, {})
            return
        if MODE == "signin":
            self._json(401, {"ok": False, "code": "auth_required", "error": "Please sign in."})
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        events = [
            {"event": "session", "session": data.get("session")},
            {"event": "step", "label": "Thinking…"},
            {"event": "update", "kind": "progress", "text": "Checking the PC"},
            {"event": "done", "text": "Hi Pedro, Ped Bot here."},
        ]
        for ev in events:
            self.wfile.write(("data: " + json.dumps(ev) + "\n\n").encode())
            self.wfile.flush()

ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
