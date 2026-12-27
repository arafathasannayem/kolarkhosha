# Kolarkhosha — Computer Parts E-Commerce MVP

A focused MVP for a computer parts marketplace built around strict role boundaries, an API-driven
product catalog with real images, a customer/guest shopping cart, seller sales dashboards, and admin
moderation with bans, reports and strikes.

**Stack:** React (Vite) frontend · Python FastAPI backend · PostgreSQL database.

**Iteration 2 highlights:** marketplace/cart locked to customers and guests; seller product & profile
photo uploads with validation; seeded product images with API fallbacks; dedicated seller dashboard
(sales stats + sell history); dedicated admin dashboard (ban/unban, reported-seller review, strikes);
customer/seller reporting of seller accounts only.

Visual design follows the provided dark storefront reference: violet navbar/primary accents, pink rating
badges, rounded cards, category tiles, product grid and “Show More” load-more. Reference elements
that fall outside the strict scope (wishlist, promo banners, discount tiers, gift cards, blog) were
intentionally omitted.

---

## Features & scope

### 1. User accounts (Customer / Seller / Admin)
- Register and log in with email + password (bcrypt hashing with SHA-256 pre-hash for long passwords).
- JWT session stored in an `HttpOnly`, `SameSite=Lax` (and `Secure` in production) cookie.
- View and edit own profile (`full_name`, `email`, optional profile photo, plus `shop_name` / `shop_bio`
  for sellers).
- Role boundaries:
  - **Customer** — registered by default; browses every seller's active listings, manages their cart,
    and can report seller accounts.
  - **Seller** — Seller dashboard to create, edit and delete **their own** product listings, upload listing
    photos and a shop/profile photo, view sales statistics and sell history, and report other sellers.
    Seller and Admin accounts are blocked from marketplace browsing and the shopping cart in routes,
    navigation and API responses.
  - **Admin** — Admin dashboard to change user roles, ban/unban accounts (bans block login and existing
    sessions immediately), review reported sellers, issue strikes or dismiss reports, and remove any
    product. Cannot change their own role or ban themselves.
- Roles cannot be changed through registration or profile editing.

### 2. Product catalog
- Catalog is served from PostgreSQL through the real `/api/products` API (seed script inserts initial
  rows once; no static/mock catalog arrays are used at runtime).
- Search by name/description/category, filter by category, price range and minimum rating, sort by
  newest/price/rating/name, with server-side pagination.
- Category tiles and counts come from `/api/products/categories`.
- Product detail page with add-to-cart and stock awareness.
- Every seeded product has a local product image served from `/api/product-images/*.svg`; products
  without an uploaded photo get a category-based fallback image URL from the API. Seller-uploaded
  images are served from `/api/uploads/*`; the UI falls back to a category monogram if an image fails.

### 3. Shopping cart
- Cart persisted in `localStorage` (stores product IDs and quantities); product prices/stock/names are
  re-fetched from the API so totals are always current.
- Add items, remove items, update quantities (buttons or numeric input), see item count and total cost.
- Unavailable/deleted products are flagged and can be removed; out-of-stock items cannot be added.
- Seller and Admin accounts are redirected away from marketplace/detail/cart routes, never see Shop/Cart
  navigation, have their cart cleared, and receive `403` from catalog APIs if called directly.

### 4. Seller photos & seller dashboard
- Upload JPEG, PNG, WebP or GIF (max 5 MB, validated by magic bytes; filenames randomized) for product
  listings and profile/shop photos, or paste a URL. Uploads are stored under `backend/uploads/`
  (gitignored, configurable via `UPLOAD_DIR`).
- Seller dashboard shows lifetime stats (completed sales, total revenue, units sold, listings), paginated
  sell history (product, category, buyer, quantity, unit price, total, date), and listing management with
  image thumbnails.
- Because checkout/payments are out of scope, sell history is seeded demo data for the seeded listings.

### 5. User reporting & admin moderation
- Customers and Sellers can report **seller accounts only** from the Report seller page or a product
  detail page. Admins and customers cannot be targets; self-reports and duplicate pending reports are
  rejected server-side. Admin accounts cannot submit reports.
- Admin dashboard shows overview stats, user role/ban controls, banned/strike badges, and a reports queue
  filtered by pending/upheld/dismissed/all. Admins can issue a strike (increments target `strike_count`
  once) or dismiss with a review note; reviewed reports are locked from re-review.
- Banned accounts receive `403` on login and on any authenticated request, blocking existing JWT sessions.

