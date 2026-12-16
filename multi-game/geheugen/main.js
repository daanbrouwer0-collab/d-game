import {
  clearAllRecentRooms,
  clearAllSandboxData,
  clearEventLogs,
  storageCounts,
} from "../js/core/storage.js";
import { resolveGameImageUrl } from "../js/core/catalog.js";
import { clearGameMemory, listGamesMemory } from "../js/core/game-memory.js";
import { mountShellNav } from "../js/shell/nav.js";

mountShellNav({ active: "geheugen", base: "../" });

const clearMsg = document.getElementById("clear-msg");
const gameClearMsg = document.getElementById("game-clear-msg");
const stats = document.getElementById("stats");
const gameMemoryList = document.getElementById("game-memory-list");

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function refreshStats() {
  const c = storageCounts();
  const savedGames = listGamesMemory().filter((g) => g.hasData).length;
  stats.innerHTML = `
    <div class="stat-pill"><strong>${savedGames}</strong><span>spellen</span></div>
    <div class="stat-pill"><strong>${c.recentRooms}</strong><span>rooms</span></div>
    <div class="stat-pill"><strong>${c.eventLogs}</strong><span>logs</span></div>`;
}

function refreshGameMemory() {
  if (!gameMemoryList) return;
  const entries = listGamesMemory();
  // Show games with saved data first, keeping catalog order within each group
  entries.sort((a, b) => Number(b.hasData) - Number(a.hasData));

  gameMemoryList.innerHTML = "";
  for (const entry of entries) {
    const { game, hasData, totalBytes } = entry;
    const li = document.createElement("li");
    li.className = `game-memory-row${hasData ? " has-data" : ""}`;
    const imgUrl = resolveGameImageUrl(game, "../");
    const statusText = hasData
      ? `Opgeslagen${totalBytes ? ` · ${formatBytes(totalBytes)}` : ""}`
      : "Geen data";

    li.innerHTML = `
      <div class="game-memory-info">
        ${imgUrl ? `<img src="${imgUrl}" alt="" class="game-memory-thumb" loading="lazy" />` : ""}
        <div class="game-memory-text">
          <strong>${game.title}</strong>
          <span class="game-memory-status">${statusText}</span>
        </div>
      </div>
      <button type="button" class="btn btn-ghost game-memory-btn" ${hasData ? "" : "disabled"}>Wis</button>
    `;

    const btn = li.querySelector("button");
    btn?.addEventListener("click", () => {
      if (!confirm(`Geheugen van ${game.title} wissen? Je begint dit spel opnieuw.`)) {
        return;
      }
      clearGameMemory(game.id);
      if (gameClearMsg) {
        gameClearMsg.textContent = `Geheugen van ${game.title} gewist.`;
      }
      refreshStats();
      refreshGameMemory();
    });

    gameMemoryList.appendChild(li);
  }
}

document.getElementById("btn-clear-rooms").addEventListener("click", () => {
  if (!confirm("Recente rooms wissen?")) return;
  clearAllRecentRooms();
  clearMsg.textContent = "Rooms gewist.";
  refreshStats();
  refreshGameMemory();
});

document.getElementById("btn-clear-logs").addEventListener("click", () => {
  if (!confirm("Event-logs wissen?")) return;
  clearEventLogs();
  clearMsg.textContent = "Event-logs gewist.";
  refreshStats();
  refreshGameMemory();
});

document.getElementById("btn-clear-all").addEventListener("click", () => {
  if (!confirm("Alles wissen (profiel, spelvoortgang, rooms, logs, voorkeur)?")) return;
  clearAllSandboxData();
  clearMsg.textContent = "Alles gewist.";
  if (gameClearMsg) gameClearMsg.textContent = "";
  refreshStats();
  refreshGameMemory();
});

refreshStats();
refreshGameMemory();
