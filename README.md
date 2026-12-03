# Pringle Parts — Robotics Storefront Template

A responsive **HTML5 / CSS3 / Vanilla JavaScript** e-commerce storefront (`ecommerce.html`) for **Pringle Parts** (*Advanced Robotics Solutions Company*), complete with an interactive robotics parts catalog, Google Maps delivery address picker, multi-step checkout, user account & OTP authentication, and iframe-compatible state handling.

---

## Quick Start

### Option 1: Run with Local Node.js Server (Recommended)
Includes both static file serving and the local OTP API endpoints (`POST /api/send-otp` and `POST /api/verify-otp`):
```bash
node server.js
```
Then open `http://localhost:3000/ecommerce.html` in your browser.

### Option 2: Static Server or Direct Browser Open
```bash
npm start
```
Or open `ecommerce.html` directly in any modern browser.

*(When running statically without `server.js`, OTP authentication automatically uses its built-in client-side fallback.)*

---



## Project Structure

- `ecommerce.html` — Storefront layout, `31` catalog products across `7` categories, modals, multi-step checkout, order confirmation, and Google Maps Places integration.
- `styles.css` — Design tokens (`:root` custom properties), responsive layout rules, and `pringle-`-prefixed UI component styles.
- `app.js` — Storefront state management, filtering/search, cart & promo calculations, Google Maps geocoding/autocomplete, auth & profile dashboard, checkout validation, and iframe-safe storage/routing.
- `server.js` — Lightweight Node.js HTTP static server plus demo `POST /api/send-otp` and `POST /api/verify-otp` endpoints.
- `package.json` — Project metadata and `npx serve .` start script.
- `assets/` — Brand logos (`pringlepartslogo.png`), SVG icons, and local product images.

---

## Design System & Conventions

- **Typography:**
  - Headings & Brand Display: `Fraunces` (serif)
  - Body, Controls & UI Labels: `Plus Jakarta Sans` (sans-serif)
- **Color Tokens (`styles.css`):**
  - Brand Accent (`--brand-base`): `#b04a2f`
  - Canvas (`--bg-canvas`): `#fcfaf7`
  - Surface (`--bg-surface`): `#ffffff`
  - Primary Text (`--text-primary`): `#1c1815`
  - Semantic States: Success (`#245840` on `#edf6f0`), Warning (`#8a5d12` on `#fdf5e7`)
- **CSS & DOM Prefixing:** All application classes and element IDs start with `pringle-` (e.g., `pringle-profile-subview`, `pringle-menu-item-row`, `pringle-checkout-view`) to avoid naming collisions.

---

## Implemented Features

1. **Header & BoT Expert Support Notice:**
   - Displays the Pringle Parts logo (`assets/pringlepartslogo.png`), facility address (`6425 US-150, Edwards, IL - 61528`), and phone number (`+1 (309) 642-8900`).
   - Includes a support callout below the identity block with clickable phone (`tel:+13094534712`) and email (`mailto:supplychain@pringlerobotics.ai`) links.
   - Auth modal and checkout header logos stay automatically synchronized with the home page header logo.

2. **Sticky Action Bar & Live Search:**
   - Live catalog counter (`7 categories · 31 products`), delivery method selector badge, instant part search with quick suggestion chips, account trigger, and floating cart summary pill.

3. **Catalog Filters & Responsive Filter Modal:**
   - **Desktop:** Sticky left filter rail with **Sort Order**, **Categories**, **Compatible** BoT model selector, **Stock Status**, live result count, and reset control.
   - **Tablet & Mobile (`<= 1024px`):** Replaces the always-visible rail with a compact **Filter** button (showing active filter count) that opens the full filter controls in a scrollable modal.
   - Per-section subcategory filter pills for quick narrowing within categories.

4. **Robotics Catalog & Product Detail Modal (`7` Categories · `31` Products):**
   - Categories: **Consumables**, **Power and Batteries**, **Controllers and Sensors**, **Mechanical**, **Accessories**, **Body & Trim**, and **Merchandise**.
   - Product cards show SKU, compatible BoT models, stock/category tags, image preview lightbox, and Add / Quantity Stepper controls.

5. **Active Bag Sidebar & Offers:**
   - Live item management, coupon input, and **View all offers** modal (`SEPT10`, `BOGO`, `WEEKEND15`, `FAMILY12`, `FESTIVE20`, `WELCOME10`, etc.).
   - Automated calculations for subtotal, promotional discount, delivery fee (`$3.99`, free on subtotals `$60.00+`), `8.75%` estimated tax, and total.

6. **Multi-Step Checkout & Address Gate:**
   - 3-step workflow: **1. Your details** → **2. Delivery & time** → **3. Payment** (**Card** and **Quick Pay Wallet** options) → **Order Confirmed**.
   - Blocks progression from Step 2 to Step 3 until a delivery address is saved.
   - Interactive delivery address modal powered by Google Maps + Places Autocomplete, current location detection, draggable pin reverse-geocoding, **Apply** address input preservation, and country-aware postal fields.

7. **Authentication & Account Profile Dashboard:**
   - Sign In / Sign Up flow supporting Google, Apple, Email, and 6-digit Mobile OTP (10-minute expiry timer & resend countdown).
   - Profile dashboard featuring **Past Orders** with 1-click **Reorder**, **Rewards** points/tiers & redeemable certificates, **Manage Profile**, **Change Password**, and **Request To Delete Account**.
