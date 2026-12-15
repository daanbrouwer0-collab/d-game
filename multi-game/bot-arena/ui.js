/* Bot Arena — mobile-first 3-tab Studio UI */
import { CHASSIS, WEAPONS, MODULES, computeBotStats } from "./parts.js";
import { ARENAS } from "./arenas.js";
import { PROGRAM_PRESETS, CONDITIONS, ACTIONS } from "./program.js";
import { createBattle, stepBattle } from "./sim.js";
import { loadRoster, saveRoster, upsertBot, duplicateBot, deleteBot, resetRoster } from "./roster.js";
import { createArenaRenderer } from "./renderer.js";
import { isMuted, toggleMute, haptic, playTap, playDrop, playMatch, playWin } from "../js/core/sfx.js";

/* ── helpers ─────────────────────────────────────────────────────── */
function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "className") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else e.setAttribute(k, v);
  }
  for (const c of children) {
    if (typeof c === "string") e.appendChild(document.createTextNode(c));
    else if (c) e.appendChild(c);
  }
  return e;
}

function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

/* ── main export ─────────────────────────────────────────────────── */
export function BotArenaUI({ root }) {
  /* state */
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
  let lastTime = 0;
  let battleStartTime = 0;
  let garageEditId = roster[0]?.id || null;
  let progBotId = roster[0]?.id || null;
  let rulesOpen = false;

  /* DOM scaffold */
  const app = el("div", { className: "ba-app" });
  root.appendChild(app);

  /* ── header ──────────────────────────────────────────────────── */
  const muteBtn = el("button", { className: "ba-btn ba-mute", "aria-label": "Geluid aan/uit" });
  function refreshMuteBtn() { muteBtn.textContent = isMuted() ? "🔇" : "🔊"; }
  refreshMuteBtn();
  muteBtn.addEventListener("click", () => { toggleMute(); refreshMuteBtn(); playTap(); haptic(10); });

  const rulesBtn = el("button", { className: "ba-btn ba-rules-toggle", "aria-label": "Spelregels" }, ["?"]);
  const header = el("header", { className: "ba-header" }, [
    el("h1", { className: "ba-title" }, ["Bot Arena"]),
    rulesBtn,
    muteBtn,
  ]);
  app.appendChild(header);

  /* rules panel */
  const rulesPanel = el("div", { className: "ba-rules-panel", hidden: "true" });
  rulesPanel.innerHTML = `
    <h3>⚔️ Spelregels</h3>
    <p>Bouw je robot uit chassis, wapen en module. Programmeer de AI-tactiek met ALS→DAN regels. Kies een arena en zie wie wint!</p>
    <ul>
      <li><strong>Chassis</strong> bepaalt HP, snelheid en pantser.</li>
      <li><strong>Wapen</strong> bepaalt vuurkracht en bereik.</li>
      <li><strong>Module</strong> geeft een extra vaardigheid.</li>
      <li><strong>Programma</strong> stuurt de AI-tactiek.</li>
    </ul>`;
  app.appendChild(rulesPanel);

  rulesBtn.addEventListener("click", () => {
    rulesOpen = !rulesOpen;
    rulesPanel.hidden = !rulesOpen;
    playTap(); haptic(8);
  });

  /* ── tabs ────────────────────────────────────────────────────── */
  const tabBar = el("nav", { className: "ba-tabs" });
  const tabDefs = [
    { id: "arena", label: "⚔️ Arena" },
    { id: "garage", label: "🔧 Garage" },
    { id: "programma", label: "🧠 Programma" },
  ];
  const tabBtns = {};
  for (const t of tabDefs) {
    const btn = el("button", { className: `ba-tab${t.id === activeTab ? " active" : ""}`, "data-tab": t.id }, [t.label]);
    btn.addEventListener("click", () => switchTab(t.id));
    tabBar.appendChild(btn);
    tabBtns[t.id] = btn;
  }
  app.appendChild(tabBar);

  /* panels container */
  const panels = el("div", { className: "ba-panels" });
  app.appendChild(panels);

  function switchTab(id) {
    activeTab = id;
    for (const [tid, btn] of Object.entries(tabBtns)) btn.classList.toggle("active", tid === id);
    renderActiveTab();
    playTap(); haptic(8);
  }

  /* ── ARENA TAB ───────────────────────────────────────────────── */
  const arenaPanel = el("div", { className: "ba-panel ba-arena-panel" });

  function buildArenaPanel() {
    clear(arenaPanel);

    /* bot picker row */
    const vsRow = el("div", { className: "ba-vs-row" });
    for (const slot of ["A", "B"]) {
      const pickId = slot === "A" ? () => botAId : () => botBId;
      const sel = el("select", { className: "ba-bot-pick", "aria-label": `Bot ${slot}` });
      for (const b of roster) {
        const opt = el("option", { value: b.id }, [b.name]);
        if (b.id === pickId()) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener("change", () => {
        if (slot === "A") botAId = sel.value; else botBId = sel.value;
        playTap(); haptic(8);
      });

      /* sprite thumb */
      const chassis = CHASSIS.find(c => c.id === roster.find(b => b.id === pickId())?.chassis) || CHASSIS[0];
      const thumb = el("img", { className: "ba-thumb", src: chassis.sprite, alt: slot, width: "48", height: "48" });

      const col = el("div", { className: "ba-pick-col" }, [
        el("span", { className: "ba-pick-label" }, [`Bot ${slot}`]),
        thumb,
        sel,
      ]);
      vsRow.appendChild(col);
    }
    arenaPanel.appendChild(vsRow);

    /* arena grid */
    const arenaGrid = el("div", { className: "ba-arena-grid" });
    for (const a of ARENAS) {
      const card = el("button", {
        className: `ba-arena-card${a.id === arenaId ? " active" : ""}`,
        "aria-label": a.name,
      });
      card.innerHTML = `<img src="${a.floor}" alt="${a.name}" loading="lazy"/><span>${a.name}</span>`;
      card.addEventListener("click", () => {
        arenaId = a.id;
        buildArenaPanel();
        playDrop(); haptic(12);
      });
      arenaGrid.appendChild(card);
    }
    arenaPanel.appendChild(arenaGrid);

    /* start button */
    const startBtn = el("button", { className: "ba-btn ba-start", "aria-label": "Start Gevecht!" }, ["⚔️ Start Gevecht!"]);
    startBtn.addEventListener("click", startBattle);
    arenaPanel.appendChild(startBtn);

    /* canvas + HUD */
    const canvasWrap = el("div", { className: "ba-canvas-wrap" });
    const canvas = el("canvas", { className: "ba-canvas", width: "360", height: "360" });
    canvasWrap.appendChild(canvas);

    /* HUD bars */
    const hudA = buildHudBar("A");
    const hudB = buildHudBar("B");
    const hudRow = el("div", { className: "ba-hud-row" }, [hudA.wrap, hudB.wrap]);
    canvasWrap.appendChild(hudRow);

    arenaPanel.appendChild(canvasWrap);

    /* battle controls */
    const controls = el("div", { className: "ba-battle-controls" });
    const speedBtn = el("button", { className: "ba-btn ba-speed", "aria-label": "Snelheid" }, ["1×"]);
    speedBtn.addEventListener("click", () => {
      speedMul = speedMul === 1 ? 2 : 1;
      speedBtn.textContent = `${speedMul}×`;
      playTap(); haptic(8);
    });
    const pauseBtn = el("button", { className: "ba-btn ba-pause", "aria-label": "Pauze" }, ["⏸ Pauze"]);
    pauseBtn.addEventListener("click", () => {
      battlePaused = !battlePaused;
      pauseBtn.textContent = battlePaused ? "▶ Hervat" : "⏸ Pauze";
      playTap(); haptic(8);
    });
    controls.appendChild(speedBtn);
    controls.appendChild(pauseBtn);
    arenaPanel.appendChild(controls);

    /* battle log */
    const logEl = el("div", { className: "ba-log" });
    arenaPanel.appendChild(logEl);

    /* win overlay (hidden) */
    const overlay = el("div", { className: "ba-win-overlay", hidden: "true" });
    arenaPanel.appendChild(overlay);

    /* renderer */
    let renderer = null;
    try { renderer = createArenaRenderer(canvas); } catch (_) { /* no-op */ }

    function buildHudBar(slot) {
      const wrap = el("div", { className: "ba-hud-bar" });
      const label = el("span", { className: "ba-hud-label" }, [`Bot ${slot}`]);
      const hpTrack = el("div", { className: "ba-bar-track" });
      const hpFill = el("div", { className: `ba-bar-fill ba-hp-${slot.toLowerCase()}` });
      hpTrack.appendChild(hpFill);
      const enTrack = el("div", { className: "ba-bar-track ba-en-track" });
      const enFill = el("div", { className: `ba-bar-fill ba-en-${slot.toLowerCase()}` });
      enTrack.appendChild(enFill);
      wrap.appendChild(label);
      wrap.appendChild(hpTrack);
      wrap.appendChild(enTrack);
      return { wrap, hpFill, enFill };
    }

    function startBattle() {
      const botA = roster.find(b => b.id === botAId);
      const botB = roster.find(b => b.id === botBId);
      if (!botA || !botB) return;

      sim = createBattle(botA, botB, arenaId, {});
      battleRunning = true;
      battlePaused = false;
      speedMul = 1;
      lastTime = 0;
      battleStartTime = performance.now();
      overlay.hidden = true;
      clear(logEl);

      if (renderer) renderer.preloadAssets?.();

      playMatch(); haptic(20);
      loop();
    }

    function loop() {
      rafId = requestAnimationFrame((t) => {
        if (!battleRunning) return;
        if (!lastTime) lastTime = t;
        const rawDt = (t - lastTime) / 1000;
        lastTime = t;

        if (!battlePaused && sim && !sim.winner) {
          stepBattle(sim, rawDt * speedMul);
        }

        /* draw */
        if (renderer) {
          try { renderer.draw(sim); } catch (_) { /* fallback */ }
        } else {
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#1a1f2e";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        /* HUD update */
        if (sim) {
          const bA = sim.bots.find(b => b.id === "A");
          const bB = sim.bots.find(b => b.id === "B");
          if (bA) {
            hudA.hpFill.style.width = `${Math.max(0, bA.hp / bA.maxHp * 100)}%`;
            hudA.enFill.style.width = `${Math.max(0, bA.energy / bA.maxEnergy * 100)}%`;
          }
          if (bB) {
            hudB.hpFill.style.width = `${Math.max(0, bB.hp / bB.maxHp * 100)}%`;
            hudB.enFill.style.width = `${Math.max(0, bB.energy / bB.maxEnergy * 100)}%`;
          }

          /* log last 4 */
          const logs = sim.battleLog.slice(-4);
          clear(logEl);
          for (const entry of logs) {
            logEl.appendChild(el("div", { className: "ba-log-entry" }, [entry]));
          }

          /* win check */
          if (sim.winner) {
            battleRunning = false;
            showWinOverlay(sim, t);
          }
        }

        loop();
      });
    }

    function showWinOverlay(s, now) {
      const elapsed = ((now - battleStartTime) / 1000).toFixed(1);
      const winnerBot = s.bots.find(b => b.id === s.winner);

      playWin(); haptic([30, 50, 30]);

      overlay.hidden = false;
      clear(overlay);

      const card = el("div", { className: "ba-win-card" });
      card.innerHTML = `
        <h2>🏆 Winnaar: ${winnerBot?.name || "?"}</h2>
        <div class="ba-stats">
          <p>Schade toegebracht: <strong>${winnerBot?.stats?.damageDealt ?? 0}</strong></p>
          <p>Treffers: <strong>${winnerBot?.stats?.hitsLanded ?? 0}</strong></p>
          <p>Overgebleven HP: <strong>${Math.round(winnerBot?.hp ?? 0)}</strong></p>
          <p>Gevechtsduur: <strong>${elapsed}s</strong></p>
        </div>`;

      const btnRow = el("div", { className: "ba-win-btns" });
      const rematchBtn = el("button", { className: "ba-btn ba-rematch" }, ["🔄 Rematch"]);
      rematchBtn.addEventListener("click", () => { overlay.hidden = true; startBattle(); playTap(); haptic(10); });

      const swapBtn = el("button", { className: "ba-btn ba-swap" }, ["🔁 Wissel Bots"]);
      swapBtn.addEventListener("click", () => {
        [botAId, botBId] = [botBId, botAId];
        overlay.hidden = true;
        buildArenaPanel();
        playTap(); haptic(10);
      });

      btnRow.appendChild(rematchBtn);
      btnRow.appendChild(swapBtn);
      card.appendChild(btnRow);
      overlay.appendChild(card);
    }
  }

  /* ── GARAGE TAB ──────────────────────────────────────────────── */
  const garagePanel = el("div", { className: "ba-panel ba-garage-panel" });

  function buildGaragePanel() {
    clear(garagePanel);
    const currentBot = roster.find(b => b.id === garageEditId) || roster[0];
    if (!currentBot) {
      garagePanel.appendChild(el("p", {}, ["Geen robots. Herstel starters hieronder."]));
    }

    /* bot selector bar */
    const selBar = el("div", { className: "ba-garage-bar" });
    for (const b of roster) {
      const btn = el("button", {
        className: `ba-btn ba-bot-select${b.id === currentBot?.id ? " active" : ""}`,
      }, [b.name]);
      btn.addEventListener("click", () => { garageEditId = b.id; buildGaragePanel(); playTap(); haptic(8); });
      selBar.appendChild(btn);
    }
    const newBtn = el("button", { className: "ba-btn ba-new-bot" }, ["+ Nieuw"]);
    newBtn.addEventListener("click", () => {
      const nb = { id: `bot_${Date.now()}`, name: `Bot ${roster.length + 1}`, chassis: CHASSIS[0].id, weapon: WEAPONS[0].id, module: MODULES[0].id, accentColor: "#3d9a7a", program: [] };
      roster.push(nb); saveRoster(roster); garageEditId = nb.id; buildGaragePanel(); playDrop(); haptic(12);
    });
    selBar.appendChild(newBtn);
    garagePanel.appendChild(selBar);

    if (!currentBot) return;

    /* name input */
    const nameRow = el("div", { className: "ba-name-row" });
    const nameInput = el("input", { className: "ba-name-input", type: "text", value: currentBot.name, "aria-label": "Robot naam", maxlength: "20" });
    nameInput.addEventListener("change", () => { currentBot.name = nameInput.value; saveRoster(roster); playTap(); haptic(8); });
    nameRow.appendChild(nameInput);

    /* color swatches */
    const colors = ["#3d9a7a", "#6eb5ff", "#f0b45a", "#d46a6a", "#a78bfa", "#f472b6"];
    const swatchRow = el("div", { className: "ba-swatch-row" });
    for (const c of colors) {
      const sw = el("button", {
        className: `ba-color-swatch${currentBot.accentColor === c ? " active" : ""}`,
        style: { backgroundColor: c },
        "aria-label": `Kleur ${c}`,
      });
      sw.addEventListener("click", () => { currentBot.accentColor = c; saveRoster(roster); buildGaragePanel(); playTap(); haptic(8); });
      swatchRow.appendChild(sw);
    }
    nameRow.appendChild(swatchRow);
    garagePanel.appendChild(nameRow);

    /* chassis cards 2×2 */
    garagePanel.appendChild(el("h3", { className: "ba-section-title" }, ["Chassis"]));
    const chassisGrid = el("div", { className: "ba-parts-grid" });
    for (const ch of CHASSIS) {
      const card = el("button", { className: `ba-part-card${currentBot.chassis === ch.id ? " active" : ""}`, "aria-label": ch.name });
      card.innerHTML = `<img src="${ch.sprite}" alt="${ch.name}" width="64" height="64"/><span>${ch.name}</span>`;
      card.addEventListener("click", () => { currentBot.chassis = ch.id; saveRoster(roster); buildGaragePanel(); playDrop(); haptic(12); });
      chassisGrid.appendChild(card);
    }
    garagePanel.appendChild(chassisGrid);

    /* weapon cards 2×2 */
    garagePanel.appendChild(el("h3", { className: "ba-section-title" }, ["Wapen"]));
    const wpnGrid = el("div", { className: "ba-parts-grid" });
    for (const w of WEAPONS) {
      const card = el("button", { className: `ba-part-card${currentBot.weapon === w.id ? " active" : ""}`, "aria-label": w.name });
      card.innerHTML = `<span class="ba-part-icon">🔫</span><span>${w.name}</span>`;
      card.addEventListener("click", () => { currentBot.weapon = w.id; saveRoster(roster); buildGaragePanel(); playDrop(); haptic(12); });
      wpnGrid.appendChild(card);
    }
    garagePanel.appendChild(wpnGrid);

    /* module cards 2×2 */
    garagePanel.appendChild(el("h3", { className: "ba-section-title" }, ["Module"]));
    const modGrid = el("div", { className: "ba-parts-grid" });
    for (const m of MODULES) {
      const card = el("button", { className: `ba-part-card${currentBot.module === m.id ? " active" : ""}`, "aria-label": m.name });
      card.innerHTML = `<span class="ba-part-icon">⚙️</span><span>${m.name}</span>`;
      card.addEventListener("click", () => { currentBot.module = m.id; saveRoster(roster); buildGaragePanel(); playDrop(); haptic(12); });
      modGrid.appendChild(card);
    }
    garagePanel.appendChild(modGrid);

    /* stat bars */
    const stats = computeBotStats({ chassis: currentBot.chassis, weapon: currentBot.weapon, module: currentBot.module });
    garagePanel.appendChild(el("h3", { className: "ba-section-title" }, ["Stats"]));
    const statBars = el("div", { className: "ba-stat-bars" });
    const statLabels = { hp: "HP", speed: "Snelheid", firepower: "Vuurkracht", range: "Bereik", defense: "Pantser" };
    for (const [key, label] of Object.entries(statLabels)) {
      const row = el("div", { className: "ba-stat-row" });
      row.appendChild(el("span", { className: "ba-stat-label" }, [label]));
      const track = el("div", { className: "ba-bar-track" });
      const fill = el("div", { className: "ba-bar-fill ba-stat-fill" });
      fill.style.width = `${stats[key]}%`;
      track.appendChild(fill);
      row.appendChild(track);
      statBars.appendChild(row);
    }
    garagePanel.appendChild(statBars);

    /* action buttons */
    const actions = el("div", { className: "ba-garage-actions" });
    const saveBtn = el("button", { className: "ba-btn ba-save" }, ["💾 Opslaan"]);
    saveBtn.addEventListener("click", () => { upsertBot(roster, currentBot); saveRoster(roster); playMatch(); haptic(15); });

    const dupBtn = el("button", { className: "ba-btn ba-dup" }, ["📋 Dupliceer"]);
    dupBtn.addEventListener("click", () => { const nb = duplicateBot(roster, currentBot.id); if (nb) { roster.push(nb); saveRoster(roster); garageEditId = nb.id; buildGaragePanel(); playDrop(); haptic(12); } });

    const delBtn = el("button", { className: "ba-btn ba-del" }, ["🗑 Verwijder"]);
    delBtn.addEventListener("click", () => { deleteBot(roster, currentBot.id); saveRoster(roster); garageEditId = roster[0]?.id || null; buildGaragePanel(); playTap(); haptic(8); });

    const resetBtn = el("button", { className: "ba-btn ba-reset" }, ["🔄 Herstel Starters"]);
    resetBtn.addEventListener("click", () => { roster = resetRoster(); saveRoster(roster); garageEditId = roster[0]?.id; botAId = roster[0]?.id; botBId = roster[1]?.id; buildGaragePanel(); playMatch(); haptic(15); });

    actions.appendChild(saveBtn);
    actions.appendChild(dupBtn);
    actions.appendChild(delBtn);
    actions.appendChild(resetBtn);
    garagePanel.appendChild(actions);
  }

  /* ── PROGRAMMA TAB ───────────────────────────────────────────── */
  const progPanel = el("div", { className: "ba-panel ba-prog-panel" });

  function buildProgPanel() {
    clear(progPanel);
    const bot = roster.find(b => b.id === progBotId) || roster[0];

    /* bot selector */
    const selRow = el("div", { className: "ba-garage-bar" });
    for (const b of roster) {
      const btn = el("button", { className: `ba-btn ba-bot-select${b.id === bot?.id ? " active" : ""}` }, [b.name]);
      btn.addEventListener("click", () => { progBotId = b.id; buildProgPanel(); playTap(); haptic(8); });
      selRow.appendChild(btn);
    }
    progPanel.appendChild(selRow);

    if (!bot) return;

    /* presets */
    progPanel.appendChild(el("h3", { className: "ba-section-title" }, ["Tactiek Presets"]));
    const presetGrid = el("div", { className: "ba-preset-grid" });
    for (const p of PROGRAM_PRESETS) {
      const card = el("button", { className: "ba-preset-card", "aria-label": p.name });
      card.innerHTML = `<strong>${p.name}</strong><span>${p.description}</span>`;
      card.addEventListener("click", () => {
        bot.program = JSON.parse(JSON.stringify(p.rules));
        saveRoster(roster); buildProgPanel(); playMatch(); haptic(15);
      });
      presetGrid.appendChild(card);
    }
    progPanel.appendChild(presetGrid);

    /* rule list */
    progPanel.appendChild(el("h3", { className: "ba-section-title" }, ["Actieregels"]));
    const ruleList = el("div", { className: "ba-rule-list" });

    function renderRules() {
      clear(ruleList);
      const rules = bot.program || [];
      rules.forEach((rule, idx) => {
        const card = el("div", { className: "ba-rule-card" });
        const text = el("span", { className: "ba-rule-text" }, [`ALS ${formatCondition(rule.condition)} → DAN ${formatAction(rule.action)}`]);
        card.appendChild(text);

        const btns = el("div", { className: "ba-rule-btns" });
        if (idx > 0) {
          const upBtn = el("button", { className: "ba-btn ba-rule-up", "aria-label": "Omhoog" }, ["↑"]);
          upBtn.addEventListener("click", () => { [rules[idx - 1], rules[idx]] = [rules[idx], rules[idx - 1]]; saveRoster(roster); renderRules(); playTap(); haptic(8); });
          btns.appendChild(upBtn);
        }
        if (idx < rules.length - 1) {
          const dnBtn = el("button", { className: "ba-btn ba-rule-dn", "aria-label": "Omlaag" }, ["↓"]);
          dnBtn.addEventListener("click", () => { [rules[idx + 1], rules[idx]] = [rules[idx], rules[idx + 1]]; saveRoster(roster); renderRules(); playTap(); haptic(8); });
          btns.appendChild(dnBtn);
        }
        const delRuleBtn = el("button", { className: "ba-btn ba-rule-del", "aria-label": "Verwijder" }, ["✕"]);
        delRuleBtn.addEventListener("click", () => { rules.splice(idx, 1); saveRoster(roster); renderRules(); playTap(); haptic(8); });
        btns.appendChild(delRuleBtn);

        card.appendChild(btns);
        ruleList.appendChild(card);
      });
    }

    renderRules();
    progPanel.appendChild(ruleList);

    /* add rule */
    const addRow = el("div", { className: "ba-add-rule" });
    const condSel = el("select", { className: "ba-cond-sel", "aria-label": "Conditie" });
    for (const c of CONDITIONS) { const o = el("option", { value: c }, [c]); condSel.appendChild(o); }
    const actSel = el("select", { className: "ba-act-sel", "aria-label": "Actie" });
    for (const a of ACTIONS) { const o = el("option", { value: a }, [a]); actSel.appendChild(o); }

    const addBtn = el("button", { className: "ba-btn ba-add-btn" }, ["+ Regel toevoegen"]);
    addBtn.addEventListener("click", () => {
      if (!bot.program) bot.program = [];
      bot.program.push({ condition: condSel.value, action: actSel.value });
      saveRoster(roster); renderRules(); playDrop(); haptic(12);
    });

    addRow.appendChild(condSel);
    addRow.appendChild(actSel);
    addRow.appendChild(addBtn);
    progPanel.appendChild(addRow);
  }

  function formatCondition(c) {
    const map = { hp_below_50: "HP < 50%", hp_above_80: "HP > 80%", enemy_nearby: "Vijand dichtbij", enemy_far: "Vijand ver weg", energy_full: "Energie vol", energy_low: "Energie laag", cooldown_ready: "Cooldown klaar", always: "Altijd" };
    return map[c] || c;
  }
  function formatAction(a) {
    const map = { attack: "Anvallen", retreat: "Terugtrekken", strafe: "Zijwaarts", use_module: "Module gebruiken", charge: "Opschieten", circle: "Draaien", repair: "Repareren" };
    return map[a] || a;
  }

  /* ── render dispatcher ───────────────────────────────────────── */
  function renderActiveTab() {
    clear(panels);
    if (activeTab === "arena") { buildArenaPanel(); panels.appendChild(arenaPanel); }
    else if (activeTab === "garage") { buildGaragePanel(); panels.appendChild(garagePanel); }
    else { buildProgPanel(); panels.appendChild(progPanel); }
  }

  /* initial render */
  renderActiveTab();
}
