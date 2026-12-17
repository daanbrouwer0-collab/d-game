import { listDeskCards, navigateDeskCard } from "../core/desk.js";
import { ensureLocalProfile } from "../core/storage.js";
import {
  bindShellClicks,
  isEmbeddedGame,
  isHashShell,
  navigateInShell,
  readRoomFromUrl,
} from "./site-url.js";

const TAB_PATHS = {
  games: "index.html",
  lobby: "lobby/index.html",
  me: "me/index.html",
  geheugen: "geheugen/index.html",
  settings: "settings/index.html",
};

/**
 * Inject top-right hamburger menu for the D-Game sandbox shell.
 * @param {{ active: 'games'|'lobby'|'me'|'geheugen'|'settings', base?: string }} opts
 */
export function mountShellNav({ active, base = "" }) {
  ensureLocalProfile();

  if (isEmbeddedGame()) return;

  const root = base.endsWith("/") || base === "" ? base : `${base}/`;
  const hash = isHashShell();

  // Remove any legacy bottom nav bar
  document.getElementById("shell-nav")?.remove();
  document.documentElement.classList.remove("has-shell-nav");

  // Inside an active game (active === "games" with non-empty base), do NOT mount the
  // website hamburger menu — keep it exclusively on website shell pages (Home, Rooms, Me, etc.).
  const isGamePage = active === "games" && base !== "";
  if (isGamePage) {
    document.getElementById("shell-menu-btn")?.remove();
    document.getElementById("shell-drawer")?.remove();
    document.getElementById("shell-backdrop")?.remove();
    document.documentElement.classList.remove("has-shell-menu");
    bindShellClicks(document);
    return;
  }

  // Mount hamburger button (top-right)
  if (!document.getElementById("shell-menu-btn")) {
    const btn = document.createElement("button");
    btn.id = "shell-menu-btn";
    btn.className = "shell-menu-btn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Menu");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "shell-drawer");
    btn.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`;
    document.body.appendChild(btn);
  }

  // Mount backdrop
  if (!document.getElementById("shell-backdrop")) {
    const bd = document.createElement("div");
    bd.id = "shell-backdrop";
    bd.className = "shell-backdrop hidden";
    document.body.appendChild(bd);
  }

  // Mount drawer
  if (!document.getElementById("shell-drawer")) {
    const drawer = document.createElement("div");
    drawer.id = "shell-drawer";
    drawer.className = "shell-drawer";
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-label", "Hoofdnavigatie");
    drawer.setAttribute("aria-hidden", "true");

    const tabs = [
      { id: "games", label: "Home", href: root === "" ? "./" : `${root}` },
      { id: "lobby", label: "Rooms", href: `${root}lobby/` },
      { id: "me", label: "Me", href: `${root}me/` },
      { id: "geheugen", label: "Memory", href: `${root}geheugen/` },
      { id: "settings", label: "Settings", href: `${root}settings/` },
    ];

    const tabsHtml = tabs
      .map((t) => {
        const on = t.id === active ? " is-active" : "";
        if (hash) {
          return `<button type="button" class="shell-tab${on}" data-tab="${t.id}"><span>${t.label}</span></button>`;
        }
        return `<a class="shell-tab${on}" href="${t.href}" data-tab="${t.id}"><span>${t.label}</span></a>`;
      })
      .join("");

    drawer.innerHTML = `
      <div class="shell-drawer-header">
        <strong>D-Game</strong>
        <button type="button" id="shell-menu-close" class="shell-menu-close" aria-label="Sluit menu">&times;</button>
      </div>
      <nav id="shell-nav" class="shell-drawer-nav" aria-label="Hoofdnavigatie">
        ${tabsHtml}
      </nav>`;

    document.body.appendChild(drawer);
  }

  // Bind events
  const btn = document.getElementById("shell-menu-btn");
  const drawer = document.getElementById("shell-drawer");
  const backdrop = document.getElementById("shell-backdrop");
  const closeBtn = document.getElementById("shell-menu-close");

  function openDrawer() {
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    btn.setAttribute("aria-expanded", "true");
    backdrop.classList.remove("hidden");
  }

  function closeDrawer() {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    btn.setAttribute("aria-expanded", "false");
    backdrop.classList.add("hidden");
  }

  // Remove old listeners by cloning
  const newBtn = btn.cloneNode(true);
  btn.parentNode.replaceChild(newBtn, btn);
  newBtn.addEventListener("click", () => {
    if (drawer.classList.contains("is-open")) closeDrawer();
    else openDrawer();
  });

  backdrop?.addEventListener("click", closeDrawer);
  closeBtn?.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });

  // Hash-shell navigation
  if (hash) {
    drawer.querySelectorAll("[data-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.getAttribute("data-tab");
        closeDrawer();
        navigateInShell(TAB_PATHS[id] || "index.html");
      });
    });
  } else {
    // In standard mode, links navigate normally but close drawer first
    drawer.querySelectorAll("[data-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        closeDrawer();
      });
    });
  }

  document.documentElement.classList.add("has-shell-menu");
  bindShellClicks(document);
}

/**
 * Compact switcher of rooms saved on this device.
 * @param {{ base?: string, currentGameId?: string, currentCode?: string }} [opts]
 */
export function mountRoomStrip(opts = {}) {
  const { base = "", currentGameId = "", currentCode = "" } = opts;
  const cards = listDeskCards(base);
  let strip = document.getElementById("room-strip");
  if (!cards.length) {
    strip?.remove();
    document.documentElement.classList.remove("has-room-strip");
    return;
  }
  if (!strip) {
    strip = document.createElement("div");
    strip.id = "room-strip";
    strip.className = "room-strip";
    strip.setAttribute("aria-label", "Mijn rooms");
    document.body.appendChild(strip);
  }
  const code = currentCode || readRoomFromUrl() || "";
  strip.innerHTML = `<span class="room-strip-label">Mijn rooms</span>${cards
    .map((c, i) => {
      const here = c.gameId === currentGameId && code && c.code === code;
      const role = c.role === "host" ? "host" : "gast";
      return `<button type="button" class="room-chip${here ? " is-current" : ""}" data-desk-idx="${i}" title="${c.summary}">
        <strong>${c.title}</strong>
        <span>${c.code}</span>
        <span class="room-chip-role">${role}</span>
      </button>`;
    })
    .join("")}`;
  strip.querySelectorAll("[data-desk-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-desk-idx"));
      const card = cards[idx];
      if (card) navigateDeskCard(card, "open");
    });
  });
  document.documentElement.classList.add("has-room-strip");
}

/**
 * @param {number} [depth]
 */
export function shellBaseFromDepth(depth = 0) {
  if (depth <= 0) return "";
  return "../".repeat(depth);
}

/**
 * Waarschuw bij navigatie weg uit een actieve room (P2P valt weg).
 * @param {{ isConnected: () => boolean, onConfirmLeave?: () => void }} opts
 */
export function guardRoomNavigation(opts) {
  const { isConnected, onConfirmLeave } = opts;
  document.addEventListener(
    "click",
    (e) => {
      if (!isConnected()) return;
      const target = /** @type {HTMLElement} */ (e.target);
      const tab = target.closest?.(".shell-tab[data-tab]");
      const link = target.closest?.("a[href]");
      if (!tab && !link) return;

      const href = link ? String(link.getAttribute("href") || "") : "";
      const leavingTab = tab && tab.getAttribute("data-tab") !== "lobby";
      const leavingLink = link && !href.includes("room");
      if (!leavingTab && !leavingLink) return;

      if (
        !confirm(
          "Room verlaten? De verbinding met je groep wordt verbroken.",
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      onConfirmLeave?.();
    },
    true,
  );
}