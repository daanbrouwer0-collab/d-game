import { mountShellNav } from "./nav.js";
import { navigateInShell, ROOM_PATH } from "./site-url.js";
import {
  singleDeviceGames,
  p2pGames,
  needsPlayerPicker,
  buildGameLaunch,
  getGame,
  resolveGameImageUrl,
  sortGamesForDisplay,
} from "../core/catalog.js";
import {
  getGameRating,
  isBetaEnabled,
  isGammaEnabled,
  setGameRating,
} from "../core/prefs.js";
import { getDisplayName } from "../core/storage.js";

/**
 * Home screen controller: handles Single device / Peer to peer tabs, game cards, and player picker modal.
 */
export function initHome() {
  mountShellNav({ active: "games", base: "" });

  const tabSingle = document.getElementById("tab-single");
  const tabP2p = document.getElementById("tab-p2p");
  const gameList = document.getElementById("game-list");
  const p2pRoomsBar = document.getElementById("p2p-rooms-bar");
  const playerPickerModal = document.getElementById("player-picker-modal");

  // State
  let activeTab = sessionStorage.getItem("dgame:homeTab") || "single";
  if (activeTab !== "single" && activeTab !== "p2p") {
    activeTab = "single";
  }

  function render() {
    // Update tabs UI
    if (activeTab === "single") {
      tabSingle?.classList.add("is-active");
      tabSingle?.setAttribute("aria-selected", "true");
      tabP2p?.classList.remove("is-active");
      tabP2p?.setAttribute("aria-selected", "false");
      p2pRoomsBar?.classList.add("hidden");
    } else {
      tabSingle?.classList.remove("is-active");
      tabSingle?.setAttribute("aria-selected", "false");
      tabP2p?.classList.add("is-active");
      tabP2p?.setAttribute("aria-selected", "true");
      p2pRoomsBar?.classList.remove("hidden");
    }

    // Render game list
    const visibilityOpts = {
      betaEnabled: isBetaEnabled(),
      gammaEnabled: isGammaEnabled(),
      displayName: getDisplayName(),
    };
    const rawGames =
      activeTab === "single"
        ? singleDeviceGames(visibilityOpts)
        : p2pGames(visibilityOpts);
    const games = sortGamesForDisplay(rawGames, (g) =>
      getGameRating(g.id, g.rating ?? 0),
    );
    if (!gameList) return;

    gameList.innerHTML = "";

    games.forEach((g) => {
      const li = document.createElement("li");
      li.className = "game-info-card is-clickable";
      li.setAttribute("role", "button");
      li.setAttribute("tabindex", "0");
      li.dataset.gameId = g.id;

      const imgUrl = resolveGameImageUrl(g, "");
      const primaryTag = g.gamma ? "Gamma" : g.beta ? "Beta" : g.tags?.[0] || "Game";
      const tagClass = g.gamma
        ? "game-info-tag is-gamma"
        : g.beta
          ? "game-info-tag is-beta"
          : "game-info-tag";
      const rating = getGameRating(g.id, g.rating ?? 0);
      const starsHtml = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="game-star-btn${n <= rating ? " is-filled" : ""}" data-star="${n}" aria-label="${n} van 5 sterren voor ${g.title}">★</button>`,
        )
        .join("");

      let badgeText = "";

      if (activeTab === "single") {
        const opts = g.singleDevice?.playerOptions || [];
        if (opts.length === 1) {
          badgeText = `${opts[0].players} speler${opts[0].players > 1 ? "s" : ""}`;
        } else {
          const minP = Math.min(...opts.map((o) => o.players));
          const maxP = Math.max(...opts.map((o) => o.players));
          badgeText = `${minP}–${maxP} spelers`;
        }
      } else {
        badgeText =
          g.minPlayers === g.maxPlayers
            ? `Room · ${g.minPlayers} spelers`
            : `Room · ${g.minPlayers}–${g.maxPlayers}`;
      }

      li.setAttribute("aria-label", `${g.title} — ${badgeText}`);
      li.innerHTML = `
        <div class="game-info-thumb-wrap">
          ${imgUrl ? `<img src="${imgUrl}" alt="${g.title}" class="game-info-thumb" loading="lazy" />` : ""}
          <span class="${tagClass}">${primaryTag}</span>
          <div class="game-card-overlay">
            <div class="game-card-title-block">
              <strong>${g.title}</strong>
              <div class="game-stars" role="group" aria-label="Beoordeling ${g.title}">${starsHtml}</div>
            </div>
            <span class="game-info-badge">${badgeText}</span>
          </div>
        </div>
      `;

      // Star rating click handler (does not launch game or jump card position)
      li.querySelectorAll(".game-star-btn").forEach((starBtn) => {
        starBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const chosen = Number(starBtn.getAttribute("data-star") || 0);
          const current = getGameRating(g.id, g.rating ?? 0);
          const next = chosen === current ? 0 : chosen;
          setGameRating(g.id, next);
          li.querySelectorAll(".game-star-btn").forEach((b) => {
            const val = Number(b.getAttribute("data-star") || 0);
            b.classList.toggle("is-filled", val <= next);
          });
        });
      });

      // Click handler
      const handleActivation = () => {
        if (activeTab === "single") {
          if (needsPlayerPicker(g)) {
            openPlayerPicker(g);
          } else {
            const launch = buildGameLaunch(g, "single");
            navigateInShell(launch.path, launch.params);
          }
        } else {
          // p2p tab
          const launch = buildGameLaunch(g, "p2p");
          navigateInShell(launch.path, launch.params);
        }
      };

      li.addEventListener("click", handleActivation);
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleActivation();
        }
      });

      gameList.appendChild(li);
    });
  }

  function switchTab(tabId) {
    if (activeTab === tabId) return;
    activeTab = tabId;
    sessionStorage.setItem("dgame:homeTab", activeTab);
    render();
  }

  // Bind tab clicks
  tabSingle?.addEventListener("click", () => switchTab("single"));
  tabP2p?.addEventListener("click", () => switchTab("p2p"));

  // Player Picker Modal Logic
  function openPlayerPicker(game) {
    if (!playerPickerModal) return;

    const content = playerPickerModal.querySelector(".player-picker-content");
    if (!content) return;

    const titleEl = content.querySelector("#picker-title");
    const optionsContainer = content.querySelector("#picker-options");

    if (titleEl) titleEl.textContent = game.title;
    if (optionsContainer) {
      optionsContainer.innerHTML = "";
      const opts = game.singleDevice?.playerOptions || [];
      opts.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "player-picker-option";
        btn.textContent = opt.label;
        btn.addEventListener("click", () => {
          closePlayerPicker();
          const launch = buildGameLaunch(game, "single", opt);
          navigateInShell(launch.path, launch.params);
        });
        optionsContainer.appendChild(btn);
      });
    }

    playerPickerModal.hidden = false;
  }

  function closePlayerPicker() {
    if (!playerPickerModal) return;
    playerPickerModal.hidden = true;
  }

  // Bind cancel button and backdrop click for modal
  const cancelBtn = playerPickerModal?.querySelector("#picker-cancel");
  cancelBtn?.addEventListener("click", closePlayerPicker);

  playerPickerModal?.addEventListener("click", (e) => {
    if (e.target === playerPickerModal) {
      closePlayerPicker();
    }
  });

  // Bind Escape key to close modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && playerPickerModal && !playerPickerModal.hidden) {
      closePlayerPicker();
    }
  });

  // Initial render
  render();
}

// Auto-initialize when loaded as module in index.html
initHome();