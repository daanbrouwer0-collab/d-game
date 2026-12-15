import { mountShellNav } from "../js/shell/nav.js";
import { BotArenaUI } from "./ui.js";

mountShellNav({ active: "games", base: "../" });
BotArenaUI({ root: document.getElementById("app") });
