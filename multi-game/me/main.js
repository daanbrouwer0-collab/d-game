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
const shoes = document.getElementById("color-shoes");
const profileMsg = document.getElementById("profile-msg");

function loadProfile() {
  ensureLocalProfile();
  nameInput.value = getDisplayName();
  const ch = getCharacter() || {
    head: "#cccccc",
    body: "#888888",
    legs: "#444444",
    shoes: "#222222",
  };
  head.value = ch.head;
  body.value = ch.body;
  legs.value = ch.legs;
  if (shoes) shoes.value = ch.shoes || "#222222";
}

document.getElementById("btn-save-profile").addEventListener("click", () => {
  setDisplayName(nameInput.value);
  setCharacter({
    head: head.value,
    body: body.value,
    legs: legs.value,
    shoes: shoes?.value || "#222222",
  });
  profileMsg.textContent = "Profiel opgeslagen.";
});

loadProfile();