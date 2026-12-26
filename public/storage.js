import { parseState } from "./core.js";
export const STORAGE = "pantrypal-v1";

export function readPantry() {
  try {
    return parseState(localStorage.getItem(STORAGE));
  } catch {
    throw new Error(
      "Saved pantry data couldn't be read. Changes are disabled to avoid overwriting it.",
    );
  }
}

export function savePantry(next) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(next));
  } catch {
    throw new Error("Could not save changes. Check your browser storage settings and try again.");
  }
}
