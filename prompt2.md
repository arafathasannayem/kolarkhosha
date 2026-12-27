# Task: Computer Parts E-Commerce Website — Bug Fixes & Role Dashboards (Iteration 2)

Apply the targeted bug fixes and role-based dashboard updates below to the existing computer parts e-commerce MVP. Keep changes strictly scoped to these items and preserve the existing non-functional requirements (performance < 2s, password encryption, HTTPS, mobile-friendly UI, reliability/error handling/backups, scalability). Do **not** add unrelated e-commerce bloat.

## Required Fixes & Updates
1. **Role Access Boundaries (Remove Marketplace & Cart from Seller and Admin)**
   - Restrict **Seller** and **Admin** accounts from accessing the public/customer marketplace browsing view and shopping cart (routes, navigation links, guards, and API/UI actions).
   - Keep marketplace browsing and shopping cart available to **Customer** roles (and unauthenticated visitors only if already supported by the MVP).
2. **Seller Photo Option (Fix Image Upload/Rendering)**
   - Fix the image upload, storage, validation, and rendering pipeline so sellers can attach/update photos on their listings/profile reliably (no broken images, missing paths, or failed uploads).
3. **Populate Marketplace with Images**
   - Ensure catalog products returned by the API render valid images across cards, search/filter results, and detail views (using real API image URLs/assets or proper fallback handling—no broken/blank cards).
4. **Dedicated Seller & Admin Dashboards**
   - Create separate, role-scoped dashboards for **Seller** and **Admin** (with proper route/auth guards).
   - **Seller Dashboard**: Must include **sell history** and **sales stats** (e.g., total sales, revenue/units sold, recent sold items), plus seller photo/listing management where applicable.
   - **Admin Dashboard**: Must allow admins to:
     - **Ban/unban users** (and enforce session/login blocking for banned accounts).
     - **Review reported users**, including their **strike count** and details for breaches of terms and conditions.
5. **User Reporting (Sellers Only as Targets)**
   - Allow **Customers** and **Sellers** to submit reports against users, **strictly enforcing that only Seller accounts can be reported** (block reporting Admins or Customers in both UI and backend/API validation).

## Explicit Non-Goals (Do NOT Add)
- No checkout/payment gateways, payouts/escrow, coupons, wishlists, public review feeds, complex BI/analytics suites, automated appeals workflows, or unrelated features.

---

## Execution Rules: 3 Phases (Stop for Confirmation Between Phases)

### Phase 1: Read and Feedback
- Inspect the current codebase, routes, auth/RBAC middleware, API handlers, DB/storage schema, image handling, and existing dashboards.
- Report:
  1. Current state of each of the 5 fix areas (root causes for broken images, missing role guards, missing dashboards/reporting).
  2. Data model & API gaps needed for reports, strikes, bans, seller photo uploads, and sell history/stats.
  3. Security/validation risks (especially enforcing **only sellers can be reported**, **ban enforcement**, and **password/HTTPS/backup** preservation).
- **Do not edit code yet.** Wait for my approval before Phase 2.

### Phase 2: Planning and Checklist
- Provide a concise, file-level plan covering:
  - Route/API/UI role guards removing marketplace & cart from Seller and Admin.
  - Seller photo upload fix & marketplace image population/fallbacks.
  - Seller Dashboard (sell history + stats) and Admin Dashboard (ban controls, reports queue, strike tracking).
  - Report submission flow & backend enforcement (Customer/Seller reporters → Seller targets only).
  - Non-functional checks (query indexing/pagination, error handling, auth/HTTPS/backup impact).
- Include a verifiable **checklist** mapped to every requirement above plus explicit non-goals.
- **Do not modify project files yet.** Wait for my approval before Phase 3.

### Phase 3: Build
- Implement the approved checklist cleanly and minimally.
- Verify edge cases: Admin/Seller blocked from `/cart` and marketplace, non-seller report attempts rejected, banned users blocked, images load without 404s.
- Summarize every changed file, migrations/env updates (if any), manual test steps, and deferred items.