### Explicitly not built (out of scope)
No checkout/payment/order flows, live order creation, wishlist, public review feeds, review submission
(product `rating` is a seeded catalog attribute), coupons/promos, shipping calculators, PC-builder
compatibility engine, notifications, complex BI/analytics suites, payouts/escrow, automated appeals
workflows, blog, or admin product creation. Cart total is display-only.

---

## Project structure

```
backend/
  app/
    main.py          FastAPI app, middleware, error handlers, health check, SPA serving
    config.py        Environment settings
    database.py      SQLAlchemy engine/session
    models.py        User, Product, Sale, Report models with indexes
    schemas.py       Pydantic request/response validation
    security.py      bcrypt hashing, JWT cookies, role guards, banned checks, rate limiter
    middleware.py    HTTPS enforcement, security headers, origin checks
    serializers.py   Product/report response builders with image fallbacks
    routers/         auth, users, products, reports, uploads, seller, admin
    static/product-images/  Generated SVG catalog images served by /api/product-images
  scripts/
    seed.py          Create/migrate tables + demo accounts/catalog/images/sales (idempotent, `--reset`)
    generate_product_images.py  Regenerate local SVG product images
    backup.sh        pg_dump backup + uploads archive with retention
    restore.sh       Restore database from a backup file
  uploads/           Local uploaded product/profile images (gitignored, created on demand)
  tests/test_api.py  API, role, catalog, upload, reporting, ban and security tests
frontend/
  src/
    api/client.js    JSON + multipart upload helpers
    context/         AuthContext, CartContext (role-aware)
    components/      Navbar, HeroBanner, CategoryTiles, ProductCard, FilterPanel, Pagination, ProductForm, ProductImage, ImageUploadField, StateViews, ProtectedRoute
    pages/           Home, ProductDetail, Cart, Login, Register, Profile, SellerDashboard, Admin, ReportSeller, NotFound
    styles/theme.css Dark theme matching the UI reference
docker-compose.yml   Local PostgreSQL 16 service
```

---

## Quick start (local development)

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm
- PostgreSQL 16 (Docker Compose file included) — the default config expects it on `localhost:5433`

### 1. Start PostgreSQL
```bash
docker compose up -d db
```
This starts `kolarkhosha-postgres` on port **5433** (avoids colliding with a host PostgreSQL on 5432)
with user `kolarkhosha`, password `kolarkhosha_dev`, database `kolarkhosha`.
You can also point `DATABASE_URL` at any existing PostgreSQL instance.

### 2. Backend setup
```bash
cd backend
cp .env.example .env          # adjust DATABASE_URL / JWT_SECRET if needed
python3 -m venv .venv         # or: uv venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt   # runtime-only: requirements.txt
python scripts/seed.py --reset        # create/migrate tables, indexes, demo data, images, sales
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend setup
```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173 (proxies /api to localhost:8000)
```

For a production-style single-origin run:
```bash
cd frontend && npm run build   # outputs frontend/dist
# restart backend; FastAPI serves frontend/dist for non-/api routes on http://localhost:8000
```

### Demo accounts (created by `seed.py`)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@kolarkhosha.dev` | `Admin123!` |
| Seller | `seller1@kolarkhosha.dev` | `Seller123!` |
| Seller | `seller2@kolarkhosha.dev` | `Seller123!` |
| Customer | `customer@kolarkhosha.dev` | `Customer123!` |

New registrations always get the `customer` role. An admin can promote users to `seller` from the Admin panel.

---

## API overview

