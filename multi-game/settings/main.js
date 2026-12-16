import { GAMES } from "../js/core/catalog.js";
import {
  isBetaEnabled,
  isGammaEnabled,
  setBetaEnabled,
  setGammaEnabled,
} from "../js/core/prefs.js";
import { mountShellNav } from "../js/shell/nav.js";

mountShellNav({ active: "settings", base: "../" });

const toggleBeta = /** @type {HTMLInputElement | null} */ (
  document.getElementById("toggle-beta")
);
const betaStatus = document.getElementById("beta-status");
const toggleGamma = /** @type {HTMLInputElement | null} */ (
  document.getElementById("toggle-gamma")
);
const gammaStatus = document.getElementById("gamma-status");

function refreshBetaStatus(enabled) {
  if (!betaStatus) return;
  const betaCount = GAMES.filter((g) => g.beta === true && !g.gamma).length;
  if (enabled) {
    betaStatus.textContent =
      betaCount > 0
        ? `Beta staat aan — ${betaCount} beta-${betaCount === 1 ? "spel" : "spellen"} zichtbaar.`
        : "Beta staat aan — speelbare spellen in ontwikkeling worden getoond.";
  } else {
    betaStatus.textContent = "Beta staat uit.";
  }
}

function refreshGammaStatus(enabled) {
  if (!gammaStatus) return;
  const gammaCount = GAMES.filter((g) => g.gamma === true).length;
  if (enabled) {
    gammaStatus.textContent =
      gammaCount > 0
        ? `Gamma staat aan — ${gammaCount} gamma-${gammaCount === 1 ? "spel" : "spellen"} zichtbaar.`
        : "Gamma staat aan — nog niet speelbare spellen worden ook getoond.";
  } else {
    gammaStatus.textContent = "Gamma staat uit.";
  }
}

const initialBeta = isBetaEnabled();
if (toggleBeta) {
  toggleBeta.checked = initialBeta;
  toggleBeta.addEventListener("change", () => {
    const next = Boolean(toggleBeta.checked);
    setBetaEnabled(next);
    refreshBetaStatus(next);
  });
}

const initialGamma = isGammaEnabled();
if (toggleGamma) {
  toggleGamma.checked = initialGamma;
  toggleGamma.addEventListener("change", () => {
    const next = Boolean(toggleGamma.checked);
    setGammaEnabled(next);
    refreshGammaStatus(next);
  });
}

refreshBetaStatus(initialBeta);
refreshGammaStatus(initialGamma);
