# Task: Computer Parts E-Commerce Website (MVP Scope)

You are building the MVP for a computer parts e-commerce website. Implement **only** the functional requirements listed below using the provided demo UI as the visual/design reference. Satisfy the non-functional requirements proportionately for the MVP without adding extra e-commerce features, workflows, or over-engineering.

## Functional Requirements (Strict Scope)
1. **User Account**
   - Register and log in.
   - View and edit user profiles.
   - Support three roles: **Customer**, **Admin**, and **Seller** (including role-appropriate profile/access boundaries).
2. **Product Catalog**
   - Browse, search, and filter products by **category**, **price**, and **rating**.
   - Fetch products from a **real API** (no static/finite mock arrays as the catalog source).
3. **Shopping Cart**
   - Add items, remove items, update quantities, and view total cost.

## Non-Functional Requirements
- **Performance**: Pages should load quickly (under 2 seconds) even with multiple active users (e.g., efficient API queries, pagination/caching, lightweight bundles).
- **Security**: Encrypt user passwords (strong hashing on the backend/auth layer) and enforce secure HTTPS connections for all transactions/requests.
- **Usability**: Clean, intuitive, and mobile-friendly interface matching the demo UI.
- **Reliability**: High availability with proper error handling (graceful fallbacks, clear states, retry/validation boundaries) and regular data backups (documented/configured strategy or scripts).
- **Scalability**: System architecture should support adding more products and users over time (stateless/modular boundaries, indexed queries, API-driven catalog).

## Explicit Non-Goals (Do NOT Build)
- No checkout/payment flows, order history, wishlists, reviews/ratings submission, coupons/promo codes, shipping calculators, PC-builder compatibility engines, notifications, analytics dashboards, or multi-vendor payout systems.
- Avoid generic e-commerce bloat and over-engineering.

## UI Reference
- Use the demo UI I will attach/provide (`<ATTACH_DEMO_UI_PATH_OR_FILES>`) for layout, styling, and component patterns.
- Map its visual design onto the three requirements above without inventing extra pages or widgets.

---

## Execution Rules: 3 Phases (Stop for Confirmation Between Phases)

### Phase 1: Read and Feedback
- Inspect the existing repository structure, dependencies, API setup/contracts, auth/security setup (if any), deployment/backup config (if any), and the provided demo UI files.
- Report:
  1. What already exists vs. what is missing (functional and non-functional).
  2. Any mismatches, ambiguities, or over-complicated parts in the demo UI relative to the strict scope.
  3. Concrete API, auth/password-hashing, HTTPS, backup, and env assumptions needed for live product data and roles.
- **Do not edit code or plan implementation details yet.** Wait for my approval before Phase 2.

### Phase 2: Planning and Checklist
- Produce a concise, file-level implementation plan covering:
  - Auth & role handling (`Customer`, `Admin`, `Seller`), password encryption, HTTPS enforcement, and profile editing.
  - API integration for catalog browsing, search, and category/price/rating filtering (with pagination/caching/indexing for <2s loads and growth).
  - Cart state management (add, remove, quantity update, total cost).
  - Error handling, mobile responsiveness, backup/availability notes, and demo UI adaptation mapping.
- Include a verifiable **checklist** mapped strictly to the 3 functional requirements, the 5 non-functional requirements, and explicit "out of scope" guardrails.
- **Do not modify project files yet.** Wait for my approval before Phase 3.

### Phase 3: Build
- Implement the approved checklist cleanly and minimally.
- Verify there are no leftover static/finite product mocks powering the catalog.
- Summarize every changed file, how each functional and non-functional requirement is satisfied (including any infra/backup items that require environment-level setup), remaining manual verification steps, and deferred items for future iterations.