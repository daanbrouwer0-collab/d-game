/* Bot Arena — mobile-first 3-tab Studio UI (Arena + Visual Robot Builder + ALS->DAN Programma) */
import {
  CHASSIS,
  WEAPONS,
  MODULES,
  MAX_UPGRADE_POINTS,
  normalizeUpgrades,
  computeBotStats,
} from "./parts.js";
import { ARENAS } from "./arenas.js";
import { PROGRAM_PRESETS, CONDITIONS, ACTIONS } from "./program.js";
import { createBattle, stepBattle } from "./sim.js";
import {
  loadRoster,
  saveRoster,
  upsertBot,
  duplicateBot,
  deleteBot,
  resetRoster,
} from "./roster.js";
import { createArenaRenderer, createBotPreviewRenderer, preloadAllAssets } from "./renderer.js";
import {
  isMuted,
  toggleMute,
  haptic,
  playTap,
  playDrop,
  playMatch,
  playWin,
  playError,
} from "../js/core/sfx.js";

const CONDITION_LABELS = {
  always: "Altijd",
  enemy_close: "Vijand dichtbij",
  enemy_far: "Vijand ver weg",
  enemy_in_range: "Vijand binnen bereik",
  self_low_hp: "Eigen HP laag (<35%)",
  enemy_low_hp: "Vijand HP laag (<35%)",
  module_ready: "Module klaar",
  in_hazard: "In gevarenzone",
};

const ACTION_LABELS = {
  attack: "Val aan",
  rush: "Bestorm vijand",
  kite: "Houd afstand (kite)",
  strafe: "Cirkel (strafe)",
  take_cover: "Zoek dekking",
  use_module: "Activeer module",
  evade_hazard: "Ontwijk gevaar",
};

const WEAPON_ICONS = {
  plasma: "⚡",
  railgun: "🎯",
  sawblade: "🪚",
  rocket: "🚀",
};

const MODULE_ICONS = {
  shield: "🛡️",
  turbo: "💨",
  repair: "💚",
  emp: "🌀",
};

const formatCondition = (c) => CONDITION_LABELS[c] || c;
const formatAction = (a) => ACTION_LABELS[a] || a;

