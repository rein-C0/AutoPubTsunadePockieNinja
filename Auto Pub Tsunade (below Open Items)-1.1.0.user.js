// ==UserScript==
// @name         Auto Pub Tsunade (Final)
// @namespace    tm-autobuy
// @version      1.8.0
// @description  Auto Buy + Auto Roll + Auto Accept + Min Coupons + Auto Open Pub + Auto Quick (optimized, compact UI)
// @match        https://s01.pockieninja.online/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  // ---------- Config ----------
  const LOOP_MS = 350;
  const UI_COUPON_MS = 1200;
  const RESCAN_MS = 2500;
  const OPEN_PUB_COOLDOWN = 1500;

  const LS_MIN = 'tm_min_coupons';
  let MIN = +localStorage.getItem(LS_MIN) || 20;

  // ---------- State ----------
  let buyOn = false, rollOn = false;
  let loopT = null, uiT = null;

  let buyBtn = null, startBtn = null, acceptBtn = null;

  // coupons: lock pre once found
  let couponPre = null;
  let lastCouponScan = 0;

  // pub open
  let lastOpenTry = 0;
  let pubIconBtn = null;
  let lastPubIconScan = 0;

  // quick checkbox cache
  let quickCb = null;

  // ---------- Helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);

  const visible = (el) => {
    if (!el) return false;
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  };

  const click = (el) => {
    if (!el) return;
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  };

  const btnByText = (txt, root = document) => {
    const t = txt.toLowerCase();
    const ps = root.querySelectorAll('button.image_button p.text-shadow');
    for (const p of ps) {
      if ((p.textContent || '').trim().toLowerCase() === t) return p.closest('button');
    }
    return null;
  };

  const findAccept = () => {
    const btns = document.querySelectorAll('button.theme__button--original, button[class*="theme__button--original"]');
    for (const b of btns) {
      if (((b.textContent || '').trim().toLowerCase()) === 'accept') return b;
    }
    return null;
  };

  // Start button closest to screen center (Pub window usually centered)
  const findStartCenter = () => {
    const ps = document.querySelectorAll('button.image_button p.text-shadow');
    const cx = innerWidth / 2, cy = innerHeight / 2;
    let best = null, bestD = 1e18;

    for (const p of ps) {
      if ((p.textContent || '').trim().toLowerCase() !== 'start') continue;
      const b = p.closest('button');
      if (!b) continue;
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const d = Math.hypot((r.left + r.width / 2) - cx, (r.top + r.height / 2) - cy);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  };

  // ---------- Pub Open (accurate) ----------
  const isPubOpen = () => {
    const names = document.querySelectorAll('b.panel__name');
    for (const n of names) {
      if ((n.textContent || '').trim() === "Tsunade's Pub") return true;
    }
    return false;
  };

  const findPubIconBtn = () => {
    const now = Date.now();
    if (pubIconBtn && document.contains(pubIconBtn)) return pubIconBtn;
    if (now - lastPubIconScan < 3000) return pubIconBtn;
    lastPubIconScan = now;

    // Ikon pub tsunade: small-map/13.png
    const img = document.querySelector(
      'button.image_button img[src*="/features/small-map/13.png"], button.image_button img[src*="small-map/13.png"]'
    );
    pubIconBtn = img ? (img.closest('button') || img) : null;
    return pubIconBtn;
  };

  const ensurePubOpen = () => {
    if (isPubOpen()) return true;

    const now = Date.now();
    if (now - lastOpenTry < OPEN_PUB_COOLDOWN) return false;
    lastOpenTry = now;

    const icon = findPubIconBtn();
    if (icon) click(icon);
    return false;
  };

  // ---------- Quick checkbox (auto check when Roll starts) ----------
  const getQuickCheckbox = () => {
    // cached & still in DOM
    if (quickCb && document.contains(quickCb)) return quickCb;

    // Best guess: only one checkbox visible in Pub area (the "Quick" one)
    // Limit to checkboxes near center-left (Pub window area)
    const cbs = Array.from(document.querySelectorAll('input[type="checkbox"]'));
    if (!cbs.length) return null;

    const cx = innerWidth / 2, cy = innerHeight / 2;
    let best = null, bestD = 1e18;

    for (const cb of cbs) {
      const r = cb.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.top < 120) continue; // avoid topbar junk
      const d = Math.hypot((r.left + r.width / 2) - cx, (r.top + r.height / 2) - cy);
      if (d < bestD) { bestD = d; best = cb; }
    }

    quickCb = best;
    return quickCb;
  };

  const ensureQuickChecked = () => {
    const cb = getQuickCheckbox();
    if (!cb) return false;
    if (!cb.checked) {
      // native click is safest for checkbox state + events
      cb.click();
      return true;
    }
    return true;
  };

  // ---------- Coupons (stable + lightweight) ----------
  const fallbackCouponPreHeuristic = () => {
    const pres = Array.from(document.querySelectorAll('pre'));
    const candidates = [];
    for (const pre of pres) {
      const r = pre.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.top > 140) continue;
      const raw = (pre.textContent || '').trim();
      const digits = raw.replace(/[^0-9]/g, '');
      if (!digits) continue;
      const val = parseInt(digits, 10);
      if (!Number.isFinite(val)) continue;
      candidates.push({ pre, left: r.left });
    }
    candidates.sort((a, b) => b.left - a.left);
    return candidates[0]?.pre || null;
  };

  const rescanCoupons = () => {
    if (couponPre && document.contains(couponPre)) return;

    let img = null;
    for (const im of document.querySelectorAll('img')) {
      const s1 = im.getAttribute('src') || '';
      const s2 = im.currentSrc || '';
      if (s1.includes('coupons.png') || s2.includes('coupons.png')) { img = im; break; }
    }

    if (img) {
      let el = img.nextElementSibling;
      for (let i = 0; el && i < 14; i++, el = el.nextElementSibling) {
        const pre = el.querySelector?.('pre') || (el.tagName === 'PRE' ? el : null);
        if (pre && /\d/.test(pre.textContent || '')) { couponPre = pre; return; }
      }
      const p1 = img.parentElement;
      const p2 = p1?.parentElement;
      couponPre = p1?.querySelector('pre') || p2?.querySelector('pre') || null;
      if (couponPre) return;
    }

    couponPre = fallbackCouponPreHeuristic();
  };

  const getCoupons = () => {
    if (couponPre && document.contains(couponPre)) {
      const raw = (couponPre.textContent || '').trim();
      const n = parseInt(raw.replace(/[^0-9]/g, ''), 10);
      return Number.isFinite(n) ? n : null;
    }

    const now = Date.now();
    if (now - lastCouponScan > RESCAN_MS) {
      lastCouponScan = now;
      rescanCoupons();
    }

    if (!couponPre) return null;
    const raw = (couponPre.textContent || '').trim();
    const n = parseInt(raw.replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(n) ? n : null;
  };

  // ---------- UI (compact + red stop buttons) ----------
  const makeUI = () => {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div style="position:fixed;top:410px;left:2px;background:rgba(0,0,0,.82);padding:8px 9px;z-index:9999;border-radius:7px;font-family:sans-serif;min-width:132px;color:#fff">
        <div style="font-weight:700;font-size:12px;line-height:1.05;margin:0 0 6px">Auto<br>Pub Tsunade</div>

        <div style="font-size:11px;line-height:1.35;margin-bottom:7px">
          <div>Buy: <b id="apBuyS" style="color:#ff6b6b">OFF</b></div>
          <div>Roll: <b id="apRollS" style="color:#ff6b6b">OFF</b></div>
          <div>Coupons: <b id="apCpn">-</b></div>

          <div style="margin-top:6px">
            <div style="opacity:.9;margin-bottom:3px">Min Coupons</div>
            <input id="apMin" type="number" min="0"
                   style="width:100%;box-sizing:border-box;padding:5px 6px;border-radius:6px;border:1px solid #444;background:#111;color:#fff;font-size:11px" />
            <div id="apHint" style="margin-top:3px;font-size:10px;opacity:.75"></div>
          </div>
        </div>

        <button id="apBuy" class="apBtn">Start Buy</button>
        <button id="apRoll" class="apBtn" style="margin-top:6px">Start Roll</button>
      </div>

      <style>
        .apBtn{width:100%;padding:5px 8px;border:0;border-radius:5px;background:#007bff;color:#fff;font-size:12px;cursor:pointer}
        .apBtn:hover{filter:brightness(1.08)}
        .apStop{background:#dc3545 !important}
      </style>
    `;
    document.body.appendChild(wrap);

    const elMin = $('#apMin');
    const elHint = $('#apHint');
    elMin.value = String(MIN);
    elHint.textContent = `Stop jika coupons < ${MIN}`;

    elMin.addEventListener('input', () => {
      MIN = +elMin.value || 0;
      localStorage.setItem(LS_MIN, String(MIN));
      elHint.textContent = `Stop jika coupons < ${MIN}`;
    });

    // Buy toggle: make stop red
    $('#apBuy').addEventListener('click', () => {
      buyOn = !buyOn;

      const b = $('#apBuy');
      b.textContent = buyOn ? 'Stop Buy' : 'Start Buy';
      b.classList.toggle('apStop', buyOn);

      const st = $('#apBuyS');
      st.textContent = buyOn ? 'ON' : 'OFF';
      st.style.color = buyOn ? '#00ff7f' : '#ff6b6b';
    });

    // Roll toggle: auto check Quick when turning ON; make stop red
    $('#apRoll').addEventListener('click', () => {
      rollOn = !rollOn;

      const b = $('#apRoll');
      b.textContent = rollOn ? 'Stop Roll' : 'Start Roll';
      b.classList.toggle('apStop', rollOn);

      const st = $('#apRollS');
      st.textContent = rollOn ? 'ON' : 'OFF';
      st.style.color = rollOn ? '#00ff7f' : '#ff6b6b';

      // When starting roll: open pub if needed, then ensure Quick checked
      if (rollOn) {
        // try immediately (if pub already open)
        if (ensurePubOpen()) ensureQuickChecked();
      }
    });
  };

  // ---------- Main loops ----------
  const startLoops = () => {
    if (!loopT) {
      loopT = setInterval(() => {
        if (!buyOn && !rollOn) return;

        // 0) auto open pub first
        if (!ensurePubOpen()) return;

        // If rolling, ensure quick checked (lightweight: only touches cached checkbox)
        if (rollOn) ensureQuickChecked();

        // 1) accept popup first
        if (!acceptBtn || !document.contains(acceptBtn)) acceptBtn = findAccept();
        if (acceptBtn && visible(acceptBtn)) { click(acceptBtn); return; }

        // 2) stop buy if coupons below MIN
        if (buyOn) {
          const c = getCoupons();
          if (c !== null && c < MIN) {
            buyOn = false;
            const b = $('#apBuy');
            if (b) { b.textContent = 'Start Buy'; b.classList.remove('apStop'); }
            const st = $('#apBuyS');
            if (st) { st.textContent = 'OFF'; st.style.color = '#ff6b6b'; }
            return;
          }
        }

        // 3) roll
        if (rollOn) {
          if (!startBtn || !document.contains(startBtn)) startBtn = findStartCenter();
          if (startBtn && visible(startBtn)) { click(startBtn); return; }
        }

        // 4) buy
        if (buyOn) {
          if (!buyBtn || !document.contains(buyBtn)) buyBtn = btnByText('buy');
          if (buyBtn && visible(buyBtn)) click(buyBtn);
        }
      }, LOOP_MS);
    }

    if (!uiT) {
      uiT = setInterval(() => {
        if (!buyOn && !rollOn) return;
        const c = getCoupons();
        const el = $('#apCpn');
        if (el) el.textContent = (c === null) ? '-' : c.toLocaleString('en-US');
      }, UI_COUPON_MS);
    }
  };

  // ---------- Init ----------
  makeUI();
  startLoops();
})();
