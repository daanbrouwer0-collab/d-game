import { GAMES } from "../js/core/catalog.js";
import { isBetaEnabled, setBetaEnabled } from "../js/core/prefs.js";
import { mountShellNav } from "../js/shell/nav.js";

mountShellNav({ active: "settings", base: "../" });

const toggleBeta = /** @type {HTMLInputElement | null} */ (
  document.getElementById("toggle-beta")
);
const betaStatus = document.getElementById("beta-status");

function refreshBetaStatus(enabled) {
  if (!betaStatus) return;
  const betaCount = GAMES.filter((g) => g.beta === true).length;
  if (enabled) {
    betaStatus.textContent =
      betaCount > 0
        ? `Beta staat aan — ${betaCount} beta-${betaCount === 1 ? "spel" : "spellen"} zichtbaar.`
        : "Beta staat aan — nieuwe beta-spellen worden automatisch getoond.";
  } else {
    betaStatus.textContent = "Beta staat uit — alleen reguliere spellen zijn zichtbaar.";
  }
}

const initial = isBetaEnabled();
if (toggleBeta) {
  toggleBeta.checked = initial;
  toggleBeta.addEventListener("change", () => {
    const next = Boolean(toggleBeta.checked);
    setBetaEnabled(next);
    refreshBetaStatus(next);
  });
}

refreshBetaStatus(initial);
