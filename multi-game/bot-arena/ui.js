// Bot Arena 2.0 — Mobile-first studio UI (4 tabs: Arena, Ladder, Garage, Code)
import { CHASSIS, WEAPONS, MODULES, SENSORS, DRIVETRAINS, SHIELDS, MAX_SENSORS, MOBILITY_EXTRAS, getChassis, getWeapon, getModule, getSensor, getDrivetrain, getShield, getMobilityExtra, getBotMobility, calculateBotCost, isWithinBudget, autoFitBudget, BASE_BOT_BUDGET, UPGRADE_POINT_COST } from "./parts.js";
import { ARENAS, getArena } from "./arenas.js";
import { CONDITION_META, ACTION_META, PROGRAM_PRESETS, sanitizeRules, validateBotConfig, getUnlockedConditions, getUnlockedActions, isRuleUnlocked } from "./program.js";
import { createBattle, stepBattle, analyzeBattle } from "./sim.js";
import { loadRoster, saveRoster, upsertBot, duplicateBot, deleteBot, resetRoster, exportBotCode, importBotCode } from "./roster.js";
import { CAMPAIGN_BOSSES, loadCampaign, recordCampaignResult, getMaxUpgradePointsForCampaign, getBudgetForCampaign } from "./campaign.js";
import { preloadAllAssets, createArenaRenderer, createBotPreviewRenderer } from "./renderer.js";
import { mountShellNav } from "../js/shell/nav.js";
import { isMuted, toggleMute, haptic, playTap, playDrop, playMatch, playWin, playError } from "../js/core/sfx.js";

const CONDITION_ORDER = Object.keys(CONDITION_META);
const ACTION_ORDER = Object.keys(ACTION_META);

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "className") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  for (const child of children) {
    if (typeof child === "string") node.appendChild(document.createTextNode(child));
    else if (child) node.appendChild(child);
  }
  return node;
}

function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

