# Saffron & Smoke — Restaurant Online Menu Template

A faithful, responsive **HTML5 / CSS3 / Vanilla JavaScript** implementation of the  design:
**Prototype:** `PringlesApi-Menu-Template` (Desktop / Main menu — Node `26:2611`)

---

## 🚀 Quick Start

You can view the project immediately in two ways:

### Option 1: Open Directly in Browser
Double-click `index.html` or open it with any web browser.

### Option 2: Run with Local HTTP Server
```bash
npm start
```
or
```bash
npx serve .
```
Then visit `http://localhost:3000` in your browser.

---

## 🎨 Design System & Highlights

- **Typography:**
  - Headlines & Brand Logo: `Fraunces` (SemiBold / optical sizing)
  - Body, Labels, & Navigation: `Plus Jakarta Sans` (400, 500, 600)
- **Colors & Tokens (CSS Variables in `styles.css`):**
  - Brand Accent: `#b04a2f` (terracotta / saffron)
  - Canvas: `#fcfaf7` (warm ivory)
  - Surface: `#ffffff`
  - Text Primary: `#1c1815`
  - Badges & Semantic Tags: Green (`#245840` for Veg), Amber (`#8a5d12` for Signature/Most ordered)
- **Assets (`assets/` directory):**
  - Downloaded high-resolution SVGs for all icons, status indicators, badges, and food photography PNGs.

---

## ⚡ Implemented Features & Interactivity

1. **Restaurant Header & Metadata:**
   - Brand logo (`S&S`), live open/close status indicator (`Open until 10:00 PM`), cuisine tags (`Indian`, `North Indian`, `Biryani`, `Vegetarian friendly`), and star rating (`4.6 (312 reviews)`).
   - Address, contact phone, and distance chip.
   - Interactive Fulfillment Widget (switches between **Pickup** and **Delivery** modes, dynamically updating estimated prep/arrival times and checkout rules).

2. **Sticky Sub-Header:**
   - Real-time cart pill button with badge count and running total.
   - Search box with instant live search/filtering across the menu.
   - Clickable order method badge.

3. **Browse Category Rail (Sticky Left Column):**
   - Category navigation list with counts (*Offers*, *Most ordered*, *Lunch Combos*, *Biryani*, etc.).
   - Interactive **Vegetarian only** toggle that filters out all non-vegetarian items in real-time.

4. **Promotional Offers Carousel:**
   - Horizontal promo cards with custom discount tags, auto-applied tags, and left/right navigation arrows.

5. **Menu Item Rows:**
   - Reading hierarchy: Veg/Non-veg diet mark → Title → Semantic tag → Description → Price.
   - Food photography preview.
   - Seamless transition between **"Add" button** and **"Quantity Stepper"** (`-` / `qty` / `+`).

6. **Active Cart Sidebar (Sticky Right Column):**
   - Live order item tracking with thumbnail, item modifiers, and interactive steppers.
   - Automated financial calculations: Subtotal, 10% promotional discount, estimated tax, and Grand Total.
   - "Clear Order" button.
   - Checkout CTA with total price.

