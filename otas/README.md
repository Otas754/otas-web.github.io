# OTAS Website (Flask + SQLite)

Laptop Repair + Pine Tree Plantation site with a working booking form, customer ticket
tracking, and an admin dashboard. No external CDNs: CSS, icons, fonts and photos are all
served from this folder.

## Run it

```bash
pip install -r requirements.txt
python app.py
```

- Website: http://127.0.0.1:5000/
- Admin:   http://127.0.0.1:5000/admin

## Admin PIN

Set your own (recommended):

```bash
export OTAS_ADMIN_PIN="choose-something-long"     # Windows PowerShell: $env:OTAS_ADMIN_PIN="..."
```

If you don't, a random PIN is generated on first run and saved to `instance/admin_pin.txt`.

## Your contact details (shows the WhatsApp button, phone, email, address)

```bash
export OTAS_WHATSAPP="260971234567"        # digits only, country code first
export OTAS_PHONE="+260 97 123 4567"
export OTAS_EMAIL="info@yourdomain.com"
export OTAS_ADDRESS="Plot 123, Some Road, Lusaka"
```
Anything left unset is simply hidden on the site.

## Going live

Run on any host that runs Python (Render, Railway, Fly.io, a VPS...):

- Start command: `python app.py` (uses the production `waitress` server; PORT is read from the environment)
- Set `OTAS_TRUST_PROXY=1` when behind a proxy/HTTPS terminator
- Keep `otas.db` on a persistent disk/volume (set `OTAS_DB_PATH` if needed) or you will lose tickets on redeploy
- Never set `OTAS_DEBUG=1` on a public server

## What changed vs. the starter

- Form now saves to the database (before, it only stored tickets in the browser tab)
- Customers can track a ticket with reference + the phone/email they used
- Refs are sequential (OTAS-0001) so they can't collide; old random refs still work
- Admin: search, filters, stats, CSV export, XSS-safe rendering
- Debug mode off by default; admin PIN compared safely, wrong guesses rate-limited
- Input validation, honeypot spam field, request size limit, security headers
- Photos compressed (2.4 MB page -> ~35 KB HTML + 400 KB images); Tailwind is built, not loaded from a CDN

## Editing the design

`static/css/tailwind.css` is pre-built. If you add new Tailwind classes:

```bash
cd src && npm install && npx tailwindcss -c tailwind.config.js -i input.css -o ../static/css/tailwind.css --minify
```
