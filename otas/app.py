"""OTAS website backend: Laptop Repair bookings + Pine Plantation inquiries.

Flask + SQLite. Public form submission, customer ticket tracking and an
admin dashboard protected by a PIN.

Configuration (environment variables, all optional):
  OTAS_ADMIN_PIN     Admin PIN. If unset, a random one is generated on first
                     run and saved to instance/admin_pin.txt.
  OTAS_DB_PATH       SQLite file (default: ./otas.db)
  OTAS_WHATSAPP      WhatsApp number, digits only with country code, e.g. 260971234567
  OTAS_PHONE         Phone number shown on the site, e.g. +260 97 123 4567
  OTAS_EMAIL         Public contact email
  OTAS_ADDRESS       Workshop address line
  OTAS_TRUST_PROXY   Set to 1 when running behind nginx/Caddy/Render/etc.
  OTAS_DEBUG         Set to 1 for Flask debug mode (local development ONLY)
  HOST / PORT        Bind address (default 0.0.0.0) and port (default 5000)
"""
import csv
import hmac
import io
import os
import re
import secrets
import sqlite3
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone
from functools import wraps

from flask import Flask, Response, jsonify, render_template, request, url_for

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__, instance_path=os.path.join(BASE_DIR, "instance"))
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024  # requests are tiny; reject anything larger
app.config["JSON_SORT_KEYS"] = False

if os.environ.get("OTAS_TRUST_PROXY") == "1":
    from werkzeug.middleware.proxy_fix import ProxyFix

    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

DB_PATH = os.environ.get("OTAS_DB_PATH", os.path.join(BASE_DIR, "otas.db"))

DIVISIONS = ("Laptop Repair", "Pine Plantation")
STATUSES = ("Pending", "In Progress", "Completed")

SITE = {
    "whatsapp": re.sub(r"\D", "", os.environ.get("OTAS_WHATSAPP", "")),
    "phone": os.environ.get("OTAS_PHONE", "").strip(),
    "email": os.environ.get("OTAS_EMAIL", "").strip(),
    "address": os.environ.get("OTAS_ADDRESS", "").strip(),
}


# --------------------------------------------------------------------------
# Admin PIN
# --------------------------------------------------------------------------
def load_admin_pin():
    pin = os.environ.get("OTAS_ADMIN_PIN", "").strip()
    if pin:
        return pin
    os.makedirs(app.instance_path, exist_ok=True)
    path = os.path.join(app.instance_path, "admin_pin.txt")
    if os.path.exists(path):
        with open(path) as fh:
            return fh.read().strip()
    pin = secrets.token_urlsafe(9)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as fh:
        fh.write(pin)
    print(f"[OTAS] Generated admin PIN and saved it to {path}")
    return pin


ADMIN_PIN = load_admin_pin()


# --------------------------------------------------------------------------
# Tiny in-memory rate limiter (per process; fine for a single small server)
# --------------------------------------------------------------------------
_hits = defaultdict(deque)


def rate_limited(bucket, limit, window):
    """Record a hit; return True if the caller exceeded `limit` in `window` seconds."""
    key = (bucket, request.remote_addr or "?")
    now = time.monotonic()
    q = _hits[key]
    while q and now - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(now)
    return False


def too_many():
    return jsonify({"error": "Too many attempts. Please wait a few minutes and try again."}), 429


# --------------------------------------------------------------------------
# Database
# --------------------------------------------------------------------------
def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ref TEXT UNIQUE NOT NULL,
                division TEXT NOT NULL,
                name TEXT NOT NULL,
                contact TEXT NOT NULL,
                detail TEXT NOT NULL,
                notes TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Pending',
                created_at TEXT NOT NULL
            )
            """
        )


# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def contact_key(contact):
    """Normalise a contact so customers can look up tickets however they type it."""
    contact = contact.strip()
    if EMAIL_RE.match(contact):
        return contact.lower()
    digits = re.sub(r"\D", "", contact)
    return digits[-9:]  # compare on the last 9 digits: +260 97 1234567 == 0971234567


def valid_contact(contact):
    if EMAIL_RE.match(contact):
        return True
    digits = re.sub(r"\D", "", contact)
    return 7 <= len(digits) <= 15 and re.fullmatch(r"[\d\s+()\-.]+", contact) is not None


def clean(value, limit):
    return " ".join(str(value or "").split())[:limit]


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        pin = request.headers.get("X-Admin-Pin", "")
        if hmac.compare_digest(pin.encode(), ADMIN_PIN.encode()):
            return fn(*args, **kwargs)
        # Only wrong guesses count toward the limit, so the owner is never locked out by normal use.
        if rate_limited("admin-fail", 10, 600):
            return too_many()
        return jsonify({"error": "Unauthorized: invalid admin PIN"}), 401

    return wrapper


@app.template_global()
def asset(path):
    """url_for('static') with a cache-busting version based on file modification time."""
    full = os.path.join(app.static_folder, path)
    try:
        version = int(os.path.getmtime(full))
    except OSError:
        version = 0
    return url_for("static", filename=path, v=version)


@app.after_request
def security_headers(resp):
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("X-Frame-Options", "DENY")
    resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    resp.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
        "script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; "
        "form-action 'self'; base-uri 'self'",
    )
    if request.path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


# --------------------------------------------------------------------------
# Pages
# --------------------------------------------------------------------------
@app.route("/")
def home():
    return render_template("index.html", site=SITE)


@app.route("/admin")
def admin_dashboard():
    return render_template("admin.html")


@app.route("/healthz")
def healthz():
    return jsonify({"ok": True})


# --------------------------------------------------------------------------
# Public API
# --------------------------------------------------------------------------
@app.route("/api/requests", methods=["POST"])
def create_request():
    if rate_limited("create", 6, 600):
        return too_many()

    data = request.get_json(silent=True) or {}

    # Honeypot: real visitors never see/fill this field. Pretend success for bots.
    if str(data.get("website", "")).strip():
        return jsonify({"ref": "OTAS-0000", "status": "Pending"}), 201

    name = clean(data.get("name"), 100)
    contact = clean(data.get("contact"), 120)
    division = clean(data.get("division") or "Laptop Repair", 40)
    detail = clean(data.get("detail"), 200) or "General request"
    notes = str(data.get("notes", "")).strip()[:2000]

    if not name or not contact:
        return jsonify({"error": "Name and contact are required."}), 400
    if not valid_contact(contact):
        return jsonify({"error": "Please enter a valid phone number or email address."}), 400
    if division not in DIVISIONS:
        return jsonify({"error": "Unknown division."}), 400

    created_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO requests (ref, division, name, contact, detail, notes, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?)
            """,
            (f"tmp-{uuid.uuid4().hex}", division, name, contact, detail, notes, created_at),
        )
        ref = f"OTAS-{cur.lastrowid:04d}"
        conn.execute("UPDATE requests SET ref = ? WHERE id = ?", (ref, cur.lastrowid))

    return (
        jsonify(
            {
                "ref": ref,
                "division": division,
                "name": name,
                "contact": contact,
                "detail": detail,
                "notes": notes,
                "status": "Pending",
                "created_at": created_at,
            }
        ),
        201,
    )


