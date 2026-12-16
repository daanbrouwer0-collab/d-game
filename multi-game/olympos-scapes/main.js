import { mountShellNav } from "../js/shell/nav.js";
import { OlymposScapesUI } from "./ui.js";

mountShellNav({ active: "games", base: "../" });
OlymposScapesUI({ root: document.getElementById("app") });