function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "className") e.className = v;
    else if (k === "hidden") e.hidden = Boolean(v);
    else if (k === "disabled") e.disabled = Boolean(v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if (v !== null && v !== undefined) e.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (typeof c === "string") e.appendChild(document.createTextNode(c));
    else if (c) e.appendChild(c);
  }
  return e;
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function BotArenaUI({ root }) {
  preloadAllAssets();

  let roster = loadRoster();
  let activeTab = "arena";
  let botAId = roster[0]?.id || null;
  let botBId = roster[1]?.id || roster[0]?.id || null;
  let arenaId = ARENAS[0].id;
  let sim = null;
  let battleRunning = false;
  let battlePaused = false;
  let speedMul = 1;
  let rafId = null;
  let idleRafId = null;
  let previewRenderer = null;
  let arenaRenderer = null;
  let lastTime = 0;
  let battleStartTime = 0;
  let finaleRemaining = 0;
  let garageEditId = roster[0]?.id || null;
  let progBotId = roster[0]?.id || null;
  let rulesOpen = false;
  let toastTimer = null;

  const app = el("div", { className: "ba-app" });
  root.appendChild(app);

  /* ── Header ──────────────────────────────────────────────────── */
  const rulesBtn = el(
    "button",
    { type: "button", className: "ba-icon-btn", "aria-label": "Spelregels" },
    ["?"]
  );
  const muteBtn = el("button", {
    type: "button",
    className: "ba-icon-btn",
    "aria-label": "Geluid aan/uit",
  });
  function refreshMuteBtn() {
    muteBtn.textContent = isMuted() ? "🔇" : "🔊";
  }
  refreshMuteBtn();
  muteBtn.addEventListener("click", () => {
    toggleMute();
    refreshMuteBtn();
    playTap();
    haptic(10);
  });

  app.appendChild(
    el("header", { className: "ba-header" }, [
      el("h1", { className: "ba-title" }, ["Bot Arena"]),
      el("div", { className: "ba-header-btns" }, [rulesBtn, muteBtn]),
    ])
  );

  const toastEl = el("div", { className: "ba-toast", role: "status", hidden: true });
  app.appendChild(toastEl);

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 1800);
  }

  /* ── Rules panel ─────────────────────────────────────────────── */
  const rulesPanel = el("div", { className: "ba-rules", hidden: true });
  rulesPanel.innerHTML = `
    <h3>⚔️ Hoe werkt Bot Arena?</h3>
    <p>Bouw je eigen vechtrobot in de <strong>Garage</strong> (chassis, wapen, module + 5 upgrade-punten), programmeer de <strong>ALS → DAN</strong>-tactiek in <strong>Programma</strong>, kies een <strong>Arena</strong> en kijk live naar het gevecht!</p>`;
  app.appendChild(rulesPanel);

  rulesBtn.addEventListener("click", () => {
    rulesOpen = !rulesOpen;
    rulesPanel.hidden = !rulesOpen;
    playTap();
    haptic(8);
  });

  /* ── Tabs ────────────────────────────────────────────────────── */
  const tabBar = el("nav", { className: "ba-tabs", role: "tablist" });
  const tabDefs = [
    { id: "arena", label: "⚔️ Arena" },
    { id: "garage", label: "🔧 Garage" },
    { id: "programma", label: "🧠 Programma" },
  ];
  const tabBtns = {};
  for (const t of tabDefs) {
    const btn = el(
      "button",
      {
        type: "button",
        role: "tab",
        "aria-selected": String(t.id === activeTab),
        className: `ba-tab${t.id === activeTab ? " active" : ""}`,
        "data-tab": t.id,
      },
      [t.label]
    );
    btn.addEventListener("click", () => switchTab(t.id));
    tabBar.appendChild(btn);
    tabBtns[t.id] = btn;
  }
  app.appendChild(tabBar);

  const panels = el("div", { className: "ba-panels" });
  app.appendChild(panels);

  function stopAnimations() {
    battleRunning = false;
    finaleRemaining = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (idleRafId) {
      cancelAnimationFrame(idleRafId);
      idleRafId = null;
    }
    if (previewRenderer) {
      previewRenderer.destroy();
      previewRenderer = null;
    }
    if (arenaRenderer) {
      arenaRenderer.destroy?.();
      arenaRenderer = null;
    }
  }

  function switchTab(id) {
    stopAnimations();
    activeTab = id;
    for (const [tid, btn] of Object.entries(tabBtns)) {
      btn.classList.toggle("active", tid === id);
      btn.setAttribute("aria-selected", String(tid === id));
    }
    renderActiveTab();
    window.scrollTo?.({ top: 0, behavior: "smooth" });
    playTap();
    haptic(8);
  }

  function ensureValidSelections() {
    if (!roster.some((b) => b.id === botAId)) botAId = roster[0]?.id || null;
    if (!roster.some((b) => b.id === botBId)) botBId = roster[1]?.id || roster[0]?.id || null;
    if (!roster.some((b) => b.id === garageEditId)) garageEditId = roster[0]?.id || null;
    if (!roster.some((b) => b.id === progBotId)) progBotId = roster[0]?.id || null;
  }

  /* ── ARENA TAB ───────────────────────────────────────────────── */
  const arenaPanel = el("div", { className: "ba-panel ba-arena-panel" });

  function buildArenaPanel() {
    stopAnimations();
    ensureValidSelections();
    clear(arenaPanel);

    /* Compact Bot A vs Bot B picker */
    const vsRow = el("div", { className: "ba-vs-row" });

    function makePickerCard(slot) {
      const currentId = slot === "A" ? botAId : botBId;
      const bot = roster.find((b) => b.id === currentId) || roster[0];
      const chassis = CHASSIS.find((c) => c.id === bot?.chassis) || CHASSIS[0];
      const weapon = WEAPONS.find((w) => w.id === bot?.weapon) || WEAPONS[0];
      const mod = MODULES.find((m) => m.id === bot?.module) || MODULES[0];

      const sel = el("select", {
        className: "ba-pick-select",
        "aria-label": `Kies Bot ${slot}`,
      });
      for (const b of roster) {
        const opt = el("option", { value: b.id }, [b.name]);
        if (b.id === bot?.id) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener("change", () => {
        if (slot === "A") botAId = sel.value;
        else botBId = sel.value;
        playTap();
        haptic(8);
        buildArenaPanel();
        arenaPanel._onMount?.();
      });

      return el("div", { className: `ba-bot-pick slot-${slot.toLowerCase()}` }, [
        el("img", {
          className: "ba-thumb",
          src: chassis.sprite,
          alt: bot?.name || `Bot ${slot}`,
          width: "38",
          height: "38",
        }),
        el("div", { className: "ba-pick-body" }, [
          sel,
          el("span", { className: "ba-pick-meta" }, [
            `${WEAPON_ICONS[weapon.id] || ""} ${weapon.name} · ${MODULE_ICONS[mod.id] || ""}`,
          ]),
        ]),
      ]);
    }

    vsRow.appendChild(makePickerCard("A"));
    vsRow.appendChild(el("div", { className: "ba-vs-label" }, ["VS"]));
    vsRow.appendChild(makePickerCard("B"));
    arenaPanel.appendChild(vsRow);

    /* Compact 4-across Arena selector strip */
    const arenaStrip = el("div", { className: "ba-arena-strip" });
    for (const a of ARENAS) {
      const imgSrc = a.floor || a.bgImage;
      const shortName = a.name.split("-")[0];
      const card = el("button", {
        type: "button",
        className: `ba-arena-card${a.id === arenaId ? " selected" : ""}`,
        "aria-label": a.name,
      });
      card.innerHTML = `<img src="${imgSrc}" alt="${a.name}" /><span class="ba-arena-name">${shortName}</span>`;
      card.addEventListener("click", () => {
        arenaId = a.id;
        playDrop();
        haptic(12);
        buildArenaPanel();
        arenaPanel._onMount?.();
      });
      arenaStrip.appendChild(card);
    }
    arenaPanel.appendChild(arenaStrip);

    /* Prominent Start Gevecht button */
    const startBtn = el(
      "button",
      {
        type: "button",
        className: "ba-btn primary ba-start",
        "aria-label": "Start Gevecht!",
      },
      ["⚔️ Start Gevecht!"]
    );
    startBtn.addEventListener("click", startBattle);
    arenaPanel.appendChild(startBtn);

    /* Live HUD above canvas */
    function buildHudSide(slot, initialName) {
      const nameEl = el("div", { className: "ba-hud-name" }, [initialName]);
      const hpText = el("span", {}, ["100%"]);
      const hpTrack = el("div", { className: "ba-bar-track" });
      const hpFill = el("div", { className: "ba-bar-fill hp", style: { width: "100%" } });
      hpTrack.appendChild(hpFill);

      const enTrack = el("div", { className: "ba-bar-track" });
      const enFill = el("div", { className: "ba-bar-fill energy", style: { width: "100%" } });
      enTrack.appendChild(enFill);

      const ruleEl = el("div", { className: "ba-rule-indicator" }, ["Klaar voor start"]);
      const wrap = el("div", { className: `ba-hud-side slot-${slot.toLowerCase()}` }, [
        el("div", { className: "ba-hud-top" }, [nameEl, hpText]),
        hpTrack,
        enTrack,
        ruleEl,
      ]);
      return { wrap, nameEl, hpText, hpFill, enFill, ruleEl };
    }

    const initA = roster.find((b) => b.id === botAId) || roster[0];
    const initB = roster.find((b) => b.id === botBId) || roster[1] || roster[0];
    const hudA = buildHudSide("A", initA?.name || "Bot A");
    const hudB = buildHudSide("B", initB?.name || "Bot B");
    arenaPanel.appendChild(el("div", { className: "ba-hud" }, [hudA.wrap, hudB.wrap]));

    /* Square HiDPI Animated Arena Canvas */
    const canvasWrap = el("div", { className: "ba-canvas-wrap" });
    const canvas = el("canvas", {
      className: "ba-canvas",
      width: "600",
      height: "600",
      "aria-label": "Bot Arena gevechtsveld",
    });
    canvasWrap.appendChild(canvas);
    arenaPanel.appendChild(canvasWrap);

    /* Playback controls */
    const controls = el("div", { className: "ba-battle-controls" });
    const speedBtn = el(
      "button",
      { type: "button", className: "ba-btn secondary small ba-speed", "aria-label": "Snelheid" },
      [`Snelheid ${speedMul}×`]
    );
    speedBtn.addEventListener("click", () => {
      speedMul = speedMul === 1 ? 2 : 1;
      speedBtn.textContent = `Snelheid ${speedMul}×`;
      playTap();
      haptic(8);
    });
    const pauseBtn = el(
      "button",
      { type: "button", className: "ba-btn secondary small ba-pause", "aria-label": "Pauze" },
      ["⏸ Pauze"]
    );
    pauseBtn.addEventListener("click", () => {
      if (!battleRunning) return;
      battlePaused = !battlePaused;
      pauseBtn.textContent = battlePaused ? "▶ Hervat" : "⏸ Pauze";
      playTap();
      haptic(8);
    });
    controls.appendChild(speedBtn);
    controls.appendChild(pauseBtn);
    arenaPanel.appendChild(controls);

    /* Battle log */
    const logEl = el("div", { className: "ba-log" }, [
      el("div", { className: "ba-log-entry" }, [
        "Druk op Start Gevecht om de robots live te zien knokken!",
      ]),
    ]);
    arenaPanel.appendChild(logEl);

    /* Win overlay (hidden until finale completes) */
    const overlay = el("div", { className: "ba-win-overlay", hidden: true });
    arenaPanel.appendChild(overlay);

    function updateHudFromSim(s) {
      if (!s) return;
      const bA = s.bots.find((b) => b.id === "A");
      const bB = s.bots.find((b) => b.id === "B");
      if (bA) {
        const pct = Math.max(0, Math.round((bA.hp / bA.maxHp) * 100));
        hudA.nameEl.textContent = bA.name;
        hudA.hpText.textContent = `${Math.max(0, Math.round(bA.hp))} HP`;
        hudA.hpFill.style.width = `${pct}%`;
        hudA.enFill.style.width = `${Math.max(0, Math.min(100, (bA.energy / bA.maxEnergy) * 100))}%`;
        if (bA.activeRuleLabel) hudA.ruleEl.textContent = bA.activeRuleLabel;
      }
      if (bB) {
        const pct = Math.max(0, Math.round((bB.hp / bB.maxHp) * 100));
        hudB.nameEl.textContent = bB.name;
        hudB.hpText.textContent = `${Math.max(0, Math.round(bB.hp))} HP`;
        hudB.hpFill.style.width = `${pct}%`;
        hudB.enFill.style.width = `${Math.max(0, Math.min(100, (bB.energy / bB.maxEnergy) * 100))}%`;
        if (bB.activeRuleLabel) hudB.ruleEl.textContent = bB.activeRuleLabel;
      }
    }

    /* Live idle preview animation (pulsing hazards + bots breathing/aiming before Start!) */
    let previewSim = null;
    function startIdlePreview() {
      if (!initA || !initB || battleRunning) return;
      if (!arenaRenderer) arenaRenderer = createArenaRenderer(canvas);
      arenaRenderer.resize();
      previewSim = createBattle(initA, initB, arenaId, { seed: 42 });
      updateHudFromSim(previewSim);

      const baseAngleA = previewSim.bots[0].angle;
      const baseAngleB = previewSim.bots[1].angle;

      function tickIdle(tMs) {
        if (battleRunning || !canvas.isConnected) {
          idleRafId = null;
          return;
        }
        const t = tMs / 1000;
        previewSim.bots[0].angle = baseAngleA + Math.sin(t * 1.4) * 0.18;
        previewSim.bots[1].angle = baseAngleB + Math.cos(t * 1.4) * 0.18;
        arenaRenderer.draw(previewSim);
        idleRafId = requestAnimationFrame(tickIdle);
      }

      if (idleRafId) cancelAnimationFrame(idleRafId);
      idleRafId = requestAnimationFrame(tickIdle);
      preloadAllAssets().then(() => {
        if (!battleRunning && canvas.isConnected && arenaRenderer) {
          arenaRenderer.resize();
          arenaRenderer.draw(previewSim);
        }
      });
    }

    arenaPanel._onMount = () => requestAnimationFrame(startIdlePreview);

    function startBattle() {
      const botA = roster.find((b) => b.id === botAId);
      const botB = roster.find((b) => b.id === botBId);
      if (!botA || !botB) return;

      if (idleRafId) {
        cancelAnimationFrame(idleRafId);
        idleRafId = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (!arenaRenderer) arenaRenderer = createArenaRenderer(canvas);
      arenaRenderer.resize();

      const seed = (Date.now() & 0xfffffff) || 1337;
      sim = createBattle(botA, botB, arenaId, { seed, maxTime: 60 });
      battleRunning = true;
      battlePaused = false;
      finaleRemaining = 0;
      pauseBtn.textContent = "⏸ Pauze";
      lastTime = 0;
      battleStartTime = performance.now();
      overlay.hidden = true;
      clear(logEl);
      logEl.appendChild(
        el("div", { className: "ba-log-entry" }, [
          `⚔️ ${botA.name} vs ${botB.name} gestart!`,
        ])
      );

      // Smoothly bring the arena canvas into view on small phones
      canvasWrap.scrollIntoView?.({ behavior: "smooth", block: "nearest" });

      playMatch();
      haptic(20);
      loop();
    }

    function loop() {
      rafId = requestAnimationFrame((t) => {
        if (!battleRunning) return;
        if (!lastTime) lastTime = t;
        const rawDt = Math.min(0.05, (t - lastTime) / 1000);
        lastTime = t;

        if (!battlePaused && sim) {
          if (!sim.winner) {
            for (let i = 0; i < speedMul && !sim.winner; i++) {
              stepBattle(sim, rawDt);
            }
            if (sim.winner) {
              // Play 0.85s cinematic explosion finale before showing Winnaar overlay!
              finaleRemaining = 0.85;
            }
          } else if (finaleRemaining > 0) {
            // Keep particles, shockwaves & floating damage animating during slow-mo finale
            finaleRemaining -= rawDt;
            const slowDt = rawDt * 0.55;
            for (let i = sim.particles.length - 1; i >= 0; i--) {
              const p = sim.particles[i];
              p.x += p.vx * slowDt;
              p.y += p.vy * slowDt;
              p.life -= slowDt;
              if (p.life <= 0) sim.particles.splice(i, 1);
            }
            for (let i = (sim.shockwaves?.length || 0) - 1; i >= 0; i--) {
              const sw = sim.shockwaves[i];
              sw.life -= slowDt;
              sw.r = sw.maxR * (1 - Math.max(0, sw.life / sw.maxLife));
              if (sw.life <= 0) sim.shockwaves.splice(i, 1);
            }
            for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
              sim.floatingTexts[i].life -= slowDt;
              if (sim.floatingTexts[i].life <= 0) sim.floatingTexts.splice(i, 1);
            }
            if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - rawDt * 18);
          }
        }

        if (arenaRenderer && sim) {
          try {
            arenaRenderer.draw(sim);
          } catch (_) {
            /* resilient */
          }
        }

        if (sim) {
          updateHudFromSim(sim);

          if (sim.battleLog.length > 0) {
            const logs = sim.battleLog.slice(-4);
            clear(logEl);
            for (const entry of logs) {
              logEl.appendChild(el("div", { className: "ba-log-entry" }, [entry]));
            }
          }

          if (sim.winner && finaleRemaining <= 0) {
            battleRunning = false;
            rafId = null;
            showWinOverlay(sim, t);
            return;
          }
        }

        loop();
      });
    }

    function showWinOverlay(s, now) {
      const elapsed = ((now - battleStartTime) / 1000).toFixed(1);
      const isDraw = s.winner === "draw";
      const winnerBot = isDraw ? null : s.bots.find((b) => b.id === s.winner);
      const botA = s.bots.find((b) => b.id === "A");
      const botB = s.bots.find((b) => b.id === "B");

      playWin();
      haptic(30);

      overlay.hidden = false;
      clear(overlay);

      const titleText = isDraw
        ? "🤝 Gelijkspel!"
        : `🏆 ${winnerBot?.name || "Winnaar"} wint!`;

      const card = el("div", { className: "ba-win-card" });
      card.innerHTML = `
        <h2 class="ba-win-title">${titleText}</h2>
        <div class="ba-win-stats">
          <div class="ba-stat-row"><span class="ba-stat-label">${botA?.name || "Bot A"}</span><strong>${Math.round(botA?.stats?.damageDealt ?? 0)} dmg · ${Math.max(0, Math.round(botA?.hp ?? 0))} HP</strong></div>
          <div class="ba-stat-row"><span class="ba-stat-label">${botB?.name || "Bot B"}</span><strong>${Math.round(botB?.stats?.damageDealt ?? 0)} dmg · ${Math.max(0, Math.round(botB?.hp ?? 0))} HP</strong></div>
          <div class="ba-stat-row"><span class="ba-stat-label">Treffers winnaar</span><strong>${winnerBot?.stats?.hitsLanded ?? 0}</strong></div>
          <div class="ba-stat-row"><span class="ba-stat-label">Gevechtsduur</span><strong>${elapsed}s</strong></div>
        </div>`;

      const btnRow = el("div", { className: "ba-win-btns" });
      const rematchBtn = el(
        "button",
        { type: "button", className: "ba-btn primary small" },
        ["🔄 Rematch"]
      );
      rematchBtn.addEventListener("click", () => {
        overlay.hidden = true;
        startBattle();
        playTap();
        haptic(10);
      });

      const closeBtn = el(
        "button",
        { type: "button", className: "ba-btn secondary small" },
        ["Sluiten"]
      );
      closeBtn.addEventListener("click", () => {
        overlay.hidden = true;
        playTap();
      });

      btnRow.appendChild(rematchBtn);
      btnRow.appendChild(closeBtn);
      card.appendChild(btnRow);
      overlay.appendChild(card);
    }
  }

  /* ── GARAGE TAB (Visual Robot Builder!) ──────────────────────── */
  const garagePanel = el("div", { className: "ba-panel ba-garage-panel" });

  function buildGaragePanel() {
    stopAnimations();
    ensureValidSelections();
    clear(garagePanel);
    const currentBot = roster.find((b) => b.id === garageEditId) || roster[0];
    if (!currentBot) return;
    currentBot.upgrades = normalizeUpgrades(currentBot.upgrades);

    /* Selector + New */
    const selBar = el("div", { className: "ba-garage-bar" });
    const botSel = el("select", { "aria-label": "Kies robot om te bewerken" });
    for (const b of roster) {
      const opt = el("option", { value: b.id }, [b.name]);
      if (b.id === currentBot.id) opt.selected = true;
      botSel.appendChild(opt);
    }
    botSel.addEventListener("change", () => {
      garageEditId = botSel.value;
      buildGaragePanel();
      garagePanel._onMount?.();
      playTap();
      haptic(8);
    });
    selBar.appendChild(botSel);

    const newBtn = el(
      "button",
      { type: "button", className: "ba-btn primary small ba-new-bot" },
      ["+ Nieuw"]
    );
    newBtn.addEventListener("click", () => {
      const nb = {
        id: `bot_${Date.now()}`,
        name: `Mijn Bot ${roster.length + 1}`,
        chassis: CHASSIS[0].id,
        weapon: WEAPONS[0].id,
        module: MODULES[0].id,
        accentColor: "#6eb5ff",
        upgrades: { hp: 0, speed: 0, damage: 0, energy: 0 },
        program: [
          { condition: "in_hazard", action: "evade_hazard" },
          { condition: "module_ready", action: "use_module" },
          { condition: "enemy_in_range", action: "attack" },
          { condition: "always", action: "rush" },
        ],
      };
      roster = upsertBot(roster, nb);
      saveRoster(roster);
      garageEditId = nb.id;
      progBotId = nb.id;
      buildGaragePanel();
      garagePanel._onMount?.();
      showToast(`${nb.name} aangemaakt!`);
      playDrop();
      haptic(12);
    });
    selBar.appendChild(newBtn);
    garagePanel.appendChild(selBar);

    /* Live Animated Robot Turntable Stage */
    const previewCanvas = el("canvas", {
      className: "ba-preview-canvas",
      width: "220",
      height: "220",
      "aria-label": "Live robot voorbeeld",
    });

    const nameInput = el("input", {
      className: "ba-name-input",
      type: "text",
      value: currentBot.name,
      "aria-label": "Robot naam",
      maxlength: "20",
      placeholder: "Naam van je robot",
    });
    nameInput.addEventListener("input", () => {
      currentBot.name = nameInput.value.trim() || currentBot.name;
    });
    nameInput.addEventListener("change", () => {
      currentBot.name = nameInput.value.trim() || "Mijn Bot";
      roster = upsertBot(roster, currentBot);
      saveRoster(roster);
      playTap();
    });

    const colors = ["#3d9a7a", "#6eb5ff", "#f0b45a", "#d46a6a", "#a78bfa", "#f472b6"];
    const swatchRow = el("div", { className: "ba-color-row" });
    for (const c of colors) {
      const sw = el("button", {
        type: "button",
        className: `ba-color-swatch${currentBot.accentColor === c ? " active" : ""}`,
        style: { backgroundColor: c },
        "aria-label": `Kleur ${c}`,
      });
      sw.addEventListener("click", () => {
        currentBot.accentColor = c;
        roster = upsertBot(roster, currentBot);
        saveRoster(roster);
        buildGaragePanel();
        garagePanel._onMount?.();
        playTap();
        haptic(8);
      });
      swatchRow.appendChild(sw);
    }

    const chObj = CHASSIS.find((c) => c.id === currentBot.chassis) || CHASSIS[0];
    const wpObj = WEAPONS.find((w) => w.id === currentBot.weapon) || WEAPONS[0];
    const mdObj = MODULES.find((m) => m.id === currentBot.module) || MODULES[0];

    const previewStage = el("div", { className: "ba-preview-stage" }, [
      previewCanvas,
      el("div", { className: "ba-preview-info" }, [
        nameInput,
        swatchRow,
        el("div", { className: "ba-preview-summary" }, [
          `${chObj.name} · ${WEAPON_ICONS[wpObj.id] || ""} ${wpObj.name} · ${MODULE_ICONS[mdObj.id] || ""} ${mdObj.name}`,
        ]),
      ]),
    ]);
    garagePanel.appendChild(previewStage);

    /* Chassis selector (real transparent PNG sprites!) */
    garagePanel.appendChild(el("h3", { className: "ba-panel-title" }, ["1. Kies Chassis"]));
    const chassisGrid = el("div", { className: "ba-parts-grid" });
    for (const ch of CHASSIS) {
      const card = el("button", {
        type: "button",
        className: `ba-part-card${currentBot.chassis === ch.id ? " selected" : ""}`,
        "aria-label": ch.name,
      });
      card.innerHTML = `<img src="${ch.sprite}" alt="${ch.name}" width="48" height="48" /><span class="ba-part-name">${ch.name}</span><span class="ba-part-desc">${ch.description}</span>`;
      card.addEventListener("click", () => {
        currentBot.chassis = ch.id;
        roster = upsertBot(roster, currentBot);
        saveRoster(roster);
        buildGaragePanel();
        garagePanel._onMount?.();
        playDrop();
        haptic(12);
      });
      chassisGrid.appendChild(card);
    }
    garagePanel.appendChild(chassisGrid);

    /* Weapon selector */
    garagePanel.appendChild(el("h3", { className: "ba-panel-title" }, ["2. Monteer Wapen"]));
    const wpnGrid = el("div", { className: "ba-parts-grid" });
    for (const w of WEAPONS) {
      const card = el("button", {
        type: "button",
        className: `ba-part-card${currentBot.weapon === w.id ? " selected" : ""}`,
        "aria-label": w.name,
      });
      card.innerHTML = `<span class="ba-part-icon">${WEAPON_ICONS[w.id] || "⚡"}</span><span class="ba-part-name">${w.name}</span><span class="ba-part-desc">${w.description}</span>`;
      card.addEventListener("click", () => {
        currentBot.weapon = w.id;
        roster = upsertBot(roster, currentBot);
        saveRoster(roster);
        buildGaragePanel();
        garagePanel._onMount?.();
        playDrop();
        haptic(12);
      });
      wpnGrid.appendChild(card);
    }
    garagePanel.appendChild(wpnGrid);

    /* Module selector */
    garagePanel.appendChild(el("h3", { className: "ba-panel-title" }, ["3. Kies Module"]));
    const modGrid = el("div", { className: "ba-parts-grid" });
    for (const m of MODULES) {
      const card = el("button", {
        type: "button",
        className: `ba-part-card${currentBot.module === m.id ? " selected" : ""}`,
        "aria-label": m.name,
      });
      card.innerHTML = `<span class="ba-part-icon">${MODULE_ICONS[m.id] || "⚙️"}</span><span class="ba-part-name">${m.name}</span><span class="ba-part-desc">${m.description}</span>`;
      card.addEventListener("click", () => {
        currentBot.module = m.id;
        roster = upsertBot(roster, currentBot);
        saveRoster(roster);
        buildGaragePanel();
        garagePanel._onMount?.();
        playDrop();
        haptic(12);
      });
      modGrid.appendChild(card);
    }
    garagePanel.appendChild(modGrid);

    /* 4. Custom Upgrade Points Tuner (5 points!) */
    const upg = normalizeUpgrades(currentBot.upgrades);
    const spent = upg.hp + upg.speed + upg.damage + upg.energy;
    const left = Math.max(0, MAX_UPGRADE_POINTS - spent);

    garagePanel.appendChild(
      el("div", { className: "ba-upg-header" }, [
        el("h3", { className: "ba-panel-title", style: { margin: "0" } }, ["4. Upgrade Punten"]),
        el("span", { className: "ba-upg-points" }, [`Punten over: ${left}/${MAX_UPGRADE_POINTS}`]),
      ])
    );

    const upgGrid = el("div", { className: "ba-upg-grid" });
    const upgDefs = [
      ["hp", "❤️ HP"],
      ["speed", "💨 Snelheid"],
      ["damage", "💥 Schade"],
      ["energy", "⚡ Energie"],
    ];
    for (const [key, label] of upgDefs) {
      const minusBtn = el(
        "button",
        {
          type: "button",
          className: "ba-upg-btn",
          disabled: upg[key] <= 0,
          "aria-label": `Verlaag ${label}`,
        },
        ["−"]
      );
      minusBtn.addEventListener("click", () => {
        if (upg[key] <= 0) return;
        currentBot.upgrades = { ...upg, [key]: upg[key] - 1 };
        roster = upsertBot(roster, currentBot);
        saveRoster(roster);
        buildGaragePanel();
        garagePanel._onMount?.();
        playTap();
        haptic(8);
      });

      const plusBtn = el(
        "button",
        {
          type: "button",
          className: "ba-upg-btn",
          disabled: left <= 0,
          "aria-label": `Verhoog ${label}`,
        },
        ["+"]
      );
      plusBtn.addEventListener("click", () => {
        if (left <= 0) return;
        currentBot.upgrades = { ...upg, [key]: upg[key] + 1 };
        roster = upsertBot(roster, currentBot);
        saveRoster(roster);
        buildGaragePanel();
        garagePanel._onMount?.();
        playDrop();
        haptic(10);
      });

      upgGrid.appendChild(
        el("div", { className: "ba-upg-card" }, [
          el("span", { className: "ba-upg-label" }, [label]),
          el("div", { className: "ba-upg-ctrl" }, [
            minusBtn,
            el("span", { className: "ba-upg-val" }, [String(upg[key])]),
            plusBtn,
          ]),
        ])
      );
    }
    garagePanel.appendChild(upgGrid);

    /* Live Stat Bars */
    const stats = computeBotStats(currentBot);
    garagePanel.appendChild(el("h3", { className: "ba-panel-title" }, ["Statistieken"]));
    const statBars = el("div", { className: "ba-stat-bars" });
    const statLabels = {
      hp: ["HP", "#3d9a7a"],
      speed: ["Snelheid", "#6eb5ff"],
      firepower: ["Vuurkracht", "#f0b45a"],
      range: ["Bereik", "#a78bfa"],
      defense: ["Pantser", "#7dcea0"],
    };
    for (const [key, [label, col]] of Object.entries(statLabels)) {
      const val = Math.round(stats[key] ?? 0);
      statBars.appendChild(
        el("div", { className: "ba-stat-bar-row" }, [
          el("span", { className: "ba-stat-bar-label" }, [label]),
          el("div", { className: "ba-stat-bar-track" }, [
            el("div", {
              className: "ba-stat-bar-fill",
              style: { width: `${val}%`, backgroundColor: col },
            }),
          ]),
          el("span", { className: "ba-stat-bar-val" }, [String(val)]),
        ])
      );
    }
    garagePanel.appendChild(statBars);

    /* Actions (including 1-tap Test in Arena!) */
    const actions = el("div", { className: "ba-garage-actions" });

    const testBtn = el("button", { type: "button", className: "ba-btn primary small" }, [
      "⚔️ Test in Arena",
    ]);
    testBtn.addEventListener("click", () => {
      currentBot.name = nameInput.value.trim() || currentBot.name;
      roster = upsertBot(roster, currentBot);
      saveRoster(roster);
      botAId = currentBot.id;
      if (botBId === botAId) {
        botBId = roster.find((b) => b.id !== botAId)?.id || botAId;
      }
      switchTab("arena");
    });

    const saveBtn = el("button", { type: "button", className: "ba-btn secondary small" }, [
      "💾 Opslaan",
    ]);
    saveBtn.addEventListener("click", () => {
      currentBot.name = nameInput.value.trim() || currentBot.name;
      roster = upsertBot(roster, currentBot);
      saveRoster(roster);
      buildGaragePanel();
      garagePanel._onMount?.();
      showToast(`${currentBot.name} opgeslagen!`);
      playMatch();
      haptic(15);
    });

    const dupBtn = el("button", { type: "button", className: "ba-btn secondary small" }, [
      "📋 Dupliceer",
    ]);
    dupBtn.addEventListener("click", () => {
      const next = duplicateBot(roster, currentBot.id);
      if (next) {
        roster = next;
        saveRoster(roster);
        garageEditId = roster[roster.length - 1].id;
        buildGaragePanel();
        garagePanel._onMount?.();
        showToast("Bot gedupliceerd!");
        playDrop();
        haptic(12);
      }
    });

    const delBtn = el(
      "button",
      { type: "button", className: "ba-btn danger small", disabled: roster.length <= 2 },
      ["🗑 Verwijder"]
    );
    delBtn.addEventListener("click", () => {
      const next = deleteBot(roster, currentBot.id);
      if (!next) {
        playError();
        showToast("Minimaal 2 robots nodig.");
        return;
      }
      roster = next;
      saveRoster(roster);
      ensureValidSelections();
      buildGaragePanel();
      garagePanel._onMount?.();
      showToast("Bot verwijderd.");
      playTap();
      haptic(8);
    });

    const resetBtn = el(
      "button",
      {
        type: "button",
        className: "ba-btn secondary small",
        style: { gridColumn: "1 / -1" },
      },
      ["🔄 Herstel Starter-bots"]
    );
    resetBtn.addEventListener("click", () => {
      roster = resetRoster();
      saveRoster(roster);
      ensureValidSelections();
      buildGaragePanel();
      garagePanel._onMount?.();
      showToast("Starter-bots hersteld!");
      playMatch();
      haptic(15);
    });

    actions.appendChild(testBtn);
    actions.appendChild(saveBtn);
    actions.appendChild(dupBtn);
    actions.appendChild(delBtn);
    actions.appendChild(resetBtn);
    garagePanel.appendChild(actions);

    garagePanel._onMount = () => {
      previewRenderer = createBotPreviewRenderer(previewCanvas);
      previewRenderer.setBot(currentBot);
    };
  }

  /* ── PROGRAMMA TAB ───────────────────────────────────────────── */
  const progPanel = el("div", { className: "ba-panel ba-prog-panel" });

  function buildProgPanel() {
    stopAnimations();
    ensureValidSelections();
    clear(progPanel);
    const bot = roster.find((b) => b.id === progBotId) || roster[0];

    const selRow = el("div", { className: "ba-garage-bar" });
    const botSel = el("select", { "aria-label": "Kies robot om te programmeren" });
    for (const b of roster) {
      const opt = el("option", { value: b.id }, [b.name]);
      if (b.id === bot?.id) opt.selected = true;
      botSel.appendChild(opt);
    }
    botSel.addEventListener("change", () => {
      progBotId = botSel.value;
      buildProgPanel();
      playTap();
      haptic(8);
    });
    selRow.appendChild(botSel);
    progPanel.appendChild(selRow);

    if (!bot) return;

    progPanel.appendChild(
      el("p", { className: "ba-prog-hint" }, [
        "Regels worden van boven naar beneden gecontroleerd. De eerste regel die klopt stuurt je robot aan!",
      ])
    );

    progPanel.appendChild(el("h3", { className: "ba-panel-title" }, ["Tactiek Presets"]));
    const presetGrid = el("div", { className: "ba-preset-grid" });
    for (const p of PROGRAM_PRESETS) {
      const card = el("button", {
        type: "button",
        className: "ba-preset-card",
        "aria-label": p.name,
      });
      card.innerHTML = `<span class="ba-preset-name">${p.name}</span><span class="ba-preset-desc">${p.description}</span>`;
      card.addEventListener("click", () => {
        bot.program = p.rules.map((r) => ({ ...r }));
        roster = upsertBot(roster, bot);
        saveRoster(roster);
        buildProgPanel();
        showToast(`Preset "${p.name}" toegepast!`);
        playMatch();
        haptic(15);
      });
      presetGrid.appendChild(card);
    }
    progPanel.appendChild(presetGrid);

    progPanel.appendChild(
      el("h3", { className: "ba-panel-title" }, ["Prioriteitsregels (ALS → DAN)"])
    );
    const ruleList = el("div", { className: "ba-rule-list" });

    function renderRules() {
      clear(ruleList);
      const rules = bot.program || [];
      if (rules.length === 0) {
        ruleList.appendChild(
          el("p", { className: "ba-prog-hint" }, [
            "Nog geen regels — voeg er hieronder een toe of kies een preset.",
          ])
        );
        return;
      }
      rules.forEach((rule, idx) => {
        const card = el("div", { className: "ba-rule-card" });
        const text = el("div", { className: "ba-rule-text" });
        text.innerHTML = `<span class="ba-rule-idx">#${idx + 1}</span> ALS <span class="ba-cond">${formatCondition(rule.condition)}</span><span class="ba-arrow">→</span>DAN <span class="ba-act">${formatAction(rule.action)}</span>`;
        card.appendChild(text);

        const btns = el("div", { className: "ba-rule-btns" });
        if (idx > 0) {
          const upBtn = el(
            "button",
            { type: "button", className: "ba-rule-btn", "aria-label": "Omhoog" },
            ["↑"]
          );
          upBtn.addEventListener("click", () => {
            [rules[idx - 1], rules[idx]] = [rules[idx], rules[idx - 1]];
            roster = upsertBot(roster, bot);
            saveRoster(roster);
            renderRules();
            playTap();
            haptic(8);
          });
          btns.appendChild(upBtn);
        }
        if (idx < rules.length - 1) {
          const dnBtn = el(
            "button",
            { type: "button", className: "ba-rule-btn", "aria-label": "Omlaag" },
            ["↓"]
          );
          dnBtn.addEventListener("click", () => {
            [rules[idx + 1], rules[idx]] = [rules[idx], rules[idx + 1]];
            roster = upsertBot(roster, bot);
            saveRoster(roster);
            renderRules();
            playTap();
            haptic(8);
          });
          btns.appendChild(dnBtn);
        }
        const delRuleBtn = el(
          "button",
          { type: "button", className: "ba-rule-btn del", "aria-label": "Verwijder regel" },
          ["✕"]
        );
        delRuleBtn.addEventListener("click", () => {
          rules.splice(idx, 1);
          roster = upsertBot(roster, bot);
          saveRoster(roster);
          renderRules();
          playTap();
          haptic(8);
        });
        btns.appendChild(delRuleBtn);

        card.appendChild(btns);
        ruleList.appendChild(card);
      });
    }

    renderRules();
    progPanel.appendChild(ruleList);

    const condSel = el("select", { className: "ba-cond-sel", "aria-label": "Conditie" });
    for (const c of CONDITIONS) {
      condSel.appendChild(el("option", { value: c }, [formatCondition(c)]));
    }
    const actSel = el("select", { className: "ba-act-sel", "aria-label": "Actie" });
    for (const a of ACTIONS) {
      actSel.appendChild(el("option", { value: a }, [formatAction(a)]));
    }

    const addBtn = el(
      "button",
      { type: "button", className: "ba-btn primary small ba-add-btn" },
      ["+ Regel toevoegen"]
    );
    addBtn.addEventListener("click", () => {
      if (!bot.program) bot.program = [];
      bot.program.push({ condition: condSel.value, action: actSel.value });
      roster = upsertBot(roster, bot);
      saveRoster(roster);
      renderRules();
      showToast("Regel toegevoegd!");
      playDrop();
      haptic(12);
    });

    const testBtn = el(
      "button",
      { type: "button", className: "ba-btn secondary small ba-add-btn" },
      ["⚔️ Test deze tactiek in Arena"]
    );
    testBtn.addEventListener("click", () => {
      botAId = bot.id;
      if (botBId === botAId) {
        botBId = roster.find((b) => b.id !== botAId)?.id || botAId;
      }
      switchTab("arena");
    });

    progPanel.appendChild(
      el("div", { className: "ba-add-rule" }, [
        el("div", { className: "ba-add-selects" }, [condSel, actSel]),
        addBtn,
        testBtn,
      ])
    );
  }

  function renderActiveTab() {
    clear(panels);
    if (activeTab === "arena") {
      buildArenaPanel();
      panels.appendChild(arenaPanel);
      arenaPanel._onMount?.();
    } else if (activeTab === "garage") {
      buildGaragePanel();
      panels.appendChild(garagePanel);
      garagePanel._onMount?.();
    } else {
      buildProgPanel();
      panels.appendChild(progPanel);
    }
  }

  renderActiveTab();
}