@app.route("/api/track", methods=["POST"])
def track_request():
    """Let a customer check progress using their reference AND the contact they gave."""
    if rate_limited("track", 20, 600):
        return too_many()

    data = request.get_json(silent=True) or {}
    ref = str(data.get("ref", "")).strip().upper()
    contact = str(data.get("contact", "")).strip()
    if not ref or not contact:
        return jsonify({"error": "Enter your reference and the phone/email you used."}), 400

    with get_db() as conn:
        row = conn.execute(
            "SELECT ref, division, contact, detail, status, created_at FROM requests WHERE ref = ?",
            (ref,),
        ).fetchone()

    key = contact_key(contact)
    if not row or not key or not hmac.compare_digest(contact_key(row["contact"]).encode(), key.encode()):
        return jsonify({"error": "No matching request found. Check the reference and contact."}), 404

    return jsonify(
        {
            "ref": row["ref"],
            "division": row["division"],
            "detail": row["detail"],
            "status": row["status"],
            "created_at": row["created_at"],
        }
    )


# --------------------------------------------------------------------------
# Admin API
# --------------------------------------------------------------------------
def query_requests():
    division = request.args.get("division", "all")
    status = request.args.get("status", "all")

    query = "SELECT ref, division, name, contact, detail, notes, status, created_at FROM requests WHERE 1=1"
    params = []
    if division != "all":
        query += " AND division = ?"
        params.append(division)
    if status != "all":
        query += " AND status = ?"
        params.append(status)
    query += " ORDER BY id DESC"

    with get_db() as conn:
        return [dict(r) for r in conn.execute(query, params).fetchall()]


@app.route("/api/requests", methods=["GET"])
@require_admin
def list_requests():
    return jsonify({"requests": query_requests()})


@app.route("/api/requests.csv", methods=["GET"])
@require_admin
def export_requests():
    rows = query_requests()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ref", "division", "name", "contact", "detail", "notes", "status", "created_at"])
    for r in rows:
        # Prefix cells that spreadsheets would treat as formulas.
        writer.writerow([("'" + str(v)) if str(v)[:1] in "=+-@" and str(v) else v for v in r.values()])
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=otas-requests.csv"},
    )


@app.route("/api/requests/<ref>", methods=["PATCH"])
@require_admin
def update_request_status(ref):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()
    if status not in STATUSES:
        return jsonify({"error": "Invalid status"}), 400

    with get_db() as conn:
        cur = conn.execute("UPDATE requests SET status = ? WHERE ref = ?", (status, ref))
        if cur.rowcount == 0:
            return jsonify({"error": "Ticket not found"}), 404
    return jsonify({"ref": ref, "status": status})


@app.route("/api/requests/<ref>", methods=["DELETE"])
@require_admin
def delete_request(ref):
    with get_db() as conn:
        cur = conn.execute("DELETE FROM requests WHERE ref = ?", (ref,))
        if cur.rowcount == 0:
            return jsonify({"error": "Ticket not found"}), 404
    return jsonify({"deleted": ref})


@app.errorhandler(413)
def too_large(_):
    return jsonify({"error": "Request too large."}), 413


init_db()

if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", 5000))
    if os.environ.get("OTAS_DEBUG") == "1":
        app.run(host="127.0.0.1", port=port, debug=True)  # debugger only ever bound to localhost
    else:
        from waitress import serve

        print(f"[OTAS] Serving on http://{host}:{port}  (admin: /admin)")
        serve(app, host=host, port=port, threads=4)
