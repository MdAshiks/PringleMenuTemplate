/**
 * Saffron & Smoke - Interactive Online Menu & Cart State
 * Converted from  Design System (PringlesApi-Menu-Template)
 */

let __gmapApiLoadedEarly = false;
let __runInitDeliveryMap = null;
window.initGoogleMap = function () {
  __gmapApiLoadedEarly = true;
  if (typeof __runInitDeliveryMap === 'function') __runInitDeliveryMap();
};

document.addEventListener('DOMContentLoaded', () => {
  // =========================================================================
  // Cart Storage Helpers (Single Unified Item per Dish with Spice Breakdown)
  // =========================================================================
  function sanitizeUserNotes(notes) {
    if (!notes || typeof notes !== 'string') return '';
    return notes
      .replace(/\b(mild|medium|hot|extra\s*hot)\s*(spice|heat)?\b/gi, '')
      .replace(/^[·\s,\-"]+|[·\s,\-"]+$/g, '')
      .trim();
  }

  const $ = (id) => document.getElementById(id);
  const setText = (el, val) => { if (el) el.textContent = val; };
  const setDisplay = (el, val) => { if (el) el.style.display = val; };
  const escapeHtml = (str) => String(str || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const TRASH_ICON_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>';
  const COUPON_ALIASES = {
    BUY1GET1: 'BOGO',
    BOGOFREE: 'BOGO',
    BIRYANI40: 'THURSDAY40',
    THURSDAY: 'THURSDAY40',
    DIWALI20: 'FESTIVE20',
    FESTIVAL: 'FESTIVE20',
    PRINGLE10: 'WELCOME10',
    FLAT10: 'WELCOME10'
  };
  const canonicalCouponCode = (code) => {
    const clean = (code || '').trim().toUpperCase();
    return COUPON_ALIASES[clean] || clean;
  };

  // Helpers to detect e-commerce/robotics page vs restaurant page
  function isEcommercePage() {
    const path = (window.location.pathname || '').toLowerCase();
    if (path.includes('ecommerce')) return true;
    const title = (document.title || '').toLowerCase();
    if (title.includes('pringle parts') || title.includes('robotics')) return true;
    const brand = document.querySelector('.restaurant-title')?.textContent || '';
    if (brand.toLowerCase().includes('pringle') || brand.toLowerCase().includes('robotech')) return true;
    return false;
  }

  function getPickupLabel() {
    return isEcommercePage() ? 'Hub Pickup' : 'Pickup';
  }

  // Shared helper: render spice / spec badges HTML for cart sidebar and checkout view
  function renderSpiceBadges(item) {
    const isEcommerce = isEcommercePage();

    if (isEcommerce) {
      return '';
    }

    const makeBadge = (sp, qty, withTitle) => {
      const icon = sp === 'Hot' ? '🔥' : (sp === 'Mild' ? '🍃' : '🌶️');
      return `<span class="spice-badge spice-${sp.toLowerCase()}"${withTitle ? ` title="${qty} ${sp} spice"` : ''}><span class="spice-icon">${icon}</span><span class="spice-name">${sp} spice</span><span class="spice-count-badge">× ${qty}</span></span>`;
    };
    const spiceEntries = Object.entries(item.spices || {});
    return spiceEntries.length > 0
      ? spiceEntries.map(([sp, qty]) => makeBadge(sp, qty, true)).join('')
      : makeBadge(item.spice || 'Medium', item.quantity || 1, false);
  }

  function loadCartFromStorage() {
    try {
      const saved = localStorage.getItem('saffron_smoke_cart');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const unified = {};
          Object.values(parsed).forEach(val => {
            if (val && typeof val === 'object' && val.name) {
              const dishId = val.dishId || val.id;
              const sp = val.spice || 'Medium';
              const qty = val.quantity || 1;
              const userNote = sanitizeUserNotes(val.notes || val.instructions);

              if (!unified[dishId]) {
                const initialSpices = {};
                if (val.spices && typeof val.spices === 'object') {
                  Object.assign(initialSpices, val.spices);
                } else {
                  initialSpices[sp] = qty;
                }
                const hist = val.spiceHistory && Array.isArray(val.spiceHistory)
                  ? [...val.spiceHistory]
                  : Array(qty).fill(sp);

                unified[dishId] = {
                  ...val,
                  dishId,
                  id: dishId,
                  quantity: qty,
                  spices: initialSpices,
                  spiceHistory: hist,
                  notes: userNote
                };
              } else {
                // Merge multiple existing rows of the same dish into ONE single item!
                unified[dishId].quantity += qty;
                unified[dishId].spices = unified[dishId].spices || {};
                unified[dishId].spices[sp] = (unified[dishId].spices[sp] || 0) + qty;
                unified[dishId].spiceHistory = unified[dishId].spiceHistory || [];
                for (let i = 0; i < qty; i++) {
                  unified[dishId].spiceHistory.push(sp);
                }
                if (userNote) {
                  unified[dishId].notes = userNote;
                }
              }
            }
          });
          return unified;
        }
      }
    } catch (e) { }
    return {}; // Empty by default when opening site for the first time
  }

  function saveCartToStorage() {
    try {
      if (state && state.cart && Object.keys(state.cart).length > 0) {
        localStorage.setItem('saffron_smoke_cart', JSON.stringify(state.cart));
      } else {
        localStorage.removeItem('saffron_smoke_cart');
      }
    } catch (e) { }
  }

  // =========================================================================
  // User Authentication Storage Helpers
  // =========================================================================
  function loadUserFromStorage() {
    try {
      const saved = localStorage.getItem('saffron_auth_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isLoggedIn) return parsed;
      }
    } catch (e) { }
    return {
      isLoggedIn: false,
      name: '',
      phone: '',
      email: '',
      provider: '',
      avatar: ''
    };
  }

  function saveUserToStorage() {
    try {
      if (state.user && state.user.isLoggedIn) {
        localStorage.setItem('saffron_auth_user', JSON.stringify(state.user));
      } else {
        localStorage.removeItem('saffron_auth_user');
      }
    } catch (e) { }
  }

  const PROFILE_DATA_KEY = isEcommercePage() ? 'pringle_profile_data_ecom' : 'pringle_profile_data_menu';

  function createDefaultProfileData() {
    const isEcom = isEcommercePage();
    return {
      points: 350,
      orders: isEcom
        ? [
          {
            id: '#SS-84921',
            date: 'Nov 28, 2026',
            fulfillment: 'Delivery',
            status: 'Delivered',
            total: 95.48,
            items: [
              { id: 'chem-defoamer', name: 'Emulsifier (36 Pack)', price: 89.42, quantity: 1, img: 'assets/ST-727-One-Packs-Auto-Scrub-Floor-Cleaner.webp' },
              { id: 'chem-floor-cleaner', name: 'Emulsifier (Single Packet)', price: 3.03, quantity: 2, img: 'assets/ST-727-One-Packs-Auto-Scrub-Floor-Cleaner.webp' }
            ]
          },
          {
            id: '#SS-83104',
            date: 'Nov 19, 2026',
            fulfillment: 'Delivery',
            status: 'Dispatched',
            total: 29.04,
            items: [
              { id: 'filter-water-intake', name: '30 Micron Filter', price: 29.04, quantity: 1, img: 'assets/400351.jpg' }
            ]
          },
          {
            id: '#SS-81055',
            date: 'Nov 06, 2026',
            fulfillment: 'Hub Pickup',
            status: 'Delivered',
            total: 89.42,
            items: [
              { id: 'chem-defoamer', name: 'Emulsifier (36 Pack)', price: 89.42, quantity: 1, img: 'assets/ST-727-One-Packs-Auto-Scrub-Floor-Cleaner.webp' }
            ]
          },
          {
            id: '#SS-79412',
            date: 'Oct 22, 2026',
            fulfillment: 'Delivery',
            status: 'Delivered',
            total: 32.07,
            items: [
              { id: 'filter-water-intake', name: '30 Micron Filter', price: 29.04, quantity: 1, img: 'assets/400351.jpg' },
              { id: 'chem-floor-cleaner', name: 'Emulsifier (Single Packet)', price: 3.03, quantity: 1, img: 'assets/ST-727-One-Packs-Auto-Scrub-Floor-Cleaner.webp' }
            ]
          }
        ]
        : [
          {
            id: '#SS-84921',
            date: 'Nov 28, 2026',
            fulfillment: 'Pickup',
            status: 'Completed',
            total: 35.00,
            items: [
              { id: 'hdb-biryani', name: 'Hyderabadi Dum Biryani', price: 18.00, quantity: 1, isVeg: false, spice: 'Medium', img: 'assets/db4b8.png' },
              { id: 'pt-1', name: 'Paneer Tikka', price: 17.00, quantity: 1, isVeg: true, spice: 'Mild', img: 'assets/88d48.png' }
            ]
          },
          {
            id: '#SS-83104',
            date: 'Nov 19, 2026',
            fulfillment: 'Delivery',
            status: 'Delivered',
            total: 19.00,
            items: [
              { id: 'bc-1', name: 'Butter Chicken', price: 19.00, quantity: 1, isVeg: false, spice: 'Medium', img: 'assets/18388.png' }
            ]
          },
          {
            id: '#SS-81055',
            date: 'Nov 06, 2026',
            fulfillment: 'Pickup',
            status: 'Completed',
            total: 37.00,
            items: [
              { id: 'bc-1', name: 'Butter Chicken', price: 19.00, quantity: 1, isVeg: false, spice: 'Medium', img: 'assets/18388.png' },
              { id: 'hdb-biryani', name: 'Hyderabadi Dum Biryani', price: 18.00, quantity: 1, isVeg: false, spice: 'Hot', img: 'assets/db4b8.png' }
            ]
          },
          {
            id: '#SS-79412',
            date: 'Oct 22, 2026',
            fulfillment: 'Delivery',
            status: 'Delivered',
            total: 17.00,
            items: [
              { id: 'pt-1', name: 'Paneer Tikka', price: 17.00, quantity: 1, isVeg: true, spice: 'Medium', img: 'assets/88d48.png' }
            ]
          }
        ]
    };
  }

  function loadProfileExtras() {
    try {
      const saved = localStorage.getItem(PROFILE_DATA_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.orders)) {
          return { points: Number(parsed.points) || 0, orders: parsed.orders };
        }
      }
    } catch (e) { }
    return createDefaultProfileData();
  }

  function saveProfileExtras(data) {
    try {
      localStorage.setItem(PROFILE_DATA_KEY, JSON.stringify(data));
    } catch (e) { }
  }

  function getRewardsTier(points) {
    if (points >= 300) return 'Gold';
    if (points >= 100) return 'Silver';
    return 'Bronze';
  }

  function recordPlacedOrder(orderCode, totals) {
    const items = Object.values(state.cart || {}).map(it => ({
      id: it.dishId || it.id,
      name: it.name,
      price: it.price,
      quantity: it.quantity || 1,
      isVeg: it.isVeg,
      spice: Object.keys(it.spices || {})[0] || '',
      img: it.img || ''
    }));
    if (!items.length) return;
    const extras = loadProfileExtras();
    const isDelivery = state.fulfillment === 'delivery';
    const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    const finalTotal = Number(totals.grandTotalWithTip || totals.grandTotal || totals.subtotal || 0);
    extras.orders.unshift({
      id: orderCode,
      date: dateStr,
      fulfillment: isDelivery ? 'Delivery' : getPickupLabel(),
      status: isEcommercePage() ? 'Dispatched' : 'Confirmed',
      total: finalTotal,
      items
    });
    extras.points = (Number(extras.points) || 0) + Math.max(10, Math.round(finalTotal * 5));
    saveProfileExtras(extras);
  }

  // =========================================================================
  // State Initialization
  // =========================================================================
  const state = {
    user: loadUserFromStorage(),
    fulfillment: isEcommercePage() ? 'delivery' : 'pickup', // 'pickup' | 'delivery'
    deliveryStreet: '',
    deliveryApt: '',
    deliveryCity: '',
    deliveryZip: '',
    deliveryState: '',
    deliveryCountry: 'India',
    deliveryInstructions: '',
    pickupStore: isEcommercePage() ? 'Pringle Parts Hub' : 'Saffron & Smoke, Marigold Street',
    pickupAddress: isEcommercePage() ? '6425 US-150, Edwards, IL - 61528' : '412 Marigold Street, Naperville, IL 60563 · 0.8 mi',
    timingType: 'asap', // 'asap' | 'scheduled'
    selectedDay: 'THU',
    selectedDate: '11',
    selectedMonth: 'Sep',
    selectedFullDate: 'Thursday 11 September',
    selectedTimeSlot: '7:30 PM',
    isVegOnly: false,
    searchQuery: '',
    tipRate: 0.15,
    appliedCoupon: null,
    cart: loadCartFromStorage(),
    // Current item opened in detail modal
    activeModalItem: {
      dishId: '',
      id: '',
      editingCartKey: null,
      name: '',
      price: 0,
      img: '',
      isVeg: false,
      spice: 'Medium',
      extras: [],
      instructions: '',
      quantity: 1
    }
  };

  // =========================================================================
  // DOM Elements
  // =========================================================================
  const setModalOpen = (el, open, manageScroll = true) => {
    if (!el) return;
    el.classList.toggle('active', open);
    el.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (!manageScroll) return;
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      const hasActive = [
        itemDetailModalScrim, imageLightboxScrim, orderMethodModalScrim,
        schedulePickupModalScrim, offersModalScrim, authModalScrim,
        checkoutView, orderConfirmedView
      ].some(m => m && m.classList.contains('active'));
      document.body.style.overflow = hasActive ? 'hidden' : '';
    }
  };
  const bindScrimDismiss = (scrim, closeBtn, closeFn) => {
    if (closeBtn) closeBtn.addEventListener('click', closeFn);
    if (scrim) scrim.addEventListener('click', (e) => { if (e.target === scrim) closeFn(); });
  };

  // Main Cart Panel
  const cartItemsContainer = $('cart-items-container');
  const cartTotalBadge = $('cart-total-badge');
  const stickyCartCount = $('sticky-cart-count');
  const stickyCartTotal = $('sticky-cart-total');
  const summarySubtotal = $('summary-subtotal');
  const summaryDiscount = $('summary-discount');
  const summaryDiscountLabel = $('summary-discount-label');
  const summaryTax = $('summary-tax');
  const summaryTotal = $('summary-total');
  const checkoutBtnTotal = $('checkout-btn-total');
  const cartClearBtn = $('cart-clear-btn');
  const checkoutCtaBtn = $('checkout-cta-btn');
  const cartDisclaimer = $('cart-disclaimer');

  // Coupon Code & Offers (Cart Panel)
  const couponInputBox = $('coupon-input-box');
  const couponCodeInput = $('coupon-code-input');
  const couponApplyBtn = $('coupon-apply-btn');
  const couponAppliedBox = $('coupon-applied-box');
  const couponAppliedName = $('coupon-applied-name');
  const couponAppliedDiscount = $('coupon-applied-discount');
  const couponRemoveBtn = $('coupon-remove-btn');
  const viewOffersBtn = $('view-offers-btn');

  // Fulfillment toggle & Header
  const togglePickup = $('toggle-pickup');
  const toggleDelivery = $('toggle-delivery');
  const timingTitle = $('timing-title');
  const timingSub = $('timing-sub');
  const timingChangeBtn = $('timing-change-btn');
  const methodChipLabel = $('method-chip-label');
  const summaryFulfillmentMode = $('summary-fulfillment-mode');
  const summaryFulfillmentDesc = $('summary-fulfillment-desc');
  const summaryChangeLink = $('summary-change-link');
  const orderMethodChipBtn = $('order-method-chip-btn');

  // Filters & Search
  const vegFilterBtn = $('veg-filter-btn');
  const menuSearchInput = $('menu-search-input');
  const searchInputClearBtn = $('search-input-clear-btn');
  const searchResultsSection = $('search-results-section');
  const searchResultsTitle = $('search-results-title');
  const searchResultsCount = $('search-results-count');
  const searchResultsList = $('search-results-list');
  const searchEmptyState = $('search-empty-state');
  const emptyQueryText = $('empty-query-text');
  const emptyVegNotice = $('empty-veg-notice');
  const emptyVegResetBtn = $('empty-veg-reset-btn');
  const clearSearchPillBtn = $('clear-search-pill-btn');
  const emptyFullMenuBtn = $('empty-full-menu-btn');
  const offersTrack = $('offers-track');
  const promoPrevBtn = $('promo-prev-btn');
  const promoNextBtn = $('promo-next-btn');

  // Modal 1: Item Detail Sheet
  const itemDetailModalScrim = $('item-detail-modal-scrim');
  const modalItemCloseBtn = $('modal-item-close-btn');
  const modalItemImg = $('modal-item-img');
  const modalItemDiet = $('modal-item-diet');
  const modalItemTitle = $('modal-item-title');
  const modalItemDesc = $('modal-item-desc');
  const modalItemPrice = $('modal-item-price');
  const modalStepperDecrease = $('modal-stepper-decrease');
  const modalStepperIncrease = $('modal-stepper-increase');
  const modalStepperQty = $('modal-stepper-qty');
  const modalAddToCartBtn = $('modal-add-to-cart-btn');
  const modalCtaTotal = $('modal-cta-total');
  const modalSpecialInstructions = $('modal-special-instructions');

  // Modal 2: Order Method Sheet
  const orderMethodModalScrim = $('order-method-modal-scrim');
  const orderMethodCloseBtn = $('order-method-close-btn');
  const methodCardPickup = $('method-card-pickup');
  const methodCardDelivery = $('method-card-delivery');
  const whenCardAsap = $('when-card-asap');
  const whenCardLater = $('when-card-later');
  const orderSheetCancelBtn = $('order-sheet-cancel-btn');
  const orderSheetConfirmBtn = $('order-sheet-confirm-btn');
  const orderSheetFooterNote = $('order-sheet-footer-note');
  const locationSectionTitle = $('location-section-title');
  const locationCardIcon = $('location-card-icon');
  const locationCardTitle = $('location-card-title');
  const locationCardDesc = $('location-card-desc');
  const locationCardAction = $('location-card-action');
  const asapTimePreview = $('asap-time-preview');
  const laterTimePreview = $('later-time-preview');

  // Sidebar Delivery Row
  const summaryDeliveryRow = $('summary-delivery-row');
  const summaryDeliveryFee = $('summary-delivery-fee');

  // Modal 3: Schedule Pickup / Delivery Sheet (From User Screenshot)
  const schedulePickupModalScrim = $('schedule-pickup-modal-scrim');
  const scheduleHeading = $('schedule-heading');
  const scheduleBackBtn = $('schedule-back-btn');
  const scheduleCloseBtn = $('schedule-close-btn');
  const scheduleCancelBtn = $('schedule-cancel-btn');
  const scheduleConfirmBtn = $('schedule-confirm-btn');
  const scheduleAsapCard = $('schedule-asap-card');
  const scheduleAsapSub = $('schedule-asap-sub');
  const datePills = document.querySelectorAll('.date-pill:not(.disabled)');
  const timeSlotBtns = document.querySelectorAll('.time-slot-btn:not(.unavailable)');
  const scheduleActiveDateLabel = $('schedule-active-date-label');
  const scheduleFooterTitle = $('schedule-footer-title');
  const scheduleFooterSub = $('schedule-footer-sub');
  const timeSlotsNoteText = $('time-slots-note-text');

  // Modal 4: Edit Delivery Address Sheet
  const addressEditModalScrim = $('address-edit-modal-scrim');
  const addressEditCloseBtn = $('address-edit-close-btn');
  const addressEditCancelBtn = $('address-edit-cancel-btn');
  const addressEditSaveBtn = $('address-edit-save-btn');
  const addressStreet = $('address-street');
  const addressApt = $('address-apt');
  const addressCountry = $('address-country');
  const addressCity = $('address-city');
  const addressZip = $('address-zip');
  const addressZipLabel = $('address-zip-label');
  const addressInstructions = $('address-instructions');

  // Modal 5: Available Offers Sheet
  const offersModalScrim = $('offers-modal-scrim');
  const offersModalCloseBtn = $('offers-modal-close-btn');
  const offersModalList = $('offers-modal-list');

  // Fullscreen View 1: Checkout View
  const checkoutView = $('checkout-view');
  const checkoutBackBtn = $('checkout-back-btn');
  const checkoutSummaryEditBtn = $('checkout-summary-edit-btn');
  const checkoutItemsList = $('checkout-items-list');
  const checkoutSummaryItemCount = $('checkout-summary-item-count');
  const checkoutCouponRow = $('checkout-coupon-row');
  const checkoutSubtotal = $('checkout-subtotal');
  const checkoutDiscountRow = $('checkout-discount-row');
  const checkoutDiscount = $('checkout-discount');
  const checkoutDiscountLabel = $('checkout-discount-label');
  const checkoutTax = $('checkout-tax');
  const checkoutAdditionalCharges = $('checkout-additional-charges');
  const checkoutGrandTotal = $('checkout-grand-total');
  const placeOrderBtn = $('place-order-btn');
  const placeOrderBtnLabel = $('place-order-btn-label');
  const placeOrderBtnTotal = $('place-order-btn-total');
  const checkoutMethodSubtitle = $('checkout-method-subtitle');
  const checkoutMethodCardTitle = $('checkout-method-card-title');
  const checkoutMethodCardSub = $('checkout-method-card-sub');
  const checkoutTabPickup = $('checkout-tab-pickup');
  const checkoutTabDelivery = $('checkout-tab-delivery');
  const checkoutDeliveryNotesGroup = $('checkout-delivery-notes-group');
  const checkoutTileModeTitle = $('checkout-tile-mode-title');
  const checkoutTileModeDesc = $('checkout-tile-mode-desc');
  const checkoutChangeModeBtn = $('checkout-change-mode-btn');
  const checkoutTileTimeTitle = $('checkout-tile-time-title');
  const checkoutTileTimeDesc = $('checkout-tile-time-desc');
  const checkoutMethodIconWrap = $('checkout-method-icon-wrap');
  const payMethodCard = $('pay-method-card');
  const payMethodWallet = $('pay-method-wallet');
  const payMethodCardLabel = $('pay-method-card-label');
  const payMethodWalletLabel = $('pay-method-wallet-label');
  const cardInputsWrap = $('card-inputs-wrap');
  const walletInputsWrap = $('wallet-inputs-wrap');

  // Fullscreen View 2: Order Confirmed
  const orderConfirmedView = $('order-confirmed-view');
  const confirmedBackMenuBtn = $('confirmed-back-menu-btn');
  const confirmedEstimatedReady = $('confirmed-estimated-ready');

  // =========================================================================
  // Available Offers Catalog & Coupon Management
  // =========================================================================
  const AVAILABLE_OFFERS = [
    {
      code: 'SEPT10',
      name: 'September special',
      badge: '10% OFF',
      desc: 'Ten percent off your entire order with no minimum limit.',
      terms: 'Valid on all orders'
    },
    {
      code: 'BOGO',
      name: 'Buy 1 Get 1 Free',
      badge: 'BUY 1 GET 1',
      desc: 'Buy 1 Get 1 Free. When you add 2 items, the cheaper item is 100% FREE.',
      terms: 'Add at least 2 items to get 1 FREE'
    },
    {
      code: 'THURSDAY40',
      name: 'Thursday biryani offer',
      badge: '40% OFF',
      desc: 'Forty percent off every biryani dish, all day Thursday.',
      terms: 'Valid on Biryani dishes'
    },
    {
      code: 'WEEKEND15',
      name: 'Weekend special',
      badge: '15% OFF',
      desc: 'Fifteen percent off orders over $60, Sat and Sun.',
      terms: 'Minimum order of $60 required'
    },
    {
      code: 'FAMILY12',
      name: 'Family pack offer',
      badge: 'SAVE $12',
      desc: 'Save $12 on family feasts and group platters.',
      terms: 'Minimum order of $45 required'
    },
    {
      code: 'FESTIVE20',
      name: 'Festival offer',
      badge: '20% OFF',
      desc: 'Diwali special, 20% off on your entire order.',
      terms: 'No minimum order required · All items'
    },
    {
      code: 'WELCOME10',
      name: 'Welcome offer',
      badge: '10% OFF',
      desc: 'Ten percent off your entire order with no minimum limit.',
      terms: 'Valid on all orders'
    }
  ];

  // Helper: Detailed coupon calculation and strict validation
  function calculateCouponDiscount(coupon, cart, subtotal) {
    if (!coupon || subtotal <= 0) {
      return { discount: 0, label: 'Offer discount', valid: false, reason: 'Cart is empty' };
    }

    const items = Object.values(cart);
    const totalItemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const code = canonicalCouponCode(coupon.code);

    // 1. BOGO: Buy 1 Get 1 Free -> Bills for 1 item, not for 2!
    if (code === 'BOGO') {
      if (totalItemCount < 2) {
        return {
          discount: 0,
          label: 'Offer · BUY 1 GET 1',
          valid: false,
          reason: 'BOGO requires at least 2 items in your cart. Add 1 more item to get it FREE!'
        };
      }

      // Expand all item quantities into individual unit prices
      const unitPrices = [];
      items.forEach(item => {
        for (let i = 0; i < item.quantity; i++) {
          unitPrices.push(item.price);
        }
      });
      // Sort ascending so the cheaper items in each pair are free
      unitPrices.sort((a, b) => a - b);

      const numFree = Math.floor(unitPrices.length / 2);
      let discount = 0;
      for (let i = 0; i < numFree; i++) {
        discount += unitPrices[i];
      }

      return {
        discount,
        label: `Offer · BUY 1 GET 1 (${numFree} Free)`,
        valid: true,
        reason: '',
        numFree
      };
    }

    // 2. THURSDAY40: 40% off Biryani dishes
    if (code === 'THURSDAY40') {
      let biryaniTotal = 0;
      items.forEach(item => {
        const isBiryani = (item.id && item.id.toLowerCase().includes('biryani')) ||
          (item.name && item.name.toLowerCase().includes('biryani'));
        if (isBiryani) {
          biryaniTotal += item.price * item.quantity;
        }
      });

      if (biryaniTotal <= 0) {
        return {
          discount: 0,
          label: 'Offer · 40% off Biryani',
          valid: false,
          reason: 'THURSDAY40 is only valid on Biryani dishes. Please add a Biryani to your cart!'
        };
      }

      const discount = biryaniTotal * 0.40;
      return {
        discount,
        label: 'Offer · 40% off Biryani',
        valid: true,
        reason: ''
      };
    }

    // 3. WEEKEND15: 15% off orders >= $60
    if (code === 'WEEKEND15') {
      const minOrder = 60.00;
      if (subtotal < minOrder) {
        const diff = (minOrder - subtotal).toFixed(2);
        return {
          discount: 0,
          label: 'Offer · 15% off',
          valid: false,
          reason: `WEEKEND15 requires minimum order of $60.00 (Add $${diff} more)`
        };
      }

      const discount = subtotal * 0.15;
      return {
        discount,
        label: 'Offer · 15% off',
        valid: true,
        reason: ''
      };
    }

    // 4. FAMILY12: Save $12 on orders >= $45
    if (code === 'FAMILY12') {
      const minOrder = 45.00;
      if (subtotal < minOrder) {
        const diff = (minOrder - subtotal).toFixed(2);
        return {
          discount: 0,
          label: 'Offer · $12 off',
          valid: false,
          reason: `FAMILY12 requires minimum order of $45.00 (Add $${diff} more)`
        };
      }

      const discount = Math.min(subtotal, 12.00);
      return {
        discount,
        label: 'Offer · $12 off',
        valid: true,
        reason: ''
      };
    }

    // 5. FESTIVE20: 20% off whole order
    if (code === 'FESTIVE20') {
      const discount = subtotal * 0.20;
      return {
        discount,
        label: 'Offer · 20% off',
        valid: true,
        reason: ''
      };
    }

    // 6. WELCOME10 / SEPT10: 10% off whole order
    if (code === 'WELCOME10' || code === 'SEPT10') {
      const discount = subtotal * 0.10;
      return {
        discount,
        label: 'Offer · 10% off',
        valid: true,
        reason: ''
      };
    }

    return {
      discount: subtotal * 0.10,
      label: 'Offer · 10% off',
      valid: true,
      reason: ''
    };
  }

  function applyCoupon(rawCode, options = {}) {
    if (!rawCode) {
      return false;
    }
    const offer = AVAILABLE_OFFERS.find(o => o.code === canonicalCouponCode(rawCode));

    if (!offer) {
      return false;
    }

    // Validate coupon against current cart
    let currentSubtotal = 0;
    Object.values(state.cart).forEach(item => {
      currentSubtotal += item.price * item.quantity;
    });

    const check = calculateCouponDiscount(offer, state.cart, currentSubtotal);
    if (!check.valid && currentSubtotal > 0) {
      return false;
    }

    state.appliedCoupon = offer;
    if (couponCodeInput) couponCodeInput.value = offer.code;

    updateCartUI();
    renderOffersModalList();

    if (options.closeModal !== false) {
      closeOffersModal();
    }

    return true;
  }

  function removeCoupon() {
    state.appliedCoupon = null;
    if (couponCodeInput) couponCodeInput.value = '';
    updateCartUI();
    renderOffersModalList();
  }

  function renderOffersModalList() {
    if (!offersModalList) return;
    offersModalList.innerHTML = '';

    AVAILABLE_OFFERS.forEach(offer => {
      const isApplied = state.appliedCoupon && state.appliedCoupon.code === offer.code;
      const card = document.createElement('div');
      card.className = `offer-modal-card ${isApplied ? 'applied' : ''}`;
      card.setAttribute('data-code', offer.code);

      card.innerHTML = `
        <div class="offer-modal-card-top">
          <span class="offer-modal-badge">${offer.badge}</span>
          <div class="offer-modal-code-wrap">
            <span class="offer-modal-code">${offer.code}</span>
          </div>
        </div>
        <div class="offer-modal-card-body">
          <h4 class="offer-modal-title">${offer.name}</h4>
          <p class="offer-modal-desc">${offer.desc}</p>
          <span class="offer-modal-terms">${offer.terms}</span>
        </div>
        <div class="offer-modal-card-foot">
          <button type="button" class="offer-apply-btn ${isApplied ? 'is-active' : ''}" data-code="${offer.code}">
            ${isApplied ? '✓ Applied' : 'Apply Code'}
          </button>
        </div>
      `;

      offersModalList.appendChild(card);
    });
  }

  function openOffersModal() {
    if (!offersModalScrim) return;
    renderOffersModalList();
    setModalOpen(offersModalScrim, true);
  }

  function closeOffersModal() {
    setModalOpen(offersModalScrim, false);
  }

  // =========================================================================
  // Financial Calculations
  // =========================================================================
  function calculateTotals() {
    let subtotal = 0;
    let itemCount = 0;

    Object.values(state.cart).forEach(item => {
      subtotal += item.price * item.quantity;
      itemCount += item.quantity;
    });

    let discount = 0;
    let discountLabel = 'Offer discount';
    let couponNote = '';
    let couponValid = false;

    if (state.appliedCoupon && subtotal > 0) {
      const coupResult = calculateCouponDiscount(state.appliedCoupon, state.cart, subtotal);
      discount = coupResult.discount;
      discountLabel = coupResult.label;
      couponValid = coupResult.valid;
      if (coupResult.valid) {
        if (state.appliedCoupon.code === 'BOGO') {
          couponNote = `${coupResult.numFree || 1} item FREE applied`;
        } else {
          couponNote = `${state.appliedCoupon.badge} applied`;
        }
      } else {
        couponNote = coupResult.reason;
      }
    }

    // Delivery fee logic from : $3.99 fee, Free delivery over $60
    let deliveryFee = 0;
    const isDelivery = state.fulfillment === 'delivery';
    if (isDelivery && subtotal > 0) {
      deliveryFee = subtotal >= 60.00 ? 0 : 3.99;
    }

    const taxableAmount = Math.max(0, subtotal - discount);
    const taxRate = 0.0875;
    const tax = taxableAmount > 0 ? (taxableAmount * taxRate) : 0;
    const tip = taxableAmount > 0 ? (taxableAmount * state.tipRate) : 0;
    const grandTotal = taxableAmount + tax + deliveryFee;
    const grandTotalWithTip = grandTotal + tip;

    return {
      itemCount,
      subtotal,
      discount,
      discountLabel,
      couponNote,
      couponValid,
      deliveryFee,
      isFreeDelivery: isDelivery && subtotal >= 60.00,
      tax,
      tip,
      grandTotal,
      grandTotalWithTip
    };
  }

  // =========================================================================
  // Main Cart UI Sync
  // =========================================================================
  function createOrderItemRow(item, isCheckout = false) {
    const dishId = item.dishId || item.id;
    const extras = item.extras || [];
    const extrasStr = extras.map(e => e.name).join(', ');
    const linePrice = (item.price * item.quantity) + extras.reduce((sum, e) => sum + e.price, 0);
    const spiceBadgesHtml = renderSpiceBadges(item);
    const cleanNotes = sanitizeUserNotes(item.notes);
    let fallbackSub = '';
    if (isCheckout && !spiceBadgesHtml) {
      if (item.name && item.name.toLowerCase().includes('naan')) fallbackSub = 'Butter brushed';
      else if (item.serves) fallbackSub = `Serves ${item.serves}`;
    }

    const row = document.createElement('div');
    row.className = isCheckout ? 'checkout-item-row cart-item-row' : 'cart-item-row';
    if (isCheckout) row.setAttribute('data-id', dishId);

    const imgCls = isCheckout ? 'checkout-item-img cart-item-img' : 'cart-item-img checkout-item-img';
    const nameCls = isCheckout ? 'checkout-item-name cart-item-name' : 'cart-item-name checkout-item-name';
    const subCls = isCheckout ? 'checkout-item-sub cart-item-spice-row' : 'cart-item-spice-row checkout-item-sub';
    const priceCls = isCheckout ? 'checkout-item-price cart-item-price' : 'cart-item-price checkout-item-price';
    const imgSrc = item.img || (isCheckout ? 'assets/97d54.svg' : '');
    const decIcon = item.quantity === 1
      ? TRASH_ICON_SVG.replace('<svg ', '<svg class="stepper-trash-icon" ')
      : '<img src="assets/1a3c5.svg" alt="Minus">';

    row.innerHTML = `
      <div class="${imgCls}" title="Customize ${item.name}">
        <img src="${imgSrc}" alt="${item.name}">
      </div>
      <div class="${isCheckout ? 'checkout-item-details cart-item-details' : 'cart-item-details checkout-item-details'}">
        <div class="${nameCls}" title="Customize ${item.name}">${item.name}</div>
        <div class="${subCls}">
          ${spiceBadgesHtml}
          ${extrasStr ? `<span class="cart-item-extras-tag">+ ${extrasStr}</span>` : ''}
          ${fallbackSub ? `<span>${fallbackSub}</span>` : ''}
        </div>
        ${cleanNotes ? `<div class="cart-item-instructions">"${cleanNotes}"</div>` : ''}
        <div class="checkout-item-actions-row">
          <div class="quantity-stepper cart-item-stepper">
            <button type="button" class="stepper-btn" data-action="decrease" data-id="${dishId}" aria-label="Decrease quantity" title="${item.quantity === 1 ? 'Remove item' : 'Decrease quantity'}">${decIcon}</button>
            <div class="stepper-rule"></div>
            <span class="stepper-qty">${item.quantity}</span>
            <div class="stepper-rule"></div>
            <button type="button" class="stepper-btn" data-action="increase" data-id="${dishId}" aria-label="Increase quantity" title="Increase quantity"><img src="assets/ceb07.svg" alt="Plus"></button>
          </div>
          <button type="button" class="checkout-item-delete-btn" data-action="delete" data-id="${dishId}" aria-label="Delete ${item.name}" title="Delete ${item.name}">${TRASH_ICON_SVG}<span>Delete</span></button>
        </div>
      </div>
      <div class="${priceCls}">$${linePrice.toFixed(2)}</div>
    `;

    const imgSel = isCheckout ? '.checkout-item-img' : '.cart-item-img';
    const nameSel = isCheckout ? '.checkout-item-name' : '.cart-item-name';
    [row.querySelector(imgSel), row.querySelector(nameSel)].forEach(el => {
      if (el) el.addEventListener('click', () => openItemDetailModal(dishId));
    });
    return row;
  }

  function updateCartUI() {
    saveCartToStorage();
    const totals = calculateTotals();

    // Badges & sticky button
    cartTotalBadge.textContent = `${totals.itemCount} item${totals.itemCount === 1 ? '' : 's'}`;
    stickyCartCount.textContent = totals.itemCount;
    stickyCartTotal.textContent = `$${totals.grandTotal.toFixed(2)}`;
    checkoutBtnTotal.textContent = `$${totals.grandTotal.toFixed(2)}`;

    // Delivery fee row in sidebar
    if (summaryDeliveryRow) {
      if (state.fulfillment === 'delivery') {
        summaryDeliveryRow.style.display = 'flex';
        if (isEcommercePage() && totals.itemCount === 0) {
          summaryDeliveryFee.textContent = '$0.00';
        } else if (totals.isFreeDelivery) {
          summaryDeliveryFee.innerHTML = '<span style="text-decoration:line-through;color:var(--text-tertiary);margin-right:6px;">$3.99</span><span style="color:var(--success-text);font-weight:600;">FREE</span>';
        } else {
          summaryDeliveryFee.textContent = isEcommercePage() ? `$${totals.deliveryFee.toFixed(2)}` : '$3.99';
        }
      } else {
        summaryDeliveryRow.style.display = 'none';
      }
    }

    // Breakdown
    summarySubtotal.textContent = `$${totals.subtotal.toFixed(2)}`;
    summaryDiscount.textContent = totals.discount > 0 ? `−$${totals.discount.toFixed(2)}` : '$0.00';
    if (summaryDiscountLabel) {
      summaryDiscountLabel.textContent = state.appliedCoupon ? totals.discountLabel : 'Offer discount';
    }
    summaryTax.textContent = `$${totals.tax.toFixed(2)}`;
    summaryTotal.textContent = `$${totals.grandTotal.toFixed(2)}`;

    // Sync Coupon Code & Offers Section in Cart
    if (couponInputBox && couponAppliedBox) {
      if (state.appliedCoupon && totals.itemCount > 0) {
        couponInputBox.style.display = 'none';
        couponAppliedBox.style.display = 'flex';
        if (couponAppliedName) couponAppliedName.textContent = state.appliedCoupon.code;
        if (couponAppliedDiscount) {
          couponAppliedDiscount.textContent = totals.couponNote || `${state.appliedCoupon.badge} applied`;
          couponAppliedDiscount.style.color = totals.couponValid === false ? '#B04A2F' : '#2D7A4C';
        }
      } else {
        couponInputBox.style.display = 'flex';
        couponAppliedBox.style.display = 'none';
      }
    }

    // Render items list in sidebar
    cartItemsContainer.innerHTML = '';
    const items = Object.values(state.cart);

    if (items.length === 0) {
      cartItemsContainer.innerHTML = `
        <div class="empty-cart-view">
          <img src="assets/ce27c.svg" alt="" class="empty-cart-icon">
          <p class="empty-cart-msg">Your bag is empty</p>
        </div>
      `;
      checkoutCtaBtn.disabled = true;
      checkoutCtaBtn.style.opacity = '0.5';
      checkoutCtaBtn.style.cursor = 'not-allowed';
    } else {
      checkoutCtaBtn.disabled = false;
      checkoutCtaBtn.style.opacity = '1';
      checkoutCtaBtn.style.cursor = 'pointer';

      items.forEach((item, index) => {
        cartItemsContainer.appendChild(createOrderItemRow(item, false));
        if (index < items.length - 1) {
          const divider = document.createElement('div');
          divider.className = 'cart-item-divider';
          cartItemsContainer.appendChild(divider);
        }
      });
    }

    updateMenuControls();
    updateCheckoutSummary();
  }

  function updateMenuControls() {
    const wrappers = document.querySelectorAll('.add-control-wrapper[data-control-id]');
    wrappers.forEach(wrapper => {
      const dishId = wrapper.getAttribute('data-control-id');
      const inCart = state.cart[dishId];
      const totalQty = inCart ? inCart.quantity : 0;
      const menuItemRow = wrapper.closest('.menu-item-row');

      if (totalQty > 0) {
        if (menuItemRow) menuItemRow.classList.add('in-cart');

        wrapper.innerHTML = `
          <div class="quantity-stepper">
            <button class="stepper-btn" data-action="decrease" data-id="${dishId}" aria-label="Decrease">
              <img src="assets/1a3c5.svg" alt="Decrease">
            </button>
            <div class="stepper-rule"></div>
            <span class="stepper-qty">${totalQty}</span>
            <div class="stepper-rule"></div>
            <button class="stepper-btn" data-action="increase" data-id="${dishId}" aria-label="Increase">
              <img src="assets/ceb07.svg" alt="Increase">
            </button>
          </div>
        `;
      } else {
        if (menuItemRow) menuItemRow.classList.remove('in-cart');
        wrapper.innerHTML = `
          <button class="add-btn" data-action="add" data-id="${dishId}" aria-label="Add to cart">
            <img src="assets/76f53.svg" alt="">
            <span>Add</span>
          </button>
        `;
      }
    });
  }



  function incrementCartItem(dishId) {
    const item = state.cart[dishId];
    if (!item) return;

    item.quantity += 1;
    const lastSpice = (item.spiceHistory && item.spiceHistory.length > 0)
      ? item.spiceHistory[item.spiceHistory.length - 1]
      : 'Medium';
    if (!item.spices) item.spices = {};
    item.spices[lastSpice] = (item.spices[lastSpice] || 0) + 1;
    if (!item.spiceHistory) item.spiceHistory = [];
    item.spiceHistory.push(lastSpice);

    updateCartUI();
  }

  function deleteCartItem(dishId) {
    const item = state.cart[dishId];
    if (!item) return;

    delete state.cart[dishId];
    updateCartUI();
  }

  function modifyQuantity(dishId, delta) {
    const item = state.cart[dishId];
    if (!item) return;

    if (delta > 0) {
      incrementCartItem(dishId);
      return;
    }

    item.quantity -= 1;

    if (!item.spiceHistory || item.spiceHistory.length === 0) {
      item.spiceHistory = [];
      Object.entries(item.spices || {}).forEach(([sp, qty]) => {
        for (let i = 0; i < qty; i++) item.spiceHistory.push(sp);
      });
    }

    const removedSpice = item.spiceHistory.pop() || 'Medium';
    if (item.spices && item.spices[removedSpice]) {
      item.spices[removedSpice] -= 1;
      if (item.spices[removedSpice] <= 0) {
        delete item.spices[removedSpice];
      }
    }

    if (item.quantity <= 0) delete state.cart[dishId];
    updateCartUI();
  }

  // =========================================================================
  // Event Delegation for Add & Stepper Buttons
  // =========================================================================
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    e.stopPropagation();
    const action = btn.getAttribute('data-action');
    const itemId = btn.getAttribute('data-id');

    if (action === 'add') {
      const dishRow = btn.closest('.menu-item-row') || document.querySelector(`.menu-item-row[data-id="${itemId}"]`);
      openItemDetailModal(dishRow || itemId);
    } else if (action === 'increase') {
      if (btn.closest('.checkout-items-container') || btn.closest('.cart-item-stepper')) {
        incrementCartItem(itemId);
      } else {
        const dishRow = btn.closest('.menu-item-row') || document.querySelector(`.menu-item-row[data-id="${itemId}"]`);
        openItemDetailModal(dishRow || itemId);
      }
    } else if (action === 'decrease') {
      modifyQuantity(itemId, -1);
    } else if (action === 'delete') {
      deleteCartItem(itemId);
    }
  });

  // =========================================================================
  // Modal 1: Item Detail Sheet Logic
  // =========================================================================
  function openItemDetailModal(dishElementOrId) {
    let dishElement = null;
    let dishId = null;

    if (typeof dishElementOrId === 'string') {
      dishId = dishElementOrId;
      dishElement = document.querySelector(`.menu-item-row[data-id="${dishId}"]`);
    } else if (dishElementOrId && dishElementOrId.getAttribute) {
      dishElement = dishElementOrId;
      dishId = dishElement.getAttribute('data-id');
    }

    if (!dishElement && !dishId) return;

    const isSoldOut = dishElement ? dishElement.getAttribute('data-sold-out') === 'true' : false;
    if (isSoldOut) return;

    const inCart = state.cart[dishId];
    const name = dishElement ? dishElement.getAttribute('data-name') : (inCart ? inCart.name : '');
    const price = dishElement ? parseFloat(dishElement.getAttribute('data-price')) : (inCart ? inCart.price : 0);
    const img = dishElement ? dishElement.getAttribute('data-img') : (inCart ? inCart.img : '');
    const isVeg = dishElement ? dishElement.getAttribute('data-is-veg') === 'true' : (inCart ? inCart.isVeg : false);
    const desc = dishElement ? (dishElement.querySelector('.item-desc')?.textContent || '') : '';

    const isEcommerce = isEcommercePage();

    let defaultOption = isEcommerce ? '' : 'Medium';

    let initialQty = 1;
    let initialSpice = defaultOption;
    let initialExtras = [];

    if (inCart) {
      initialSpice = (inCart.spiceHistory && inCart.spiceHistory.length > 0) ? inCart.spiceHistory[inCart.spiceHistory.length - 1] : defaultOption;
      initialExtras = inCart.extras ? [...inCart.extras] : [];
    }
    if (isEcommerce) {
      initialSpice = '';
      initialExtras = [];
    }

    state.activeModalItem = {
      dishId,
      id: dishId,
      name,
      price,
      img,
      isVeg,
      spice: initialSpice,
      extras: initialExtras,
      instructions: '',
      quantity: initialQty
    };

    modalItemImg.src = img;
    modalItemTitle.textContent = name;
    if (modalItemDiet) {
      if (isEcommerce) {
        modalItemDiet.style.display = 'none';
      } else {
        modalItemDiet.style.display = '';
        modalItemDiet.src = isVeg ? 'assets/65d78.svg' : 'assets/97d54.svg';
      }
    }
    modalItemPrice.textContent = `$${price.toFixed(2)}`;
    modalItemDesc.textContent = desc;
    modalStepperQty.textContent = initialQty;
    if (modalSpecialInstructions) {
      modalSpecialInstructions.value = '';
    }

    // Update modal specs dynamically if present
    const modalSpecsEl = $('modal-item-specs');
    if (modalSpecsEl) {
      const rowSpecs = dishElement ? dishElement.querySelector('.item-meta-specs') : null;
      if (rowSpecs) {
        modalSpecsEl.innerHTML = rowSpecs.innerHTML;
        modalSpecsEl.style.display = 'flex';
      } else {
        modalSpecsEl.style.display = 'none';
        modalSpecsEl.innerHTML = '';
      }
    }

    // Update modal tags dynamically
    const modalTagsEl = $('modal-item-tags');
    if (modalTagsEl) {
      if (isEcommerce) {
        modalTagsEl.innerHTML = '';
        if (dishElement) {
          const rowTags = dishElement.querySelectorAll('.dish-tag');
          rowTags.forEach(t => modalTagsEl.appendChild(t.cloneNode(true)));
        }

        const stockTag = document.createElement('span');
        stockTag.className = 'dish-tag neutral';
        stockTag.textContent = 'In Stock';
        modalTagsEl.appendChild(stockTag);
      } else if (dishElement) {
        const rowTags = dishElement.querySelectorAll('.dish-tag');
        if (rowTags.length > 0) {
          modalTagsEl.innerHTML = '';
          rowTags.forEach(t => modalTagsEl.appendChild(t.cloneNode(true)));
        }
      }
    }

    // Show existing configuration breakdown in modal
    const modalBreakdownEl = $('modal-item-cart-breakdown');
    if (modalBreakdownEl) {
      if (isEcommerce) {
        modalBreakdownEl.style.display = 'none';
      } else if (inCart && inCart.quantity > 0) {
        const breakdownStr = Object.entries(inCart.spices || {}).map(([sp, qty]) => {
          const icon = sp === 'Hot' ? '🔥' : (sp === 'Mild' ? '🍃' : '🌶️');
          return `${qty} × ${sp} spice ${icon}`;
        }).join(', ');
        modalBreakdownEl.innerHTML = `<span>🛒 In your order (${inCart.quantity} total):</span> <strong>${breakdownStr}</strong>`;
        modalBreakdownEl.style.display = 'flex';
      } else {
        modalBreakdownEl.style.display = 'none';
      }
    }

    const decImg = modalStepperDecrease ? modalStepperDecrease.querySelector('img') : null;
    if (decImg) {
      decImg.src = 'assets/1a3c5.svg';
    }
    if (modalStepperDecrease) {
      modalStepperDecrease.setAttribute('title', 'Decrease quantity');
      modalStepperDecrease.setAttribute('aria-label', 'Decrease quantity');
    }

    document.querySelectorAll('[data-spice]').forEach(card => {
      card.classList.toggle('selected', card.getAttribute('data-spice') === initialSpice);
    });

    document.querySelectorAll('[data-extra]').forEach(card => {
      const extraName = card.getAttribute('data-extra');
      const isSelected = initialExtras.some(e => e.name === extraName);
      card.classList.toggle('selected', isSelected);
    });

    updateModalTotal();

    setModalOpen(itemDetailModalScrim, true);
  }

  function closeItemDetailModal() {
    setModalOpen(itemDetailModalScrim, false);
  }

  function updateModalTotal() {
    const extrasTotal = state.activeModalItem.extras.reduce((sum, e) => sum + e.price, 0);
    const lineTotal = (state.activeModalItem.price + extrasTotal) * state.activeModalItem.quantity;
    modalCtaTotal.textContent = `$${lineTotal.toFixed(2)}`;
  }

  // Spice radio click handler
  document.querySelectorAll('[data-spice]').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('[data-spice]').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      state.activeModalItem.spice = card.getAttribute('data-spice');
    });
  });

  // Extras checkbox click handler
  document.querySelectorAll('[data-extra]').forEach(card => {
    card.addEventListener('click', () => {
      const extraName = card.getAttribute('data-extra');
      const extraPrice = parseFloat(card.getAttribute('data-extra-price'));
      const isSelected = card.classList.toggle('selected');

      if (isSelected) {
        state.activeModalItem.extras.push({ name: extraName, price: extraPrice });
      } else {
        state.activeModalItem.extras = state.activeModalItem.extras.filter(e => e.name !== extraName);
      }
      updateModalTotal();
    });
  });

  // Modal Stepper
  modalStepperIncrease.addEventListener('click', () => {
    state.activeModalItem.quantity += 1;
    modalStepperQty.textContent = state.activeModalItem.quantity;
    const decImg = modalStepperDecrease ? modalStepperDecrease.querySelector('img') : null;
    if (decImg) {
      decImg.src = 'assets/1a3c5.svg';
    }
    if (modalStepperDecrease) {
      modalStepperDecrease.setAttribute('title', 'Decrease quantity');
      modalStepperDecrease.setAttribute('aria-label', 'Decrease quantity');
    }
    updateModalTotal();
  });

  modalStepperDecrease.addEventListener('click', () => {
    if (state.activeModalItem.quantity > 1) {
      state.activeModalItem.quantity -= 1;
      modalStepperQty.textContent = state.activeModalItem.quantity;
      updateModalTotal();
    } else {
      closeItemDetailModal();
    }
  });

  // Modal Add to Cart
  modalAddToCartBtn.addEventListener('click', () => {
    const { dishId, name, price, img, isVeg, spice, extras, quantity } = state.activeModalItem;
    const isEcommerce = isEcommercePage();
    const chosenSpice = isEcommerce ? '' : (spice || 'Medium');
    const instructions = modalSpecialInstructions ? sanitizeUserNotes(modalSpecialInstructions.value.trim()) : '';

    if (!state.cart[dishId]) {
      state.cart[dishId] = {
        dishId,
        id: dishId,
        name,
        price,
        quantity,
        img,
        isVeg,
        spices: chosenSpice ? { [chosenSpice]: quantity } : {},
        spiceHistory: chosenSpice ? Array(quantity).fill(chosenSpice) : [],
        extras: isEcommerce ? [] : [...(extras || [])],
        notes: instructions
      };
    } else {
      const item = state.cart[dishId];
      item.quantity += quantity;
      if (chosenSpice) {
        item.spices = item.spices || {};
        item.spices[chosenSpice] = (item.spices[chosenSpice] || 0) + quantity;
        item.spiceHistory = item.spiceHistory || [];
        for (let i = 0; i < quantity; i++) {
          item.spiceHistory.push(chosenSpice);
        }
      }
      if (!isEcommerce && extras && extras.length > 0) {
        item.extras = [...extras];
      }
      if (instructions) {
        item.notes = instructions;
      }
    }

    updateCartUI();
    closeItemDetailModal();
  });

  bindScrimDismiss(itemDetailModalScrim, modalItemCloseBtn, closeItemDetailModal);

  // Image-Only Lightbox Popup on Product Detail Image Click (E-Commerce page only)
  const imageLightboxScrim = $('image-lightbox-scrim');
  const imageLightboxImg = $('image-lightbox-img');
  const imageLightboxCloseBtn = $('image-lightbox-close-btn');

  function openImageLightbox(src, altText = '') {
    if (!imageLightboxScrim || !imageLightboxImg || !src) return;
    imageLightboxImg.src = src;
    imageLightboxImg.alt = altText;
    setModalOpen(imageLightboxScrim, true);
  }

  function closeImageLightbox() {
    setModalOpen(imageLightboxScrim, false);
  }

  if (modalItemImg && imageLightboxScrim && isEcommercePage()) {
    modalItemImg.addEventListener('click', (e) => {
      e.stopPropagation();
      openImageLightbox(modalItemImg.src, modalItemTitle ? modalItemTitle.textContent : '');
    });
  }
  bindScrimDismiss(imageLightboxScrim, imageLightboxCloseBtn, closeImageLightbox);

  // Open item modal when clicking on a dish row (excluding button)
  document.addEventListener('click', (e) => {
    const dishRow = e.target.closest('.menu-item-row');
    if (!dishRow) return;

    if (e.target.closest('.add-control-wrapper') || e.target.closest('button')) {
      return;
    }

    openItemDetailModal(dishRow);
  });

  // =========================================================================
  // Modal 2: Order Method Sheet Logic (Pickup & Delivery)
  // =========================================================================
  function syncOrderMethodModalUI(mode) {
    if (isEcommercePage()) mode = 'delivery';
    state.fulfillment = mode;
    const isPickup = mode === 'pickup';
    const pickupLabel = getPickupLabel();

    if (isPickup && methodCardPickup) {
      methodCardPickup.classList.add('selected');
      if (methodCardDelivery) methodCardDelivery.classList.remove('selected');

      if (locationSectionTitle) locationSectionTitle.textContent = isEcommercePage() ? 'HUB PICKUP FROM' : 'PICK UP FROM';
      if (locationCardIcon) locationCardIcon.src = 'assets/71e1d.svg';
      if (locationCardTitle) locationCardTitle.textContent = state.pickupStore;
      if (locationCardDesc) locationCardDesc.textContent = state.pickupAddress;
      if (locationCardAction) locationCardAction.textContent = 'Directions';

      if (asapTimePreview) asapTimePreview.textContent = `Ready for ${pickupLabel.toLowerCase()} about 6:45 PM`;
      if (orderSheetFooterNote) orderSheetFooterNote.textContent = `No fees on ${pickupLabel.toLowerCase()} orders.`;
      if (orderSheetConfirmBtn) orderSheetConfirmBtn.textContent = `Confirm ${pickupLabel.toLowerCase()}`;
    } else {
      if (methodCardDelivery) methodCardDelivery.classList.add('selected');
      if (methodCardPickup) methodCardPickup.classList.remove('selected');

      if (locationSectionTitle) locationSectionTitle.textContent = 'DELIVER TO';
      if (locationCardIcon) locationCardIcon.src = 'assets/407be.svg';

      if (state.deliveryStreet) {
        if (locationCardTitle) locationCardTitle.textContent = [state.deliveryStreet, state.deliveryApt].filter(Boolean).join(', ');
        const stateSuffix = state.deliveryState ? `, ${state.deliveryState}` : '';
        const countrySuffix = state.deliveryCountry && state.deliveryCountry !== 'India' ? `, ${state.deliveryCountry}` : '';
        if (locationCardDesc) locationCardDesc.textContent = `${state.deliveryCity}${stateSuffix}${countrySuffix} ${state.deliveryZip} · $3.99 delivery · $25 minimum`;
        if (locationCardAction) locationCardAction.textContent = 'Edit';
      } else {
        if (locationCardTitle) locationCardTitle.textContent = 'Add delivery address';
        if (locationCardDesc) locationCardDesc.textContent = 'Tap to select location on map or search your address';
        if (locationCardAction) locationCardAction.textContent = 'Add';
      }

      if (asapTimePreview) asapTimePreview.textContent = isEcommercePage() ? 'Dispatched in 1–2 Business Days · Express Shipping' : 'Arrives about 7:20 PM';
      if (orderSheetFooterNote) orderSheetFooterNote.textContent = 'Free delivery over $60.';
      if (orderSheetConfirmBtn) orderSheetConfirmBtn.textContent = 'Confirm delivery';
    }

    if (whenCardAsap && whenCardLater) {
      if (state.timingType === 'scheduled') {
        whenCardLater.classList.add('selected');
        whenCardAsap.classList.remove('selected');
        if (laterTimePreview) {
          laterTimePreview.textContent = `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth} at ${state.selectedTimeSlot}`;
        }
      } else {
        whenCardAsap.classList.add('selected');
        whenCardLater.classList.remove('selected');
        if (laterTimePreview) {
          laterTimePreview.textContent = 'Choose a day and a time slot';
        }
      }
    }
  }

  let fulfillmentBeforeModal = null;

  function openOrderMethodModal(targetMode) {
    fulfillmentBeforeModal = state.fulfillment;
    const mode = isEcommercePage() ? 'delivery' : ((typeof targetMode === 'string') ? targetMode : state.fulfillment);
    setFulfillment(mode);
    syncOrderMethodModalUI(mode);

    setModalOpen(orderMethodModalScrim, true);
  }

  function closeOrderMethodModal(revert = false) {
    if (revert && fulfillmentBeforeModal && fulfillmentBeforeModal !== state.fulfillment) {
      setFulfillment(fulfillmentBeforeModal);
    }
    fulfillmentBeforeModal = null;
    setModalOpen(orderMethodModalScrim, false);
  }

  if (methodCardPickup) {
    methodCardPickup.addEventListener('click', () => {
      state.fulfillment = 'pickup';
      syncOrderMethodModalUI('pickup');
    });
  }

  if (methodCardDelivery) {
    methodCardDelivery.addEventListener('click', () => {
      state.fulfillment = 'delivery';
      syncOrderMethodModalUI('delivery');
    });
  }

  if (whenCardAsap && whenCardLater) {
    whenCardAsap.addEventListener('click', () => {
      whenCardAsap.classList.add('selected');
      whenCardLater.classList.remove('selected');
      state.timingType = 'asap';
      if (laterTimePreview) laterTimePreview.textContent = 'Choose a day and a time slot';
    });

    // Clicking "Schedule for later" directly opens the Schedule Pickup/Delivery Modal!
    whenCardLater.addEventListener('click', () => {
      const isPickup = !isEcommercePage() && Boolean(methodCardPickup && methodCardPickup.classList.contains('selected'));
      state.fulfillment = isPickup ? 'pickup' : 'delivery';
      state.timingType = 'scheduled';
      closeOrderMethodModal();
      openSchedulePickupModal();
    });
  }

  // Location card action click: Directions for pickup, Edit address for delivery
  if (locationCardAction) {
    locationCardAction.addEventListener('click', (e) => {
      e.stopPropagation();
      const isPickup = !isEcommercePage() && Boolean(methodCardPickup && methodCardPickup.classList.contains('selected'));
      if (isPickup) {
        const query = isEcommercePage() ? '6425+US-150+Edwards+IL' : '412+Marigold+Street+Naperville+IL';
        window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
      } else {
        openAddressEditModal();
      }
    });
  }

  orderSheetConfirmBtn.addEventListener('click', () => {
    const isPickup = !isEcommercePage() && Boolean(methodCardPickup && methodCardPickup.classList.contains('selected'));
    const mode = isPickup ? 'pickup' : 'delivery';
    fulfillmentBeforeModal = null;
    setFulfillment(mode);
    closeOrderMethodModal(false);
    if (mode === 'delivery' && !state.deliveryStreet) openAddressEditModal();
  });

  if (orderSheetCancelBtn) orderSheetCancelBtn.addEventListener('click', () => closeOrderMethodModal(true));
  bindScrimDismiss(orderMethodModalScrim, orderMethodCloseBtn, () => closeOrderMethodModal(true));

  // Triggers for Order Method Modal
  if (timingChangeBtn) timingChangeBtn.addEventListener('click', openOrderMethodModal);
  if (summaryChangeLink) summaryChangeLink.addEventListener('click', openOrderMethodModal);
  if (orderMethodChipBtn) orderMethodChipBtn.addEventListener('click', openOrderMethodModal);

  // =========================================================================
  // Modal 4: Edit Delivery Address Modal Logic (Interactive Map & Auto-Detect)
  // =========================================================================
  const btnUseCurrentLocation = $('btn-use-current-location');
  const useLocationBtnText = $('use-location-btn-text');
  const mapAddressSearchInput = $('map-address-search-input');
  const mapSearchClearBtn = $('map-search-clear-btn');
  const mapSearchApplyBtn = $('map-search-apply-btn');
  const mapLoadingOverlay = $('map-loading-overlay');
  const streetAutoPill = $('street-auto-pill');
  const mapHintText = $('map-hint-text');
  const gmapsLocateBtn = $('gmaps-locate-btn');

  let currentCoords = { lat: 17.3281, lng: 78.6045 }; // Default Hyderabad
  let googleMap = null;
  let googleMarker = null;
  let googleGeocoder = null;
  let placesService = null;
  let markerInfoWindow = null;

  // Global callback for Google Maps API script tag
  __runInitDeliveryMap = initDeliveryMap;
  if (__gmapApiLoadedEarly && window.google && window.google.maps) {
    initDeliveryMap();
  }

  const POSTAL_TERMS = {
    'united states': ['ZIP code', 'ZIP code'], us: ['ZIP code', 'ZIP code'], usa: ['ZIP code', 'ZIP code'],
    india: ['PIN / Postal code', 'PIN code'], in: ['PIN / Postal code', 'PIN code'],
    'united kingdom': ['Postcode', 'Postcode'], uk: ['Postcode', 'Postcode'], gb: ['Postcode', 'Postcode'], 'great britain': ['Postcode', 'Postcode'],
    australia: ['Postcode', 'Postcode'], au: ['Postcode', 'Postcode']
  };

  function updateCountryPostalTerminology(countryNameOrCode) {
    const [label, placeholder] = POSTAL_TERMS[(countryNameOrCode || '').toLowerCase().trim()] || ['Postal code', 'Postal code'];
    setText(addressZipLabel, label);
    if (addressZip) addressZip.placeholder = placeholder;
  }

  // Helper: Extract accurate Street, City, Country and ZIP/PIN code from Google address components
  function parseGoogleAddressComponents(components, formattedAddress, placeName = '') {
    const byType = {};
    let countryCode = '';
    if (Array.isArray(components)) {
      for (const comp of components) {
        for (const t of (comp.types || [])) {
          byType[t] = comp.long_name;
          if (t === 'country') countryCode = comp.short_name;
        }
      }
    }
    const streetNumber = byType.street_number || '';
    const route = byType.route || '';
    const premise = byType.premise || '';
    const subpremise = byType.subpremise || '';
    const neighborhood = byType.neighborhood || '';
    const sublocality3 = byType.sublocality_level_3 || '';
    const sublocality2 = byType.sublocality_level_2 || '';
    const sublocality1 = byType.sublocality_level_1 || '';
    const sublocality = byType.sublocality || '';
    const locality = byType.locality || '';
    const adminArea3 = byType.administrative_area_level_3 || '';
    const adminArea2 = byType.administrative_area_level_2 || '';
    const adminArea1 = byType.administrative_area_level_1 || '';
    const postalCode = byType.postal_code || '';
    const country = byType.country || '';

    const city = locality || adminArea3 || sublocality1 || adminArea2 || 'Hyderabad';
    const stateName = adminArea1 || 'Telangana';
    const zip = postalCode || '501505';
    const detectedCountry = country || (countryCode === 'US' ? 'United States' : (countryCode === 'IN' ? 'India' : 'India'));

    // Extract exact street address details from formattedAddress
    let street = '';

    if (formattedAddress) {
      const parts = formattedAddress.split(',').map(s => s.trim()).filter(Boolean);

      // Find index where city, state, postalCode or country appears
      let cutIndex = -1;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i].toLowerCase();
        if (
          (locality && p === locality.toLowerCase()) ||
          (adminArea1 && p.includes(adminArea1.toLowerCase())) ||
          (country && p === country.toLowerCase()) ||
          (postalCode && p.includes(postalCode))
        ) {
          cutIndex = i;
          break;
        }
      }

      if (cutIndex > 0) {
        street = parts.slice(0, cutIndex).join(', ');
      } else if (parts.length > 2) {
        street = parts.slice(0, parts.length - 2).join(', ');
      } else {
        street = parts[0] || '';
      }
    }

    // Fallback if street is empty or too short: construct from building/colony components
    if (!street || street.length < 4) {
      const parts = [
        placeName,
        subpremise,
        premise,
        streetNumber,
        route,
        neighborhood,
        sublocality3,
        sublocality2,
        sublocality1 || sublocality
      ].filter(Boolean);
      street = [...new Set(parts)].join(', ');
    } else if (placeName && !street.toLowerCase().includes(placeName.toLowerCase())) {
      street = `${placeName}, ${street}`;
    }

    return {
      street: street || placeName || 'Selected Location',
      apt: subpremise || '',
      city,
      zip,
      state: stateName,
      country: detectedCountry,
      countryCode,
      placeName: placeName || (street ? street.split(',')[0] : 'Selected Location')
    };
  }

  // Update input fields, global state, and indicators
  function updateAddressFormFields({ street, apt, city, zip, state: stateName, country, placeName }) {
    if (addressStreet && street) addressStreet.value = street;
    if (addressApt && apt) addressApt.value = apt;
    if (addressCity && city) addressCity.value = city;
    if (addressZip && zip) addressZip.value = zip;

    if (country && addressCountry) {
      let matched = Array.from(addressCountry.options).find(opt =>
        opt.value.toLowerCase() === country.toLowerCase() ||
        opt.text.toLowerCase() === country.toLowerCase()
      );
      if (!matched) {
        matched = new Option(country, country, true, true);
        addressCountry.add(matched, addressCountry.options[addressCountry.options.length - 1]);
      }
      addressCountry.value = matched.value;
      state.deliveryCountry = matched.value;
      updateCountryPostalTerminology(matched.value);
    }

    if (street) state.deliveryStreet = street;
    if (apt) state.deliveryApt = apt;
    if (city) state.deliveryCity = city;
    if (zip) state.deliveryZip = zip;
    if (stateName) state.deliveryState = stateName;
    if (country) state.deliveryCountry = country;

    if (mapHintText && street) {
      const shortTitle = street.length > 32 ? street.slice(0, 30) + '...' : street;
      mapHintText.textContent = `✓ ${shortTitle}${zip ? ` (${zip})` : ''}`;
    }
    if (mapAddressSearchInput && street) {
      const hasCity = city && street.toLowerCase().includes(city.toLowerCase());
      mapAddressSearchInput.value = (city && !hasCity) ? `${street}, ${city}` : street;
      if (mapSearchClearBtn) mapSearchClearBtn.style.display = 'block';
    }

    if (markerInfoWindow) {
      markerInfoWindow.close();
      if (googleMap && googleMarker) {
        markerInfoWindow.setContent(`
          <div style="font-family: inherit; font-size: 13px; color: #1c1815; padding: 2px 4px; max-width: 250px;">
            <strong style="color: #b04a2f; display: block; font-size: 13px; margin-bottom: 2px;">${placeName || street.split(',')[0]}</strong>
            <div style="color: #444; font-size: 12px; line-height: 1.3;">${street}</div>
            <div style="color: #777; font-size: 11px; margin-top: 2px;">${city}, ${stateName} ${zip}</div>
          </div>
        `);
      }
    }

    if (streetAutoPill) {
      streetAutoPill.style.display = 'inline-block';
      setTimeout(() => { if (streetAutoPill) streetAutoPill.style.display = 'none'; }, 3000);
    }
  }

  // Geocode lat, lng (or placeId) to exact address details
  function geocodeLocation(lat, lng, placeId = null) {
    if (!window.google || !window.google.maps) return;
    if (!googleGeocoder) googleGeocoder = new google.maps.Geocoder();
    if (!placesService && googleMap && google.maps.places) {
      placesService = new google.maps.places.PlacesService(googleMap);
    }

    if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'flex';

    if (placeId && placesService) {
      placesService.getDetails(
        { placeId, fields: ['name', 'formatted_address', 'address_components', 'geometry'] },
        (place, status) => {
          if (status === google.maps.places.PlacesServiceStatus.OK && place) {
            if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'none';
            if (place.geometry && place.geometry.location) {
              const pLat = place.geometry.location.lat();
              const pLng = place.geometry.location.lng();
              currentCoords = { lat: pLat, lng: pLng };
              if (googleMarker) googleMarker.setPosition(currentCoords);
              if (googleMap) googleMap.panTo(currentCoords);
            }
            const details = parseGoogleAddressComponents(place.address_components, place.formatted_address, place.name);
            updateAddressFormFields(details);
            return;
          }
          runReverseGeocode(lat, lng);
        }
      );
    } else {
      runReverseGeocode(lat, lng);
    }

    function runReverseGeocode(latitude, longitude) {
      googleGeocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
        if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'none';
        if (status === 'OK' && results && results.length > 0) {
          const best = results.find(r =>
            r.types.includes('street_address') ||
            r.types.includes('premise') ||
            r.types.includes('subpremise') ||
            r.types.includes('establishment')
          ) || results[0];

          const details = parseGoogleAddressComponents(best.address_components, best.formatted_address);
          updateAddressFormFields(details);
        }
      });
    }
  }

  // Initialize Google Map & Autocomplete
  function initDeliveryMap() {
    const mapEl = $('delivery-map-container');
    if (!mapEl || !window.google || !window.google.maps || !window.google.maps.Map) return;

    if (!googleMap) {
      googleMap = new google.maps.Map(mapEl, {
        center: currentCoords,
        zoom: 16,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        zoomControl: true
      });

      placesService = new google.maps.places.PlacesService(googleMap);
      markerInfoWindow = new google.maps.InfoWindow();

      googleMarker = new google.maps.Marker({
        position: currentCoords,
        map: googleMap,
        draggable: true,
        animation: google.maps.Animation.DROP,
        title: 'Drag to set delivery location'
      });

      googleMarker.addListener('dragend', () => {
        const pos = googleMarker.getPosition();
        currentCoords = { lat: pos.lat(), lng: pos.lng() };
        geocodeLocation(pos.lat(), pos.lng());
      });

      googleMarker.addListener('click', () => {
        if (markerInfoWindow && googleMap) {
          markerInfoWindow.open(googleMap, googleMarker);
        }
      });

      googleMap.addListener('click', (e) => {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        currentCoords = { lat, lng };
        googleMarker.setPosition({ lat, lng });

        if (e.placeId) {
          if (typeof e.stop === 'function') e.stop();
          geocodeLocation(lat, lng, e.placeId);
        } else {
          geocodeLocation(lat, lng);
        }
      });

      // Google Places Autocomplete
      if (mapAddressSearchInput && google.maps.places) {
        const autocomplete = new google.maps.places.Autocomplete(mapAddressSearchInput, {
          fields: ['address_components', 'geometry', 'formatted_address', 'name']
        });
        autocomplete.bindTo('bounds', googleMap);

        autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          if (!place.geometry || !place.geometry.location) return;

          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          currentCoords = { lat, lng };
          googleMap.setCenter(currentCoords);
          googleMap.setZoom(17);
          googleMarker.setPosition(currentCoords);

          const details = parseGoogleAddressComponents(place.address_components, place.formatted_address || place.name, place.name);
          updateAddressFormFields(details);
        });
      }
    } else {
      google.maps.event.trigger(googleMap, 'resize');
      googleMap.setCenter(currentCoords);
    }
  }

  // Auto-detect location: Browser GPS with Hyderabad fallback
  function autoDetectLocation() {
    const origText = useLocationBtnText ? useLocationBtnText.textContent : 'Use current location';
    if (useLocationBtnText) useLocationBtnText.textContent = 'Detecting location...';
    if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'flex';

    const setPosition = (lat, lng) => {
      currentCoords = { lat, lng };
      if (googleMap && googleMarker) {
        googleMap.setCenter(currentCoords);
        googleMarker.setPosition(currentCoords);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (useLocationBtnText) useLocationBtnText.textContent = origText;
          setPosition(pos.coords.latitude, pos.coords.longitude);
          geocodeLocation(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          if (useLocationBtnText) useLocationBtnText.textContent = origText;
          if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'none';
          setPosition(17.3281, 78.6045);
          geocodeLocation(17.3281, 78.6045);
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      if (useLocationBtnText) useLocationBtnText.textContent = origText;
      if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'none';
      setPosition(17.3281, 78.6045);
      geocodeLocation(17.3281, 78.6045);
    }
  }

  if (btnUseCurrentLocation) btnUseCurrentLocation.addEventListener('click', autoDetectLocation);
  if (gmapsLocateBtn) gmapsLocateBtn.addEventListener('click', autoDetectLocation);

  // Search input manual Apply or Enter
  let isApplyingManualAddress = false;
  let lastAppliedManualQuery = '';
  let lastAppliedSearchResult = '';

  function resetManualSearchApplyState() {
    isApplyingManualAddress = false;
    lastAppliedManualQuery = '';
    lastAppliedSearchResult = '';
  }

  function applyManualFallback(text) {
    const cleanText = text.trim();
    const parts = cleanText.split(',').map(s => s.trim()).filter(Boolean);
    const hasCitySuffix = parts.length > 1 && parts[parts.length - 1].toLowerCase() === 'hyderabad';
    const fallbackStreet = hasCitySuffix ? parts.slice(0, -1).join(', ') : cleanText;
    updateAddressFormFields({
      street: fallbackStreet || cleanText,
      city: 'Hyderabad',
      zip: '501505',
      state: 'Telangana',
      country: 'India'
    });
  }

  function handleManualAddressSearch() {
    const text = (mapAddressSearchInput ? mapAddressSearchInput.value : '').trim();
    if (!text) return;

    const queryKey = text.toLowerCase();
    if (isApplyingManualAddress || queryKey === lastAppliedManualQuery || queryKey === lastAppliedSearchResult) {
      return;
    }

    if (!googleGeocoder && window.google && window.google.maps) {
      googleGeocoder = new google.maps.Geocoder();
    }

    if (googleGeocoder) {
      isApplyingManualAddress = true;
      if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'flex';

      googleGeocoder.geocode({ address: text }, (results, status) => {
        isApplyingManualAddress = false;
        if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'none';

        if (status === 'OK' && results && results[0] && results[0].geometry) {
          const loc = results[0].geometry.location;
          currentCoords = { lat: loc.lat(), lng: loc.lng() };
          if (googleMap) googleMap.panTo(currentCoords);
          if (googleMarker) googleMarker.setPosition(currentCoords);
          const details = parseGoogleAddressComponents(results[0].address_components, results[0].formatted_address, null);
          updateAddressFormFields(details);
        } else {
          applyManualFallback(text);
        }

        lastAppliedManualQuery = queryKey;
        lastAppliedSearchResult = (mapAddressSearchInput ? mapAddressSearchInput.value : '').trim().toLowerCase();
      });
      return;
    }

    applyManualFallback(text);
    lastAppliedManualQuery = queryKey;
    lastAppliedSearchResult = (mapAddressSearchInput ? mapAddressSearchInput.value : '').trim().toLowerCase();
  }

  /** Clears all delivery address fields, state, and synced UI banners for e-commerce orders. */
  function clearDeliveryAddressFields({ focusSearch = false } = {}) {
    resetManualSearchApplyState();
    if (mapAddressSearchInput) mapAddressSearchInput.value = '';
    if (mapSearchClearBtn) mapSearchClearBtn.style.display = 'none';
    if (addressStreet) addressStreet.value = '';
    if (addressApt) addressApt.value = '';
    if (addressCity) addressCity.value = '';
    if (addressZip) addressZip.value = '';
    if (addressInstructions) addressInstructions.value = '';
    const deliveryNotesEl = $('checkout-delivery-notes');
    if (deliveryNotesEl) deliveryNotesEl.value = '';
    if (streetAutoPill) streetAutoPill.style.display = 'none';
    if (mapHintText) mapHintText.textContent = 'Drag pin or tap map to set address';
    if (markerInfoWindow) markerInfoWindow.close();

    state.deliveryStreet = '';
    state.deliveryApt = '';
    state.deliveryCity = '';
    state.deliveryZip = '';
    state.deliveryState = '';
    state.deliveryInstructions = '';
    syncOrderMethodModalUI('delivery');
    setFulfillment('delivery');
    if (focusSearch && mapAddressSearchInput) mapAddressSearchInput.focus();
  }

  if (mapSearchApplyBtn) mapSearchApplyBtn.addEventListener('click', handleManualAddressSearch);
  if (mapAddressSearchInput) {
    mapAddressSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleManualAddressSearch();
      }
    });
    mapAddressSearchInput.addEventListener('input', () => {
      resetManualSearchApplyState();
      if (mapSearchClearBtn) mapSearchClearBtn.style.display = mapAddressSearchInput.value.trim() ? 'block' : 'none';
    });
    if (mapSearchClearBtn) {
      mapSearchClearBtn.addEventListener('click', () => {
        if (isEcommercePage()) {
          clearDeliveryAddressFields({ focusSearch: true });
          return;
        }
        resetManualSearchApplyState();
        mapAddressSearchInput.value = '';
        mapSearchClearBtn.style.display = 'none';
      });
    }
  }

  // Two-way sync: After user enters total address, update the location on the map
  function syncFormToMap() {
    const st = addressStreet ? addressStreet.value.trim() : '';
    const ct = addressCity ? addressCity.value.trim() : '';
    const zp = addressZip ? addressZip.value.trim() : '';
    const cn = addressCountry ? addressCountry.value.trim() : (state.deliveryCountry || 'India');

    // Only update map when a total address has been entered:
    // Requires street with multiple words / number, OR street + city/zip
    const hasTotalAddress = (st.length >= 6 && (st.includes(' ') || st.includes(','))) || (st.length >= 3 && (ct || zp));
    if (!hasTotalAddress) return;

    const parts = [st, ct, zp, cn].filter(Boolean);
    const query = parts.join(', ');

    if (!googleGeocoder && window.google && window.google.maps) {
      googleGeocoder = new google.maps.Geocoder();
    }
    if (!googleGeocoder) return;

    if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'flex';

    googleGeocoder.geocode({ address: query }, (results, status) => {
      if (mapLoadingOverlay) mapLoadingOverlay.style.display = 'none';
      if (status === 'OK' && results && results[0] && results[0].geometry) {
        const loc = results[0].geometry.location;
        currentCoords = { lat: loc.lat(), lng: loc.lng() };

        if (googleMap) {
          googleMap.panTo(currentCoords);
          googleMap.setZoom(16);
        }
        if (googleMarker) {
          googleMarker.setPosition(currentCoords);
        }
        if (markerInfoWindow) {
          markerInfoWindow.close();
        }
        if (mapHintText) {
          mapHintText.textContent = `✓ Map pinned: ${st.slice(0, 26)} (${zp || ct || 'set'})`;
        }
        if (mapAddressSearchInput && st) {
          const hasCity = ct && st.toLowerCase().includes(ct.toLowerCase());
          mapAddressSearchInput.value = (ct && !hasCity) ? `${st}, ${ct}` : st;
          lastAppliedSearchResult = mapAddressSearchInput.value.trim().toLowerCase();
          if (mapSearchClearBtn) mapSearchClearBtn.style.display = 'block';
        }
      }
    });
  }

  // Direct editing in form inputs:
  // - Keystrokes update internal state without jumping the map prematurely
  // - Map only picks up location after user finishes entering total address (change/blur or Enter key)
  if (addressStreet) {
    addressStreet.addEventListener('input', () => {
      state.deliveryStreet = addressStreet.value.trim();
    });
    addressStreet.addEventListener('change', syncFormToMap);
    addressStreet.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        syncFormToMap();
      }
    });
  }
  if (addressCity) {
    addressCity.addEventListener('input', () => {
      state.deliveryCity = addressCity.value.trim();
    });
    addressCity.addEventListener('change', syncFormToMap);
    addressCity.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        syncFormToMap();
      }
    });
  }
  if (addressZip) {
    addressZip.addEventListener('input', () => {
      state.deliveryZip = addressZip.value.trim();
    });
    addressZip.addEventListener('change', syncFormToMap);
    addressZip.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        syncFormToMap();
      }
    });
  }
  if (addressCountry) {
    addressCountry.addEventListener('change', () => {
      const selected = addressCountry.value;
      state.deliveryCountry = selected;
      updateCountryPostalTerminology(selected);
      syncFormToMap();
    });
  }

  function openAddressEditModal() {
    resetManualSearchApplyState();
    if (addressCountry) {
      addressCountry.value = state.deliveryCountry || 'India';
      updateCountryPostalTerminology(state.deliveryCountry || 'India');
    }
    if (addressStreet) addressStreet.value = state.deliveryStreet || '';
    if (addressApt) addressApt.value = state.deliveryApt || '';
    if (addressCity) addressCity.value = state.deliveryCity || '';
    if (addressZip) addressZip.value = state.deliveryZip || '';
    if (addressInstructions) addressInstructions.value = state.deliveryInstructions || '';

    if (mapAddressSearchInput) {
      const hasCity = state.deliveryCity && (state.deliveryStreet || '').toLowerCase().includes(state.deliveryCity.toLowerCase());
      mapAddressSearchInput.value = state.deliveryStreet
        ? `${state.deliveryStreet}${state.deliveryCity && !hasCity ? ', ' + state.deliveryCity : ''}`
        : '';
      if (mapSearchClearBtn) mapSearchClearBtn.style.display = mapAddressSearchInput.value ? 'block' : 'none';
    }

    if (mapHintText) {
      mapHintText.textContent = state.deliveryStreet
        ? `✓ ${state.deliveryStreet.slice(0, 30)}... (${state.deliveryZip || ''})`
        : 'Drag pin or tap map to set address';
    }

    setModalOpen(addressEditModalScrim, true, false);
    initDeliveryMap();
    setTimeout(() => {
      if (googleMap) {
        google.maps.event.trigger(googleMap, 'resize');
        googleMap.setCenter(currentCoords);
      }
    }, 180);
  }

  function closeAddressEditModal() {
    setModalOpen(addressEditModalScrim, false, false);
  }

  if (addressEditCancelBtn) addressEditCancelBtn.addEventListener('click', closeAddressEditModal);
  bindScrimDismiss(addressEditModalScrim, addressEditCloseBtn, closeAddressEditModal);

  if (addressEditSaveBtn) {
    addressEditSaveBtn.addEventListener('click', () => {
      const st = addressStreet ? addressStreet.value.trim() : '';
      const apt = addressApt ? addressApt.value.trim() : '';
      const city = addressCity ? addressCity.value.trim() : '';
      const zip = addressZip ? addressZip.value.trim() : '';
      const country = addressCountry ? addressCountry.value : (state.deliveryCountry || 'India');
      const notes = addressInstructions ? addressInstructions.value.trim() : '';

      if (!st && !city) {
        if (addressStreet) addressStreet.focus();
        return;
      }

      state.deliveryStreet = st;
      state.deliveryApt = apt;
      state.deliveryCity = city;
      state.deliveryZip = zip;
      state.deliveryCountry = country;
      state.deliveryInstructions = notes;

      closeAddressEditModal();
      syncOrderMethodModalUI('delivery');
      setFulfillment('delivery');
    });
  }

  // =========================================================================
  // Modal 3: Schedule Pickup / Delivery Modal
  // =========================================================================
  function openSchedulePickupModal() {
    setModalOpen(schedulePickupModalScrim, true);
    updateScheduleModalLabels();
  }

  function closeSchedulePickupModal() {
    setModalOpen(schedulePickupModalScrim, false);
  }

  function getWindowEndSlot(timeStr) {
    if (!timeStr) return '7:45 PM';
    const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
    if (!match) return timeStr;
    let hour = parseInt(match[1], 10);
    let minute = parseInt(match[2], 10) + 15;
    let period = match[3].toUpperCase();
    if (minute >= 60) {
      minute -= 60;
      hour += 1;
      if (hour === 12) period = period === 'AM' ? 'PM' : 'AM';
      else if (hour > 12) hour = 1;
    }
    return `${hour}:${minute.toString().padStart(2, '0')} ${period}`;
  }

  function updateScheduleModalLabels() {
    const isDelivery = state.fulfillment === 'delivery';
    const pickupLabel = getPickupLabel();

    if (scheduleHeading) {
      scheduleHeading.textContent = isDelivery ? 'Schedule your delivery' : `Schedule your ${pickupLabel.toLowerCase()}`;
    }

    if (timeSlotsNoteText) {
      timeSlotsNoteText.textContent = isDelivery
        ? 'Greyed slots are already full. Last delivery slot is 9:45 PM.'
        : `Greyed slots are already full. Last ${pickupLabel.toLowerCase()} slot is 9:45 PM.`;
    }

    if (state.timingType === 'asap') {
      scheduleAsapCard.classList.add('selected');
      if (datePills) datePills.forEach(p => p.classList.remove('selected'));
      if (timeSlotBtns) timeSlotBtns.forEach(s => s.classList.remove('selected'));
      const asapDeliveryDesc = isEcommercePage() ? 'Dispatched in 1–2 Business Days · Express Shipping' : 'Arrives about 7:20 PM, roughly 45–60 minutes';
      scheduleFooterTitle.textContent = isDelivery ? 'Delivery · ASAP' : `${pickupLabel} · ASAP`;
      scheduleFooterSub.textContent = isDelivery ? asapDeliveryDesc : 'Ready about 6:45 PM, roughly 25 minutes';
      scheduleConfirmBtn.textContent = isDelivery ? 'Confirm delivery (ASAP)' : 'Confirm ASAP';
      if (scheduleAsapSub) {
        scheduleAsapSub.textContent = isDelivery ? asapDeliveryDesc : 'Ready about 6:45 PM, roughly 25 minutes';
      }
    } else {
      scheduleAsapCard.classList.remove('selected');
      if (scheduleActiveDateLabel) {
        scheduleActiveDateLabel.textContent = state.selectedFullDate;
      }
      scheduleFooterTitle.textContent = `${isDelivery ? 'Delivery' : pickupLabel} · ${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}`;

      const endSlot = getWindowEndSlot(state.selectedTimeSlot);
      scheduleFooterSub.textContent = isDelivery
        ? `Estimated delivery between ${state.selectedTimeSlot} and ${endSlot}`
        : `Collect between ${state.selectedTimeSlot} and ${endSlot}`;
      scheduleConfirmBtn.textContent = isDelivery ? `Confirm delivery for ${state.selectedTimeSlot}` : `Confirm ${state.selectedTimeSlot}`;
      if (scheduleAsapSub) {
        scheduleAsapSub.textContent = isDelivery ? (isEcommercePage() ? 'Dispatched in 1–2 Business Days · Express Shipping' : 'Arrives about 7:20 PM, roughly 45–60 minutes') : 'Ready about 6:45 PM, roughly 25 minutes';
      }
    }
  }

  // Back button in schedule modal -> returns to Order Method Sheet
  scheduleBackBtn.addEventListener('click', () => {
    closeSchedulePickupModal();
    openOrderMethodModal();
  });

  bindScrimDismiss(schedulePickupModalScrim, scheduleCloseBtn, closeSchedulePickupModal);
  if (scheduleCancelBtn) scheduleCancelBtn.addEventListener('click', closeSchedulePickupModal);

  // ASAP Card click
  scheduleAsapCard.addEventListener('click', () => {
    state.timingType = 'asap';
    scheduleAsapCard.classList.add('selected');
    if (datePills) datePills.forEach(p => p.classList.remove('selected'));
    if (timeSlotBtns) timeSlotBtns.forEach(s => s.classList.remove('selected'));
    updateScheduleModalLabels();
  });

  // Date Pills selection
  datePills.forEach(pill => {
    pill.addEventListener('click', () => {
      datePills.forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      scheduleAsapCard.classList.remove('selected');

      state.timingType = 'scheduled';
      state.selectedDay = pill.getAttribute('data-day');
      state.selectedDate = pill.getAttribute('data-date');
      state.selectedMonth = pill.getAttribute('data-month');
      state.selectedFullDate = pill.getAttribute('data-full');

      updateScheduleModalLabels();
    });
  });

  // Time Slots selection
  timeSlotBtns.forEach(slot => {
    slot.addEventListener('click', () => {
      timeSlotBtns.forEach(s => s.classList.remove('selected'));
      slot.classList.add('selected');
      scheduleAsapCard.classList.remove('selected');

      state.timingType = 'scheduled';
      state.selectedTimeSlot = slot.getAttribute('data-time');

      updateScheduleModalLabels();
    });
  });

  // Schedule Confirm CTA
  scheduleConfirmBtn.addEventListener('click', () => {
    const isDelivery = state.fulfillment === 'delivery';
    const pickupLabel = getPickupLabel();
    const pickupLocText = isEcommercePage() ? 'Logistics Terminal 4' : 'Marigold Street';

    // Synchronize full app fulfillment mode
    setFulfillment(state.fulfillment);

    if (state.timingType === 'asap') {
      if (isDelivery) {
        if (isEcommercePage()) {
          timingTitle.textContent = 'Dispatched in 1–2 Business Days';
          timingSub.textContent = 'Worldwide Express Shipping';
          methodChipLabel.textContent = 'Delivery';
          summaryFulfillmentDesc.textContent = 'Dispatched in 1–2 Business Days';
          checkoutMethodSubtitle.textContent = 'Delivery';
        } else {
          timingTitle.textContent = 'Arrives in 40–55 min';
          timingSub.textContent = 'Today, as soon as possible';
          methodChipLabel.textContent = 'Delivery · arrives 7:15 PM';
          summaryFulfillmentDesc.textContent = `${state.deliveryStreet} · ASAP, arrives about 7:15 PM`;
          checkoutMethodSubtitle.textContent = `Delivery to ${state.deliveryStreet}, ${state.deliveryApt} · Today, ASAP`;
        }
      } else {
        if (isEcommercePage()) {
          timingTitle.textContent = 'Ready in 2–4 Business Days';
          timingSub.textContent = 'Air Freight · Tracked Dispatch';
          methodChipLabel.textContent = `${pickupLabel} · 2–4 Business Days`;
          summaryFulfillmentDesc.textContent = 'Ready in 2–4 Business Days';
          checkoutMethodSubtitle.textContent = `${pickupLabel} from ${pickupLocText} · 2–4 Business Days`;
        } else {
          timingTitle.textContent = 'Ready in 20–30 min';
          timingSub.textContent = 'Today, as soon as possible';
          methodChipLabel.textContent = `${pickupLabel} · ready 6:45 PM`;
          summaryFulfillmentDesc.textContent = 'ASAP, ready about 6:45 PM';
          checkoutMethodSubtitle.textContent = `${pickupLabel} from ${pickupLocText} · Today, ASAP`;
        }
      }
    } else {
      const scheduleString = `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}`;
      if (isDelivery) {
        timingTitle.textContent = isEcommercePage() ? `Dispatched on ${state.selectedTimeSlot}` : `Arrives around ${state.selectedTimeSlot}`;
        timingSub.textContent = `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}`;
        methodChipLabel.textContent = `Delivery · ${state.selectedTimeSlot}`;
        summaryFulfillmentDesc.textContent = state.deliveryStreet ? `${state.deliveryStreet} · ${scheduleString}` : scheduleString;
        checkoutMethodSubtitle.textContent = state.deliveryStreet ? `Delivery to ${state.deliveryStreet}${state.deliveryApt ? ', ' + state.deliveryApt : ''} · ${scheduleString}` : `Delivery · ${scheduleString}`;
      } else {
        timingTitle.textContent = `Ready at ${state.selectedTimeSlot}`;
        timingSub.textContent = `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}`;
        methodChipLabel.textContent = `${pickupLabel} · ${state.selectedTimeSlot}`;
        summaryFulfillmentDesc.textContent = scheduleString;
        checkoutMethodSubtitle.textContent = `${pickupLabel} from ${pickupLocText} · ${scheduleString}`;
      }
    }

    if (laterTimePreview) {
      if (state.timingType === 'scheduled') {
        laterTimePreview.textContent = `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth} at ${state.selectedTimeSlot}`;
      } else {
        laterTimePreview.textContent = 'Choose a day and a time slot';
      }
    }

    closeSchedulePickupModal();
    updateCartUI();
    updateCheckoutSummary();
  });

  // =========================================================================
  // Fulfillment Toggle Buttons
  // =========================================================================
  function setFulfillment(mode) {
    if (isEcommercePage()) mode = 'delivery';
    state.fulfillment = mode;
    const isDelivery = mode === 'delivery';
    const pickupLabel = getPickupLabel();
    const pickupLocText = isEcommercePage() ? 'Logistics Terminal 4' : 'Marigold Street';

    const stickyIcon = document.querySelector('.method-icon-well img');
    const summaryIcon = document.querySelector('.summary-icon-well img');

    if (!isDelivery) {
      // PICKUP MODE
      if (togglePickup) {
        togglePickup.classList.add('active');
        togglePickup.setAttribute('aria-selected', 'true');
      }
      if (toggleDelivery) {
        toggleDelivery.classList.remove('active');
        toggleDelivery.setAttribute('aria-selected', 'false');
      }

      if (isEcommercePage()) {
        timingTitle.textContent = state.timingType === 'scheduled' ? `Ready at ${state.selectedTimeSlot}` : 'Ready in 2–4 Business Days';
        timingSub.textContent = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}` : 'Air Freight · Tracked Dispatch';
        methodChipLabel.textContent = state.timingType === 'scheduled' ? `${pickupLabel} · ${state.selectedTimeSlot}` : `${pickupLabel} · 2–4 Business Days`;
        summaryFulfillmentMode.textContent = `${pickupLabel} · Air Freight`;
        summaryFulfillmentDesc.textContent = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}` : 'Ready in 2–4 Business Days';
        cartDisclaimer.textContent = `Minimum order $15 for ${pickupLabel.toLowerCase()}. Taxes shown are estimates.`;
        checkoutMethodSubtitle.textContent = `${pickupLabel} from ${pickupLocText} · 2–4 Business Days`;
      } else {
        timingTitle.textContent = state.timingType === 'scheduled' ? `Ready at ${state.selectedTimeSlot}` : 'Ready in 20–30 min';
        timingSub.textContent = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}` : 'Today, as soon as possible';
        methodChipLabel.textContent = state.timingType === 'scheduled' ? `${pickupLabel} · ${state.selectedTimeSlot}` : `${pickupLabel} · ready 6:45 PM`;
        summaryFulfillmentMode.textContent = `${pickupLabel} · Today`;
        summaryFulfillmentDesc.textContent = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}` : 'ASAP, ready about 6:45 PM';
        cartDisclaimer.textContent = `Minimum order $15 for ${pickupLabel.toLowerCase()}. Taxes shown are estimates.`;
        checkoutMethodSubtitle.textContent = `${pickupLabel} from ${pickupLocText} · ${timingSub.textContent}`;
      }
      if (stickyIcon) stickyIcon.src = 'assets/6e9ab.svg';
      if (summaryIcon) summaryIcon.src = 'assets/151e5.svg';
    } else {
      // DELIVERY MODE
      if (toggleDelivery) {
        toggleDelivery.classList.add('active');
        toggleDelivery.setAttribute('aria-selected', 'true');
      }
      if (togglePickup) {
        togglePickup.classList.remove('active');
        togglePickup.setAttribute('aria-selected', 'false');
      }

      if (isEcommercePage()) {
        timingTitle.textContent = state.timingType === 'scheduled' ? `Dispatched on ${state.selectedTimeSlot}` : 'Dispatched in 1–2 Business Days';
        timingSub.textContent = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}` : 'Worldwide Express Shipping';
        methodChipLabel.textContent = state.timingType === 'scheduled' ? `Delivery · ${state.selectedTimeSlot}` : 'Delivery';
        summaryFulfillmentMode.textContent = 'Delivery';
        summaryFulfillmentDesc.textContent = state.deliveryStreet
          ? `${state.deliveryStreet} · ${state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}` : 'Dispatched in 1–2 Business Days'}`
          : (state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}` : 'Dispatched in 1–2 Business Days');
        cartDisclaimer.textContent = 'Minimum order $25 for delivery. Free delivery over $60.';
        checkoutMethodSubtitle.textContent = state.deliveryStreet
          ? `Delivery to ${state.deliveryStreet}${state.deliveryApt ? ', ' + state.deliveryApt : ''} · Dispatched in 1–2 Business Days`
          : 'Delivery · Dispatched in 1–2 Business Days';
      } else {
        timingTitle.textContent = state.timingType === 'scheduled' ? `Arrives around ${state.selectedTimeSlot}` : 'Arrives in 40–55 min';
        timingSub.textContent = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}` : 'Today, as soon as possible';
        methodChipLabel.textContent = state.timingType === 'scheduled' ? `Delivery · ${state.selectedTimeSlot}` : 'Delivery · arrives 7:15 PM';
        summaryFulfillmentMode.textContent = 'Delivery · Today';
        if (state.deliveryStreet) {
          summaryFulfillmentDesc.textContent = `${state.deliveryStreet} · ${state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}` : 'ASAP, arrives about 7:15 PM'}`;
          checkoutMethodSubtitle.textContent = `Delivery to ${state.deliveryStreet}${state.deliveryApt ? ', ' + state.deliveryApt : ''} · ${timingSub.textContent}`;
        } else {
          summaryFulfillmentDesc.textContent = 'Tap to select delivery address';
          checkoutMethodSubtitle.textContent = `Delivery · Please select address`;
        }
        cartDisclaimer.textContent = 'Minimum order $25 for delivery. Free delivery over $60.';
      }
      if (stickyIcon) stickyIcon.src = isEcommercePage() ? 'assets/truck_white.svg' : 'assets/scooter_white.svg';
      if (summaryIcon) summaryIcon.src = isEcommercePage() ? 'assets/truck.svg' : 'assets/0d539.svg';
    }

    const step2TitleEl = $('step-2-summary-title');
    const step2DescEl = $('step-2-summary-desc');
    if (step2TitleEl && step2DescEl) {
      const timingText = state.timingType === 'scheduled'
        ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}`
        : (isEcommercePage() ? '1–2 Business Days' : 'Today, ASAP');
      const addressText = isDelivery
        ? (state.deliveryStreet ? `${state.deliveryStreet}, ${state.deliveryCity || 'Naperville'}` : 'Delivery address')
        : (isEcommercePage() ? 'Logistics Terminal 4' : '412 Marigold Street');
      step2TitleEl.textContent = `2. ${isDelivery ? 'Delivery' : pickupLabel} & time`;
      step2DescEl.textContent = `${isDelivery ? 'Delivery' : pickupLabel} · ${addressText} · ${timingText}`;
    }

    updateCartUI();
    updateCheckoutSummary();
  }

  if (togglePickup) togglePickup.addEventListener('click', () => setFulfillment('pickup'));
  if (toggleDelivery) {
    toggleDelivery.addEventListener('click', () => {
      openOrderMethodModal('delivery');
    });
  }

  // =========================================================================

  // =========================================================================
  // Checkout Add-on Option: Complete Your Meal / Order
  // =========================================================================
  const CHECKOUT_ADDONS_FOOD = {
    popular: [
      { id: 'gn-1', name: 'Garlic Naan', price: 5.00, img: 'assets/2a1f8.png', isVeg: true },
      { id: 'dessert-gulab', name: 'Warm Gulab Jamun (3 pcs)', price: 6.00, img: 'assets/88d48.png', isVeg: true },
      { id: 'drink-mango-lassi', name: 'Alphonso Mango Lassi', price: 5.50, img: 'assets/9427f.png', isVeg: true },
      { id: 'app-samosa', name: 'Crispy Potato Samosa (2 pcs)', price: 6.50, img: 'assets/88d48.png', isVeg: true },
      { id: 'bn-1', name: 'Butter Naan', price: 4.50, img: 'assets/2a1f8.png', isVeg: true },
      { id: 'rice-jeera', name: 'Flavourful Jeera Rice', price: 5.00, img: 'assets/db4b8.png', isVeg: true },
      { id: 'raita-side', name: 'Cucumber Mint Raita', price: 3.00, img: 'assets/9427f.png', isVeg: true }
    ],
    beverages: [
      { id: 'drink-mango-lassi', name: 'Alphonso Mango Lassi', price: 5.50, img: 'assets/9427f.png', isVeg: true },
      { id: 'drink-masala-chai', name: 'Masala Chai (Hot)', price: 3.50, img: 'assets/9427f.png', isVeg: true },
      { id: 'drink-rose-lassi', name: 'Sweet Rose Lassi', price: 5.00, img: 'assets/9427f.png', isVeg: true },
      { id: 'drink-coca-cola', name: 'Coca-Cola Bottle', price: 3.00, img: 'assets/9427f.png', isVeg: true },
      { id: 'drink-mineral-water', name: 'Sparkling Mineral Water', price: 2.50, img: 'assets/9427f.png', isVeg: true }
    ],
    desserts: [
      { id: 'dessert-gulab', name: 'Warm Gulab Jamun (3 pcs)', price: 6.00, img: 'assets/88d48.png', isVeg: true },
      { id: 'dessert-rasmalai', name: 'Royal Rasmalai (2 pcs)', price: 6.50, img: 'assets/88d48.png', isVeg: true },
      { id: 'dessert-gajar-halwa', name: 'Gajar Ka Halwa', price: 5.50, img: 'assets/88d48.png', isVeg: true },
      { id: 'dessert-kulfi', name: 'Pistachio Kulfi', price: 5.00, img: 'assets/88d48.png', isVeg: true }
    ]
  };

  const CHECKOUT_ADDONS_ROBOTICS = {
    popular: [
      { id: 'robo-servo-driver', name: '16-Channel PWM Servo Driver', price: 18.50, img: 'assets/0486b.png', isVeg: true },
      { id: 'power-pdb', name: 'Robotics Power Distribution Board', price: 38.00, img: 'assets/18388.png', isVeg: true },
      { id: 'robo-sonar-sensor', name: 'Industrial Waterproof Ultrasonic Sensor', price: 24.00, img: 'assets/db4b8.png', isVeg: true },
      { id: 'power-emergency-stop', name: 'Industrial Push-Lock E-Stop Switch', price: 18.00, img: 'assets/2a1f8.png', isVeg: true },
      { id: 'power-xt90-spark', name: 'Anti-Spark XT90 Connector Harness Set', price: 12.00, img: 'assets/5cd59.png', isVeg: true },
      { id: 'sensor-tof-array', name: '8x8 Multizone Time-of-Flight Sensor', price: 22.00, img: 'assets/2a1f8.png', isVeg: true }
    ],
    beverages: [
      { id: 'power-xt90-spark', name: 'Anti-Spark XT90 Connector Harness Set', price: 12.00, img: 'assets/5cd59.png', isVeg: true },
      { id: 'power-buck-sync', name: '300W 20A Synchronous Buck Converter', price: 26.00, img: 'assets/9427f.png', isVeg: true },
      { id: 'power-ups-module', name: '18650 Uninterruptible Power Supply Hat', price: 29.00, img: 'assets/db4b8.png', isVeg: true },
      { id: 'robo-can-driver', name: 'Dual CAN-FD Motor Driver & Micro-ROS Hub', price: 58.00, img: 'assets/5cd59.png', isVeg: true }
    ],
    desserts: [
      { id: 'chassis-bearing-flange', name: 'Precision Flanged Bearings Set (10-Pack)', price: 19.00, img: 'assets/0486b.png', isVeg: true },
      { id: 'chassis-hardware-kit', name: 'Stainless Hex Socket Fastener Kit', price: 24.00, img: 'assets/db4b8.png', isVeg: true },
      { id: 'chassis-shock-absorbers', name: 'Oil-Filled Spring Shock Absorbers', price: 28.00, img: 'assets/9427f.png', isVeg: true },
      { id: 'motor-micro-metal', name: 'Micro Metal Gearmotor with Encoder', price: 16.00, img: 'assets/db4b8.png', isVeg: true }
    ]
  };

  function getActiveCheckoutAddons() {
    const isEcommerce = isEcommercePage();
    return isEcommerce ? CHECKOUT_ADDONS_ROBOTICS : CHECKOUT_ADDONS_FOOD;
  }

  let currentAddonsTab = 'popular';
  const checkoutAddonsTrack = $('checkout-addons-track');
  const checkoutAddonsTabs = $('checkout-addons-tabs');

  function renderCheckoutAddons(category = 'popular') {
    if (!checkoutAddonsTrack) return;
    currentAddonsTab = category;
    const addonsSource = getActiveCheckoutAddons();
    const items = addonsSource[category] || addonsSource.popular;
    checkoutAddonsTrack.innerHTML = '';

    items.forEach(addon => {
      const inCartItem = state.cart[addon.id];
      const inCartQty = inCartItem ? inCartItem.quantity : 0;
      const inCart = inCartQty > 0;

      const isEcommerce = isEcommercePage();
      const card = document.createElement('div');
      card.className = 'addon-card';
      card.setAttribute('data-id', addon.id);

      card.innerHTML = `
        <div class="addon-img-wrap">
          <img src="${addon.img}" alt="${addon.name}" loading="lazy">
          <button type="button" class="addon-add-btn ${inCart ? 'in-cart' : ''}" data-addon-id="${addon.id}" aria-label="Add ${addon.name}">
            ${inCart ? `✓${inCartQty}` : '+'}
          </button>
        </div>
        <div class="addon-info">
          <div class="addon-name-row">
            ${isEcommerce ? '' : `<img src="${addon.isVeg ? 'assets/65d78.svg' : 'assets/97d54.svg'}" alt="${addon.isVeg ? 'Hardware' : 'Standard'}" class="addon-diet-icon">`}
            <span class="addon-name" title="${addon.name}">${addon.name}</span>
          </div>
          <span class="addon-price">${addon.price.toFixed(2)}</span>
        </div>
      `;

      card.addEventListener('click', (e) => {
        e.stopPropagation();
        handleAddonToCart(addon.id);
      });

      checkoutAddonsTrack.appendChild(card);
    });

    if (checkoutAddonsTabs) {
      checkoutAddonsTabs.querySelectorAll('.addons-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-category') === category);
      });
    }
  }

  function handleAddonToCart(addonId) {
    let addon = null;
    const addonsSource = getActiveCheckoutAddons();
    for (const list of Object.values(addonsSource)) {
      addon = list.find(a => a.id === addonId);
      if (addon) break;
    }
    if (!addon) return;

    const isEcommerce = isEcommercePage();
    const defaultTag = isEcommerce ? 'Standard Pre-flashed' : 'Mild';

    if (!state.cart[addon.id]) {
      state.cart[addon.id] = {
        dishId: addon.id,
        id: addon.id,
        name: addon.name,
        price: addon.price,
        quantity: 1,
        img: addon.img,
        isVeg: addon.isVeg,
        spices: { [defaultTag]: 1 },
        spiceHistory: [defaultTag],
        extras: [],
        notes: ''
      };
    } else {
      state.cart[addon.id].quantity += 1;
      if (state.cart[addon.id].spices) {
        state.cart[addon.id].spices[defaultTag] = (state.cart[addon.id].spices[defaultTag] || 0) + 1;
      }
    }

    updateCartUI();
    renderCheckoutAddons(currentAddonsTab);
  }

  if (checkoutAddonsTabs) {
    checkoutAddonsTabs.querySelectorAll('.addons-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-category');
        renderCheckoutAddons(cat);
      });
    });
  }

  function updateCheckoutSummary() {
    const totals = calculateTotals();
    renderCheckoutAddons(currentAddonsTab);

    // 1. Populate checkout items list
    if (checkoutItemsList) {
      checkoutItemsList.innerHTML = '';
      const cartItems = Object.values(state.cart);
      if (cartItems.length === 0) {
        checkoutItemsList.innerHTML = `
          <div class="checkout-empty-cart">
            <img src="assets/ce27c.svg" alt="" class="empty-cart-icon">
            <p class="empty-cart-msg">Your bag is empty</p>
            <button type="button" class="checkout-empty-return-btn" id="checkout-empty-return-btn">Return to Menu</button>
          </div>
        `;
        const returnBtn = $('checkout-empty-return-btn');
        if (returnBtn) {
          returnBtn.addEventListener('click', closeCheckoutView);
        }
      } else {
        cartItems.forEach(item => checkoutItemsList.appendChild(createOrderItemRow(item, true)));
      }
    }

    // 2. Summary items count
    if (checkoutSummaryItemCount) {
      checkoutSummaryItemCount.textContent = `${totals.itemCount} item${totals.itemCount !== 1 ? 's' : ''}`;
    }

    // 3. Checkout coupon / promo code row
    if (checkoutCouponRow) {
      const offersSparkleHtml = isEcommercePage()
        ? ''
        : '<img src="assets/04772.svg" alt="" class="offers-sparkle-icon">';
      const checkoutOffersTriggerHtml = `
          <div class="cart-offers-trigger-row" style="margin-top: 10px;">
            <button type="button" class="view-offers-btn" id="checkout-view-offers-btn">
              ${offersSparkleHtml}
              <span>View all offers</span>
              <img src="assets/87d82.svg" alt="" class="offers-arrow-icon">
            </button>
          </div>
        `;
      if (state.appliedCoupon) {
        checkoutCouponRow.innerHTML = `
          <div class="checkout-coupon-applied-box">
            <div class="checkout-coupon-applied-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                <line x1="7" y1="7" x2="7.01" y2="7"></line>
              </svg>
              <span>${state.appliedCoupon.code} applied</span>
            </div>
            <button type="button" class="checkout-coupon-remove-btn" id="checkout-coupon-remove-btn">Remove</button>
          </div>
          ${checkoutOffersTriggerHtml}
        `;
        const removeBtn = $('checkout-coupon-remove-btn');
        if (removeBtn) {
          removeBtn.addEventListener('click', () => {
            removeCoupon();
            updateCheckoutSummary();
          });
        }
      } else {
        checkoutCouponRow.innerHTML = `
          <div class="checkout-coupon-input-box">
            <input type="text" id="checkout-coupon-code-input" class="checkout-coupon-input" placeholder="Enter coupon code">
            <button type="button" class="checkout-coupon-apply-btn" id="checkout-coupon-apply-btn">Apply</button>
          </div>
          ${checkoutOffersTriggerHtml}
        `;
        const applyBtn = $('checkout-coupon-apply-btn');
        const codeInput = $('checkout-coupon-code-input');
        const handleApply = () => {
          if (!codeInput || !codeInput.value.trim()) return;
          if (applyCoupon(codeInput.value.trim())) {
            updateCheckoutSummary();
          }
        };
        if (applyBtn) applyBtn.addEventListener('click', handleApply);
        if (codeInput) {
          codeInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleApply();
            }
          });
        }
      }

      // Wire "View all offers" button in checkout to open the offers modal
      const checkoutViewOffersBtn = $('checkout-view-offers-btn');
      if (checkoutViewOffersBtn) {
        checkoutViewOffersBtn.addEventListener('click', openOffersModal);
      }
    }

    // 4. Breakdown Totals
    if (checkoutSubtotal) checkoutSubtotal.textContent = `$${totals.subtotal.toFixed(2)}`;

    if (checkoutDiscountRow) {
      if (isEcommercePage()) {
        checkoutDiscountRow.style.display = 'flex';
        if (checkoutDiscountLabel) checkoutDiscountLabel.textContent = totals.discount > 0 ? totals.discountLabel : 'Offer discount';
        if (checkoutDiscount) checkoutDiscount.textContent = totals.discount > 0 ? `−$${totals.discount.toFixed(2)}` : '$0.00';
      } else if (totals.discount > 0) {
        checkoutDiscountRow.style.display = 'flex';
        if (checkoutDiscountLabel) checkoutDiscountLabel.textContent = totals.discountLabel;
        if (checkoutDiscount) checkoutDiscount.textContent = `-$${totals.discount.toFixed(2)}`;
      } else {
        checkoutDiscountRow.style.display = 'none';
      }
    }

    if (checkoutTax) checkoutTax.textContent = `$${totals.tax.toFixed(2)}`;

    const isDelivery = state.fulfillment === 'delivery';
    const checkoutAdditionalLabel = $('checkout-additional-label');
    if (checkoutAdditionalLabel && isEcommercePage()) {
      checkoutAdditionalLabel.textContent = 'Delivery fee';
    }
    if (checkoutAdditionalCharges) {
      if (isDelivery) {
        if (isEcommercePage()) {
          if (totals.isFreeDelivery) {
            checkoutAdditionalCharges.innerHTML = '<span style="text-decoration:line-through;color:var(--text-tertiary);margin-right:6px;">$3.99</span><span style="color:var(--success-text);font-weight:600;">FREE</span>';
          } else {
            checkoutAdditionalCharges.textContent = `$${totals.deliveryFee.toFixed(2)}`;
          }
        } else {
          checkoutAdditionalCharges.textContent = totals.isFreeDelivery ? 'Free' : `$${totals.deliveryFee.toFixed(2)}`;
        }
      } else {
        checkoutAdditionalCharges.textContent = 'Free';
      }
    }

    // Grand total matching exact formula: subtotal - discount + tax + (deliveryFee if delivery)
    const finalTotal = Math.max(0, totals.subtotal - totals.discount + totals.tax + (isDelivery ? totals.deliveryFee : 0));
    if (checkoutGrandTotal) checkoutGrandTotal.textContent = `$${finalTotal.toFixed(2)}`;
    if (placeOrderBtnTotal) placeOrderBtnTotal.textContent = `$${finalTotal.toFixed(2)}`;

    // 5. Dynamic fulfillment tabs, subtitles & Card 2 tiles
    const isScheduled = state.timingType === 'scheduled';
    let timingTitle = isScheduled
      ? `${state.selectedDay ? state.selectedFullDate : 'Thursday 11 Sep'}, ${state.selectedTimeSlot || '7:30 PM'}`
      : (isEcommercePage() ? 'Express Shipping' : 'Today, ASAP');
    let timingDesc = isScheduled
      ? `${isDelivery ? 'Estimated arrival' : 'Collect between'} ${state.selectedTimeSlot || '7:30 PM'} and ${getWindowEndSlot(state.selectedTimeSlot || '7:30 PM')}`
      : (isEcommercePage()
        ? (isDelivery ? 'Dispatched in 1–2 Business Days' : 'Ready in 2–4 Business Days · Air Freight')
        : (isDelivery ? 'Arrives in 40–55 min (around 7:15 PM)' : 'Ready in 20–30 min (around 6:45 PM)'));

    // Update Pickup / Delivery tabs directly on checkout page
    if (checkoutTabPickup && checkoutTabDelivery) {
      if (isDelivery) {
        checkoutTabDelivery.classList.add('active');
        checkoutTabPickup.classList.remove('active');
        if (checkoutDeliveryNotesGroup) checkoutDeliveryNotesGroup.style.display = 'flex';
      } else {
        checkoutTabPickup.classList.add('active');
        checkoutTabDelivery.classList.remove('active');
        if (checkoutDeliveryNotesGroup) checkoutDeliveryNotesGroup.style.display = 'none';
      }
    } else if (checkoutTabDelivery) {
      checkoutTabDelivery.classList.add('active');
      if (checkoutDeliveryNotesGroup) checkoutDeliveryNotesGroup.style.display = isDelivery ? 'flex' : 'none';
    }

    if (isDelivery) {
      if (checkoutMethodSubtitle) {
        checkoutMethodSubtitle.textContent = isEcommercePage() && !state.deliveryStreet
          ? 'Delivery · Dispatched in 1–2 Business Days'
          : `Delivery to ${state.deliveryStreet || 'Naperville'} · ${timingTitle}`;
      }
      if (checkoutMethodCardTitle) checkoutMethodCardTitle.textContent = 'Delivery & time';
      if (checkoutMethodCardSub) checkoutMethodCardSub.textContent = 'Deliver to your address without losing your cart';
      if (checkoutTileModeTitle) checkoutTileModeTitle.textContent = 'Delivery address';
      if (checkoutTileModeDesc) {
        checkoutTileModeDesc.textContent = state.deliveryStreet
          ? [state.deliveryStreet, state.deliveryApt, state.deliveryCity].filter(Boolean).join(', ')
          : 'Tap to add delivery address';
      }
      if (checkoutChangeModeBtn) checkoutChangeModeBtn.textContent = state.deliveryStreet ? 'Change' : 'Add';
      if (checkoutMethodIconWrap) {
        checkoutMethodIconWrap.innerHTML = `
          <svg class="checkout-tile-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"></path>
            <circle cx="12" cy="9" r="2.5"></circle>
          </svg>
        `;
      }
      if (placeOrderBtnLabel) placeOrderBtnLabel.textContent = 'Place delivery order';
    } else {
      const pickupLabel = getPickupLabel();
      const pickupLocText = isEcommercePage() ? 'Logistics Terminal 4' : 'Marigold Street';
      if (checkoutMethodSubtitle) {
        checkoutMethodSubtitle.textContent = `${pickupLabel} from ${pickupLocText} · ${timingTitle}`;
      }
      if (checkoutMethodCardTitle) checkoutMethodCardTitle.textContent = `${pickupLabel} & time`;
      if (checkoutMethodCardSub) checkoutMethodCardSub.textContent = isEcommercePage() ? 'Collect at the terminal dispatch' : 'Collect at the restaurant counter';
      if (checkoutTileModeTitle) checkoutTileModeTitle.textContent = `${pickupLabel} location`;
      if (checkoutTileModeDesc) checkoutTileModeDesc.textContent = isEcommercePage() ? '6425 US-150, Edwards, IL' : '412 Marigold Street, Naperville';
      if (checkoutChangeModeBtn) checkoutChangeModeBtn.textContent = 'Change';
      if (checkoutMethodIconWrap) {
        checkoutMethodIconWrap.innerHTML = `
          <svg class="checkout-tile-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
          </svg>
        `;
      }
      if (placeOrderBtnLabel) placeOrderBtnLabel.textContent = `Place ${pickupLabel.toLowerCase()} order`;
    }

    if (checkoutTileTimeTitle) checkoutTileTimeTitle.textContent = timingTitle;
    if (checkoutTileTimeDesc) checkoutTileTimeDesc.textContent = timingDesc;

    // Enable / disable checkout CTA buttons based on cart items
    const hasItems = totals.itemCount > 0;
    if (placeOrderBtn) {
      placeOrderBtn.disabled = !hasItems;
      placeOrderBtn.classList.toggle('disabled', !hasItems);
    }
    const step1ContinueBtn = $('step-1-continue-btn');
    const step2ContinueBtn = $('step-2-continue-btn');
    if (step1ContinueBtn) {
      step1ContinueBtn.disabled = !hasItems;
      step1ContinueBtn.classList.toggle('disabled', !hasItems);
    }
    if (step2ContinueBtn) {
      step2ContinueBtn.disabled = !hasItems;
      step2ContinueBtn.classList.toggle('disabled', !hasItems);
    }
  }

  // Pickup and Delivery direct tabs in checkout page
  if (checkoutTabPickup && checkoutTabDelivery) {
    checkoutTabPickup.addEventListener('click', () => {
      setFulfillment('pickup');
    });
    checkoutTabDelivery.addEventListener('click', () => {
      setFulfillment('delivery');
      if (!state.deliveryStreet) {
        openAddressEditModal();
      }
    });
  }

  // Payment Method Selection Toggle
  function selectPaymentMethod(method) {
    const activeMethod = method === 'wallet' ? 'wallet' : 'card';
    if (payMethodCard) payMethodCard.checked = (activeMethod === 'card');
    if (payMethodWallet) payMethodWallet.checked = (activeMethod === 'wallet');

    if (payMethodCardLabel) payMethodCardLabel.classList.toggle('active', activeMethod === 'card');
    if (payMethodWalletLabel) payMethodWalletLabel.classList.toggle('active', activeMethod === 'wallet');

    if (cardInputsWrap) cardInputsWrap.style.display = (activeMethod === 'card' ? 'flex' : 'none');
    if (walletInputsWrap) walletInputsWrap.style.display = (activeMethod === 'wallet' ? 'flex' : 'none');
  }

  document.querySelectorAll('.wallet-chip[data-wallet-provider]').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.wallet-chip[data-wallet-provider]').forEach(c => {
        c.classList.toggle('active', c === chip);
      });
    });
  });

  [payMethodCard, payMethodWallet].forEach(radio => {
    if (radio) {
      radio.addEventListener('change', () => {
        if (radio.checked) {
          selectPaymentMethod(radio.value);
          saveCheckoutInputs();
        }
      });
    }
  });


  const CHECKOUT_STORAGE_KEY = 'saffron_checkout_form';
  const CHECKOUT_PERSISTED_FIELDS = [
    'cust-fullname', 'cust-phone', 'cust-email',
    'checkout-delivery-notes', 'checkout-order-notes',
    'card-num', 'card-exp', 'card-cvv', 'card-name'
  ];

  function saveCheckoutInputs() {
    try {
      const selectedRadio = document.querySelector('input[name="payment-method"]:checked');
      const data = { paymentMethod: selectedRadio ? selectedRadio.value : 'card' };
      CHECKOUT_PERSISTED_FIELDS.forEach(id => {
        const el = $(id);
        if (el) data[id] = el.value;
      });
      sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(data));
    } catch (e) { }
  }

  function restoreCheckoutInputs() {
    try {
      const raw = sessionStorage.getItem(CHECKOUT_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        CHECKOUT_PERSISTED_FIELDS.forEach(id => {
          const el = $(id);
          if (el && data[id] !== undefined) el.value = data[id];
        });
        if (data.paymentMethod) {
          const radio = document.querySelector(`input[name="payment-method"][value="${data.paymentMethod}"]`);
          if (radio) {
            radio.checked = true;
            selectPaymentMethod(data.paymentMethod);
          } else {
            selectPaymentMethod('card');
          }
        }
      }
    } catch (e) { }
  }

  CHECKOUT_PERSISTED_FIELDS.forEach(id => {
    const el = $(id);
    if (el) {
      el.addEventListener('input', saveCheckoutInputs);
      el.addEventListener('change', saveCheckoutInputs);
    }
  });

  // Global Preloader Controls
  const appPreloader = $('app-preloader');
  let preloaderHideTimer = null;

  function hidePreloader() {
    if (!appPreloader) return;
    clearTimeout(preloaderHideTimer);
    appPreloader.classList.add('fade-out');
    preloaderHideTimer = setTimeout(() => {
      appPreloader.style.display = 'none';
    }, 400);
  }

  function showPreloader(statusText = 'Loading...', minDuration = 320) {
    if (!appPreloader) return Promise.resolve();
    clearTimeout(preloaderHideTimer);
    appPreloader.style.display = 'flex';
    void appPreloader.offsetWidth;
    appPreloader.classList.remove('fade-out');

    return new Promise(resolve => {
      preloaderHideTimer = setTimeout(() => {
        hidePreloader();
        resolve();
      }, minDuration);
    });
  }

  function closeCheckoutView() {
    showPreloader('Returning to menu...', 280);
    setTimeout(() => {
      checkoutView.classList.remove('active');
      checkoutView.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      sessionStorage.setItem('saffron_active_view', 'menu');
      sessionStorage.removeItem('saffron_checkout_step');
      if (window.location.hash.startsWith('#checkout')) {
        history.pushState(null, '', window.location.pathname);
      }
    }, 100);
  }

  // Order summary edit button returns to menu
  if (checkoutSummaryEditBtn) {
    checkoutSummaryEditBtn.addEventListener('click', closeCheckoutView);
  }

  // Change method / timing buttons in Card 2
  const checkoutFulfillmentTile = $('checkout-fulfillment-tile');
  const checkoutTimingTile = $('checkout-timing-tile');

  if (checkoutFulfillmentTile) {
    checkoutFulfillmentTile.addEventListener('click', () => {
      if (state.fulfillment === 'delivery') {
        openAddressEditModal();
      } else {
        openOrderMethodModal();
      }
    });
  }

  if (checkoutTimingTile && !isEcommercePage()) {
    checkoutTimingTile.addEventListener('click', openSchedulePickupModal);
  }

  function proceedToCheckout() {
    updateCheckoutSummary();
    sessionStorage.setItem('saffron_active_view', 'checkout');
    sessionStorage.setItem('saffron_checkout_step', '1');
    history.pushState(null, '', '#checkout?step=1');

    checkoutView.classList.add('active');
    checkoutView.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    goToCheckoutStep(1, false);
  }

  checkoutCtaBtn.addEventListener('click', () => {
    const totals = calculateTotals();
    if (totals.itemCount === 0) return;

    // Check if user is signed in before going to checkout
    if (!state.user || !state.user.isLoggedIn) {
      openAuthModal({
        source: 'checkout',
        onSuccess: () => {
          showPreloader('Loading checkout...', 320);
          setTimeout(proceedToCheckout, 120);
        }
      });
      return;
    }

    showPreloader('Loading checkout...', 320);
    setTimeout(proceedToCheckout, 120);
  });

  checkoutBackBtn.addEventListener('click', closeCheckoutView);

  // =========================================================================
  // Multi-Step Checkout Navigation (Step 1 -> Step 2 -> Step 3)
  // =========================================================================
  let currentCheckoutStep = 1;

  const stepNav1 = $('step-nav-1');
  const stepNav2 = $('step-nav-2');
  const stepNav3 = $('step-nav-3');

  const cardDetails = $('checkout-details-card');
  const cardMethod = $('checkout-method-card');
  const cardPayment = $('checkout-payment-card');

  const step1Summary = $('step-1-summary-card');
  const step1Desc = $('step-1-summary-desc');
  const step2Summary = $('step-2-summary-card');
  const step2Desc = $('step-2-summary-desc');
  const step2Title = $('step-2-summary-title');

  function updateStepperState(activeNum) {
    [1, 2, 3].forEach(num => {
      const el = $(`step-nav-${num}`);
      if (!el) return;
      el.classList.toggle('active', num === activeNum);
      el.classList.toggle('completed', num < activeNum);
      el.setAttribute('aria-selected', num === activeNum ? 'true' : 'false');
      setText(el.querySelector('.step-num-circle'), String(num));
    });
  }

  function goToCheckoutStep(stepNumber, validate = true) {
    if (validate && stepNumber > 1) {
      const totals = calculateTotals();
      if (totals.itemCount === 0) {
        return;
      }
    }

    // If advancing from step 1 to step 2 or 3, validate contact info (skip during page reload/restore)
    if (validate && currentCheckoutStep === 1 && stepNumber > 1) {
      const nameInput = $('cust-fullname');
      const phoneInput = $('cust-phone');
      if (!nameInput || !nameInput.value.trim()) {
        if (nameInput) nameInput.focus();
        return;
      }
      if (!phoneInput || !phoneInput.value.trim()) {
        if (phoneInput) phoneInput.focus();
        return;
      }
    }

    currentCheckoutStep = stepNumber;
    sessionStorage.setItem('saffron_active_view', 'checkout');
    sessionStorage.setItem('saffron_checkout_step', String(stepNumber));
    if (window.location.hash !== `#checkout?step=${stepNumber}`) {
      history.pushState(null, '', `#checkout?step=${stepNumber}`);
    }

    // 1. Update Step 1 Summary card details
    const fullName = ($('cust-fullname') && $('cust-fullname').value.trim()) || 'Priya Sharma';
    const phone = ($('cust-phone') && $('cust-phone').value.trim()) || '(630) 555-0199';
    const email = ($('cust-email') && $('cust-email').value.trim()) || 'priya.sharma@example.com';
    if (step1Desc) {
      step1Desc.textContent = `${fullName} · ${phone} · ${email}`;
    }

    // 2. Update Step 2 Summary card details
    const isDelivery = state.fulfillment === 'delivery';
    const pickupLabel = getPickupLabel();
    const methodLabel = isDelivery ? 'Delivery' : pickupLabel;
    const timingText = state.timingType === 'scheduled'
      ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}`
      : (isEcommercePage() ? '1–2 Business Days' : 'Today, ASAP');
    const addressText = isDelivery
      ? (state.deliveryStreet ? `${state.deliveryStreet}, ${state.deliveryCity || 'Naperville'}` : 'Delivery address')
      : (isEcommercePage() ? 'Logistics Terminal 4' : '412 Marigold Street');

    if (step2Title) step2Title.textContent = `2. ${methodLabel} & time`;
    if (step2Desc) step2Desc.textContent = `${methodLabel} · ${addressText} · ${timingText}`;

    // 3. Show/Hide Cards and Summaries
    setDisplay(step1Summary, stepNumber > 1 ? 'flex' : 'none');
    setDisplay(cardDetails, stepNumber === 1 ? 'flex' : 'none');
    setDisplay(step2Summary, stepNumber === 3 ? 'flex' : 'none');
    setDisplay(cardMethod, stepNumber === 2 ? 'flex' : 'none');
    setDisplay(cardPayment, stepNumber === 3 ? 'flex' : 'none');

    // 4. Update Stepper Radial Buttons
    updateStepperState(stepNumber);

    // 5. Scroll checkout container to top
    if (checkoutView) {
      checkoutView.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // 6. Autofocus relevant field
    if (stepNumber === 1) {
      const nameInput = $('cust-fullname');
      if (nameInput) setTimeout(() => nameInput.focus(), 250);
    } else if (stepNumber === 3) {
      const cardInput = $('card-num');
      if (cardInput && payMethodCard && payMethodCard.checked) {
        setTimeout(() => cardInput.focus(), 250);
      }
    }
  }

  // Stepper Header Click Navigation
  if (stepNav1) stepNav1.addEventListener('click', () => goToCheckoutStep(1));
  if (stepNav2) stepNav2.addEventListener('click', () => goToCheckoutStep(2));
  if (stepNav3) stepNav3.addEventListener('click', () => goToCheckoutStep(3));

  // Step 1: Continue Button & Enter Key
  const step1ContinueBtn = $('step-1-continue-btn');
  if (step1ContinueBtn) {
    step1ContinueBtn.addEventListener('click', () => goToCheckoutStep(2));
  }
  const step1Inputs = [
    $('cust-fullname'),
    $('cust-phone'),
    $('cust-email'),
    $('cust-company')
  ];
  step1Inputs.forEach(input => {
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          goToCheckoutStep(2);
        }
      });
    }
  });

  // Step 2: Back & Continue Buttons
  const step2BackBtn = $('step-2-back-btn');
  const step2ContinueBtn = $('step-2-continue-btn');
  if (step2BackBtn) {
    step2BackBtn.addEventListener('click', () => goToCheckoutStep(1));
  }
  if (step2ContinueBtn) {
    step2ContinueBtn.addEventListener('click', () => goToCheckoutStep(3));
  }

  // Step 3: Back Button
  const step3BackBtn = $('step-3-back-btn');
  if (step3BackBtn) {
    step3BackBtn.addEventListener('click', () => goToCheckoutStep(2));
  }

  // Summary Edit Buttons
  const step1EditBtn = $('step-1-edit-btn');
  const step2EditBtn = $('step-2-edit-btn');
  if (step1EditBtn) {
    step1EditBtn.addEventListener('click', () => goToCheckoutStep(1));
  }
  if (step2EditBtn) {
    step2EditBtn.addEventListener('click', () => goToCheckoutStep(2));
  }

  // Place Order CTA
  placeOrderBtn.addEventListener('click', () => {
    const totals = calculateTotals();
    if (totals.itemCount === 0) {
      return;
    }

    if (state.fulfillment === 'delivery' && !state.deliveryStreet) {
      openAddressEditModal();
      return;
    }

    showPreloader('Securing order with kitchen...', 550);
    setTimeout(() => {
      checkoutView.classList.remove('active');
      checkoutView.setAttribute('aria-hidden', 'true');

      // Show order confirmed
      const randomOrderNum = Math.floor(10000 + Math.random() * 90000);
      const orderCode = `#SS-${randomOrderNum}`;
      const codeEl = document.querySelector('.confirmed-order-code');
      if (codeEl) codeEl.textContent = orderCode;

      const isDelivery = state.fulfillment === 'delivery';
      const pickupLabel = getPickupLabel();
      const readyString = state.timingType === 'scheduled' ? `${state.selectedDay} ${state.selectedDate} ${state.selectedMonth}, ${state.selectedTimeSlot}` : (isEcommercePage() ? '1–2 Business Days (Express Shipping)' : (isDelivery ? 'Today, 7:20 PM' : 'Today, 6:45 PM'));
      const readyHtml = `Estimated ${isDelivery ? 'delivery' : pickupLabel.toLowerCase()} time: <strong>${readyString}</strong>`;
      confirmedEstimatedReady.innerHTML = readyHtml;

      let destText = '';
      const destDiv = $('confirmed-dest-text');
      if (destDiv) {
        const stateSuffix = (state.deliveryCity === 'Naperville' || state.deliveryState === 'IL') ? ', IL' : (state.deliveryState ? `, ${state.deliveryState}` : '');
        destText = isDelivery ? `Delivering to ${state.deliveryStreet}, ${state.deliveryApt}, ${state.deliveryCity}${stateSuffix} ${state.deliveryZip}` : (isEcommercePage() ? `Collect from ${state.pickupStore}` : `Pick up from ${state.pickupStore}`);
        destDiv.textContent = destText;
      }

      orderConfirmedView.classList.add('active');
      orderConfirmedView.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      // Persist order confirmed view & order details for refresh
      sessionStorage.setItem('saffron_active_view', 'order-confirmed');
      sessionStorage.setItem('saffron_last_order', JSON.stringify({
        code: orderCode,
        readyHtml: readyHtml,
        dest: destText
      }));
      history.pushState(null, '', '#order-confirmed');

      // Persist placed order in user's past orders & award points
      recordPlacedOrder(orderCode, totals);

      // Clear cart after order is placed
      state.cart = {};
      saveCartToStorage();
      updateCartUI();
      updateCheckoutSummary();
    }, 180);
  });

  confirmedBackMenuBtn.addEventListener('click', () => {
    showPreloader('Returning to menu...', 300);
    setTimeout(() => {
      orderConfirmedView.classList.remove('active');
      orderConfirmedView.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      sessionStorage.setItem('saffron_active_view', 'menu');
      sessionStorage.removeItem('saffron_last_order');
      history.pushState(null, '', window.location.pathname);
    }, 120);
  });

  // =========================================================================
  // Master Route & View Persistence Synchronization (Refresh & History Sync)
  // =========================================================================
  let isSyncingRoute = false;

  function syncRoute() {
    if (isSyncingRoute) return;
    isSyncingRoute = true;
    try {
      const hash = window.location.hash || '';
      const savedView = sessionStorage.getItem('saffron_active_view');
      const savedStep = parseInt(sessionStorage.getItem('saffron_checkout_step') || '1', 10);

      if (hash.startsWith('#checkout') || savedView === 'checkout') {
        if (!state.user || !state.user.isLoggedIn) {
          orderConfirmedView.classList.remove('active');
          orderConfirmedView.setAttribute('aria-hidden', 'true');
          checkoutView.classList.remove('active');
          checkoutView.setAttribute('aria-hidden', 'true');
          document.body.style.overflow = '';
          sessionStorage.setItem('saffron_active_view', 'menu');
          if (window.location.hash.startsWith('#checkout')) {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          }
          openAuthModal({
            source: 'checkout',
            onSuccess: () => {
              showPreloader('Loading checkout...', 320);
              setTimeout(proceedToCheckout, 120);
            }
          });
          return;
        }

        let step = savedStep || 1;
        const stepMatch = hash.match(/step[=\/](\d+)/i) || hash.match(/#checkout\/(\d+)/i);
        if (stepMatch && stepMatch[1]) {
          step = parseInt(stepMatch[1], 10);
        }
        if (step < 1 || step > 3) step = 1;

        restoreCheckoutInputs();
        updateCheckoutSummary();

        orderConfirmedView.classList.remove('active');
        orderConfirmedView.setAttribute('aria-hidden', 'true');

        checkoutView.classList.add('active');
        checkoutView.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        goToCheckoutStep(step, false);

        if (window.location.hash !== `#checkout?step=${step}`) {
          history.replaceState(null, '', `#checkout?step=${step}`);
        }
        sessionStorage.setItem('saffron_active_view', 'checkout');
        sessionStorage.setItem('saffron_checkout_step', String(step));

      } else if (hash.startsWith('#order-confirmed') || savedView === 'order-confirmed') {
        checkoutView.classList.remove('active');
        checkoutView.setAttribute('aria-hidden', 'true');

        const lastOrderRaw = sessionStorage.getItem('saffron_last_order');
        if (lastOrderRaw) {
          try {
            const lastOrder = JSON.parse(lastOrderRaw);
            const codeEl = document.querySelector('.confirmed-order-code');
            if (codeEl && lastOrder.code) codeEl.textContent = lastOrder.code;
            if (confirmedEstimatedReady && lastOrder.readyHtml) confirmedEstimatedReady.innerHTML = lastOrder.readyHtml;
            const destDiv = $('confirmed-dest-text');
            if (destDiv && lastOrder.dest) destDiv.textContent = lastOrder.dest;
          } catch (e) { }
        }

        orderConfirmedView.classList.add('active');
        orderConfirmedView.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        if (window.location.hash !== '#order-confirmed') {
          history.replaceState(null, '', '#order-confirmed');
        }
        sessionStorage.setItem('saffron_active_view', 'order-confirmed');

      } else {
        checkoutView.classList.remove('active');
        checkoutView.setAttribute('aria-hidden', 'true');
        orderConfirmedView.classList.remove('active');
        orderConfirmedView.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        sessionStorage.setItem('saffron_active_view', 'menu');

        // If category hash on menu page, scroll to it, then clean URL to keep strictly /index.html
        if (hash && hash !== '#' && hash !== '#menu') {
          const targetId = hash.replace('#', '');
          const targetElement = $(targetId);
          if (targetElement) {
            setTimeout(() => {
              targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 100);
          }
          if (window.location.hash.startsWith('#section-') || window.location.hash === '#menu') {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }
      }
    } finally {
      isSyncingRoute = false;
    }
  }

  window.addEventListener('popstate', syncRoute);
  window.addEventListener('hashchange', syncRoute);

  // =========================================================================
  // Clear Cart Button
  // =========================================================================
  cartClearBtn.addEventListener('click', () => {
    const isEcommerce = isEcommercePage();
    const hasCartItems = Object.keys(state.cart).length > 0;
    const hasDeliveryAddress = Boolean(
      state.deliveryStreet || state.deliveryCity || state.deliveryZip || state.deliveryApt || state.deliveryInstructions
    );

    if (isEcommerce) {
      if (!hasCartItems && !hasDeliveryAddress && !state.appliedCoupon) return;
      state.cart = {};
      state.appliedCoupon = null;
      if (couponCodeInput) couponCodeInput.value = '';
      clearDeliveryAddressFields();
      return;
    }

    if (!hasCartItems) return;
    state.cart = {};
    state.appliedCoupon = null;
    if (couponCodeInput) couponCodeInput.value = '';
    updateCartUI();
  });

  // Sticky Cart Button Scroll
  $('sticky-cart-btn').addEventListener('click', () => {
    $('cart-panel').scrollIntoView({ behavior: 'smooth' });
  });

  // =========================================================================
  // Category Rail Navigation & Native Smooth Scroll
  // =========================================================================
  const categoryNavItems = document.querySelectorAll('.category-nav-item');
  const sections = document.querySelectorAll('section.menu-section:not(#search-results-section), section.promotions-section');

  let isManualNavClick = false;
  let manualNavClickTimeout = null;

  function setActiveCategory(targetId) {
    categoryNavItems.forEach(item => {
      const isActive = item.getAttribute('data-target') === targetId;
      item.classList.toggle('active', isActive);
      if (isActive && typeof item.scrollIntoView === 'function' && window.innerWidth <= 1024) {
        item.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      }
    });
  }

  function scrollToSectionLocked(targetId) {
    if (state.searchQuery.length > 0) clearSearch();
    if (!targetId) return;
    setActiveCategory(targetId);
    isManualNavClick = true;
    clearTimeout(manualNavClickTimeout);
    const unlock = () => {
      isManualNavClick = false;
      window.removeEventListener('scrollend', unlock);
    };
    if ('onscrollend' in window) window.addEventListener('scrollend', unlock, { once: true });
    manualNavClickTimeout = setTimeout(unlock, 1200);
    const el = $(targetId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  categoryNavItems.forEach(item => {
    item.addEventListener('click', () => scrollToSectionLocked(item.getAttribute('data-target')));
  });

  // Scrollspy observer with robust bottom-of-page & last category handling
  let isScrollingTimeout;
  window.addEventListener('scroll', () => {
    if (isManualNavClick || isScrollingTimeout || state.searchQuery.length > 0) return;

    isScrollingTimeout = setTimeout(() => {
      const scrollY = window.scrollY || window.pageYOffset;
      const viewportHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      const isAtBottom = (scrollY + viewportHeight >= docHeight - 80);

      let current = '';

      if (isAtBottom) {
        // Scrolled to bottom: pick the lowest section currently visible
        for (let i = sections.length - 1; i >= 0; i--) {
          const rect = sections[i].getBoundingClientRect();
          if (rect.top < viewportHeight - 60 && rect.bottom > 40) {
            current = sections[i].getAttribute('id');
            break;
          }
        }
      } else {
        // Normal scroll: check which section covers the reading offset line (~140px)
        sections.forEach(section => {
          const rect = section.getBoundingClientRect();
          if (rect.top <= 160 && rect.bottom >= 100) {
            current = section.getAttribute('id');
          }
        });

        // Fallback: find the section closest to top offset
        if (!current) {
          let closestDist = Infinity;
          sections.forEach(section => {
            const rect = section.getBoundingClientRect();
            const dist = Math.abs(rect.top - 140);
            if (rect.bottom > 140 && dist < closestDist) {
              closestDist = dist;
              current = section.getAttribute('id');
            }
          });
        }
      }

      if (current && !isManualNavClick) {
        setActiveCategory(current);
      }
      isScrollingTimeout = null;
    }, 50);
  }, { passive: true });

  // =========================================================================
  // Vegetarian-Only Filter
  // =========================================================================
  if (vegFilterBtn) {
    vegFilterBtn.addEventListener('click', () => {
      state.isVegOnly = !state.isVegOnly;
      vegFilterBtn.classList.toggle('active', state.isVegOnly);
      vegFilterBtn.setAttribute('aria-pressed', state.isVegOnly ? 'true' : 'false');

      const filterStockEl = $('filter-stock');
      if (filterStockEl) {
        filterStockEl.value = state.isVegOnly ? 'in-stock' : 'all';
        filterStockEl.dispatchEvent(new Event('change'));
        return;
      }
      applyFilters();
    });
  }

  // =========================================================================
  // Search Filter & Results On Top Logic
  // =========================================================================
  function clearSearch() {
    state.searchQuery = '';
    menuSearchInput.value = '';
    if (searchInputClearBtn) searchInputClearBtn.style.display = 'none';
    applyFilters();
  }

  menuSearchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.toLowerCase().trim();
    applyFilters();
  });

  function applyFilters() {
    const isSearching = state.searchQuery.length > 0;
    const query = state.searchQuery.toLowerCase();

    // Toggle clear '✕' button in search box
    if (searchInputClearBtn) {
      searchInputClearBtn.style.display = isSearching ? 'flex' : 'none';
    }

    const offersSection = $('section-offers');
    const standardSections = document.querySelectorAll('.menu-content > .menu-section:not(#search-results-section)');

    if (!isSearching) {
      // 1. Not searching: Hide search results view & restore standard menu
      if (searchResultsSection) searchResultsSection.style.display = 'none';
      if (searchResultsList) searchResultsList.innerHTML = '';
      if (searchEmptyState) searchEmptyState.style.display = 'none';

      if (isEcommercePage() && typeof reapplyCatalogFilters === 'function') {
        reapplyCatalogFilters();
        return;
      }

      if (offersSection) offersSection.style.display = '';
      standardSections.forEach(section => {
        section.style.display = '';
      });

      // Filter dishes in standard sections based on vegetarian toggle
      const dishRows = document.querySelectorAll('.menu-content > .menu-section:not(#search-results-section) .menu-item-row');
      dishRows.forEach(row => {
        const isVeg = row.getAttribute('data-is-veg') === 'true';
        row.style.display = (state.isVegOnly && !isVeg) ? 'none' : 'flex';
      });

      return;
    }

    // 2. Search is ACTIVE:
    // Hide standard sections so matched products appear immediately at the very top!
    if (offersSection) offersSection.style.display = 'none';
    standardSections.forEach(section => {
      section.style.display = 'none';
    });

    // Find all matching items/products across the menu
    const originalDishes = document.querySelectorAll('.menu-content > .menu-section:not(#search-results-section) .menu-item-row');
    const matchedDishes = [];
    let hiddenByVegCount = 0;
    const isEcommerce = isEcommercePage();
    const normalizedQuery = query.replace(/\s+/g, ' ').trim();
    const queryTokens = normalizedQuery.split(' ').filter(Boolean);

    originalDishes.forEach(row => {
      const isVeg = row.getAttribute('data-is-veg') === 'true';
      let textMatches = false;

      if (isEcommerce) {
        const parentSec = row.closest('.menu-section');
        const sectionTitle = parentSec ? (parentSec.querySelector('.section-title')?.textContent || '') : '';
        const itemContentText = row.querySelector('.item-content')?.textContent || '';
        const rawCompat = row.getAttribute('data-compatible') || '';
        const rawName = row.getAttribute('data-name') || '';
        const rawPrice = row.getAttribute('data-price') || '';
        const searchable = `${rawName} ${itemContentText} ${rawCompat} ${sectionTitle} ${rawPrice}`
          .replace(/\s+/g, ' ')
          .toLowerCase();

        textMatches = searchable.includes(normalizedQuery) ||
          (queryTokens.length > 1 && queryTokens.every(tok => searchable.includes(tok)));
      } else {
        const name = (row.getAttribute('data-name') || '').toLowerCase();
        const desc = (row.querySelector('.item-desc')?.textContent || '').toLowerCase();
        const tag = (row.querySelector('.dish-tag')?.textContent || '').toLowerCase();
        textMatches = name.includes(normalizedQuery) || desc.includes(normalizedQuery) || tag.includes(normalizedQuery);
      }

      if (textMatches) {
        if (!isEcommerce && state.isVegOnly && !isVeg) {
          hiddenByVegCount++;
        } else {
          matchedDishes.push(row);
        }
      }
    });

    // Show the search results section on top
    searchResultsSection.style.display = 'block';

    const itemNoun = isEcommerce ? 'product' : 'dish';
    const itemNounPlural = isEcommerce ? 'products' : 'dishes';
    const headingNoun = isEcommerce ? 'Products' : 'Dishes';

    if (matchedDishes.length > 0) {
      // Products found: display them on top with active controls
      searchResultsTitle.textContent = `${headingNoun} matching "${state.searchQuery}"`;
      searchResultsCount.textContent = `${matchedDishes.length} ${matchedDishes.length === 1 ? itemNoun : itemNounPlural} found`;
      searchResultsList.style.display = 'flex';
      searchEmptyState.style.display = 'none';

      // Clear and clone matched dishes into search results container
      searchResultsList.innerHTML = '';
      matchedDishes.forEach(dish => {
        const clone = dish.cloneNode(true);
        clone.style.display = 'flex';
        searchResultsList.appendChild(clone);
      });

      // Sync Add / Stepper controls for the cloned search items
      updateMenuControls();
    } else {
      // Product is NOT listed: show "We don't have that item" empty state
      searchResultsTitle.textContent = `Search results for "${state.searchQuery}"`;
      searchResultsCount.textContent = `0 ${itemNounPlural} found`;
      searchResultsList.style.display = 'none';
      searchResultsList.innerHTML = '';
      searchEmptyState.style.display = 'flex';

      emptyQueryText.textContent = state.searchQuery;

      if (!isEcommerce && state.isVegOnly && hiddenByVegCount > 0) {
        emptyVegNotice.style.display = 'flex';
      } else {
        emptyVegNotice.style.display = 'none';
      }
    }
  }

  // Clear search button listeners
  if (clearSearchPillBtn) clearSearchPillBtn.addEventListener('click', clearSearch);
  if (searchInputClearBtn) searchInputClearBtn.addEventListener('click', () => {
    clearSearch();
    menuSearchInput.focus();
  });
  if (emptyFullMenuBtn) emptyFullMenuBtn.addEventListener('click', clearSearch);

  // Reset veg filter from empty state notice
  if (emptyVegResetBtn) {
    emptyVegResetBtn.addEventListener('click', () => {
      state.isVegOnly = false;
      if (vegFilterBtn) {
        vegFilterBtn.classList.remove('active');
        vegFilterBtn.setAttribute('aria-pressed', 'false');
      }
      applyFilters();
    });
  }

  // Suggestion chips click handler
  document.querySelectorAll('.suggestion-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const q = chip.getAttribute('data-query');
      menuSearchInput.value = q;
      state.searchQuery = q.toLowerCase().trim();
      applyFilters();
      menuSearchInput.focus();
    });
  });

  // Promotional Carousel Controls & Card Links
  if (promoNextBtn && offersTrack) {
    promoNextBtn.addEventListener('click', () => {
      offersTrack.scrollBy({ left: 320, behavior: 'smooth' });
    });
  }

  if (promoPrevBtn && offersTrack) {
    promoPrevBtn.addEventListener('click', () => {
      offersTrack.scrollBy({ left: -320, behavior: 'smooth' });
    });
  }

  const promoTargets = ['section-biryani', 'section-family', 'section-combos', 'section-most-ordered', 'section-appetizers', 'section-curries'];

  document.querySelectorAll('.promo-card').forEach((card, idx) => {
    card.addEventListener('click', () => scrollToSectionLocked(card.getAttribute('data-target') || promoTargets[idx]));
  });

  // Coupon Code & Offers Event Listeners
  if (couponApplyBtn) {
    couponApplyBtn.addEventListener('click', () => {
      const code = couponCodeInput ? couponCodeInput.value : '';
      applyCoupon(code);
    });
  }

  if (couponCodeInput) {
    couponCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCoupon(couponCodeInput.value);
      }
    });
  }

  if (couponRemoveBtn) {
    couponRemoveBtn.addEventListener('click', removeCoupon);
  }

  if (viewOffersBtn) viewOffersBtn.addEventListener('click', openOffersModal);
  bindScrimDismiss(offersModalScrim, offersModalCloseBtn, closeOffersModal);

  if (offersModalList) {
    offersModalList.addEventListener('click', (e) => {
      const btn = e.target.closest('.offer-apply-btn');
      const card = e.target.closest('.offer-modal-card');
      const targetElement = btn || card;
      if (!targetElement) return;

      const code = targetElement.getAttribute('data-code');
      if (code) {
        applyCoupon(code);
      }
    });
  }

  // =========================================================================
  // Catalog Filters: Sort Order, Categories, Compatible, Stock Status
  // (Active on E-Commerce page; Home page is completely untouched)
  // =========================================================================
  let reapplyCatalogFilters = null;

  function initCatalogFilters() {
    const filterSort = $('filter-sort');
    const filterCategory = $('filter-category');
    const filterCompatible = $('filter-compatible');
    const filterStock = $('filter-stock');
    const filterResetBtn = $('filter-reset-btn');
    const filterResultsCount = $('filter-results-count');

    // If these dropdowns are not on the page (e.g. index.html), exit immediately
    if (!filterSort || !filterCategory || !filterCompatible || !filterStock) {
      return;
    }

    const activeSectionSubcats = {};

    const dishRows = document.querySelectorAll('.menu-content > .menu-section:not(#search-results-section) .menu-item-row');
    const sections = document.querySelectorAll('.menu-content > .menu-section:not(#search-results-section)');
    const offersSection = $('section-offers');

    // Dynamically sync total category & product counts from actual DOM elements
    const summaryCountEl = document.querySelector('.menu-summary-count');
    if (summaryCountEl) {
      const catCount = sections.length;
      const prodCount = dishRows.length;
      summaryCountEl.textContent = `${catCount} ${catCount === 1 ? 'category' : 'categories'} · ${prodCount} ${prodCount === 1 ? 'product' : 'products'}`;
    }
    sections.forEach(sec => {
      const metaEl = sec.querySelector('.section-header .rail-meta');
      if (metaEl) {
        const count = sec.querySelectorAll('.menu-item-row').length;
        metaEl.textContent = `${count} ${count === 1 ? 'product' : 'products'}`;
      }
    });

    // Assign initial DOM order index to each row for the "default" sort order
    dishRows.forEach((row, idx) => {
      if (!row.dataset.defaultOrder) {
        row.dataset.defaultOrder = String(idx);
      }
    });

    function smoothScrollToCategory(targetId) {
      if (!targetId || targetId === 'all') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const targetSec = $(targetId);
      if (!targetSec || targetSec.style.display === 'none') return;

      const stickyBar = document.querySelector('.sticky-bar');
      const stickyHeight = stickyBar ? stickyBar.offsetHeight : 64;
      const targetY = targetSec.getBoundingClientRect().top + window.pageYOffset - stickyHeight - 20;

      window.scrollTo({
        top: Math.max(0, targetY),
        behavior: 'smooth'
      });

      targetSec.classList.add('section-targeted');
      setTimeout(() => {
        targetSec.classList.remove('section-targeted');
      }, 1200);
    }

    function applyCatalogFilters() {
      const sortVal = filterSort.value;
      const compatVal = filterCompatible.value;
      const stockVal = filterStock.value;

      let totalVisible = 0;

      // Filter each item across sections
      sections.forEach(section => {
        const secId = section.getAttribute('id');
        const rowsInSection = section.querySelectorAll('.menu-item-row');
        let secVisibleCount = 0;

        rowsInSection.forEach(row => {
          const itemCompat = (row.getAttribute('data-compatible') || '').split(',').map(s => s.trim().toLowerCase());
          const compatMatches = (compatVal === 'all' || itemCompat.includes(compatVal.toLowerCase()));

          const itemStock = row.getAttribute('data-stock') || 'in-stock';
          const stockMatches = (stockVal === 'all' || itemStock === stockVal);

          const itemSubcat = row.getAttribute('data-subcategory') || '';
          const activeSubcat = activeSectionSubcats[secId] || 'all';
          const subcatMatches = (activeSubcat === 'all' || itemSubcat === activeSubcat);

          const isVisible = compatMatches && stockMatches && subcatMatches;
          row.style.display = isVisible ? 'flex' : 'none';

          if (isVisible) {
            secVisibleCount++;
            totalVisible++;
          }
        });

        // Hide section only if it has 0 items matching the criteria
        section.style.display = (secVisibleCount === 0) ? 'none' : '';

        // Sort items in this section's dish-list
        const dishList = section.querySelector('.dish-list');
        if (dishList) {
          const itemsArr = Array.from(dishList.querySelectorAll('.menu-item-row'));
          itemsArr.sort((a, b) => {
            const priceA = parseFloat(a.dataset.price || '0');
            const priceB = parseFloat(b.dataset.price || '0');
            const nameA = (a.dataset.name || a.querySelector('.item-title')?.textContent || '').trim().toLowerCase();
            const nameB = (b.dataset.name || b.querySelector('.item-title')?.textContent || '').trim().toLowerCase();
            const orderA = parseInt(a.dataset.defaultOrder || '0', 10);
            const orderB = parseInt(b.dataset.defaultOrder || '0', 10);

            if (sortVal === 'price-asc') return priceA - priceB;
            if (sortVal === 'price-desc') return priceB - priceA;
            if (sortVal === 'name-asc') return nameA.localeCompare(nameB);
            if (sortVal === 'name-desc') return nameB.localeCompare(nameA);
            return orderA - orderB; // default
          });

          itemsArr.forEach(item => dishList.appendChild(item));
        }
      });

      // Offers section visibility
      if (offersSection) {
        offersSection.style.display = '';
      }

      // Sync "In stock only" toggle button active state
      if (vegFilterBtn) {
        if (stockVal === 'in-stock') {
          vegFilterBtn.classList.add('active');
          vegFilterBtn.setAttribute('aria-pressed', 'true');
          state.isVegOnly = true;
        } else {
          vegFilterBtn.classList.remove('active');
          vegFilterBtn.setAttribute('aria-pressed', 'false');
          state.isVegOnly = false;
        }
      }

      // Update count badge
      if (filterResultsCount) {
        filterResultsCount.textContent = `Showing ${totalVisible} product${totalVisible === 1 ? '' : 's'}`;
      }

      // Empty alert message if totalVisible is 0
      let emptyAlert = $('catalog-empty-filter-alert');
      if (totalVisible === 0) {
        if (!emptyAlert) {
          emptyAlert = document.createElement('div');
          emptyAlert.id = 'catalog-empty-filter-alert';
          emptyAlert.className = 'filter-empty-alert';
          emptyAlert.innerHTML = `
            <h4>No matching products found</h4>
            <p>Try selecting "All Compatibility" or changing stock status.</p>
          `;
          const menuContent = document.querySelector('.menu-content');
          if (menuContent) {
            menuContent.insertBefore(emptyAlert, menuContent.firstChild.nextSibling);
          }
        }
        emptyAlert.style.display = 'block';
      } else if (emptyAlert) {
        emptyAlert.style.display = 'none';
      }
    }

    // Attach change listeners to dropdowns
    filterSort.addEventListener('change', applyCatalogFilters);
    filterCategory.addEventListener('change', () => {
      smoothScrollToCategory(filterCategory.value);
    });

    // Subcategory pills click handler (scoped per section)
    const subcatContainers = document.querySelectorAll('.subcategory-pills');
    subcatContainers.forEach(container => {
      const section = container.closest('.menu-section');
      const secId = section ? section.getAttribute('id') : null;
      const pills = container.querySelectorAll('.subcat-pill');
      pills.forEach(pill => {
        pill.addEventListener('click', () => {
          const subcatVal = pill.getAttribute('data-subcat') || 'all';
          if (secId) {
            activeSectionSubcats[secId] = subcatVal;
          }
          pills.forEach(p => p.classList.toggle('active', p === pill));
          applyCatalogFilters();
        });
      });
    });

    filterCompatible.addEventListener('change', applyCatalogFilters);
    filterStock.addEventListener('change', applyCatalogFilters);

    // Reset button
    if (filterResetBtn) {
      filterResetBtn.addEventListener('click', () => {
        filterSort.value = 'default';
        filterCategory.value = 'all';
        filterCompatible.value = 'all';
        filterStock.value = 'all';
        Object.keys(activeSectionSubcats).forEach(k => delete activeSectionSubcats[k]);
        document.querySelectorAll('.subcat-pill').forEach(p => p.classList.toggle('active', p.getAttribute('data-subcat') === 'all'));
        applyCatalogFilters();
        smoothScrollToCategory('all');
      });
    }

    // Run initial filter application and expose for search reset
    reapplyCatalogFilters = applyCatalogFilters;
    applyCatalogFilters();
  }

  // =========================================================================
  // Authentication Module (Google, Apple, Email, Mobile Number + Auto-Pick OTP)
  // =========================================================================
  const authModalScrim = $('auth-modal-scrim');
  const authModalCloseBtn = $('auth-modal-close-btn');
  const authModalBackBtn = $('auth-modal-back-btn');

  const authViewMain = $('auth-view-main');
  const authViewOtp = $('auth-view-otp');
  const authViewEmail = $('auth-view-email');
  const authViewProfile = $('auth-view-profile');
  const authViewSignup = $('auth-view-signup');

  // Mode Tabs (Sign In vs Sign Up)
  const authModeTabs = $('auth-mode-tabs');
  const authTabSignin = $('auth-tab-signin');
  const authTabSignup = $('auth-tab-signup');
  const authShowSignupBtn = $('auth-show-signup-btn');
  const authSignupShowSigninBtn = $('auth-signup-show-signin-btn');

  // Sign Up Form Controls
  const authSignupForm = $('auth-signup-form');
  const authSignupName = $('auth-signup-name');
  const authSignupEmail = $('auth-signup-email');
  const authSignupPhone = $('auth-signup-phone');
  const authSignupCountrySelect = $('auth-signup-country-select');
  const authSignupSelectedCode = $('auth-signup-selected-code');
  const authSignupSelectedDial = $('auth-signup-selected-dial');

  let signupCountryDial = '+1';
  let pendingSignupUser = null;

  // Main View Controls
  const authGoogleBtn = $('auth-google-btn');
  const authAppleBtn = $('auth-apple-btn');
  const authPhoneForm = $('auth-phone-form');
  const authPhoneInput = $('auth-phone-input');
  const authSendOtpBtn = $('auth-send-otp-btn');
  const authShowEmailBtn = $('auth-show-email-btn');
  const authCountrySelect = $('auth-country-select');
  const authSelectedCode = $('auth-selected-code');
  const authSelectedDial = $('auth-selected-dial');

  let currentCountryDial = '+1';


  function bindCountryPicker(selectEl, codeEl, dialEl, phoneInput) {
    if (!selectEl) return;
    selectEl.addEventListener('change', () => {
      const opt = selectEl.options[selectEl.selectedIndex];
      if (!opt) return;
      const dial = opt.value;
      const code = opt.getAttribute('data-code') || 'US';
      const placeholder = opt.getAttribute('data-placeholder') || '(630) 555-0199';
      if (codeEl) codeEl.textContent = code;
      if (dialEl) dialEl.textContent = dial;
      if (phoneInput) {
        phoneInput.placeholder = placeholder;
        phoneInput.focus();
      }
    });
  }
  bindCountryPicker(authSignupCountrySelect, authSignupSelectedCode, authSignupSelectedDial, authSignupPhone);
  bindCountryPicker(authCountrySelect, authSelectedCode, authSelectedDial, authPhoneInput);

  // OTP View Controls
  const authOtpPhoneDisplay = $('auth-otp-phone-display');
  const authOtpEditPhone = $('auth-otp-edit-phone');
  const otpDigitBoxes = document.querySelectorAll('.otp-digit-box');
  const authVerifyOtpBtn = $('auth-verify-otp-btn');
  const otpResendBtn = $('otp-resend-btn');
  const otpValidityBanner = $('otp-validity-banner');
  const otpExpiryClock = $('otp-expiry-clock');

  // Email View Controls
  const authEmailForm = $('auth-email-form');
  const authEmailNameInput = $('auth-email-name-input');
  const authEmailAddressInput = $('auth-email-address-input');
  const authShowPhoneBtn = $('auth-show-phone-btn');

  // Profile View Controls
  const authSheet = $('auth-sheet');
  const authProfileAvatar = $('auth-profile-avatar');
  const authProfileName = $('auth-profile-name');
  const authProfileContact = $('auth-profile-contact');
  const authProfileProvider = $('auth-profile-provider');
  const authProfileOrderBtn = $('auth-profile-order-btn');
  const authSignoutBtn = $('auth-signout-btn');

  const profileDashboardMain = $('profile-dashboard-main');
  const profileSubViews = {
    orders: $('profile-subview-orders'),
    manage: $('profile-subview-manage'),
    password: $('profile-subview-password'),
    delete: $('profile-subview-delete')
  };
  const profileOrdersPreview = $('profile-orders-preview');
  const profileOrdersFullList = $('profile-orders-full-list');
  const profileOrdersTotal = $('profile-orders-total');
  const profileOrdersMoreBtn = $('profile-orders-more-btn');
  const profileRewardsTier = $('profile-rewards-tier');
  const profileRewardsTierFooter = $('profile-rewards-tier-footer');
  const profileRewardsPoints = $('profile-rewards-points');
  const profileRewardsSub = $('profile-rewards-sub');
  const profileCertsList = $('profile-certs-list');
  const profileRewardsShopBtn = $('profile-rewards-shop-btn');
  const profileAccountStatus = $('profile-account-status');

  const profileActManage = $('profile-act-manage');
  const profileActPassword = $('profile-act-password');
  const profileActDelete = $('profile-act-delete');

  const profileManageForm = $('profile-manage-form');
  const manageProfileName = $('manage-profile-name');
  const manageProfilePhone = $('manage-profile-phone');
  const manageProfileEmail = $('manage-profile-email');
  const manageProfileFeedback = $('manage-profile-feedback');

  const profilePasswordForm = $('profile-password-form');
  const pwdCurrentInput = $('pwd-current');
  const pwdNewInput = $('pwd-new');
  const pwdConfirmInput = $('pwd-confirm');
  const managePasswordFeedback = $('manage-password-feedback');

  const profileDeleteForm = $('profile-delete-form');
  const deleteAccountReason = $('delete-account-reason');
  const deleteAccountConfirmCheck = $('delete-account-confirm-check');
  const manageDeleteFeedback = $('manage-delete-feedback');

  let currentGeneratedOtp = '';
  let activePhoneForOtp = '(630) 555-0199';
  let otpExpiresAt = 0;
  let otpCountdownTimer = null;
  let otp10MinCountdownTimer = null;
  let pendingAuthSuccess = null;
  let activeProfileSubView = 'dashboard';
  let deleteAccountTimer = null;

  function setProfileFeedback(el, msg, type = 'success') {
    if (!el) return;
    if (!msg) {
      el.className = 'profile-inline-feedback';
      el.textContent = '';
      return;
    }
    el.className = `profile-inline-feedback ${type === 'error' ? 'is-error' : 'is-success'}`;
    el.textContent = msg;
  }

  function updateAuthSheetClasses(viewName, subView = activeProfileSubView) {
    if (!authSheet) return;
    const isProfile = viewName === 'profile';
    authSheet.classList.toggle('profile-dashboard-modal', isProfile);
    authSheet.classList.toggle('is-subview', isProfile && subView !== 'dashboard' && subView !== 'orders');
    authSheet.classList.toggle('is-orders-subview', isProfile && subView === 'orders');
  }

  function switchProfileSubView(subName = 'dashboard') {
    activeProfileSubView = subName;
    setDisplay(profileDashboardMain, subName === 'dashboard' ? 'block' : 'none');
    Object.entries(profileSubViews).forEach(([key, el]) => {
      if (el) el.classList.toggle('active', key === subName);
    });
    updateAuthSheetClasses('profile', subName);
    setProfileFeedback(manageProfileFeedback, '');
    setProfileFeedback(managePasswordFeedback, '');
    setProfileFeedback(manageDeleteFeedback, '');

    if (subName === 'manage') {
      const user = state.user || {};
      if (manageProfileName) manageProfileName.value = user.name || 'Priya Sharma';
      if (manageProfilePhone) manageProfilePhone.value = user.phone || '(630) 555-0199';
      if (manageProfileEmail) manageProfileEmail.value = user.email || 'priya.sharma@example.com';
    } else if (subName === 'password') {
      if (profilePasswordForm) profilePasswordForm.reset();
    } else if (subName === 'delete') {
      if (profileDeleteForm) profileDeleteForm.reset();
    } else if (subName === 'orders') {
      renderProfileView();
    }
  }

  function openAuthModal({ view = 'main', onSuccess = null } = {}) {
    if (!authModalScrim) return;
    pendingAuthSuccess = onSuccess;

    if (view === 'profile' || (state.user && state.user.isLoggedIn && view !== 'main' && view !== 'signup')) {
      renderProfileView();
      switchProfileSubView('dashboard');
      switchAuthView('profile');
    } else if (view === 'signup') {
      switchAuthView('signup');
      if (authSignupName) setTimeout(() => authSignupName.focus(), 250);
    } else {
      switchAuthView('main');
    }

    setModalOpen(authModalScrim, true);
    if (view === 'main' && authPhoneInput) setTimeout(() => authPhoneInput.focus(), 250);
  }

  function closeAuthModal() {
    if (!authModalScrim) return;
    setModalOpen(authModalScrim, false);
    clearInterval(otpCountdownTimer);
    clearInterval(otp10MinCountdownTimer);
    clearTimeout(deleteAccountTimer);
  }

  function switchAuthView(viewName) {
    [
      ['main', authViewMain], ['otp', authViewOtp], ['email', authViewEmail],
      ['profile', authViewProfile], ['signup', authViewSignup]
    ].forEach(([key, el]) => setDisplay(el, viewName === key ? 'block' : 'none'));

    setDisplay(authModeTabs, (viewName === 'main' || viewName === 'signup') ? 'flex' : 'none');
    const isSignin = viewName === 'main' || viewName === 'email';
    if (authTabSignin) {
      authTabSignin.classList.toggle('active', isSignin);
      authTabSignin.setAttribute('aria-selected', String(isSignin));
    }
    if (authTabSignup) {
      authTabSignup.classList.toggle('active', viewName === 'signup');
      authTabSignup.setAttribute('aria-selected', String(viewName === 'signup'));
    }
    setDisplay(authModalBackBtn, (viewName === 'otp' || viewName === 'email') ? 'flex' : 'none');
    updateAuthSheetClasses(viewName, activeProfileSubView);
  }

  function createOrderHistoryCardHtml(order, compact = false) {
    const items = Array.isArray(order.items) ? order.items : [];
    const summaryText = items.map(it => `${it.quantity || 1}× ${it.name}`).join(', ');
    const shownSummary = compact && summaryText.length > 64 ? `${summaryText.slice(0, 61)}...` : summaryText;
    return `
      <div class="profile-order-card">
        <div class="profile-order-top">
          <span class="profile-order-id">${escapeHtml(order.id)}</span>
          <span class="profile-order-status">${escapeHtml(order.status || 'Completed')}</span>
        </div>
        <div class="profile-order-meta">${escapeHtml(order.date)} · ${escapeHtml(order.fulfillment || 'Order')}</div>
        <div class="profile-order-items">${escapeHtml(shownSummary || 'Recent items')}</div>
        <div class="profile-order-bottom">
          <span class="profile-order-total">$${Number(order.total || 0).toFixed(2)}</span>
          <button type="button" class="profile-reorder-btn" data-reorder-id="${escapeHtml(order.id)}">Reorder</button>
        </div>
      </div>
    `;
  }

  function renderProfileView() {
    const user = state.user || {};
    if (authProfileAvatar) authProfileAvatar.textContent = user.avatar || 'PS';
    if (authProfileName) authProfileName.textContent = user.name || 'Priya Sharma';
    if (authProfileContact) authProfileContact.textContent = user.phone || user.email || '(630) 555-0199';
    if (authProfileProvider) {
      const p = user.provider || 'Verified';
      authProfileProvider.textContent = `${p} Verified ✓`;
    }

    const extras = loadProfileExtras();
    const orders = extras.orders || [];
    const points = Number(extras.points) || 0;
    const tier = getRewardsTier(points);

    setText(profileOrdersTotal, String(orders.length));
    if (profileOrdersMoreBtn) {
      profileOrdersMoreBtn.textContent = orders.length > 2 ? `More (${orders.length})...` : 'More...';
    }

    const previewHtml = orders.length
      ? orders.slice(0, 2).map(o => createOrderHistoryCardHtml(o, true)).join('')
      : '<p class="profile-empty-note">No past orders yet. Place your first order to see it here.</p>';
    const fullHtml = orders.length
      ? orders.map(o => createOrderHistoryCardHtml(o, false)).join('')
      : '<p class="profile-empty-note">No past orders yet. Place your first order to see it here.</p>';

    if (profileOrdersPreview) profileOrdersPreview.innerHTML = previewHtml;
    if (profileOrdersFullList) profileOrdersFullList.innerHTML = fullHtml;

    setText(profileRewardsTier, tier);
    setText(profileRewardsTierFooter, tier);
    setText(profileRewardsPoints, String(points));
    setText(profileRewardsSub, 'Earn 5 pts per $1 ordered');
    setText(profileAccountStatus, user.provider || 'Active');

    if (profileCertsList) {
      if (points >= 100) {
        const certCode = points >= 300 ? 'FESTIVE20' : 'WELCOME10';
        const certDesc = points >= 300 ? '20% Off Unlocked (Gold Reward)' : '10% Off Unlocked Reward';
        profileCertsList.innerHTML = `
          <div class="profile-cert-pill">
            <div>
              <span class="profile-cert-code">${certCode}</span>
              <span class="profile-cert-desc">${certDesc}</span>
            </div>
            <button type="button" class="profile-reorder-btn profile-cert-apply-btn" data-cert-code="${certCode}">Apply</button>
          </div>
        `;
      } else {
        profileCertsList.innerHTML = '<span>None at this time. Shop more to unlock Reward Certificates.</span>';
      }
    }
  }

  function updateHeaderAccountUI() {
    const accountBtnEl = document.querySelector('.account-btn');
    if (!accountBtnEl) return;

    if (state.user && state.user.isLoggedIn) {
      const initials = state.user.avatar || (state.user.name ? state.user.name.split(' ').map(n => n[0]).join('') : 'PS');
      accountBtnEl.innerHTML = `
        <div class="account-logged-badge" title="Signed in as ${escapeHtml(state.user.name)}">
          <span>${escapeHtml(initials.slice(0, 2).toUpperCase())}</span>
          <span class="account-status-dot"></span>
        </div>
      `;
      accountBtnEl.setAttribute('aria-label', `Signed in as ${state.user.name}`);
    } else {
      accountBtnEl.innerHTML = `<img src="assets/407be.svg" alt="">`;
      accountBtnEl.setAttribute('aria-label', 'User Account (Sign in / Sign up)');
    }
  }

  function prefillCheckoutUserDetails() {
    if (!state.user || !state.user.isLoggedIn) return;

    const nameInput = $('cust-fullname');
    const phoneInput = $('cust-phone');
    const emailInput = $('cust-email');

    if (nameInput && state.user.name) nameInput.value = state.user.name;
    if (phoneInput && state.user.phone) phoneInput.value = state.user.phone;
    if (emailInput && state.user.email) emailInput.value = state.user.email;

    if (typeof saveCheckoutInputs === 'function') {
      saveCheckoutInputs();
    }
  }

  function completeAuth(userData) {
    const name = userData.name || 'Priya Sharma';
    const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'PS';

    state.user = {
      isLoggedIn: true,
      name: name,
      phone: userData.phone || '(630) 555-0199',
      email: userData.email || 'priya.sharma@example.com',
      provider: userData.provider || 'Mobile OTP',
      avatar: initials
    };

    saveUserToStorage();
    updateHeaderAccountUI();
    prefillCheckoutUserDetails();
    closeAuthModal();

    if (pendingAuthSuccess) {
      const cb = pendingAuthSuccess;
      pendingAuthSuccess = null;
      cb();
    }
  }

  // OTP Generation & Verification Flow (Manual 6-Digit Entry with 10-Min Expiry)
  function generateRandom6DigitOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  function clearOtpInputs() {
    otpDigitBoxes.forEach(box => {
      box.value = '';
      box.disabled = false;
      box.classList.remove('filled');
      box.style.borderColor = '';
    });
    if (authVerifyOtpBtn) authVerifyOtpBtn.disabled = true;
  }

  function startOtpCountdown(seconds = 30) {
    clearInterval(otpCountdownTimer);
    if (!otpResendBtn) return;

    let remaining = seconds;
    otpResendBtn.disabled = true;
    otpResendBtn.classList.remove('active-resend');
    otpResendBtn.innerHTML = `Resend in <span id="otp-countdown">${remaining}</span>s`;

    otpCountdownTimer = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(otpCountdownTimer);
        otpResendBtn.disabled = false;
        otpResendBtn.innerHTML = 'Resend code';
      } else {
        const cdSpan = $('otp-countdown');
        if (cdSpan) cdSpan.textContent = remaining;
      }
    }, 1000);
  }

  function start10MinuteTimer(expiresAtTimestamp) {
    clearInterval(otp10MinCountdownTimer);
    otp10MinCountdownTimer = setInterval(() => {
      const now = Date.now();
      const msLeft = expiresAtTimestamp - now;
      if (msLeft <= 0) {
        clearInterval(otp10MinCountdownTimer);
        onOtpExpired();
        return;
      }
      const totalSec = Math.floor(msLeft / 1000);
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      if (otpExpiryClock) otpExpiryClock.textContent = formatted;
    }, 1000);
  }

  function onOtpExpired() {
    currentGeneratedOtp = '';
    if (otpExpiryClock) otpExpiryClock.textContent = '00:00 (EXPIRED)';
    if (otpValidityBanner) otpValidityBanner.classList.add('expired');
    if (otpResendBtn) {
      clearInterval(otpCountdownTimer);
      otpResendBtn.disabled = false;
      otpResendBtn.innerHTML = 'Resend New OTP';
      otpResendBtn.classList.add('active-resend');
    }
    otpDigitBoxes.forEach(b => {
      b.value = '';
      b.disabled = true;
    });
    if (authVerifyOtpBtn) authVerifyOtpBtn.disabled = true;
  }

  function sendOtp(phone) {
    activePhoneForOtp = phone || '(630) 555-0199';
    currentGeneratedOtp = '';
    otpExpiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes validity

    switchAuthView('otp');
    if (authOtpPhoneDisplay) authOtpPhoneDisplay.textContent = activePhoneForOtp;

    clearOtpInputs();

    if (otpValidityBanner) otpValidityBanner.classList.remove('expired');
    if (otpExpiryClock) otpExpiryClock.textContent = '10:00';

    startOtpCountdown(30);
    start10MinuteTimer(otpExpiresAt);

    // Call REST endpoint on server
    fetch('/api/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: activePhoneForOtp })
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.success) {
          otpExpiresAt = data.expiresAt || (Date.now() + 10 * 60 * 1000);
          currentGeneratedOtp = data.otp || generateRandom6DigitOtp();
        }
        otpDigitBoxes.forEach(b => { b.disabled = false; });
        if (otpDigitBoxes[0]) otpDigitBoxes[0].focus();
      })
      .catch(() => {
        currentGeneratedOtp = generateRandom6DigitOtp();
        otpDigitBoxes.forEach(b => { b.disabled = false; });
        if (otpDigitBoxes[0]) otpDigitBoxes[0].focus();
      });
  }

  function getEnteredOtp() {
    let code = '';
    otpDigitBoxes.forEach(box => {
      code += box.value.trim();
    });
    return code;
  }

  function verifyOtpCode(codeToVerify) {
    if (Date.now() > otpExpiresAt) {
      onOtpExpired();
      return;
    }

    const code = codeToVerify || getEnteredOtp();
    if (code.length !== 6) {
      return;
    }

    if (authVerifyOtpBtn) {
      authVerifyOtpBtn.disabled = true;
      authVerifyOtpBtn.innerHTML = '<span>Validating OTP...</span>';
    }

    const resetVerifyBtn = () => {
      if (!authVerifyOtpBtn) return;
      authVerifyOtpBtn.disabled = false;
      authVerifyOtpBtn.innerHTML = '<span>Verify &amp; Continue</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    };
    const succeedOtp = () => {
      clearInterval(otp10MinCountdownTimer);
      const userData = pendingSignupUser || { name: 'Priya Sharma', phone: activePhoneForOtp, email: 'priya.sharma@example.com', provider: 'Mobile OTP' };
      pendingSignupUser = null;
      completeAuth(userData);
    };
    const flagInvalidOtp = () => otpDigitBoxes.forEach(b => {
      b.style.borderColor = '#E53E3E';
      setTimeout(() => { b.style.borderColor = ''; }, 1000);
    });

    fetch('/api/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: activePhoneForOtp, otp: code })
    })
      .then(r => r.json())
      .then(data => {
        resetVerifyBtn();
        if (data && data.success) succeedOtp();
        else if (data && data.expired) onOtpExpired();
        else flagInvalidOtp();
      })
      .catch(() => {
        resetVerifyBtn();
        if (code === currentGeneratedOtp) succeedOtp();
        else flagInvalidOtp();
      });
  }

  // Wire OTP Digit Inputs (Keyboard navigation & paste)
  otpDigitBoxes.forEach((box, index) => {
    box.addEventListener('input', (e) => {
      const val = box.value.replace(/[^0-9]/g, '');
      box.value = val ? val[0] : '';
      if (val) {
        box.classList.add('filled');
        if (index < otpDigitBoxes.length - 1) {
          otpDigitBoxes[index + 1].focus();
        }
      } else {
        box.classList.remove('filled');
      }

      const fullCode = getEnteredOtp();
      if (authVerifyOtpBtn) {
        authVerifyOtpBtn.disabled = fullCode.length !== 6;
      }

      if (fullCode.length === 6) {
        verifyOtpCode(fullCode);
      }
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && index > 0) {
        otpDigitBoxes[index - 1].focus();
      }
    });

    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasteData = (e.clipboardData || window.clipboardData).getData('text').replace(/[^0-9]/g, '');
      if (pasteData) {
        const digits = pasteData.slice(0, 6).split('');
        digits.forEach((d, i) => {
          if (otpDigitBoxes[i]) {
            otpDigitBoxes[i].value = d;
            otpDigitBoxes[i].classList.add('filled');
          }
        });
        const lastIndex = Math.min(digits.length - 1, 5);
        if (otpDigitBoxes[lastIndex]) otpDigitBoxes[lastIndex].focus();

        const fullCode = getEnteredOtp();
        if (authVerifyOtpBtn) authVerifyOtpBtn.disabled = fullCode.length !== 6;
        if (fullCode.length === 6) verifyOtpCode(fullCode);
      }
    });
  });

  // Google Sign In
  if (authGoogleBtn) {
    authGoogleBtn.addEventListener('click', () => {
      completeAuth({
        name: 'Priya Sharma',
        phone: '(630) 555-0199',
        email: 'priya.sharma@gmail.com',
        provider: 'Google'
      });
    });
  }

  // Apple Sign In
  if (authAppleBtn) {
    authAppleBtn.addEventListener('click', () => {
      completeAuth({
        name: 'Priya Sharma',
        phone: '(630) 555-0199',
        email: 'priya.sharma@icloud.com',
        provider: 'Apple'
      });
    });
  }

  // Mobile Phone Form Submit
  function getFullInternationalPhone() {
    let raw = (authPhoneInput && authPhoneInput.value.trim()) || '';
    if (!raw) {
      raw = (authCountrySelect && authCountrySelect.options[authCountrySelect.selectedIndex]?.getAttribute('data-placeholder')) || '555-0199';
    }
    if (raw.startsWith('+')) return raw;
    return `${currentCountryDial} ${raw}`;
  }

  if (authSendOtpBtn) {
    authSendOtpBtn.addEventListener('click', () => {
      sendOtp(getFullInternationalPhone());
    });
  }

  if (authPhoneForm) {
    authPhoneForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendOtp(getFullInternationalPhone());
    });
  }

  // Verify OTP button
  if (authVerifyOtpBtn) {
    authVerifyOtpBtn.addEventListener('click', () => {
      verifyOtpCode();
    });
  }

  // Resend OTP
  if (otpResendBtn) {
    otpResendBtn.addEventListener('click', () => {
      if (otpResendBtn.disabled) return;
      otpResendBtn.classList.remove('active-resend');
      sendOtp(activePhoneForOtp);
    });
  }

  // Edit Phone from OTP screen
  if (authOtpEditPhone) {
    authOtpEditPhone.addEventListener('click', () => {
      switchAuthView('main');
      if (authPhoneInput) authPhoneInput.focus();
    });
  }

  // Switch between Mobile, Email, Sign In and Sign Up views
  if (authShowEmailBtn) authShowEmailBtn.addEventListener('click', () => switchAuthView('email'));
  [authShowPhoneBtn, authTabSignin, authSignupShowSigninBtn].forEach((btn) => {
    if (btn) btn.addEventListener('click', () => switchAuthView('main'));
  });
  [authTabSignup, authShowSignupBtn].forEach((btn) => {
    if (btn) btn.addEventListener('click', () => {
      switchAuthView('signup');
      if (authSignupName) setTimeout(() => authSignupName.focus(), 150);
    });
  });

  // Sign Up Form Submit (Collecting: 1. Full name, 2. Email id, 3. Phone number)
  if (authSignupForm) {
    authSignupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = authSignupName ? authSignupName.value.trim() : '';
      const emailVal = authSignupEmail ? authSignupEmail.value.trim() : '';
      const rawPhoneVal = authSignupPhone ? authSignupPhone.value.trim() : '';

      if (!nameVal || nameVal.length < 2) {
        if (authSignupName) authSignupName.focus();
        return;
      }

      if (!emailVal || !emailVal.includes('@') || !emailVal.includes('.')) {
        if (authSignupEmail) authSignupEmail.focus();
        return;
      }

      const digitsOnly = rawPhoneVal.replace(/\D/g, '');
      if (!digitsOnly || digitsOnly.length < 7) {
        if (authSignupPhone) authSignupPhone.focus();
        return;
      }

      const fullPhoneNumber = rawPhoneVal.startsWith('+') ? rawPhoneVal : `${signupCountryDial} ${rawPhoneVal}`;
      activePhoneForOtp = fullPhoneNumber;

      pendingSignupUser = {
        name: nameVal,
        email: emailVal,
        phone: fullPhoneNumber,
        provider: 'Sign Up'
      };

      // Dispatch 6-digit OTP to user's phone to verify mobile number
      sendOtp(fullPhoneNumber);
      switchAuthView('otp');
    });
  }

  if (authModalBackBtn) {
    authModalBackBtn.addEventListener('click', () => switchAuthView(pendingSignupUser ? 'signup' : 'main'));
  }
  bindScrimDismiss(authModalScrim, authModalCloseBtn, closeAuthModal);

  // Email Form Submit
  if (authEmailForm) {
    authEmailForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = authEmailNameInput ? authEmailNameInput.value.trim() : 'Priya Sharma';
      const emailVal = authEmailAddressInput ? authEmailAddressInput.value.trim() : 'priya.sharma@example.com';
      if (!emailVal || !emailVal.includes('@')) {
        return;
      }
      completeAuth({
        name: nameVal || 'Priya Sharma',
        phone: '(630) 555-0199',
        email: emailVal,
        provider: 'Email'
      });
    });
  }

  // Profile Actions (Dashboard, Past Orders, Rewards, Account Options)
  function performLogout() {
    state.user = {
      isLoggedIn: false,
      name: '',
      phone: '',
      email: '',
      provider: '',
      avatar: ''
    };
    saveUserToStorage();
    updateHeaderAccountUI();
    closeAuthModal();
  }

  function reorderPastOrder(orderId) {
    const extras = loadProfileExtras();
    const order = (extras.orders || []).find(o => o.id === orderId);
    if (!order || !Array.isArray(order.items)) return;

    const isEcommerce = isEcommercePage();
    order.items.forEach(it => {
      const id = it.id;
      const qty = Math.max(1, Number(it.quantity) || 1);
      const rowEl = document.querySelector(`.menu-item-row[data-id="${id}"]`);
      const img = it.img || (rowEl && rowEl.getAttribute('data-img')) || '';
      const isVeg = typeof it.isVeg === 'boolean' ? it.isVeg : (rowEl ? rowEl.getAttribute('data-is-veg') === 'true' : true);
      const chosenSpice = isEcommerce ? '' : (it.spice || 'Medium');

      if (!state.cart[id]) {
        state.cart[id] = {
          dishId: id,
          id,
          name: it.name,
          price: Number(it.price) || 0,
          quantity: qty,
          img,
          isVeg,
          spices: chosenSpice ? { [chosenSpice]: qty } : {},
          spiceHistory: chosenSpice ? Array(qty).fill(chosenSpice) : [],
          extras: [],
          notes: ''
        };
      } else {
        const cur = state.cart[id];
        cur.quantity += qty;
        if (chosenSpice) {
          cur.spices = cur.spices || {};
          cur.spices[chosenSpice] = (cur.spices[chosenSpice] || 0) + qty;
          cur.spiceHistory = cur.spiceHistory || [];
          for (let i = 0; i < qty; i++) cur.spiceHistory.push(chosenSpice);
        }
      }
    });

    updateCartUI();
    updateCheckoutSummary();
    closeAuthModal();
  }

  [authProfileOrderBtn, profileRewardsShopBtn].forEach(btn => {
    if (btn) btn.addEventListener('click', () => closeAuthModal());
  });
  if (authSignoutBtn) authSignoutBtn.addEventListener('click', performLogout);

  [
    [profileOrdersMoreBtn, 'orders'],
    [profileActManage, 'manage'],
    [profileActPassword, 'password'],
    [profileActDelete, 'delete']
  ].forEach(([btn, subView]) => {
    if (btn) btn.addEventListener('click', () => switchProfileSubView(subView));
  });

  if (authViewProfile) {
    authViewProfile.addEventListener('click', (e) => {
      if (e.target.closest('[data-profile-back]')) {
        switchProfileSubView('dashboard');
        return;
      }
      const reorderBtn = e.target.closest('.profile-reorder-btn[data-reorder-id]');
      if (reorderBtn) {
        reorderPastOrder(reorderBtn.getAttribute('data-reorder-id'));
        return;
      }
      const certBtn = e.target.closest('.profile-cert-apply-btn[data-cert-code]');
      if (certBtn) {
        applyCoupon(certBtn.getAttribute('data-cert-code'), { closeModal: false });
        closeAuthModal();
      }
    });
  }

  if (profileManageForm) {
    profileManageForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = manageProfileName ? manageProfileName.value.trim() : '';
      const phone = manageProfilePhone ? manageProfilePhone.value.trim() : '';
      const email = manageProfileEmail ? manageProfileEmail.value.trim() : '';

      if (name.length < 2) {
        setProfileFeedback(manageProfileFeedback, 'Please enter a valid full name.', 'error');
        if (manageProfileName) manageProfileName.focus();
        return;
      }
      if (phone.replace(/\D/g, '').length < 7) {
        setProfileFeedback(manageProfileFeedback, 'Please enter a valid phone number.', 'error');
        if (manageProfilePhone) manageProfilePhone.focus();
        return;
      }
      if (!email.includes('@') || !email.includes('.')) {
        setProfileFeedback(manageProfileFeedback, 'Please enter a valid email address.', 'error');
        if (manageProfileEmail) manageProfileEmail.focus();
        return;
      }

      const initials = name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'PS';
      state.user = {
        ...state.user,
        isLoggedIn: true,
        name,
        phone,
        email,
        avatar: initials
      };
      saveUserToStorage();
      updateHeaderAccountUI();
      prefillCheckoutUserDetails();
      renderProfileView();
      setProfileFeedback(manageProfileFeedback, 'Profile details updated successfully.', 'success');
    });
  }

  if (profilePasswordForm) {
    profilePasswordForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const curPwd = pwdCurrentInput ? pwdCurrentInput.value : '';
      const newPwd = pwdNewInput ? pwdNewInput.value : '';
      const confirmPwd = pwdConfirmInput ? pwdConfirmInput.value : '';

      if (!curPwd) {
        setProfileFeedback(managePasswordFeedback, 'Please enter your current password.', 'error');
        return;
      }
      if (newPwd.length < 6) {
        setProfileFeedback(managePasswordFeedback, 'New password must be at least 6 characters.', 'error');
        if (pwdNewInput) pwdNewInput.focus();
        return;
      }
      if (newPwd !== confirmPwd) {
        setProfileFeedback(managePasswordFeedback, 'New password and confirmation do not match.', 'error');
        if (pwdConfirmInput) pwdConfirmInput.focus();
        return;
      }

      profilePasswordForm.reset();
      setProfileFeedback(managePasswordFeedback, 'Password updated successfully.', 'success');
    });
  }

  if (profileDeleteForm) {
    profileDeleteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!deleteAccountConfirmCheck || !deleteAccountConfirmCheck.checked) {
        setProfileFeedback(manageDeleteFeedback, 'Please confirm the deletion request checkbox.', 'error');
        return;
      }
      const reason = deleteAccountReason ? deleteAccountReason.value : '';
      try {
        localStorage.removeItem(PROFILE_DATA_KEY);
        localStorage.setItem('pringle_delete_request_submitted', JSON.stringify({
          at: new Date().toISOString(),
          reason: reason || 'unspecified'
        }));
      } catch (err) { }
      setProfileFeedback(manageDeleteFeedback, 'Account deletion request submitted. Logging out...', 'success');
      clearTimeout(deleteAccountTimer);
      deleteAccountTimer = setTimeout(() => performLogout(), 700);
    });
  }

  // Profile / Account Button in Header
  const accountBtn = document.querySelector('.account-btn');
  if (accountBtn) {
    accountBtn.addEventListener('click', () => {
      if (state.user && state.user.isLoggedIn) {
        openAuthModal({ view: 'profile' });
      } else {
        openAuthModal({ view: 'main' });
      }
    });
  }

  // =========================================================================
  // Keyboard Escape Handler
  // =========================================================================
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (imageLightboxScrim && imageLightboxScrim.classList.contains('active')) {
        closeImageLightbox();
        return;
      }
      if (state.searchQuery.length > 0) {
        clearSearch();
        return;
      }
      closeItemDetailModal();
      closeOrderMethodModal();
      closeSchedulePickupModal();
      closeAddressEditModal();
      closeOffersModal();
      closeAuthModal();
      if (checkoutView.classList.contains('active')) {
        closeCheckoutView();
      }
    }
  });

  // Initial UI Sync
  setFulfillment(state.fulfillment);
  updateCartUI();
  updateCheckoutSummary();
  updateHeaderAccountUI();
  if (state.user && state.user.isLoggedIn) {
    prefillCheckoutUserDetails();
  }
  syncRoute();
  initCatalogFilters();

  // Dismiss initial page preloader after layout mounts
  setTimeout(() => {
    hidePreloader();
  }, 400);
});
