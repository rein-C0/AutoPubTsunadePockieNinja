// ==UserScript==
// @name         Auto Slot Pockie Ninja
// @namespace    http://tampermonkey.net/
// @description  Auto Max Bet
// @author       Salty
// @version      5.0
// @match        https://s01.pockieninja.online
// @grant        none
// ==/UserScript==

/*
   Support me with a donation:
   https://paypal.me/murbawisesa
   https://saweria.co/boyaghnia
*/

(function () {
  "use strict";
    let autoSlotMax = false;
    let autoSlotTL = false;
    let treasureMode = null;

    function findButtonByText(text) {
        return [...document.querySelectorAll("button")]
            .find(b => (b.textContent || "").trim().toLowerCase().includes(text));
    }


    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    async function clickAcceptOkIfAny(timeout = 6000) {
        const start = Date.now();

        while (Date.now() - start < timeout) {
            const accept = findButtonByText("accept");
            if (accept && !accept.disabled && !accept.className.includes("--disabled")) {
                accept.click();
                await sleep(200);
            }

            const ok = findButtonByText("ok");
            if (ok && !ok.disabled && !ok.className.includes("--disabled")) {
                ok.click();
                return true;
            }

            // kalau tidak ada accept & ok, stop (berarti notifikasi belum muncul / sudah hilang)
            if (!accept && !ok) return false;

            await sleep(150);
        }
        return false;
    }
    async function waitAndClickClaimDouble(timeout = 8000) {
        const start = Date.now();

        while (Date.now() - start < timeout) {
            const claim = findButtonByText("claim");
            if (claim && !claim.disabled && !claim.className.includes("--disabled")) {
                claim.click();
                console.log("Claim diklik (double chance)");

                // setelah claim -> muncul accept -> lalu ok
                await sleep(250);
                await clickAcceptOkIfAny(8000);
                return true;
            }

            await sleep(150);
        }
        console.log("Timeout: Claim tidak muncul");
        return false;
    }
    function handleAcceptIfAny() {
        const acceptBtn = findButtonByText("accept");

        if (acceptBtn &&
            !acceptBtn.disabled &&
            !acceptBtn.className.includes("--disabled")) {

            acceptBtn.click();
            console.log("Accept diklik");
            return true;
        }

        return false;
    }
    function treasureScreenStep() {
        if (!treasureMode) return false;

        // 🔴 PRIORITAS: kalau ada Accept -> klik dulu
        if (handleAcceptIfAny()) return true;

        const chestImgs = [...document.querySelectorAll('img[src*="/UIResource/Boutique/box_close.png"]')];
        const okBtn = findButtonByText("ok");

        if (!chestImgs.length && !okBtn) return false;

        // OK enable
        if (okBtn && !okBtn.disabled && !okBtn.className.includes("--disabled")) {
            okBtn.click();

            if (treasureMode === "double") {
                waitAndClickClaimDouble();
            }

            treasureMode = null;
            return true;
        }

        const chestBtns = chestImgs
        .map(img => img.closest("button"))
        .filter(Boolean)
        .filter(btn => !btn.disabled && !btn.className.includes("--disabled"))
        .map(btn => ({ btn, r: btn.getBoundingClientRect() }))
        .sort((a, b) => (a.r.top - b.r.top) || (a.r.left - b.r.left))
        .map(x => x.btn);

        const n = (treasureMode === "claim") ? 3 : 1;
        chestBtns.slice(0, n).forEach(b => b.click());

        return true;
    }

    function hardClick(el) {
        if (!el) return false;
        el.scrollIntoView?.({ block: "center", inline: "center" });
        const opts = { bubbles: true, cancelable: true, view: window };
        el.dispatchEvent(new MouseEvent("pointerdown", opts));
        el.dispatchEvent(new MouseEvent("mousedown", opts));
        el.dispatchEvent(new MouseEvent("mouseup", opts));
        el.dispatchEvent(new MouseEvent("click", opts));
        return true;
    }

    function findAcceptElement() {
        const candidates = [
            ...document.querySelectorAll("button, div, span, a")
        ].filter(el => {
            const t = (el.textContent || "").trim().toLowerCase();
            if (t !== "accept") return false;
            const r = el.getBoundingClientRect();
            const visible = r.width > 0 && r.height > 0;
            const style = getComputedStyle(el);
            return visible && style.visibility !== "hidden" && style.display !== "none";
        });

        // pilih yang paling “atas” (biasanya dialog)
        return candidates.sort((a,b) => {
            const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
            return (ra.top - rb.top) || (ra.left - rb.left);
        })[0] || null;
    }

    function handleMaxBetOrClaim() {

        // Cari tombol Max Bet
        const maxBtn = [...document.querySelectorAll("button.image_button")]
        .find(b =>
              [...b.querySelectorAll("div")]
              .some(d => (d.textContent || "").trim().toLowerCase().includes("max bet"))
             );

        if (!maxBtn) return;

        // Kalau disabled → klik Claim Bonus
        if (maxBtn.className.includes("--disabled")) {
            const claimBtn1 = findButtonByText("claim bonus");
            const claimBtn2 = findButtonByText("double chance");
            if (claimBtn1) {
                treasureMode = "claim";
                claimBtn1.click();
                console.log("Max Bet disabled → Claim Bonus diklik");
            }
            if (claimBtn2) {
                treasureMode = "double";
                claimBtn2.click();
                console.log("Max Bet disabled → Double Chance diklik");
            }
        } else {
            maxBtn.click();
            console.log("Max Bet aktif → Max Bet diklik");
        }
    }

    async function maxBetLoop() {
        while (autoSlotMax) {
            if (treasureScreenStep()) { // kalau popup ada, urus dulu
                await sleep(250);
                continue;
            }
            handleMaxBetOrClaim();
            await new Promise(r => setTimeout(r, 300));
        }
    }

    function handleMaxTLOrClaim() {

        // Cari tombol Max Bet
        const maxBtn = [...document.querySelectorAll("button.image_button")]
        .find(b =>
              [...b.querySelectorAll("div")]
              .some(d => (d.textContent || "").trim().toLowerCase().includes("try your luck"))
             );

        if (!maxBtn) return;

        // Kalau disabled → klik Claim Bonus
        if (maxBtn.className.includes("--disabled")) {
            const claimBtn1 = findButtonByText("claim bonus");
            const claimBtn2 = findButtonByText("double chance");
            if (claimBtn1) {
                treasureMode = "claim";
                claimBtn1.click();
                console.log("Max Bet disabled → Claim Bonus diklik");
            }
            if (claimBtn2) {
                treasureMode = "double";
                claimBtn2.click();
                console.log("Max Bet disabled → Double Chance diklik");
            }
        } else {
            maxBtn.click();
            console.log("Max Bet aktif → Max Bet diklik");
        }
    }

    async function maxTLLoop() {
        while (autoSlotTL) {
            if (treasureScreenStep()) { // kalau popup ada, urus dulu
                await sleep(250);
                continue;
            }
            handleMaxTLOrClaim();
            await new Promise(r => setTimeout(r, 300));
        }
    }

    //Max Bet
    function startAutoMaxBet() {
        if (autoSlotMax) return;

        autoSlotMax = true;
        maxBetLoop();
    }

    function stopAutoMaxBet() {
        autoSlotMax = false;
    }
  //Try Luck
    function startAutoTryLuck() {
        if (autoSlotTL) return;

        autoSlotTL = true;
        maxTLLoop();
    }

    function stopAutoTryLuck() {
        autoSlotTL = false;
    }
  // === UI AUTO BATTLE ===
  function createUIButton() {
    let uiDiv = document.createElement("div");
    uiDiv.innerHTML = `
        <div id="autoSlotBetUI" style="position: fixed; top: 200px; right: 2px; background: rgba(0, 0, 0, 0.8); padding: 12px; z-index: 9999; border-radius: 8px; font-family: sans-serif; min-width: 100px;">
            <h4 style="color: #ffffff; text-align: center; margin-top: 0; margin-bottom: 10px;">Auto Slot Bet</h4>

            <div style="margin-bottom: 10px;">
                <button id="toggleMB" class="auto-btn">Start Max Bet</button>
            </div>
            <div style="margin-bottom: 10px;">
                <button id="toggleTL" class="auto-btn">Start Luck</button>
            </div>

        </div>
        <style>
            .auto-btn {
                width: 100%;
                padding: 6px 10px;
                border: none;
                border-radius: 5px;
                background-color: #007bff;
                color: white;
                font-size: 13px;
                cursor: pointer;
                transition: 0.2s ease-in-out;
            }
            .auto-btn:hover {
                background-color: #339cff;
            }
            .auto-btn.active {
                background-color: #dc3545;
            }
        </style>
    `;
    document.body.appendChild(uiDiv);

    function setupToggle(buttonId, startFn, stopFn, label) {
      let isRunning = false;
      const button = document.getElementById(buttonId);
      button.addEventListener("click", () => {
        isRunning = !isRunning;
        button.textContent = isRunning ? `Stop ${label}` : `Start ${label}`;
        button.classList.toggle("active", isRunning);
        isRunning ? startFn() : stopFn();
      });
    }

    //Add the SD toggle
    setupToggle("toggleMB", startAutoMaxBet, stopAutoMaxBet, "Max Bet");
    setupToggle("toggleTL", startAutoTryLuck, stopAutoTryLuck, "Luck");
  }

  createUIButton();
    // Auto Slot Bet: selalu di bawah Auto Battle, dan gak boleh keluar layar
(function dockAutoSlotBetBelowAutoBattle() {
  const MARGIN = 10;       // jarak antar panel
  const RIGHT = "2px";

  function findAutoSlotBetPanel() {
    // cari elemen fixed di kanan yang mengandung text "Auto Slot Bet"
    const candidates = [...document.querySelectorAll("div")]
      .filter((d) => (d.textContent || "").includes("Auto Slot Bet"))
      .filter((d) => {
        const s = getComputedStyle(d);
        return s.position === "fixed" && s.right !== "auto";
      })
      // jangan sampai keambil panel Auto Battle kita sendiri
      .filter((d) => d.id !== "autoBattleUI");

    if (!candidates.length) return null;

    // ambil kandidat paling “panel” (umumnya ukurannya lebih besar)
    return candidates.sort((a, b) => a.clientHeight - b.clientHeight).pop();
  }

  function dock() {
    const battle = document.getElementById("autoBattleUI");
    const slot = findAutoSlotBetPanel();
    if (!battle || !slot) return;

    const battleRect = battle.getBoundingClientRect();

    // target top = tepat di bawah Auto Battle
    let topPx = Math.round(battleRect.bottom + MARGIN);

    // clamp supaya tidak keluar layar
    const slotHeight = slot.getBoundingClientRect().height || slot.offsetHeight || 200;
    const maxTop = Math.max(MARGIN, window.innerHeight - slotHeight - MARGIN);
    topPx = Math.min(topPx, maxTop);

    // apply
    slot.style.position = "fixed";
    slot.style.right = RIGHT;
    slot.style.top = `${topPx}px`;

    // biar tidak “ketiban” / hilang di belakang elemen lain
    slot.style.zIndex = "10000";

    // optional: kalau panel kepanjangan, bisa scroll
    slot.style.maxHeight = `${Math.max(120, window.innerHeight - topPx - MARGIN)}px`;
    slot.style.overflowY = "auto";
  }

  dock();
  window.addEventListener("resize", dock);

  // kalau panel Auto Slot Bet muncul belakangan / UI berubah, auto-dock lagi
  const obs = new MutationObserver(() => dock());
  obs.observe(document.body, { childList: true, subtree: true });

  setTimeout(dock, 500);
  setTimeout(dock, 1500);
})();
})();