All endpoints are under `/api`. Auth uses the session cookie set by login/register.

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | Public | DB-backed health check |
| POST | `/auth/register` | Public | Register customer (sets cookie) |
| POST | `/auth/login` | Public | Log in (sets cookie) |
| POST | `/auth/logout` | Public | Clear session cookie |
| GET | `/auth/me` | User | Current user |
| GET | `/users/me` | User | View own profile |
| PATCH | `/users/me` | User | Edit profile (`shop_name`/`shop_bio` for sellers only) |
| GET | `/products` | Guest/Customer | List active products (`403` for Seller/Admin/banned). Query: `search`, `category`, `min_price`, `max_price`, `min_rating`, `sort` (`newest\|price_asc\|price_desc\|rating_desc\|name_asc`), `page`, `limit` |
| GET | `/products/categories` | Guest/Customer | Active categories with counts (`403` for Seller/Admin) |
| GET | `/products/{id}` | Guest/Customer | Product detail (`403` for Seller/Admin) |
| GET | `/product-images/{slug}.svg` | Public | Local seeded/fallback product image |
| GET | `/uploads/{filename}` | Public | Uploaded product/profile image (validated filename) |
| POST | `/uploads/product` | Seller | Upload listing photo (multipart `file`, magic-byte validated, ≤5 MB) |
| POST | `/uploads/profile` | User | Upload profile/shop photo |
| GET | `/seller/products` | Seller | Own listings (paginated) |
| POST | `/seller/products` | Seller | Create listing |
| PATCH | `/seller/products/{id}` | Seller | Update own listing/image |
| DELETE | `/seller/products/{id}` | Seller | Delete own listing |
| GET | `/seller/stats` | Seller | Total sales, revenue, units sold, listing count |
| GET | `/seller/sales` | Seller | Paginated sell history |
| GET | `/reports/sellers` | Customer/Seller | Reportable seller accounts (excludes self for sellers) |
| POST | `/reports` | Customer/Seller | Submit report against a seller account only |
| GET | `/admin/stats` | Admin | Dashboard overview counts |
| GET | `/admin/users` | Admin | List/search users (paginated, includes ban/strike fields) |
| PATCH | `/admin/users/{id}/role` | Admin | Change a user's role |
| PATCH | `/admin/users/{id}/ban` | Admin | Ban/unban a user with optional reason |
| GET | `/admin/reports` | Admin | List reports filtered by `status` (`all\|pending\|upheld\|dismissed`) |
| PATCH | `/admin/reports/{id}` | Admin | Review pending report: `dismiss` or `strike` with note |
| GET | `/admin/products` | Admin | List/search all products (paginated) |
| DELETE | `/admin/products/{id}` | Admin | Remove any product |

List responses use `{ items, page, limit, total, has_more }`. Errors return `{ "detail": "readable message" }`.

---

## Environment variables (`backend/.env`)

| Variable | Default / example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql+psycopg://kolarkhosha:kolarkhosha_dev@localhost:5433/kolarkhosha` | SQLAlchemy/psycopg URL |
| `JWT_SECRET` | `replace-with-a-long-random-secret` | Use a long random value in production |
| `JWT_EXPIRE_MINUTES` | `10080` | Session lifetime (7 days) |
| `ENFORCE_HTTPS` | `false` (local) / `true` (production) | Redirects HTTP → HTTPS (308) and sends HSTS |
| `TRUST_PROXY_HEADERS` | `false` / `true` behind a reverse proxy | Honors `X-Forwarded-Proto` / `X-Forwarded-For` |
| `COOKIE_SECURE` | `false` / `true` in production | Adds `Secure` to session cookie |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins |
| `COOKIE_NAME` | `kolarkhosha_session` | Session cookie name |
| `AUTH_RATE_LIMIT_MAX` / `AUTH_RATE_LIMIT_WINDOW_SECONDS` | `20` / `300` | Per-IP login/register limiter |
| `CATALOG_CACHE_SECONDS` | `15` | `Cache-Control` max-age for catalog responses |
| `UPLOAD_DIR` | `<backend>/uploads` | Directory for uploaded product/profile images |
| `MAX_UPLOAD_BYTES` | `5242880` (5 MB) | Maximum size of a single uploaded image |

---

## HTTPS in production

TLS is terminated by a reverse proxy in front of FastAPI. Set in `backend/.env`:
```env
ENFORCE_HTTPS=true
TRUST_PROXY_HEADERS=true
COOKIE_SECURE=true
JWT_SECRET=<long-random-secret>
```

Example `Caddyfile`:
```caddyfile
parts.example.com {
    handle /api/* {
        reverse_proxy 127.0.0.1:8000
    }
    handle {
        root * /srv/kolarkhosha/frontend/dist
        try_files {path} /index.html
        file_server
    }
}
```
Or with nginx, terminate TLS and `proxy_set_header X-Forwarded-Proto https;` to `127.0.0.1:8000`.
The backend middleware then redirects any non-HTTPS request to HTTPS, emits
`Strict-Transport-Security`, and marks cookies `Secure`. Local development runs over HTTP with
`ENFORCE_HTTPS=false`.

---

## Backups & restore

Scripts live in `backend/scripts` and default to `backups/` at the repo root.

```bash
cd backend
./scripts/backup.sh                 # writes backups/kolarkhosha_YYYYMMDD_HHMMSS.dump, prunes >7 days
./scripts/restore.sh ../backups/kolarkhosha_YYYYMMDD_HHMMSS.dump
```

`backup.sh` uses local `pg_dump` with `DATABASE_URL` when available; otherwise it runs `pg_dump`
inside the Docker container (`PG_CONTAINER`, default `kolarkhosha-postgres`). Configure `RETAIN_DAYS`,
`BACKUP_DIR`, `PGUSER`, `PGDATABASE` as needed. If `backend/uploads/` contains uploaded images, the
script also writes a `kolarkhosha_media_<timestamp>.tar.gz` archive in the same backup directory.
`restore.sh` uses `--clean --if-exists` (destructive); restore uploaded media by extracting the media
archive back into `backend/uploads/` (or `UPLOAD_DIR`).