function uid() { return `bot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }

function botDisplayName(bot) { return bot?.name || "Naamloos"; }
function botAccent(bot) { return bot?.accentColor || "#6eb5ff"; }

const TIER_ORDER = ["brons", "zilver", "goud", "kampioen"];
const TIER_LABELS = { brons: "🥉 Brons", zilver: "🥈 Zilver", goud: "🥇 Goud", kampioen: "👑 Kampioen" };

export function BotArenaUI({ root }) {
  preloadAllAssets();
  mountShellNav({ active: "games", base: "../" });

  // ─── State ──────────────────────────────────────────────────────────────
  let bots = loadRoster();
  if (!bots.length) { bots = resetRoster(); }
  let selectedBotId = bots[0]?.id || null;
  let campaignProgress = loadCampaign();
  let maxUpgradePts = getMaxUpgradePointsForCampaign(campaignProgress);

  // Arena battle state
  let arenaBotAId = bots[0]?.id || null;
  let arenaBotBId = bots[1]?.id || bots[0]?.id || null;
  let selectedArenaId = "colosseum";
  let powerUpsEnabled = true;
  let bestOf3 = false;
  let bo3State = null;
  let battleSim = null;
  let battleRunning = false;
  let battleSpeed = 1;
  let sensorOverlayOn = false;
  let arenaRenderer = null;
  let previewRenderer = null;
  let animFrameId = null;
  let lastTimestamp = 0;
  let pendingCampaignBossId = null;
  let activeBoss = null;

  // Garage draft
  let garageDraft = null;

  // Code tab state
  let codeBotId = selectedBotId;

  // Active tab
  let activeTab = "arena";

  // ─── DOM scaffold ──────────────────────────────────────────────────────
  clear(root);
  const app = el("div", { className: "ba-app" });
  root.appendChild(app);

  // Top bar
  const topBar = el("header", { className: "ba-topbar" }, [
    el("h1", { className: "ba-title" }, ["🤖 Bot Arena"]),
    el("div", { className: "ba-topbar-actions" }, [
      el("button", { className: "ba-mute-btn", "aria-label": isMuted() ? "Geluid aan" : "Geluid uit", onClick: () => { toggleMute(); muteBtn.textContent = isMuted() ? "🔇" : "🔊"; } }, [isMuted() ? "🔇" : "🔊"]),
    ]),
  ]);
  const muteBtn = topBar.querySelector(".ba-mute-btn");
  app.appendChild(topBar);

  // Tab bar
  const tabBar = el("nav", { className: "ba-tab-bar", role: "tablist" });
  const tabs = [
    { id: "arena", label: "⚔️ Arena" },
    { id: "ladder", label: "🏆 Ladder" },
    { id: "garage", label: "🔧 Garage" },
    { id: "code", label: "🧠 Code" },
  ];
  const tabPanels = {};
  for (const t of tabs) {
    const btn = el("button", { className: `ba-tab-btn${t.id === activeTab ? " is-active" : ""}`, role: "tab", "data-tab": t.id, onClick: () => switchTab(t.id) }, [t.label]);
    tabBar.appendChild(btn);
    const panel = el("div", { className: `ba-tab-panel${t.id === activeTab ? " is-active" : ""}`, "data-panel": t.id });
    tabPanels[t.id] = panel;
  }
  app.appendChild(tabBar);

  // Tab panels container
  const panelsContainer = el("div", { className: "ba-panels" });
  for (const t of tabs) panelsContainer.appendChild(tabPanels[t.id]);
  app.appendChild(panelsContainer);

  function switchTab(id) {
    activeTab = id;
    tabBar.querySelectorAll(".ba-tab-btn").forEach(b => b.classList.toggle("is-active", b.dataset.tab === id));
    for (const [tid, panel] of Object.entries(tabPanels)) panel.classList.toggle("is-active", tid === id);
    if (id === "arena") renderArenaTab();
    else if (id === "ladder") renderLadderTab();
    else if (id === "garage") renderGarageTab();
    else if (id === "code") renderCodeTab();
    playTap();
  }

  // ─── Arena Tab ──────────────────────────────────────────────────────────
  function renderArenaTab() {
    const panel = tabPanels.arena;
    clear(panel);
    bots = loadRoster();
    if (!bots.length) { bots = resetRoster(); }

    // Compact fighting banner
    const fightBanner = el("div", { className: "ba-fight-banner", hidden: !battleRunning ? "" : undefined });
    if (battleRunning && battleSim) {
      const botA = getBattleBot("A");
      const botB = getBattleBot("B");
      const bo3Label = bo3State ? ` · R${bo3State.round} (${bo3State.A}-${bo3State.B})` : "";
      fightBanner.appendChild(el("span", { className: "ba-fight-banner-text" }, [`${botDisplayName(botA)} vs ${botDisplayName(botB)} · ${getArena(selectedArenaId)?.name || ""}${bo3Label}`]));
      fightBanner.appendChild(el("button", { className: "ba-btn ba-btn-sm", onClick: () => { activeBoss = null; pendingCampaignBossId = null; bo3State = null; stopBattle(); renderArenaTab(); } }, ["Wijzig"]));
    }
    panel.appendChild(fightBanner);

    // Setup controls (hidden during battle)
    const setupPanel = el("div", { className: "ba-setup-panel" });
    if (battleRunning) setupPanel.hidden = true;
    panel.appendChild(setupPanel);

    // Bot pickers
    const botPickerRow = el("div", { className: "ba-bot-picker-row" });
    botPickerRow.appendChild(createBotPicker("Bot A", arenaBotAId, (id) => { arenaBotAId = id; renderArenaTab(); }));
    botPickerRow.appendChild(el("span", { className: "ba-vs-label" }, ["VS"]));
    botPickerRow.appendChild(createBotPicker("Bot B", arenaBotBId, (id) => { arenaBotBId = id; activeBoss = null; pendingCampaignBossId = null; renderArenaTab(); }));
    setupPanel.appendChild(botPickerRow);

    // Arena picker
    const arenaSection = el("div", { className: "ba-arena-section" });
    arenaSection.appendChild(el("h3", { className: "ba-section-title" }, ["Kies Arena"]));
    const arenaGrid = el("div", { className: "ba-arena-grid" });
    for (const a of ARENAS) {
      const badges = getArenaBadges(a);
      const card = el("button", {
        className: `ba-arena-card${a.id === selectedArenaId ? " is-selected" : ""}`,
        onClick: () => { selectedArenaId = a.id; renderArenaTab(); playTap(); },
      }, [
        el("span", { className: "ba-arena-name" }, [a.name]),
        el("div", { className: "ba-terrain-badges" }, badges.map(b => el("span", { className: `ba-badge ba-badge-${b.type}` }, [b.label]))),
      ]);
      arenaGrid.appendChild(card);
    }
    arenaSection.appendChild(arenaGrid);
    setupPanel.appendChild(arenaSection);

    // Toggles
    const togglesRow = el("div", { className: "ba-toggles-row" });
    togglesRow.appendChild(createToggle("Power-ups", powerUpsEnabled, (v) => { powerUpsEnabled = v; }));
    togglesRow.appendChild(createToggle("Best-of-3", bestOf3, (v) => { bestOf3 = v; }));
    setupPanel.appendChild(togglesRow);

    // Start button
    const startBtn = el("button", { className: "ba-btn ba-btn-primary ba-btn-start", onClick: () => { activeBoss = null; pendingCampaignBossId = null; bo3State = bestOf3 ? { A: 0, B: 0, round: 1 } : null; startArenaBattle(); } }, ["⚔️ Start Gevecht!"]);
    setupPanel.appendChild(startBtn);

    // Battle area (canvas + HUD)
    const battleArea = el("div", { className: `ba-battle-area${battleRunning ? " is-fighting" : ""}` });
    panel.appendChild(battleArea);

    if (battleRunning && battleSim) {
      renderBattleHUD(battleArea);
    }
  }

  function getBattleBot(sideOrId) {
    if (sideOrId === "A") return bots.find(b => b.id === arenaBotAId) || bots[0];
    if (sideOrId === "B") return activeBoss?.bot || bots.find(b => b.id === arenaBotBId) || bots[1] || bots[0];
    return bots.find(b => b.id === sideOrId) || bots[0];
  }

  function getArenaBadges(arena) {
    const badges = [];
    if (!arena?.terrains) return badges;
    const seen = new Set();
    const map = {
      ice: { type: "ice", label: "IJs" },
      mud: { type: "swamp", label: "Modder" },
      boost: { type: "turbo", label: "Turbo" },
      lava: { type: "lava", label: "Lava" },
      energy: { type: "energy", label: "Energie" },
    };
    for (const t of arena.terrains) {
      if (t.kind && map[t.kind] && !seen.has(t.kind)) {
        seen.add(t.kind);
        badges.push(map[t.kind]);
      }
    }
    return badges;
  }

  function createBotPicker(label, selectedId, onChange) {
    const wrap = el("div", { className: "ba-bot-picker" });
    wrap.appendChild(el("label", { className: "ba-picker-label" }, [label]));
    const sel = el("select", { className: "ba-select", "aria-label": label });
    for (const b of bots) {
      const cost = calculateBotCost(b).total;
      const opt = el("option", { value: b.id }, [`${b.name} (${cost} Cr)`]);
      if (b.id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", () => onChange(sel.value));
    wrap.appendChild(sel);
    return wrap;
  }

  function createToggle(label, checked, onChange) {
    const wrap = el("label", { className: "ba-toggle" });
    const input = el("input", { type: "checkbox" });
    input.checked = checked;
    input.addEventListener("change", () => { onChange(input.checked); playTap(); });
    wrap.appendChild(input);
    wrap.appendChild(el("span", { className: "ba-toggle-slider" }));
    wrap.appendChild(el("span", { className: "ba-toggle-label" }, [label]));
    return wrap;
  }

  function startArenaBattle() {
    const botA = getBattleBot("A");
    const botB = getBattleBot("B");
    if (!botA || !botB) return;
    stopBattle();
    const seed = (Date.now() & 0xfffff) + (bo3State ? bo3State.round * 97 : 0);
    battleSim = createBattle(botA, botB, selectedArenaId, { enablePickups: powerUpsEnabled, seed });
    battleRunning = true;
    playMatch();
    haptic(15);
    renderArenaTab();
    startBattleLoop();
  }

  function startBattleLoop() {
    lastTimestamp = 0;
    const canvasWrap = document.querySelector(".ba-canvas-wrap");
    if (canvasWrap) {
      const canvas = canvasWrap.querySelector("canvas");
      if (canvas) {
        arenaRenderer = createArenaRenderer(canvas);
        arenaRenderer.draw(battleSim, { showSensors: sensorOverlayOn });
      }
    }
    animFrameId = requestAnimationFrame(battleTick);
  }

  function battleTick(timestamp) {
    if (!battleRunning || !battleSim) return;
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;

    // Step simulation in fixed substeps when speed > 1x for crisp physics
    const subSteps = Math.max(1, Math.round(battleSpeed));
    for (let s = 0; s < subSteps && !battleSim.winner; s++) {
      stepBattle(battleSim, rawDt);
    }

    // Render frame
    if (arenaRenderer) {
      arenaRenderer.draw(battleSim, { showSensors: sensorOverlayOn });
    }

    updateBattleHUD();

    if (battleSim.winner !== null) {
      battleRunning = false;
      onBattleEnd();
      return;
    }
    animFrameId = requestAnimationFrame(battleTick);
  }

  function stopBattle() {
    battleRunning = false;
    if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    if (arenaRenderer && arenaRenderer.destroy) arenaRenderer.destroy();
    arenaRenderer = null;
    battleSim = null;
  }

  function onBattleEnd() {
    const analysis = analyzeBattle(battleSim);
    const winner = battleSim.winner;
    playWin();
    haptic(30);

    // Best-of-3 multi-round flow
    if (bo3State) {
      if (winner === "A") bo3State.A += 1;
      else if (winner === "B") bo3State.B += 1;
      if (bo3State.A < 2 && bo3State.B < 2 && bo3State.round < 3) {
        bo3State.round += 1;
        setTimeout(() => {
          if (activeTab === "arena" && bo3State) startArenaBattle();
        }, 900);
        return;
      }
    }

    // Campaign progression award
    let bossAward = null;
    const finishedBoss = activeBoss;
    if (pendingCampaignBossId) {
      const won = winner === "A";
      const prevScrap = campaignProgress.scrap || 0;
      campaignProgress = recordCampaignResult(campaignProgress, pendingCampaignBossId, won);
      maxUpgradePts = getMaxUpgradePointsForCampaign(campaignProgress);
      bossAward = { boss: finishedBoss, won, scrapGained: (campaignProgress.scrap || 0) - prevScrap };
    }

    showPostMatchModal(analysis, winner, bossAward);
  }

  function renderBattleHUD(container) {
    clear(container);
    const wrap = el("div", { className: "ba-canvas-wrap" });
    const canvas = el("canvas", { width: "600", height: "600", className: "ba-canvas" });
    wrap.appendChild(canvas);
    container.appendChild(wrap);

    // Dual HUD
    const hud = el("div", { className: "ba-battle-hud" });
    hud.appendChild(createBotHUD("A"));
    hud.appendChild(createBotHUD("B"));
    container.appendChild(hud);

    // Playback bar
    const playback = el("div", { className: "ba-playback-bar" });
    const speedBtns = [];
    for (const spd of [1, 2, 4]) {
      const btn = el("button", {
        className: `ba-btn ba-btn-sm${battleSpeed === spd ? " is-active" : ""}`,
        onClick: () => {
          battleSpeed = spd;
          speedBtns.forEach(b => b.classList.toggle("is-active", Number(b.dataset.spd) === spd));
          playTap();
        },
      }, [`${spd}×`]);
      btn.dataset.spd = String(spd);
      speedBtns.push(btn);
      playback.appendChild(btn);
    }
    const sensorBtn = el("button", {
      className: `ba-btn ba-btn-sm${sensorOverlayOn ? " is-active" : ""}`,
      onClick: () => {
        sensorOverlayOn = !sensorOverlayOn;
        sensorBtn.classList.toggle("is-active", sensorOverlayOn);
        playTap();
      },
    }, ["📡 Sensoren"]);
    playback.appendChild(sensorBtn);
    playback.appendChild(el("button", {
      className: "ba-btn ba-btn-sm ba-btn-danger",
      onClick: () => { activeBoss = null; pendingCampaignBossId = null; bo3State = null; stopBattle(); renderArenaTab(); },
    }, ["⏹ Stop"]));
    container.appendChild(playback);

    // Battle log
    const logEl = el("div", { className: "ba-battle-log" });
    if (battleSim && battleSim.battleLog) {
      for (const entry of battleSim.battleLog.slice(-6)) {
        logEl.appendChild(el("div", { className: "ba-log-entry" }, [entry]));
      }
    }
    container.appendChild(logEl);
  }

  function formatAmmoText(state) {
    if (state.maxAmmo === null || state.maxAmmo === undefined) return "🔫 ∞";
    return state.ammo <= 0 ? `🔫 LEEG (0/${state.maxAmmo})` : `🔫 ${state.ammo}/${state.maxAmmo}`;
  }

  function renderTempUpgradeBadges(container, state) {
    clear(container);
    if (state.overdriveTimer > 0) container.appendChild(el("span", { className: "ba-buff-pill ba-buff-overdrive" }, [`⚡ ${Math.ceil(state.overdriveTimer)}s`]));
    if (state.tempUpgrades?.rapid_fire > 0) container.appendChild(el("span", { className: "ba-buff-pill ba-buff-rapid" }, [`🔥 ${Math.ceil(state.tempUpgrades.rapid_fire)}s`]));
    if (state.tempUpgrades?.heavy_armor > 0) container.appendChild(el("span", { className: "ba-buff-pill ba-buff-armor" }, [`🛡️ ${Math.ceil(state.tempUpgrades.heavy_armor)}s`]));
    if (state.tempUpgrades?.vampiric > 0) container.appendChild(el("span", { className: "ba-buff-pill ba-buff-vamp" }, [`🩸 ${Math.ceil(state.tempUpgrades.vampiric)}s`]));
  }

  function createBotHUD(side) {
    const bot = getBattleBot(side);
    const state = battleSim?.bots?.[side === "A" ? 0 : 1];
    if (!state) return el("div", { className: "ba-hud-side" });

    const wrap = el("div", { className: "ba-hud-side" });
    const nameRow = el("div", { className: "ba-hud-name-row" }, [
      el("span", { className: "ba-hud-name", style: `color:${botAccent(bot)}` }, [botDisplayName(bot)]),
      el("span", { className: `ba-hud-ammo${state.maxAmmo !== null && state.ammo <= 0 ? " is-empty" : ""}`, "data-stat": "ammo" }, [formatAmmoText(state)]),
    ]);
    wrap.appendChild(nameRow);

    // HP bar
    const hpBar = el("div", { className: "ba-bar ba-bar-hp" });
    const hpFill = el("div", { className: "ba-bar-fill ba-bar-fill-hp", style: `width:${Math.max(0, state.hp / state.maxHp * 100)}%` });
    hpBar.appendChild(hpFill);
    wrap.appendChild(el("span", { className: "ba-bar-label", "data-stat": "hp" }, [`HP ${Math.ceil(state.hp)}/${state.maxHp}`]));
    wrap.appendChild(hpBar);

    // Shield bar
    if (state.maxShieldHp > 0) {
      const shBar = el("div", { className: "ba-bar ba-bar-shield" });
      const shFill = el("div", { className: "ba-bar-fill ba-bar-fill-shield", style: `width:${Math.max(0, state.shieldHp / state.maxShieldHp * 100)}%` });
      shBar.appendChild(shFill);
      wrap.appendChild(el("span", { className: "ba-bar-label", "data-stat": "shield" }, [`🛡 ${Math.ceil(state.shieldHp)}/${state.maxShieldHp}`]));
      wrap.appendChild(shBar);
    }

    // Battery bar
    const batPct = Math.round((state.energy / state.maxEnergy) * 100);
    const enBar = el("div", { className: "ba-bar ba-bar-energy" });
    const enFill = el("div", { className: `ba-bar-fill ba-bar-fill-energy${state.lowBattery ? " is-low" : ""}`, style: `width:${Math.max(0, batPct)}%` });
    enBar.appendChild(enFill);
    wrap.appendChild(el("span", { className: "ba-bar-label", "data-stat": "energy" }, [`🔋 ${batPct}%`]));
    wrap.appendChild(enBar);

    // Active temp upgrade buffs
    const buffRow = el("div", { className: "ba-buff-row" });
    renderTempUpgradeBadges(buffRow, state);
    wrap.appendChild(buffRow);

    // Sight / search status pill
    const sightPill = el("span", { className: `ba-hud-sight${state.enemyVisible ? " is-locked" : " is-searching"}`, "data-stat": "sight" }, [
      state.enemyVisible ? "👁️ In zicht" : (state.searchState === "investigating" ? "🔎 Onderzoekt" : "🔍 Zoeken..."),
    ]);
    wrap.appendChild(sightPill);

    // Active rule
    wrap.appendChild(el("span", { className: "ba-active-rule" }, [state.activeRuleLabel || "Actief"]));
    return wrap;
  }

  function updateBattleHUD() {
    const hudSides = document.querySelectorAll(".ba-hud-side");
    if (hudSides.length < 2 || !battleSim?.bots) return;
    [0, 1].forEach((i) => {
      const state = battleSim.bots[i];
      if (!state) return;
      const sideEl = hudSides[i];
      const hpFill = sideEl.querySelector(".ba-bar-fill-hp");
      const shFill = sideEl.querySelector(".ba-bar-fill-shield");
      const enFill = sideEl.querySelector(".ba-bar-fill-energy");
      const batPct = Math.max(0, Math.round((state.energy / state.maxEnergy) * 100));
      if (hpFill) hpFill.style.width = `${Math.max(0, state.hp / state.maxHp * 100)}%`;
      if (shFill && state.maxShieldHp > 0) shFill.style.width = `${Math.max(0, state.shieldHp / state.maxShieldHp * 100)}%`;
      if (enFill) {
        enFill.style.width = `${batPct}%`;
        enFill.classList.toggle("is-low", Boolean(state.lowBattery));
      }

      const hpLbl = sideEl.querySelector('[data-stat="hp"]');
      const shLbl = sideEl.querySelector('[data-stat="shield"]');
      const enLbl = sideEl.querySelector('[data-stat="energy"]');
      const ammoLbl = sideEl.querySelector('[data-stat="ammo"]');
      if (hpLbl) hpLbl.textContent = `HP ${Math.ceil(state.hp)}/${state.maxHp}`;
      if (shLbl && state.maxShieldHp > 0) shLbl.textContent = `🛡 ${Math.ceil(state.shieldHp)}/${state.maxShieldHp}`;
      if (enLbl) enLbl.textContent = state.lowBattery ? `🔋 ${batPct}% ⚠️` : `🔋 ${batPct}%`;
      if (ammoLbl) {
        ammoLbl.textContent = formatAmmoText(state);
        ammoLbl.classList.toggle("is-empty", state.maxAmmo !== null && state.ammo <= 0);
      }

      const buffRow = sideEl.querySelector(".ba-buff-row");
      if (buffRow) renderTempUpgradeBadges(buffRow, state);

      // Update sight/search status pill
      const sightPill = sideEl.querySelector('[data-stat="sight"]');
      if (sightPill) {
        if (state.enemyVisible) {
          sightPill.textContent = "👁️ In zicht";
          sightPill.classList.add("is-locked");
          sightPill.classList.remove("is-searching");
        } else {
          sightPill.textContent = state.searchState === "investigating" ? "🔎 Onderzoekt" : "🔍 Zoeken...";
          sightPill.classList.add("is-searching");
          sightPill.classList.remove("is-locked");
        }
      }

      const ruleEl = sideEl.querySelector(".ba-active-rule");
      if (ruleEl) ruleEl.textContent = state.activeRuleLabel || "Actief";
    });

    const logEl = document.querySelector(".ba-battle-log");
    if (logEl && battleSim?.battleLog) {
      clear(logEl);
      for (const entry of battleSim.battleLog.slice(-6)) {
        logEl.appendChild(el("div", { className: "ba-log-entry" }, [entry]));
      }
    }
  }

  function showPostMatchModal(analysis, winner, bossAward = null) {
    const overlay = el("div", { className: "ba-modal-overlay" });
    const modal = el("div", { className: "ba-modal" });

    const botA = getBattleBot("A");
    const botB = getBattleBot("B");
    const titleText = winner === "A" ? `${botDisplayName(botA)} wint! 🏆` : winner === "B" ? `${botDisplayName(botB)} wint! 🏆` : "Gelijkspel! 🤝";
    modal.appendChild(el("h2", { className: "ba-modal-title" }, [titleText]));

    if (analysis?.headline) {
      modal.appendChild(el("p", { className: "ba-modal-sub" }, [analysis.headline]));
    }
    if (bossAward) {
      const msg = bossAward.won
        ? `🎉 Boss verslagen! ${bossAward.scrapGained > 0 ? `+${bossAward.scrapGained} Scrap verdiend!` : "Al eerder verslagen."}`
        : `💪 Nog niet gelukt tegen ${bossAward.boss?.title || "Boss"} — pas je sensoren of code aan!`;
      modal.appendChild(el("div", { className: "ba-boss-award" }, [msg]));
    }

    // Analysis details
    if (analysis && Array.isArray(analysis.bots)) {
      const details = el("div", { className: "ba-analysis" });
      for (const data of analysis.bots) {
        const section = el("div", { className: "ba-analysis-side" });
        section.appendChild(el("h4", {}, [data.name]));
        section.appendChild(el("p", {}, [`⚔️ Schade: ${data.damageDealt} (Trefkans ${data.accuracy}%)`]));
        const ammoSummary = data.maxAmmo === null ? "∞" : `${data.ammoLeft}/${data.maxAmmo}`;
        section.appendChild(el("p", {}, [`🔫 Munitie: ${ammoSummary} · 🔋 Batterij: ${data.batteryPct ?? 0}%`]));
        const extras = [`🛡 Schild: ${data.shieldAbsorbed}`, `📦 Kisten: ${data.cratesGrabbed ?? 0}`, `⚡ Upgrades: ${data.upgradesGrabbed ?? 0}`];
        if (data.barricadesBroken > 0) extras.push(`🧱 Barricades: ${data.barricadesBroken}`);
        if (data.ricochets > 0) extras.push(`💎 Ricochets: ${data.ricochets}`);
        section.appendChild(el("p", {}, [extras.join(" · ")]));
        section.appendChild(el("p", {}, [`📏 Afgelegd: ${data.distanceTraveled} px · HP over: ${data.hpLeft}/${data.maxHp}`]));
        if (data.tips && data.tips.length) {
          const tipsList = el("div", { className: "ba-tips" });
          tipsList.appendChild(el("strong", {}, ["💡 Tactiek-tips:"]));
          for (const tip of data.tips) tipsList.appendChild(el("p", {}, [`• ${tip}`]));
          section.appendChild(tipsList);
        }
        details.appendChild(section);
      }
      modal.appendChild(details);
    }

    // Buttons
    const btnRow = el("div", { className: "ba-modal-buttons" });
    btnRow.appendChild(el("button", { className: "ba-btn ba-btn-primary", onClick: () => { overlay.remove(); if (bestOf3 && !activeBoss) bo3State = { A: 0, B: 0, round: 1 }; startArenaBattle(); } }, ["🔄 Rematch"]));
    if (bossAward?.won) {
      const nextBoss = CAMPAIGN_BOSSES.find(b => b.order === (bossAward.boss?.order || 0) + 1);
      if (nextBoss) {
        btnRow.appendChild(el("button", { className: "ba-btn ba-btn-primary", onClick: () => { overlay.remove(); launchBossFight(nextBoss); } }, [`➡️ ${nextBoss.title}`]));
      }
    }
    if (pendingCampaignBossId) {
      btnRow.appendChild(el("button", { className: "ba-btn", onClick: () => { overlay.remove(); activeBoss = null; pendingCampaignBossId = null; stopBattle(); switchTab("ladder"); } }, ["Terug naar Ladder"]));
    } else {
      btnRow.appendChild(el("button", { className: "ba-btn", onClick: () => { overlay.remove(); bo3State = null; stopBattle(); renderArenaTab(); } }, ["Sluiten"]));
    }
    modal.appendChild(btnRow);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) { overlay.remove(); activeBoss = null; pendingCampaignBossId = null; bo3State = null; stopBattle(); renderArenaTab(); } });
  }

  // ─── Ladder Tab ─────────────────────────────────────────────────────────
  function renderLadderTab() {
    const panel = tabPanels.ladder;
    clear(panel);
    campaignProgress = loadCampaign();
    maxUpgradePts = getMaxUpgradePointsForCampaign(campaignProgress);

    // Header stats
    const header = el("div", { className: "ba-ladder-header" });
    const defeatedIds = campaignProgress.defeatedIds || [];
    const defeated = defeatedIds.length;
    const campaignBudget = getBudgetForCampaign(campaignProgress);
    header.appendChild(el("div", { className: "ba-scrap-counter" }, [`⚙️ ${campaignProgress.scrap || 0} Scrap`]));
    header.appendChild(el("div", { className: "ba-progress-text" }, [`${defeated}/10 verslagen`]));
    header.appendChild(el("div", { className: "ba-upgrade-pts" }, [`💰 Budget: ${campaignBudget} Cr · 🔧 Max upg: ${maxUpgradePts}`]));

    // Progress bar
    const progBar = el("div", { className: "ba-progress-bar" });
    const progFill = el("div", { className: "ba-progress-fill", style: `width:${defeated / 10 * 100}%` });
    progBar.appendChild(progFill);
    header.appendChild(progBar);
    panel.appendChild(header);

    // Boss cards grouped by tier
    const grouped = {};
    for (const boss of CAMPAIGN_BOSSES) {
      if (!grouped[boss.tier]) grouped[boss.tier] = [];
      grouped[boss.tier].push(boss);
    }

    for (const tier of TIER_ORDER) {
      const bosses = grouped[tier];
      if (!bosses) continue;
      const section = el("div", { className: "ba-tier-section" });
      section.appendChild(el("h3", { className: "ba-tier-title" }, [TIER_LABELS[tier] || tier]));

      for (const boss of bosses) {
        const isDefeated = defeatedIds.includes(boss.id);
        const card = el("div", { className: `ba-boss-card${isDefeated ? " is-defeated" : ""}` });

        // Boss sprite
        const spriteWrap = el("div", { className: "ba-boss-sprite" });
        const bossChassis = boss.bot?.chassis || "scout";
        const chSpec = getChassis(bossChassis);
        spriteWrap.appendChild(el("img", { src: chSpec?.sprite || `./assets/bot-${bossChassis}.png`, alt: boss.title, className: "ba-boss-img" }));
        card.appendChild(spriteWrap);

        // Boss info
        const info = el("div", { className: "ba-boss-info" });
        info.appendChild(el("h4", { className: "ba-boss-name" }, [`#${boss.order} ${boss.title}`]));
        info.appendChild(el("p", { className: "ba-boss-arena" }, [`🏟 ${getArena(boss.arenaId)?.name || boss.arenaId} · ⚙️ +${boss.rewardScrap} Scrap`]));
        if (boss.quote) info.appendChild(el("p", { className: "ba-boss-quote" }, [`"${boss.quote}"`]));
        if (boss.hint) info.appendChild(el("p", { className: "ba-boss-hint" }, [`💡 ${boss.hint}`]));
        card.appendChild(info);

        // Challenge button (allow rematching defeated bosses too)
        const btnLabel = isDefeated ? "✅ Opnieuw" : "⚔️ Daag uit!";
        const challengeBtn = el("button", {
          className: `ba-btn ba-btn-sm${isDefeated ? " ba-btn-done" : " ba-btn-primary"}`,
          onClick: () => launchBossFight(boss),
        }, [btnLabel]);
        card.appendChild(challengeBtn);

        section.appendChild(card);
      }
      panel.appendChild(section);
    }
  }

  function launchBossFight(boss) {
    if (!bots.length) return;
    arenaBotAId = selectedBotId || bots[0].id;
    activeBoss = boss;
    selectedArenaId = boss.arenaId || "colosseum";
    pendingCampaignBossId = boss.id;
    bo3State = null;

    switchTab("arena");
    startArenaBattle();
  }

  // ─── Garage Tab ─────────────────────────────────────────────────────────
  function renderGarageTab() {
    const panel = tabPanels.garage;
    clear(panel);
    bots = loadRoster();
    if (!bots.length) { bots = resetRoster(); }

    if (!garageDraft || !bots.find(b => b.id === garageDraft.id)) {
      garageDraft = JSON.parse(JSON.stringify(bots.find(b => b.id === selectedBotId) || bots[0]));
    }

    const maxBudget = getBudgetForCampaign(campaignProgress);
    const budgetCheck = isWithinBudget(garageDraft, maxBudget);
    const budgetPct = Math.min(100, Math.round((budgetCheck.total / maxBudget) * 100));
    const budgetStatusClass = !budgetCheck.ok ? "is-over" : budgetPct >= 88 ? "is-warn" : "is-ok";

    // Bot selector row
    const selectorRow = el("div", { className: "ba-garage-selector" });
    const botSel = el("select", { className: "ba-select ba-select-wide" });
    for (const b of bots) {
      const opt = el("option", { value: b.id }, [`${b.name} (${calculateBotCost(b).total} Cr)`]);
      if (b.id === garageDraft.id) opt.selected = true;
      botSel.appendChild(opt);
    }
    botSel.addEventListener("change", () => {
      selectedBotId = botSel.value;
      garageDraft = JSON.parse(JSON.stringify(bots.find(b => b.id === selectedBotId)));
      renderGarageTab();
      playTap();
    });
    selectorRow.appendChild(botSel);

    selectorRow.appendChild(el("button", { className: "ba-btn ba-btn-sm", onClick: () => addNewBot() }, ["+ Nieuw"]));
    panel.appendChild(selectorRow);

    // Live Credits Budget Meter
    const budgetBox = el("div", { className: `ba-budget-box ${budgetStatusClass}` });
    const budgetTop = el("div", { className: "ba-budget-top" }, [
      el("span", { className: "ba-budget-label" }, [`💰 Budget: ${budgetCheck.total} / ${maxBudget} Cr`]),
      el("span", { className: "ba-budget-rem" }, [
        budgetCheck.ok ? `Over: ${budgetCheck.remaining} Cr` : `⚠️ ${budgetCheck.overBy} Cr te duur!`,
      ]),
    ]);
    budgetBox.appendChild(budgetTop);
    const budgetBar = el("div", { className: "ba-bar ba-budget-bar" }, [
      el("div", { className: `ba-bar-fill ba-budget-fill ${budgetStatusClass}`, style: `width:${budgetPct}%` }),
    ]);
    budgetBox.appendChild(budgetBar);
    if (!budgetCheck.ok) {
      budgetBox.appendChild(el("button", {
        className: "ba-btn ba-btn-sm ba-btn-autofit",
        onClick: () => {
          garageDraft = autoFitBudget(garageDraft, maxBudget);
          renderGarageTab();
          playDrop();
        },
      }, ["⚖️ Auto-passend maken"]));
    }
    panel.appendChild(budgetBox);

    // Preview turntable
    const previewWrap = el("div", { className: "ba-preview-wrap" });
    const previewCanvas = el("canvas", { width: "256", height: "256", className: "ba-preview-canvas" });
    previewWrap.appendChild(previewCanvas);
    panel.appendChild(previewWrap);

    // Initialize preview renderer cleanly
    if (previewRenderer && previewRenderer.destroy) previewRenderer.destroy();
    previewRenderer = createBotPreviewRenderer(previewCanvas);
    if (previewRenderer && previewRenderer.setBot) previewRenderer.setBot(garageDraft);

    // Name + accent color
    const nameRow = el("div", { className: "ba-garage-row" });
    const nameInput = el("input", { type: "text", className: "ba-input", value: garageDraft.name || "", placeholder: "Bot naam..." });
    nameInput.addEventListener("input", () => { garageDraft.name = nameInput.value; updatePreview(); });
    nameRow.appendChild(el("label", { className: "ba-field-label" }, ["Naam"]));
    nameRow.appendChild(nameInput);
    panel.appendChild(nameRow);

    // Chassis selector
    const chassisSection = el("div", { className: "ba-garage-section" });
    chassisSection.appendChild(el("h3", { className: "ba-section-title" }, ["Chassis"]));
    const chassisGrid = el("div", { className: "ba-card-grid" });
    for (const ch of CHASSIS) {
      const isSelected = garageDraft.chassis === ch.id;
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.chassis = ch.id; renderGarageTab(); playTap(); },
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [ch.name]),
          el("span", { className: "ba-cost-pill" }, [`${ch.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [`HP ${ch.maxHp} · Snelheid ${ch.speed} · 🔋 ${ch.energyMax}`]),
      ]);
      chassisGrid.appendChild(card);
    }
    chassisSection.appendChild(chassisGrid);
    panel.appendChild(chassisSection);

    // Accent color swatches
    const colorRow = el("div", { className: "ba-garage-row" });
    colorRow.appendChild(el("label", { className: "ba-field-label" }, ["Kleur"]));
    const swatchWrap = el("div", { className: "ba-swatch-row" });
    const colors = ["#6eb5ff", "#f0b45a", "#d46a6a", "#3d9a7a", "#c084fc", "#fb923c", "#22d3ee", "#f472b6"];
    for (const c of colors) {
      const swatch = el("button", {
        className: `ba-swatch${garageDraft.accentColor === c ? " is-active" : ""}`,
        style: `background:${c}`,
        onClick: () => { garageDraft.accentColor = c; renderGarageTab(); playTap(); },
      });
      swatchWrap.appendChild(swatch);
    }
    colorRow.appendChild(swatchWrap);
    panel.appendChild(colorRow);

    // Sensors (max 3)
    const sensorSection = el("div", { className: "ba-garage-section" });
    sensorSection.appendChild(el("h3", { className: "ba-section-title" }, [`Sensoren (${garageDraft.sensors?.length || 0}/${MAX_SENSORS})`]));
    const sensorGrid = el("div", { className: "ba-card-grid" });
    for (const s of SENSORS) {
      const isSelected = garageDraft.sensors?.includes(s.id);
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => toggleSensor(s.id),
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [s.name]),
          el("span", { className: "ba-cost-pill" }, [`${s.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [s.description || ""]),
      ]);
      sensorGrid.appendChild(card);
    }
    sensorSection.appendChild(sensorGrid);
    panel.appendChild(sensorSection);

    // Drivetrain
    const driveSection = el("div", { className: "ba-garage-section" });
    driveSection.appendChild(el("h3", { className: "ba-section-title" }, ["Aandrijving"]));
    const driveGrid = el("div", { className: "ba-card-grid" });
    for (const d of DRIVETRAINS) {
      const isSelected = garageDraft.drivetrain === d.id;
      const driveTags = [];
      if (d.iceGrip >= 0.8) driveTags.push({ type: "ice", label: "IJs-grip" });
      if (d.mudResist >= 0.8) driveTags.push({ type: "swamp", label: "Modder-vrij" });
      if (d.lavaResist >= 0.5) driveTags.push({ type: "lava", label: "Lava -65%" });
      if (d.canDash) driveTags.push({ type: "turbo", label: "Dash" });
      // Capability badges
      const capBadges = [];
      if (d.canReverse) capBadges.push("Kan achteruit");
      else capBadges.push("Alleen vooruit");
      if (d.canStrafe) capBadges.push("Kan strafe");
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.drivetrain = d.id; renderGarageTab(); playTap(); },
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [d.name]),
          el("span", { className: "ba-cost-pill" }, [`${d.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [d.description || ""]),
        driveTags.length ? el("div", { className: "ba-terrain-tags" }, driveTags.map(t => el("span", { className: `ba-badge ba-badge-${t.type}` }, [t.label]))) : null,
        el("div", { className: "ba-cap-badges" }, capBadges.map(c => el("span", { className: "ba-badge ba-badge-cap" }, [c]))),
      ]);
      driveGrid.appendChild(card);
    }
    driveSection.appendChild(driveGrid);
    panel.appendChild(driveSection);

    // Mobility Upgrades (Mobiliteit-Upgrades)
    if (!Array.isArray(garageDraft.mobilityExtras)) garageDraft.mobilityExtras = [];

    function toggleMobilityExtra(id) {
      if (garageDraft.mobilityExtras.includes(id)) {
        garageDraft.mobilityExtras = garageDraft.mobilityExtras.filter(mid => mid !== id);
      } else {
        garageDraft.mobilityExtras.push(id);
      }
      renderGarageTab();
      playTap();
    }

    const mobSection = el("div", { className: "ba-garage-section" });
    mobSection.appendChild(el("h3", { className: "ba-section-title" }, ["Mobiliteit-Upgrades"]));
    const mobGrid = el("div", { className: "ba-card-grid" });
    for (const me of MOBILITY_EXTRAS) {
      const isOwned = garageDraft.mobilityExtras.includes(me.id);
      const card = el("button", {
        className: `ba-part-card ba-mobility-card${isOwned ? " is-selected" : ""}`,
        onClick: () => toggleMobilityExtra(me.id),
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [me.name]),
          el("span", { className: "ba-cost-pill" }, [`${me.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [me.description || ""]),
        el("div", { className: "ba-mobility-status" }, [isOwned ? "✅ Geïnstalleerd" : "❌ Niet geïnstalleerd"]),
      ]);
      mobGrid.appendChild(card);
    }
    mobSection.appendChild(mobGrid);
    panel.appendChild(mobSection);

    // Weapon
    const weaponSection = el("div", { className: "ba-garage-section" });
    weaponSection.appendChild(el("h3", { className: "ba-section-title" }, ["Wapen"]));
    const weaponGrid = el("div", { className: "ba-card-grid" });
    for (const w of WEAPONS) {
      const isSelected = garageDraft.weapon === w.id;
      const ammoTag = w.maxAmmo === null ? "🔫 ∞" : `🔫 ${w.maxAmmo}`;
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.weapon = w.id; renderGarageTab(); playTap(); },
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [w.name]),
          el("span", { className: "ba-cost-pill" }, [`${w.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [w.description || ""]),
        el("div", { className: "ba-terrain-tags" }, [
          el("span", { className: "ba-badge ba-badge-turbo" }, [ammoTag]),
          el("span", { className: "ba-badge ba-badge-energy" }, [`🔋 ${w.energyCost}/schot`]),
        ]),
      ]);
      weaponGrid.appendChild(card);
    }
    weaponSection.appendChild(weaponGrid);
    panel.appendChild(weaponSection);

    // Shield
    const shieldSection = el("div", { className: "ba-garage-section" });
    shieldSection.appendChild(el("h3", { className: "ba-section-title" }, ["Schild/Pantser"]));
    const shieldGrid = el("div", { className: "ba-card-grid" });
    for (const sh of SHIELDS) {
      const isSelected = garageDraft.shield === sh.id;
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.shield = sh.id; renderGarageTab(); playTap(); },
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [sh.name]),
          el("span", { className: "ba-cost-pill" }, [`${sh.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [sh.description || ""]),
      ]);
      shieldGrid.appendChild(card);
    }
    shieldSection.appendChild(shieldGrid);
    panel.appendChild(shieldSection);

    // Module (Hulp-Actuator)
    const moduleSection = el("div", { className: "ba-garage-section" });
    moduleSection.appendChild(el("h3", { className: "ba-section-title" }, ["Hulp-Actuator"]));
    const moduleGrid = el("div", { className: "ba-card-grid" });
    for (const m of MODULES) {
      const isSelected = garageDraft.module === m.id;
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.module = m.id; renderGarageTab(); playTap(); },
      }, [
        el("div", { className: "ba-part-head" }, [
          el("span", { className: "ba-part-name" }, [m.name]),
          el("span", { className: "ba-cost-pill" }, [`${m.cost} Cr`]),
        ]),
        el("span", { className: "ba-part-desc" }, [m.description || ""]),
      ]);
      moduleGrid.appendChild(card);
    }
    moduleSection.appendChild(moduleGrid);
    panel.appendChild(moduleSection);

    // Upgrade points
    const upgradeSection = el("div", { className: "ba-garage-section" });
    upgradeSection.appendChild(el("h3", { className: "ba-section-title" }, [`Upgrade-punten (${UPGRADE_POINT_COST} Cr/pt)`]));
    const upgrades = garageDraft.upgrades || { hp: 0, speed: 0, damage: 0, energy: 0 };
    const totalSpent = (upgrades.hp || 0) + (upgrades.speed || 0) + (upgrades.damage || 0) + (upgrades.energy || 0);
    upgradeSection.appendChild(el("p", { className: "ba-upgrade-info" }, [`Punten gebruikt: ${totalSpent}/${maxUpgradePts} · Energie vergroot ook Batterij & Magazijn!`]));

    const upgLabels = { hp: "HP", speed: "SNELHEID", damage: "SCHADE", energy: "BATTERIJ/AMMO" };
    for (const key of ["hp", "speed", "damage", "energy"]) {
      const row = el("div", { className: "ba-upgrade-row" });
      row.appendChild(el("span", { className: "ba-upgrade-label" }, [upgLabels[key]]));
      const minusBtn = el("button", { className: "ba-btn ba-btn-sm", onClick: () => adjustUpgrade(key, -1) }, ["−"]);
      row.appendChild(minusBtn);
      row.appendChild(el("span", { className: "ba-upgrade-val" }, [String(upgrades[key] || 0)]));
      const plusBtn = el("button", { className: "ba-btn ba-btn-sm", onClick: () => adjustUpgrade(key, 1) }, ["+"]);
      row.appendChild(plusBtn);
      upgradeSection.appendChild(row);
    }
    panel.appendChild(upgradeSection);

    // Stat bars
    const statSection = el("div", { className: "ba-garage-section" });
    statSection.appendChild(el("h3", { className: "ba-section-title" }, ["Stats"]));
    const stats = computeGarageStats(garageDraft);
    for (const [label, value, max, text] of [
      ["HP", stats.hp, 320, String(stats.hp)],
      ["Snelheid", stats.speed, 220, String(stats.speed)],
      ["Schade", stats.damage, 60, String(stats.damage)],
      ["Schild", stats.shield, 80, String(stats.shield)],
      ["Batterij", stats.battery, 200, `${stats.battery} Wh`],
      ["Munitie", stats.ammo === null ? 24 : stats.ammo, 36, stats.ammo === null ? "∞" : `${stats.ammo}`],
    ]) {
      const barRow = el("div", { className: "ba-stat-row" });
      barRow.appendChild(el("span", { className: "ba-stat-label" }, [label]));
      const bar = el("div", { className: "ba-bar ba-bar-stat" });
      bar.appendChild(el("div", { className: "ba-bar-fill ba-bar-fill-stat", style: `width:${Math.min(100, value / max * 100)}%` }));
      barRow.appendChild(bar);
      barRow.appendChild(el("span", { className: "ba-stat-val" }, [text]));
      statSection.appendChild(barRow);
    }
    panel.appendChild(statSection);

    // Action buttons
    const actionRow = el("div", { className: "ba-garage-actions" });
    actionRow.appendChild(el("button", {
      className: `ba-btn ba-btn-primary${!budgetCheck.ok ? " is-over-budget" : ""}`,
      disabled: !budgetCheck.ok || undefined,
      onClick: () => saveGarageBot(),
    }, [budgetCheck.ok ? "💾 Opslaan" : `⚠️ Over budget (+${budgetCheck.overBy} Cr)`]));
    actionRow.appendChild(el("button", { className: "ba-btn", disabled: !budgetCheck.ok || undefined, onClick: () => testGarageBot() }, ["⚔️ Test in Arena"]));
    actionRow.appendChild(el("button", { className: "ba-btn", onClick: () => duplicateGarageBot() }, ["📋 Dupliceer"]));
    actionRow.appendChild(el("button", { className: "ba-btn", onClick: () => shareGarageCode() }, ["📤 Deel Code"]));
    actionRow.appendChild(el("button", { className: "ba-btn", onClick: () => importGarageCode() }, ["📥 Import Code"]));
    actionRow.appendChild(el("button", { className: "ba-btn ba-btn-danger", onClick: () => deleteGarageBot() }, ["🗑 Verwijder"]));
    actionRow.appendChild(el("button", { className: "ba-btn", onClick: () => resetGarageBots() }, ["🔄 Starters"]));
    panel.appendChild(actionRow);
  }

  function toggleSensor(sensorId) {
    if (!garageDraft.sensors) garageDraft.sensors = [];
    const idx = garageDraft.sensors.indexOf(sensorId);
    if (idx >= 0) {
      garageDraft.sensors.splice(idx, 1);
    } else {
      if (garageDraft.sensors.length >= MAX_SENSORS) { playError(); return; }
      garageDraft.sensors.push(sensorId);
    }
    renderGarageTab();
    playTap();
  }

  function adjustUpgrade(key, delta) {
    if (!garageDraft.upgrades) garageDraft.upgrades = { hp: 0, speed: 0, damage: 0, energy: 0 };
    const totalSpent = Object.values(garageDraft.upgrades).reduce((a, b) => a + b, 0);
    const newVal = (garageDraft.upgrades[key] || 0) + delta;
    if (newVal < 0) return;
    if (delta > 0 && totalSpent >= maxUpgradePts) { playError(); return; }
    garageDraft.upgrades[key] = newVal;
    renderGarageTab();
    playTap();
  }

  function computeGarageStats(bot) {
    const chassis = getChassis(bot.chassis);
    const weapon = getWeapon(bot.weapon);
    const drive = getDrivetrain(bot.drivetrain);
    const shield = getShield(bot.shield);
    const upgrades = bot.upgrades || {};
    return {
      hp: Math.round((chassis?.maxHp || 100) * (1 + (upgrades.hp || 0) * 0.15)),
      speed: Math.round((chassis?.speed || 100) * (drive?.speedMult || 1) * (1 + (upgrades.speed || 0) * 0.08)),
      damage: Math.round((weapon?.damage || 12) * (1 + (upgrades.damage || 0) * 0.12)),
      shield: shield?.shieldMax || 0,
      battery: Math.round((chassis?.energyMax || 100) * (1 + (upgrades.energy || 0) * 0.2)),
      ammo: weapon?.maxAmmo === null ? null : Math.round((weapon?.maxAmmo || 16) * (1 + (upgrades.energy || 0) * 0.25)),
    };
  }

  function updatePreview() {
    if (previewRenderer && previewRenderer.setBot) previewRenderer.setBot(garageDraft);
  }

  function addNewBot() {
    const newBot = {
      id: uid(),
      name: `Nieuwe Bot ${bots.length + 1}`,
      chassis: "scout",
      drivetrain: "wheels",
      sensors: ["radar", "lidar"],
      weapon: "plasma",
      shield: "energy_shield",
      module: "turbo",
      accentColor: "#6eb5ff",
      upgrades: { hp: 0, speed: 0, damage: 0, energy: 0 },
      program: [
        { condition: "in_hazard", action: "evade_hazard" },
        { condition: "always", action: "roam_attack" },
      ],
    };
    bots = upsertBot(bots, newBot);
    saveRoster(bots);
    selectedBotId = newBot.id;
    garageDraft = JSON.parse(JSON.stringify(newBot));
    renderGarageTab();
    playDrop();
  }

  function saveGarageBot() {
    if (!garageDraft.name?.trim()) { playError(); return; }
    const maxBudget = getBudgetForCampaign(campaignProgress);
    if (!isWithinBudget(garageDraft, maxBudget).ok) { playError(); return; }
    const draftCopy = JSON.parse(JSON.stringify(garageDraft));
    if (!Array.isArray(draftCopy.program) || draftCopy.program.length === 0) {
      draftCopy.program = [{ condition: "always", action: "roam_attack" }];
    }
    const res = validateBotConfig(draftCopy);
    if (!res.valid || !res.config) { playError(); return; }
    bots = upsertBot(bots, res.config);
    saveRoster(bots);
    selectedBotId = res.config.id;
    garageDraft = JSON.parse(JSON.stringify(res.config));
    renderGarageTab();
    playWin();
    haptic(10);
  }

  function testGarageBot() {
    saveGarageBot();
    arenaBotAId = selectedBotId;
    arenaBotBId = bots.find(b => b.id !== selectedBotId)?.id || selectedBotId;
    switchTab("arena");
  }

  function duplicateGarageBot() {
    saveGarageBot();
    const newBots = duplicateBot(bots, selectedBotId);
    bots = newBots;
    saveRoster(bots);
    selectedBotId = bots[bots.length - 1].id;
    garageDraft = JSON.parse(JSON.stringify(bots.find(b => b.id === selectedBotId)));
    renderGarageTab();
    playDrop();
  }

  function shareGarageCode() {
    saveGarageBot();
    const bot = bots.find(b => b.id === selectedBotId);
    if (!bot) return;
    const code = exportBotCode(bot);
    navigator.clipboard?.writeText(code).then(() => {
      alert("Bot-code gekopieerd! 📋");
    }).catch(() => {
      prompt("Kopieer deze code:", code);
    });
  }

  function importGarageCode() {
    const code = prompt("Plak bot-code:");
    if (!code) return;
    try {
      const imported = importBotCode(code);
      imported.id = uid(); // New ID to avoid conflicts
      bots.push(imported);
      saveRoster(bots);
      selectedBotId = imported.id;
      garageDraft = JSON.parse(JSON.stringify(imported));
      renderGarageTab();
      playWin();
    } catch (e) {
      playError();
      alert("Ongeldige bot-code!");
    }
  }

  function deleteGarageBot() {
    if (bots.length <= 1) { playError(); return; }
    if (!confirm(`Verwijder ${garageDraft.name}?`)) return;
    bots = deleteBot(bots, selectedBotId);
    saveRoster(bots);
    selectedBotId = bots[0].id;
    garageDraft = JSON.parse(JSON.stringify(bots[0]));
    renderGarageTab();
  }

  function resetGarageBots() {
    if (!confirm("Reset alle bots naar standaard?")) return;
    bots = resetRoster();
    saveRoster(bots);
    selectedBotId = bots[0].id;
    garageDraft = JSON.parse(JSON.stringify(bots[0]));
    renderGarageTab();
  }

  // ─── Code Tab ───────────────────────────────────────────────────────────
  function renderCodeTab() {
    const panel = tabPanels.code;
    clear(panel);
    bots = loadRoster();
    if (!bots.length) return;

    const bot = bots.find(b => b.id === codeBotId) || bots[0];
    codeBotId = bot.id;

    // Bot selector
    const selRow = el("div", { className: "ba-garage-selector" });
    const botSel = el("select", { className: "ba-select ba-select-wide" });
    for (const b of bots) {
      const opt = el("option", { value: b.id }, [b.name]);
      if (b.id === codeBotId) opt.selected = true;
      botSel.appendChild(opt);
    }
    botSel.addEventListener("change", () => { codeBotId = botSel.value; renderCodeTab(); playTap(); });
    selRow.appendChild(botSel);
    panel.appendChild(selRow);

    // Installed sensor/actuator pills
    const pillsWrap = el("div", { className: "ba-pills-wrap" });
    pillsWrap.appendChild(el("h4", {}, ["Geïnstalleerd:"]));
    const pills = el("div", { className: "ba-pills" });

    // Sensor pills
    for (const sId of bot.sensors || []) {
      const s = getSensor(sId);
      if (s) pills.appendChild(el("span", { className: "ba-pill ba-pill-sensor" }, [`📡 ${s.name}`]));
    }
    // Actuator pills
    const w = getWeapon(bot.weapon);
    if (w) pills.appendChild(el("span", { className: "ba-pill ba-pill-weapon" }, [`⚔️ ${w.name}`]));
    const m = getModule(bot.module);
    if (m) pills.appendChild(el("span", { className: "ba-pill ba-pill-module" }, [`🔧 ${m.name}`]));
    const d = getDrivetrain(bot.drivetrain);
    if (d) pills.appendChild(el("span", { className: "ba-pill ba-pill-drive" }, [`⚙️ ${d.name}`]));
    // Mobility extras pills
    for (const meId of bot.mobilityExtras || []) {
      const me = getMobilityExtra(meId);
      if (me) pills.appendChild(el("span", { className: "ba-pill ba-pill-mobility" }, [`🔩 ${me.name}`]));
    }

    pillsWrap.appendChild(pills);
    panel.appendChild(pillsWrap);

    // Presets
    const presetSection = el("div", { className: "ba-garage-section" });
    presetSection.appendChild(el("h3", { className: "ba-section-title" }, ["Presets"]));
    const presetGrid = el("div", { className: "ba-preset-grid" });
    for (const preset of PROGRAM_PRESETS) {
      presetGrid.appendChild(el("button", {
        className: "ba-btn ba-btn-sm ba-preset-btn",
        onClick: () => applyPreset(preset),
      }, [preset.name || preset.id]));
    }
    presetSection.appendChild(presetGrid);
    panel.appendChild(presetSection);

    // Rule editor
    const rules = sanitizeRules(bot.program || []);
    const unlockedConds = new Set(getUnlockedConditions(bot));
    const unlockedActs = new Set(getUnlockedActions(bot));
    const sensorBadgeNames = {
      basic: "Basis",
      radar: "📡 Radar",
      lidar: "🗺️ Lidar",
      threat: "⚡ Dreiging",
      diag: "💚 Diag",
    };
    const ruleList = el("div", { className: "ba-rule-list" });

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      const condMeta = CONDITION_META[rule.condition] || {};
      const actMeta = ACTION_META[rule.action] || {};
      const check = isRuleUnlocked(rule, bot);

      const card = el("div", { className: `ba-rule-card${check.unlocked ? "" : " is-locked"}` });

      // Priority + Sensor/Actuator badge
      card.appendChild(el("span", { className: "ba-rule-priority" }, [`#${i + 1}`]));
      const reqBadgeLabel = sensorBadgeNames[condMeta.sensor] || "Basis";
      card.appendChild(el("span", { className: `ba-rule-sensor-badge${check.missingSensor ? " is-missing" : ""}` }, [reqBadgeLabel]));
      if (actMeta.requiresActuator) {
        let actNeed = "💣 Mijnen";
        if (actMeta.requiresActuator.value === "jumpjets") actNeed = "🚀 Spring-Poten";
        else if (actMeta.requiresActuator.field === "mobility") actNeed = `🔩 ${getMobilityExtra(actMeta.requiresActuator.value)?.name || actMeta.requiresActuator.value}`;
        card.appendChild(el("span", { className: `ba-rule-sensor-badge${check.missingActuator ? " is-missing" : ""}` }, [actNeed]));
      }

      // Condition dropdown
      const condSel = el("select", { className: "ba-select ba-rule-sel" });
      for (const cId of CONDITION_ORDER) {
        const meta = CONDITION_META[cId];
        if (!meta) continue;
        const lockPrefix = unlockedConds.has(cId) ? "" : "🔒 ";
        const opt = el("option", { value: cId }, [`${lockPrefix}${meta.label || cId}`]);
        if (cId === rule.condition) opt.selected = true;
        condSel.appendChild(opt);
      }
      condSel.addEventListener("change", () => { rules[i].condition = condSel.value; saveCodeRules(bot, rules); renderCodeTab(); });
      card.appendChild(condSel);

      // Arrow
      card.appendChild(el("span", { className: "ba-rule-arrow" }, ["→"]));

      // Action dropdown
      const actSel = el("select", { className: "ba-select ba-rule-sel" });
      for (const aId of ACTION_ORDER) {
        const meta = ACTION_META[aId];
        if (!meta) continue;
        const lockPrefix = unlockedActs.has(aId) ? "" : "🔒 ";
        const opt = el("option", { value: aId }, [`${lockPrefix}${meta.label || aId}`]);
        if (aId === rule.action) opt.selected = true;
        actSel.appendChild(opt);
      }
      actSel.addEventListener("change", () => { rules[i].action = actSel.value; saveCodeRules(bot, rules); renderCodeTab(); });
      card.appendChild(actSel);

      // Delete button
      card.appendChild(el("button", {
        className: "ba-btn ba-btn-sm ba-btn-danger ba-rule-delete",
        onClick: () => { rules.splice(i, 1); saveCodeRules(bot, rules); renderCodeTab(); },
      }, ["✕"]));

      // Warning + 1-tap Install button for locked rules
      if (!check.unlocked) {
        const warningWrap = el("div", { className: "ba-rule-warning" });
        const missing = getMissingParts(check);
        const missingLabel = missing.map(m => m.name).join(", ");
        warningWrap.appendChild(el("span", { className: "ba-rule-warn-text" }, [`⚠️ Ontbreekt: ${missingLabel || "sensor/actuator"}`]));
        if (missing.length) {
          warningWrap.appendChild(el("button", {
            className: "ba-btn ba-btn-sm ba-btn-install",
            onClick: () => installMissingParts(bot, missing),
          }, [`+ Installeer ${missing[0].name}`]));
        }
        card.appendChild(warningWrap);
      }

      ruleList.appendChild(card);
    }

    panel.appendChild(ruleList);

    // Add rule button
    panel.appendChild(el("button", {
      className: "ba-btn ba-btn-primary ba-add-rule-btn",
      onClick: () => { rules.push({ condition: CONDITION_ORDER[0], action: ACTION_ORDER[0] }); saveCodeRules(bot, rules); renderCodeTab(); },
    }, ["+ Regel toevoegen"]));

    // Test button
    panel.appendChild(el("button", {
      className: "ba-btn ba-btn-primary",
      onClick: () => {
        saveCodeRules(bot, rules);
        arenaBotAId = bot.id;
        arenaBotBId = bots.find(b => b.id !== bot.id)?.id || bot.id;
        activeBoss = null;
        pendingCampaignBossId = null;
        switchTab("arena");
      },
    }, ["⚔️ Test tactiek in Arena"]));
  }

  function applyPreset(preset) {
    const bot = bots.find(b => b.id === codeBotId);
    if (!bot) return;
    bot.program = sanitizeRules(preset.rules || preset.program || []);
    bots = upsertBot(bots, bot);
    saveRoster(bots);
    renderCodeTab();
    playDrop();
  }

  function saveCodeRules(bot, rules) {
    bot.program = sanitizeRules(rules);
    bots = upsertBot(bots, bot);
    saveRoster(bots);
  }

  function getMissingParts(unlockCheck) {
    const missing = [];
    if (unlockCheck.missingSensor) {
      const s = getSensor(unlockCheck.missingSensor);
      if (s) missing.push({ type: "sensor", id: s.id, name: s.name });
    }
    if (unlockCheck.missingActuator) {
      const [field, val] = unlockCheck.missingActuator.split(":");
      if (field === "module") {
        const m = getModule(val);
        if (m) missing.push({ type: "module", id: m.id, name: m.name });
      } else if (field === "drivetrain") {
        const d = getDrivetrain(val);
        if (d) missing.push({ type: "drivetrain", id: d.id, name: d.name });
      } else if (field === "mobility") {
        const me = getMobilityExtra(val);
        if (me) missing.push({ type: "mobility", id: me.id, name: me.name });
      }
    }
    return missing;
  }

  function installMissingParts(bot, missing) {
    for (const part of missing) {
      if (part.type === "sensor") {
        if (!Array.isArray(bot.sensors)) bot.sensors = [];
        if (!bot.sensors.includes(part.id)) {
          if (bot.sensors.length >= MAX_SENSORS) bot.sensors.shift();
          bot.sensors.push(part.id);
        }
      } else if (part.type === "module") {
        bot.module = part.id;
      } else if (part.type === "drivetrain") {
        bot.drivetrain = part.id;
      } else if (part.type === "mobility") {
        // Handle mobility extras like strafe_thrusters, reverse_gear
        if (!Array.isArray(bot.mobilityExtras)) bot.mobilityExtras = [];
        if (!bot.mobilityExtras.includes(part.id)) {
          bot.mobilityExtras.push(part.id);
        }
      }
    }
    bots = upsertBot(bots, bot);
    saveRoster(bots);
    if (garageDraft && garageDraft.id === bot.id) {
      garageDraft = JSON.parse(JSON.stringify(bot));
    }
    renderCodeTab();
    playWin();
    haptic(10);
  }

  // ─── Initial render ─────────────────────────────────────────────────────
  renderArenaTab();
}