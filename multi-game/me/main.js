import {
  ensureLocalProfile,
  getCharacter,
  getDisplayName,
  setCharacter,
  setDisplayName,
} from "../js/core/storage.js";
import { mountShellNav } from "../js/shell/nav.js";

mountShellNav({ active: "me", base: "../" });

const nameInput = document.getElementById("display-name");
const head = document.getElementById("color-head");
const body = document.getElementById("color-body");
const legs = document.getElementById("color-legs");
const profileMsg = document.getElementById("profile-msg");

function loadProfile() {
  ensureLocalProfile();
  nameInput.value = getDisplayName();
  const ch = getCharacter() || {
    head: "#cccccc",
    body: "#888888",
    legs: "#444444",
  };
  head.value = ch.head;
  body.value = ch.body;
  legs.value = ch.legs;
}

document.getElementById("btn-save-profile").addEventListener("click", () => {
  setDisplayName(nameInput.value);
  setCharacter({ head: head.value, body: body.value, legs: legs.value });
  profileMsg.textContent = "Profiel opgeslagen.";
});

loadProfile();