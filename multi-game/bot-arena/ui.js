// Bot Arena 2.0 — Mobile-first studio UI (4 tabs: Arena, Ladder, Garage, Code)
import { CHASSIS, WEAPONS, MODULES, SENSORS, DRIVETRAINS, SHIELDS, MAX_SENSORS, getChassis, getWeapon, getModule, getSensor, getDrivetrain, getShield } from "./parts.js";
import { ARENAS, getArena } from "./arenas.js";
import { CONDITION_META, ACTION_META, PROGRAM_PRESETS, sanitizeRules, validateBotConfig, getUnlockedConditions, getUnlockedActions, isRuleUnlocked } from "./program.js";
import { createBattle, stepBattle, analyzeBattle } from "./sim.js";
import { loadRoster, saveRoster, upsertBot, duplicateBot, deleteBot, resetRoster, exportBotCode, importBotCode } from "./roster.js";
import { CAMPAIGN_BOSSES, loadCampaign, recordCampaignResult, getMaxUpgradePointsForCampaign } from "./campaign.js";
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
  let powerUpsEnabled = false;
  let bestOf3 = false;
  let battleSim = null;
  let battleRunning = false;
  let battleSpeed = 1;
  let sensorOverlayOn = false;
  let arenaRenderer = null;
  let animFrameId = null;
  let lastTimestamp = 0;
  let pendingCampaignBossId = null;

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
      const botA = getBattleBot(arenaBotAId);
      const botB = getBattleBot(arenaBotBId);
      fightBanner.appendChild(el("span", { className: "ba-fight-banner-text" }, [`${botDisplayName(botA)} vs ${botDisplayName(botB)} · ${getArena(selectedArenaId)?.name || ""} `]));
      fightBanner.appendChild(el("button", { className: "ba-btn ba-btn-sm", onClick: () => { stopBattle(); renderArenaTab(); } }, ["Wijzig"]));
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
    botPickerRow.appendChild(createBotPicker("Bot B", arenaBotBId, (id) => { arenaBotBId = id; renderArenaTab(); }));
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
    const startBtn = el("button", { className: "ba-btn ba-btn-primary ba-btn-start", onClick: () => startArenaBattle() }, ["⚔️ Start Gevecht!"]);
    setupPanel.appendChild(startBtn);

    // Battle area (canvas + HUD)
    const battleArea = el("div", { className: `ba-battle-area${battleRunning ? " is-fighting" : ""}` });
    panel.appendChild(battleArea);

    if (battleRunning && battleSim) {
      renderBattleHUD(battleArea);
    }
  }

  function getBattleBot(id) { return bots.find(b => b.id === id) || bots[0]; }

  function getArenaBadges(arena) {
    const badges = [];
    if (!arena.terrains) return badges;
    const seen = new Set();
    for (const t of arena.terrains) {
      for (const eff of Object.keys(t.effects || {})) {
        if (seen.has(eff)) continue;
        seen.add(eff);
        if (eff === "speed" && t.effects.speed < 1) badges.push({ type: "ice", label: "IJs" });
        else if (eff === "energy_drain") badges.push({ type: "lava", label: "Lava" });
        else if (eff === "damage") badges.push({ type: "swamp", label: "Modder" });
        else if (eff === "speed_boost") badges.push({ type: "turbo", label: "Turbo" });
        else if (eff === "energy_regen") badges.push({ type: "energy", label: "Energie" });
      }
    }
    return badges;
  }

  function createBotPicker(label, selectedId, onChange) {
    const wrap = el("div", { className: "ba-bot-picker" });
    wrap.appendChild(el("label", { className: "ba-picker-label" }, [label]));
    const sel = el("select", { className: "ba-select", "aria-label": label });
    for (const b of bots) {
      const opt = el("option", { value: b.id }, [b.name]);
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
    const botA = getBattleBot(arenaBotAId);
    const botB = getBattleBot(arenaBotBId);
    if (!botA || !botB) return;
    stopBattle();
    battleSim = createBattle(botA, botB, selectedArenaId, { powerUps: powerUpsEnabled });
    battleRunning = true;
    sensorOverlayOn = false;
    playMatch();
    haptic(15);
    renderArenaTab();
    startBattleLoop();
  }

  function startBattleLoop() {
    lastTimestamp = 0;
    const canvasWrap = document.querySelector(".ba-canvas-wrap");
    if (canvasWrap) {
      arenaRenderer = createArenaRenderer(canvasWrap.querySelector("canvas") || canvasWrap);
    }
    animFrameId = requestAnimationFrame(battleTick);
  }

  function battleTick(timestamp) {
    if (!battleRunning || !battleSim) return;
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    const dt = Math.min(rawDt, 0.05) * battleSpeed;

    stepBattle(battleSim, dt);

    // Render
    const canvasWrap = document.querySelector(".ba-canvas-wrap");
    if (canvasWrap && arenaRenderer) {
      arenaRenderer.render(battleSim, { sensorOverlay: sensorOverlayOn });
    }

    updateBattleHUD();

    if (battleSim.over) {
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

    // Campaign award
    if (pendingCampaignBossId) {
      const won = winner === "A";
      campaignProgress = recordCampaignResult(campaignProgress, pendingCampaignBossId, won);
      maxUpgradePts = getMaxUpgradePointsForCampaign(campaignProgress);
      pendingCampaignBossId = null;
    }

    showPostMatchModal(analysis, winner);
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
    for (const spd of [1, 2, 4]) {
      playback.appendChild(el("button", {
        className: `ba-btn ba-btn-sm${battleSpeed === spd ? " is-active" : ""}`,
        onClick: () => { battleSpeed = spd; renderArenaTab(); },
      }, [`${spd}×`]));
    }
    playback.appendChild(el("button", {
      className: "ba-btn ba-btn-sm",
      onClick: () => { sensorOverlayOn = !sensorOverlayOn; playTap(); },
    }, ["📡 Sensoren"]));
    playback.appendChild(el("button", {
      className: "ba-btn ba-btn-sm ba-btn-danger",
      onClick: () => { stopBattle(); renderArenaTab(); },
    }, ["⏹ Stop"]));
    container.appendChild(playback);

    // Battle log
    const logEl = el("div", { className: "ba-battle-log" });
    if (battleSim && battleSim.log) {
      for (const entry of battleSim.log.slice(-8)) {
        logEl.appendChild(el("div", { className: "ba-log-entry" }, [entry]));
      }
    }
    container.appendChild(logEl);
  }

  function createBotHUD(side) {
    const bot = side === "A" ? getBattleBot(arenaBotAId) : getBattleBot(arenaBotBId);
    const state = battleSim?.[side === "A" ? "botA" : "botB"];
    if (!state) return el("div", { className: "ba-hud-side" });

    const wrap = el("div", { className: "ba-hud-side" });
    wrap.appendChild(el("span", { className: "ba-hud-name", style: `color:${botAccent(bot)}` }, [botDisplayName(bot)]));

    // HP bar
    const hpBar = el("div", { className: "ba-bar ba-bar-hp" });
    const hpFill = el("div", { className: "ba-bar-fill ba-bar-fill-hp", style: `width:${Math.max(0, state.hp / state.maxHp * 100)}%` });
    hpBar.appendChild(hpFill);
    wrap.appendChild(el("span", { className: "ba-bar-label" }, [`HP ${Math.ceil(state.hp)}/${state.maxHp}`]));
    wrap.appendChild(hpBar);

    // Shield bar
    if (state.maxShield > 0) {
      const shBar = el("div", { className: "ba-bar ba-bar-shield" });
      const shFill = el("div", { className: "ba-bar-fill ba-bar-fill-shield", style: `width:${Math.max(0, state.shield / state.maxShield * 100)}%` });
      shBar.appendChild(shFill);
      wrap.appendChild(el("span", { className: "ba-bar-label" }, [`🛡 ${Math.ceil(state.shield)}/${state.maxShield}`]));
      wrap.appendChild(shBar);
    }

    // Energy bar
    const enBar = el("div", { className: "ba-bar ba-bar-energy" });
    const enFill = el("div", { className: "ba-bar-fill ba-bar-fill-energy", style: `width:${Math.max(0, state.energy / state.maxEnergy * 100)}%` });
    enBar.appendChild(enFill);
    wrap.appendChild(el("span", { className: "ba-bar-label" }, [`⚡ ${Math.ceil(state.energy)}/${state.maxEnergy}`]));
    wrap.appendChild(enBar);

    // Active rule
    if (state.activeRule) {
      const condLabel = CONDITION_META[state.activeRule.condition]?.label || state.activeRule.condition;
      const actLabel = ACTION_META[state.activeRule.action]?.label || state.activeRule.action;
      wrap.appendChild(el("span", { className: "ba-active-rule" }, [`ALS ${condLabel} → DAN ${actLabel}`]));
    }

    return wrap;
  }

  function updateBattleHUD() {
    // Update bar widths in place for performance
    const hudSides = document.querySelectorAll(".ba-hud-side");
    if (hudSides.length < 2 || !battleSim) return;
    ["A", "B"].forEach((side, i) => {
      const state = battleSim[side === "A" ? "botA" : "botB"];
      if (!state) return;
      const sideEl = hudSides[i];
      const bars = sideEl.querySelectorAll(".ba-bar-fill");
      let barIdx = 0;
      // HP bar
      if (bars[barIdx]) bars[barIdx].style.width = `${Math.max(0, state.hp / state.maxHp * 100)}%`;
      barIdx++;
      // Shield bar (if exists)
      if (state.maxShield > 0 && bars[barIdx]) { bars[barIdx].style.width = `${Math.max(0, state.shield / state.maxShield * 100)}%`; barIdx++; }
      // Energy bar
      if (bars[barIdx]) bars[barIdx].style.width = `${Math.max(0, state.energy / state.maxEnergy * 100)}%`;

      // Update labels
      const labels = sideEl.querySelectorAll(".ba-bar-label");
      let lblIdx = 0;
      if (labels[lblIdx]) labels[lblIdx].textContent = `HP ${Math.ceil(state.hp)}/${state.maxHp}`;
      lblIdx++;
      if (state.maxShield > 0 && labels[lblIdx]) { labels[lblIdx].textContent = `🛡 ${Math.ceil(state.shield)}/${state.maxShield}`; lblIdx++; }
      if (labels[lblIdx]) labels[lblIdx].textContent = `⚡ ${Math.ceil(state.energy)}/${state.maxEnergy}`;
    });

    // Update log
    const logEl = document.querySelector(".ba-battle-log");
    if (logEl && battleSim?.log) {
      clear(logEl);
      for (const entry of battleSim.log.slice(-8)) {
        logEl.appendChild(el("div", { className: "ba-log-entry" }, [entry]));
      }
    }
  }

  function showPostMatchModal(analysis, winner) {
    const overlay = el("div", { className: "ba-modal-overlay" });
    const modal = el("div", { className: "ba-modal" });

    const titleText = winner === "A" ? `${botDisplayName(getBattleBot(arenaBotAId))} wint! 🏆` : winner === "B" ? `${botDisplayName(getBattleBot(arenaBotBId))} wint! 🏆` : "Gelijkspel! 🤝";
    modal.appendChild(el("h2", { className: "ba-modal-title" }, [titleText]));

    // Analysis details
    if (analysis) {
      const details = el("div", { className: "ba-analysis" });

      // Damage breakdown
      for (const side of ["A", "B"]) {
        const data = analysis[side];
        if (!data) continue;
        const botName = side === "A" ? botDisplayName(getBattleBot(arenaBotAId)) : botDisplayName(getBattleBot(arenaBotBId));
        const section = el("div", { className: "ba-analysis-side" });
        section.appendChild(el("h4", {}, [botName]));
        section.appendChild(el("p", {}, [`⚔️ Schade toegebracht: ${Math.round(data.damageDealt || 0)}`]));
        section.appendChild(el("p", {}, [`🛡 Schild geabsorbeerd: ${Math.round(data.shieldAbsorbed || 0)}`]));
        section.appendChild(el("p", {}, [`📏 Afstand afgelegd: ${Math.round(data.distanceTraveled || 0)}m`]));
        if (data.tacticsTips && data.tacticsTips.length) {
          const tipsList = el("div", { className: "ba-tips" });
          tipsList.appendChild(el("strong", {}, ["💡 Tactiek-tips:"]));
          for (const tip of data.tacticsTips) tipsList.appendChild(el("p", {}, [`• ${tip}`]));
          section.appendChild(tipsList);
        }
        details.appendChild(section);
      }
      modal.appendChild(details);
    }

    // Buttons
    const btnRow = el("div", { className: "ba-modal-buttons" });
    btnRow.appendChild(el("button", { className: "ba-btn ba-btn-primary", onClick: () => { overlay.remove(); startArenaBattle(); } }, ["🔄 Rematch"]));
    if (pendingCampaignBossId) {
      btnRow.appendChild(el("button", { className: "ba-btn", onClick: () => { overlay.remove(); stopBattle(); switchTab("ladder"); } }, ["Terug naar Ladder"]));
    } else {
      btnRow.appendChild(el("button", { className: "ba-btn", onClick: () => { overlay.remove(); stopBattle(); renderArenaTab(); } }, ["Sluiten"]));
    }
    modal.appendChild(btnRow);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) { overlay.remove(); stopBattle(); renderArenaTab(); } });
  }

  // ─── Ladder Tab ─────────────────────────────────────────────────────────
  function renderLadderTab() {
    const panel = tabPanels.ladder;
    clear(panel);
    campaignProgress = loadCampaign();
    maxUpgradePts = getMaxUpgradePointsForCampaign(campaignProgress);

    // Header stats
    const header = el("div", { className: "ba-ladder-header" });
    const defeated = campaignProgress.defeated?.length || 0;
    header.appendChild(el("div", { className: "ba-scrap-counter" }, [`⚙️ ${campaignProgress.scrap || 0} Scrap`]));
    header.appendChild(el("div", { className: "ba-progress-text" }, [`${defeated}/10 verslagen`]));
    header.appendChild(el("div", { className: "ba-upgrade-pts" }, [`🔧 Max upgrade: ${maxUpgradePts}`]));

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
        const isDefeated = campaignProgress.defeated?.includes(boss.id);
        const card = el("div", { className: `ba-boss-card${isDefeated ? " is-defeated" : ""}` });

        // Boss sprite
        const spriteWrap = el("div", { className: "ba-boss-sprite" });
        if (boss.chassis) {
          spriteWrap.appendChild(el("img", { src: `./assets/bot-${boss.chassis}.png`, alt: boss.name, className: "ba-boss-img" }));
        }
        card.appendChild(spriteWrap);

        // Boss info
        const info = el("div", { className: "ba-boss-info" });
        info.appendChild(el("h4", { className: "ba-boss-name" }, [boss.name]));
        info.appendChild(el("p", { className: "ba-boss-arena" }, [`🏟 ${boss.arenaName || getArena(boss.arenaId)?.name || ""}`]));
        if (boss.quote) info.appendChild(el("p", { className: "ba-boss-quote" }, [`"${boss.quote}"`]));
        if (boss.tacticalHint) info.appendChild(el("p", { className: "ba-boss-hint" }, [`💡 ${boss.tacticalHint}`]));
        card.appendChild(info);

        // Challenge button
        const btnLabel = isDefeated ? "✅ Verslagen" : "⚔️ Daag uit!";
        const challengeBtn = el("button", {
          className: `ba-btn ba-btn-sm${isDefeated ? " ba-btn-done" : " ba-btn-primary"}`,
          disabled: isDefeated || undefined,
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
    arenaBotBId = boss.botId || boss.id;
    selectedArenaId = boss.arenaId || "colosseum";
    pendingCampaignBossId = boss.id;
    powerUpsEnabled = false;
    bestOf3 = false;

    // Build boss bot config if needed
    const bossBot = bots.find(b => b.id === arenaBotBId);
    if (!bossBot && boss.botConfig) {
      // Temporarily add boss bot for the fight
      const tempBoss = validateBotConfig({ ...boss.botConfig, id: boss.id });
      bots.push(tempBoss);
    }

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

    // Bot selector row
    const selectorRow = el("div", { className: "ba-garage-selector" });
    const botSel = el("select", { className: "ba-select ba-select-wide" });
    for (const b of bots) {
      const opt = el("option", { value: b.id }, [b.name]);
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

    // Preview turntable
    const previewWrap = el("div", { className: "ba-preview-wrap" });
    const previewCanvas = el("canvas", { width: "256", height: "256", className: "ba-preview-canvas" });
    previewWrap.appendChild(previewCanvas);
    panel.appendChild(previewWrap);

    // Initialize preview renderer
    setTimeout(() => {
      try {
        const previewRenderer = createBotPreviewRenderer(previewCanvas);
        if (previewRenderer && previewRenderer.setBot) previewRenderer.setBot(garageDraft);
        if (previewRenderer && previewRenderer.start) previewRenderer.start();
      } catch (e) { /* graceful fallback */ }
    }, 50);

    // Name + accent color
    const nameRow = el("div", { className: "ba-garage-row" });
    const nameInput = el("input", { type: "text", className: "ba-input", value: garageDraft.name || "", placeholder: "Bot naam..." });
    nameInput.addEventListener("input", () => { garageDraft.name = nameInput.value; updatePreview(); });
    nameRow.appendChild(el("label", { className: "ba-field-label" }, ["Naam"]));
    nameRow.appendChild(nameInput);
    panel.appendChild(nameRow);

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
        el("span", { className: "ba-part-name" }, [s.name]),
        el("span", { className: "ba-part-desc" }, [s.description || ""]),
        isSelected ? el("span", { className: "ba-part-badge" }, ["✓"]) : null,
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
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.drivetrain = d.id; renderGarageTab(); playTap(); },
      }, [
        el("span", { className: "ba-part-name" }, [d.name]),
        el("span", { className: "ba-part-desc" }, [d.description || ""]),
        d.terrainResistances ? el("div", { className: "ba-terrain-tags" }, d.terrainResistances.map(t => el("span", { className: `ba-badge ba-badge-${t}` }, [t]))) : null,
      ]);
      driveGrid.appendChild(card);
    }
    driveSection.appendChild(driveGrid);
    panel.appendChild(driveSection);

    // Weapon
    const weaponSection = el("div", { className: "ba-garage-section" });
    weaponSection.appendChild(el("h3", { className: "ba-section-title" }, ["Wapen"]));
    const weaponGrid = el("div", { className: "ba-card-grid" });
    for (const w of WEAPONS) {
      const isSelected = garageDraft.weapon === w.id;
      const card = el("button", {
        className: `ba-part-card${isSelected ? " is-selected" : ""}`,
        onClick: () => { garageDraft.weapon = w.id; renderGarageTab(); playTap(); },
      }, [
        el("span", { className: "ba-part-name" }, [w.name]),
        el("span", { className: "ba-part-desc" }, [w.description || ""]),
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
        el("span", { className: "ba-part-name" }, [sh.name]),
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
        el("span", { className: "ba-part-name" }, [m.name]),
        el("span", { className: "ba-part-desc" }, [m.description || ""]),
      ]);
      moduleGrid.appendChild(card);
    }
    moduleSection.appendChild(moduleGrid);
    panel.appendChild(moduleSection);

    // Upgrade points
    const upgradeSection = el("div", { className: "ba-garage-section" });
    upgradeSection.appendChild(el("h3", { className: "ba-section-title" }, ["Upgrade-punten"]));
    const upgrades = garageDraft.upgrades || { hp: 0, speed: 0, damage: 0, energy: 0 };
    const totalSpent = (upgrades.hp || 0) + (upgrades.speed || 0) + (upgrades.damage || 0) + (upgrades.energy || 0);
    upgradeSection.appendChild(el("p", { className: "ba-upgrade-info" }, [`Punten gebruikt: ${totalSpent}/${maxUpgradePts}`]));

    for (const key of ["hp", "speed", "damage", "energy"]) {
      const row = el("div", { className: "ba-upgrade-row" });
      row.appendChild(el("span", { className: "ba-upgrade-label" }, [key.toUpperCase()]));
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
    for (const [label, value, max] of [["HP", stats.hp, 200], ["Snelheid", stats.speed, 10], ["Schade", stats.damage, 50], ["Energie", stats.energy, 200]]) {
      const barRow = el("div", { className: "ba-stat-row" });
      barRow.appendChild(el("span", { className: "ba-stat-label" }, [label]));
      const bar = el("div", { className: "ba-bar ba-bar-stat" });
      bar.appendChild(el("div", { className: "ba-bar-fill ba-bar-fill-stat", style: `width:${Math.min(100, value / max * 100)}%` }));
      barRow.appendChild(bar);
      barRow.appendChild(el("span", { className: "ba-stat-val" }, [String(Math.round(value))]));
      statSection.appendChild(barRow);
    }
    panel.appendChild(statSection);

    // Action buttons
    const actionRow = el("div", { className: "ba-garage-actions" });
    actionRow.appendChild(el("button", { className: "ba-btn ba-btn-primary", onClick: () => saveGarageBot() }, ["💾 Opslaan"]));
    actionRow.appendChild(el("button", { className: "ba-btn", onClick: () => testGarageBot() }, ["⚔️ Test in Arena"]));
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
    const upgrades = bot.upgrades || {};
    return {
      hp: (chassis?.hp || 100) + (upgrades.hp || 0) * 15,
      speed: (chassis?.speed || 3) + (upgrades.speed || 0) * 0.5,
      damage: (weapon?.damage || 10) + (upgrades.damage || 0) * 3,
      energy: (chassis?.energy || 100) + (upgrades.energy || 0) * 10,
    };
  }

  function updatePreview() { /* preview updates on next render */ }

  function addNewBot() {
    const newBot = {
      id: uid(),
      name: `Nieuwe Bot ${bots.length + 1}`,
      chassis: "scout",
      drivetrain: "wheels",
      sensors: ["radar"],
      weapon: "plasma",
      shield: "energy_shield",
      module: "turbo",
      accentColor: "#6eb5ff",
      upgrades: { hp: 0, speed: 0, damage: 0, energy: 0 },
      program: [],
    };
    bots.push(newBot);
    saveRoster(bots);
    selectedBotId = newBot.id;
    garageDraft = JSON.parse(JSON.stringify(newBot));
    renderGarageTab();
    playDrop();
  }

  function saveGarageBot() {
    if (!garageDraft.name?.trim()) { playError(); return; }
    const validated = validateBotConfig(garageDraft);
    bots = upsertBot(bots, validated);
    saveRoster(bots);
    selectedBotId = validated.id;
    garageDraft = JSON.parse(JSON.stringify(validated));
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
    const ruleList = el("div", { className: "ba-rule-list" });

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      const condMeta = CONDITION_META[rule.condition] || {};
      const actMeta = ACTION_META[rule.action] || {};
      const unlocked = isRuleUnlocked(rule, bot);

      const card = el("div", { className: `ba-rule-card${unlocked ? "" : " is-locked"}` });

      // Priority badge
      card.appendChild(el("span", { className: "ba-rule-priority" }, [`#${i + 1}`]));

      // Condition dropdown
      const condSel = el("select", { className: "ba-select ba-rule-sel" });
      for (const cId of CONDITION_ORDER) {
        const meta = CONDITION_META[cId];
        if (!meta) continue;
        const opt = el("option", { value: cId }, [meta.label || cId]);
        if (cId === rule.condition) opt.selected = true;
        condSel.appendChild(opt);
      }
      condSel.addEventListener("change", () => { rules[i].condition = condSel.value; saveCodeRules(bot, rules); });
      card.appendChild(condSel);

      // Arrow
      card.appendChild(el("span", { className: "ba-rule-arrow" }, ["→"]));

      // Action dropdown
      const actSel = el("select", { className: "ba-select ba-rule-sel" });
      for (const aId of ACTION_ORDER) {
        const meta = ACTION_META[aId];
        if (!meta) continue;
        const opt = el("option", { value: aId }, [meta.label || aId]);
        if (aId === rule.action) opt.selected = true;
        actSel.appendChild(opt);
      }
      actSel.addEventListener("change", () => { rules[i].action = actSel.value; saveCodeRules(bot, rules); });
      card.appendChild(actSel);

      // Warning + Install button for locked rules
      if (!unlocked) {
        const warningWrap = el("div", { className: "ba-rule-warning" });
        warningWrap.appendChild(el("span", { className: "ba-rule-warn-text" }, ["⚠️ Vereist sensor/onderdeel ontbreekt"]));

        // Find what's missing and offer install
        const missing = getMissingParts(rule, bot);
        if (missing.length) {
          warningWrap.appendChild(el("span", { className: "ba-missing-parts" }, [missing.map(m => m.name).join(", ")]));
          warningWrap.appendChild(el("button", {
            className: "ba-btn ba-btn-sm ba-btn-install",
            onClick: () => installMissingParts(bot, missing),
          }, ["Installeer"]));
        }
        card.appendChild(warningWrap);
      }

      // Delete button
      card.appendChild(el("button", {
        className: "ba-btn ba-btn-sm ba-btn-danger ba-rule-delete",
        onClick: () => { rules.splice(i, 1); saveCodeRules(bot, rules); renderCodeTab(); },
      }, ["✕"]));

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
      onClick: () => { saveCodeRules(bot, rules); testGarageBot(); switchTab("arena"); },
    }, ["⚔️ Test tactiek in Arena"]));
  }

  function applyPreset(preset) {
    const bot = bots.find(b => b.id === codeBotId);
    if (!bot) return;
    bot.program = sanitizeRules(preset.rules || preset.program || []);
    saveRoster(bots);
    renderCodeTab();
    playDrop();
  }

  function saveCodeRules(bot, rules) {
    bot.program = sanitizeRules(rules);
    bots = upsertBot(bots, bot);
    saveRoster(bots);
  }

  function getMissingParts(rule, bot) {
    const missing = [];
    const condMeta = CONDITION_META[rule.condition];
    const actMeta = ACTION_META[rule.action];

    // Check sensor requirement
    if (condMeta?.requiresSensor && !(bot.sensors || []).includes(condMeta.requiresSensor)) {
      const s = getSensor(condMeta.requiresSensor);
      if (s) missing.push({ type: "sensor", id: s.id, name: s.name });
    }

    // Check action requirements
    if (actMeta?.requiresModule && bot.module !== actMeta.requiresModule) {
      const m = getModule(actMeta.requiresModule);
      if (m) missing.push({ type: "module", id: m.id, name: m.name });
    }
    if (actMeta?.requiresDrivetrain && bot.drivetrain !== actMeta.requiresDrivetrain) {
      const d = getDrivetrain(actMeta.requiresDrivetrain);
      if (d) missing.push({ type: "drivetrain", id: d.id, name: d.name });
    }

    return missing;
  }

  function installMissingParts(bot, missing) {
    for (const part of missing) {
      if (part.type === "sensor") {
        if (!bot.sensors) bot.sensors = [];
        if (bot.sensors.length < MAX_SENSORS && !bot.sensors.includes(part.id)) {
          bot.sensors.push(part.id);
        }
      } else if (part.type === "module") {
        bot.module = part.id;
      } else if (part.type === "drivetrain") {
        bot.drivetrain = part.id;
      }
    }
    bots = upsertBot(bots, bot);
    saveRoster(bots);
    renderCodeTab();
    playWin();
    haptic(10);
  }

  // ─── Initial render ─────────────────────────────────────────────────────
  renderArenaTab();
}