Example cron schedule (daily at 02:15):
```cron
15 2 * * * cd /opt/kolarkhosha/backend && ./scripts/backup.sh >> /var/log/kolarkhosha-backup.log 2>&1
```

Restore procedure: stop the API, run `restore.sh <file>`, run `python scripts/seed.py` only if you need to
ensure missing demo rows (it is idempotent), then restart the API and check `GET /api/health`.

---

## Tests

With PostgreSQL running and `backend/.env` configured:
```bash
cd backend
.venv/bin/python scripts/seed.py --reset
.venv/bin/python -m pytest -q
```
Tests cover registration/login/logout, password hashing, role escalation guards, profile editing,
catalog search/filter/sort/pagination and image delivery, marketplace/cart role boundaries, seller
ownership/stats/sell history, image uploads (valid/invalid/forbidden), seller-only report validation,
admin report review with strikes, ban/unban login and session blocking, admin role/moderation actions,
health check, security headers and HTTPS redirect behavior (**11 tests**).

---

## How the non-functional requirements are addressed

- **Performance:** server-side pagination (default 12, max 48), indexed Postgres columns
  (`category`, `price`, `rating`, `seller_id`, composite active+category+price, pg_trgm GIN indexes for
  name/description search when privileged), GZip middleware, short `Cache-Control` on catalog GETs,
  immutable caching for built assets, lightweight React bundle with no UI framework, lazy-loaded product
  images. Typical catalog responses are small and well under the 2-second target.
- **Security:** bcrypt password hashing, HttpOnly/SameSite/Secure cookie options, JWT with expiry,
  role guards on all protected API routes, catalog role enforcement and `private`/`Vary: Cookie` caching,
  banned checks on login and every authenticated request, server-side seller-only report validation,
  single-review strike guard, upload size + magic-byte validation with random filenames and `nosniff`,
  Pydantic validation with unknown fields rejected, ORM parameterized queries, auth rate limiting,
  origin check on mutating requests, security headers (`X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`), HSTS/HTTPS redirect support, secrets in environment variables,
  generic login errors.
- **Usability:** dark responsive layout matching the reference on desktop and mobile (collapsible nav,
  filter drawer, single-column cards on narrow screens), loading skeletons, empty states, error states
  with retry, clear form validation messages, accessible labels/focus styles.
- **Reliability:** `/api/health` with database check, JSON error handlers for validation/integrity/
  database errors, cart hydration handles deleted or out-of-stock products, retry actions in the UI,
  product image fallbacks for missing/broken images, backup/restore scripts (including uploaded media
  archive) and documented schedule/restore steps, `pool_pre_ping` for stale DB connections.
- **Scalability:** stateless JWT API with modular routers, API-driven catalog separated from the
  frontend, paginated list endpoints, indexed schema and normalized seller→product relationship;
  horizontal scaling only needs shared Postgres and `JWT_SECRET` (rate limiter can be moved to Redis
  when running multiple instances).

---

## Manual verification checklist

- [x] Guest/Customer: browse catalog with real product images (cards, search/filter results, detail page).
- [x] Customer: register → login → edit profile + upload/remove profile photo → logout (cookie cleared).
- [x] Customer: search, category/price/rating filters, sort, Show More pagination, empty state.
- [x] Customer: add to cart from card and detail page, reload keeps cart, update qty, remove, total updates.
- [x] Customer/Seller: submit a report against a seller from product detail or Report seller page; admin/customer targets rejected; duplicate pending report blocked.
- [x] Seller: login → dashboard shows sales stats + sell history → create listing with uploaded photo → edit photo/fields → delete; cannot modify another seller's listing.
- [x] Seller/Admin: marketplace `/`, `/products/:id`, `/cart` redirect to role dashboard; Shop/Cart nav hidden; `/api/products*` returns `403`.
- [x] Seller/Admin: profile/shop photo upload and listing photo upload persist and render.
- [x] Admin: overview stats; change role; ban a user (login + existing session blocked) and unban; review reported seller (dismiss and issue strike increments strike count); remove a product; cannot change own role or ban self.
- [x] Passwords stored as bcrypt hashes; logout invalidates session cookie.
- [x] Backup script produces a custom-format dump (and media archive when uploads exist); restore verified.
- [x] Mobile layout: responsive grid, collapsible nav, filter drawer, dashboards.
