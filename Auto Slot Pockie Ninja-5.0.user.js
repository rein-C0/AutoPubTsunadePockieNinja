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
  //Max Bet
    function startAutoMaxBet() {
        if (autoSlotMaxt) return;

        autoSlotMax = true;
    }

    function stopAutoMaxBet() {
        autoSlotMax = false;
    }
  //Try Luck
    function startAutoTryLuck() {
        if (autoSlotMaxt) return;

        autoSlotTL = true;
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
