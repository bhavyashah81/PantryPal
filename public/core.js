import { INGREDIENTS, RECIPES, RECIPE_MAP } from "./recipes.js";
export const VERSION = 1;
export const DIETS = ["all", "vegetarian", "vegan", "gluten-free"];
export const CATEGORIES = ["all", "Breakfast", "Lunch", "Dinner"];
export const UNITS = ["g", "ml", "each", "cloves", "slices"];
const own = (obj, key) => Object.hasOwn(obj, key);
const requireThat = (condition, message) => {
  if (!condition) throw new Error(message);
};
const id = () =>
  globalThis.crypto?.randomUUID?.() ??
  Math.random().toString(36).slice(2) + Date.now().toString(36);
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export function todayDate(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dateOffset(date, days) {
  requireThat(validDate(date), "Invalid date.");
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function validDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}
export function dayDifference(date, today = todayDate()) {
  return (Date.parse(date + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000;
}
export function expiryStatus(date, today = todayDate()) {
  if (!date) return "unknown";
  const days = dayDifference(date, today);
  return days < 0 ? "past" : days <= 3 ? "soon" : "later";
}
export function toUnits(value) {
  const n = typeof value === "number" ? value : Number(value);
  requireThat(
    Number.isFinite(n) &&
      n > 0 &&
      n <= 100000 &&
      Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
    "Enter a quantity from 0.01 to 100,000 with up to two decimal places.",
  );
  return Math.round(n * 100);
}
export function formatQuantity(units, key, customUnit) {
  const qty = units / 100,
    unit = own(INGREDIENTS, key) ? INGREDIENTS[key].unit : customUnit;
  return (
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(qty) +
    (unit === "each" ? "" : unit ? " " + unit : "")
  );
}
export function emptyState() {
  return { version: VERSION, lots: [], plans: [], history: [], preferences: { diet: "all" } };
}
export function ingredientInfo(lot) {
  return own(INGREDIENTS, lot.key)
    ? INGREDIENTS[lot.key]
    : { name: lot.name, unit: lot.unit, category: "Other", flags: [] };
}
function validateLot(lot) {
  requireThat(lot && typeof lot.id === "string" && lot.id.length > 0, "Invalid pantry item.");
  requireThat(integer(lot.quantity, 1, 10000000), "Invalid pantry quantity.");
  requireThat(
    lot.expiry === null || validDate(lot.expiry),
    "Choose a valid date or leave it blank.",
  );
  requireThat(
    lot.key === null || (typeof lot.key === "string" && own(INGREDIENTS, lot.key)),
    "Unknown ingredient.",
  );
  if (lot.key === null)
    requireThat(
      typeof lot.name === "string" &&
        lot.name.trim().length > 0 &&
        lot.name.length <= 80 &&
        UNITS.includes(lot.unit),
      "Enter an ingredient name and unit.",
    );
}
export function validateState(state) {
  requireThat(
    state &&
      state.version === VERSION &&
      Array.isArray(state.lots) &&
      Array.isArray(state.plans) &&
      Array.isArray(state.history) &&
      state.preferences &&
      DIETS.includes(state.preferences.diet),
    "Pantry data has an unsupported format.",
  );
  requireThat(
    state.lots.length <= 2000 && state.plans.length <= 100 && state.history.length <= 500,
    "Pantry data is too large.",
  );
  for (const lot of state.lots) validateLot(lot);
  requireThat(
    new Set(state.lots.map((lot) => lot.id)).size === state.lots.length,
    "Duplicate pantry item.",
  );
  for (const plan of state.plans)
    requireThat(
      plan &&
        own(RECIPE_MAP, plan.recipeId) &&
        integer(plan.servings, 1, 8) &&
        typeof plan.id === "string" &&
        plan.id,
      "Invalid shopping plan.",
    );
  requireThat(
    new Set(state.plans.map((p) => p.id)).size === state.plans.length &&
      new Set(state.plans.map((p) => p.recipeId)).size === state.plans.length,
    "Duplicate shopping plan.",
  );
  for (const copy of state.history)
    requireThat(
      copy &&
        own(RECIPE_MAP, copy.recipeId) &&
        integer(copy.servings, 1, 8) &&
        validDate(copy.date) &&
        typeof copy.id === "string",
      "Invalid cooking history.",
    );
  return state;
}
export function parseState(raw) {
  if (raw === null || raw === undefined) return emptyState();
  return validateState(JSON.parse(raw));
}
export function addLot(
  state,
  { key = null, name = "", unit = "g", quantity, expiry = null },
  lotId = id(),
) {
  if (key !== null) requireThat(own(INGREDIENTS, key), "Unknown ingredient.");
  const lot = { id: lotId, key, quantity: toUnits(quantity), expiry: expiry || null };
  if (key === null) {
    // Match a known catalog ingredient when a user enters its exact name.
    const normalized = name.trim().toLowerCase();
    const match = Object.keys(INGREDIENTS).find(
      (k) => INGREDIENTS[k].name.toLowerCase() === normalized,
    );
    if (match) {
      requireThat(unit === INGREDIENTS[match].unit, "Use the listed unit for this ingredient.");
      lot.key = match;
    } else {
      lot.name = name.trim();
      lot.unit = unit;
    }
  }
  validateLot(lot);
  return validateState({ ...state, lots: [...state.lots, lot] });
}
export function editLot(state, lotId, { quantity, expiry }) {
  requireThat(
    state.lots.some((lot) => lot.id === lotId),
    "Pantry item no longer exists.",
  );
  return validateState({
    ...state,
    lots: state.lots.map((lot) =>
      lot.id === lotId ? { ...lot, quantity: toUnits(quantity), expiry: expiry || null } : lot,
    ),
  });
}
export function removeLot(state, lotId) {
  return { ...state, lots: state.lots.filter((lot) => lot.id !== lotId) };
}
export function setDiet(state, diet) {
  requireThat(DIETS.includes(diet), "Unknown dietary preference.");
  return { ...state, preferences: { diet } };
}
export function availableStock(state, today = todayDate()) {
  const stock = {};
  for (const lot of state.lots)
    if (lot.key && expiryStatus(lot.expiry, today) !== "past")
      stock[lot.key] = (stock[lot.key] || 0) + lot.quantity;
  return stock;
}
function needs(recipe, servings) {
  requireThat(
    recipe && own(RECIPE_MAP, recipe.id) && integer(servings, 1, 8),
    "Choose between 1 and 8 servings.",
  );
  return recipe.ingredients.map(({ key, quantity }) => ({
    key,
    required: toUnits(quantity * servings),
  }));
}
export function matchesDiet(recipe, diet) {
  const flags = recipe.ingredients.flatMap((item) => INGREDIENTS[item.key].flags);
  if (diet === "vegetarian") return !flags.includes("animal");
  if (diet === "vegan")
    return !flags.some((flag) => ["animal", "dairy", "egg", "honey"].includes(flag));
  if (diet === "gluten-free") return !flags.includes("gluten");
  return diet === "all";
}
function orderedLots(state, key, today) {
  return state.lots
    .filter((lot) => lot.key === key && expiryStatus(lot.expiry, today) !== "past")
    .sort(
      (a, b) =>
        (a.expiry || "9999-12-31").localeCompare(b.expiry || "9999-12-31") ||
        a.id.localeCompare(b.id),
    );
}
export function recipeMatch(state, recipe, servings = 1, today = todayDate()) {
  const stock = availableStock(state, today);
  const items = needs(recipe, servings).map(({ key, required }) => {
    const available = stock[key] || 0;
    let remaining = required,
      soon = 0;
    for (const lot of orderedLots(state, key, today)) {
      const take = Math.min(remaining, lot.quantity);
      if (expiryStatus(lot.expiry, today) === "soon") soon += take;
      remaining -= take;
      if (!remaining) break;
    }
    return { key, required, available, missing: Math.max(0, required - available), soon };
  });
  const matched = items.filter((item) => item.missing === 0).length;
  const percent = Math.floor(
    (items.reduce((sum, item) => sum + Math.min(1, item.available / item.required), 0) * 100) /
      items.length +
      1e-9,
  );
  return {
    recipe,
    servings,
    items,
    matched,
    percent,
    missing: items.filter((item) => item.missing > 0),
    ready: matched === items.length,
    expiring: items.filter((item) => item.soon > 0).length,
  };
}
export function recommendations(
  state,
  {
    diet = state.preferences.diet,
    category = "all",
    query = "",
    servings = 1,
    sort = "smart",
    today = todayDate(),
  } = {},
) {
  requireThat(DIETS.includes(diet) && CATEGORIES.includes(category), "Unknown recipe filter.");
  const term = query.trim().toLowerCase();
  const list = RECIPES.filter(
    (recipe) =>
      matchesDiet(recipe, diet) &&
      (category === "all" || recipe.category === category) &&
      (!term ||
        [
          recipe.title,
          recipe.description,
          ...recipe.ingredients.map((item) => INGREDIENTS[item.key].name),
        ].some((text) => text.toLowerCase().includes(term))),
  ).map((recipe) => recipeMatch(state, recipe, servings, today));
  const byTitle = (a, b) => a.recipe.title.localeCompare(b.recipe.title);
  return list.sort((a, b) => {
    if (sort === "quick")
      return a.recipe.minutes - b.recipe.minutes || b.percent - a.percent || byTitle(a, b);
    if (sort === "match") return b.percent - a.percent || b.expiring - a.expiring || byTitle(a, b);
    return (
      Number(b.ready) - Number(a.ready) ||
      b.expiring - a.expiring ||
      b.percent - a.percent ||
      a.recipe.minutes - b.recipe.minutes ||
      byTitle(a, b)
    );
  });
}
export function planRecipe(state, recipeId, servings, planId = id()) {
  requireThat(
    own(RECIPE_MAP, recipeId) && integer(servings, 1, 8),
    "Choose a recipe and between 1 and 8 servings.",
  );
  const existing = state.plans.find((plan) => plan.recipeId === recipeId);
  const plans = existing
    ? state.plans.map((plan) => (plan.id === existing.id ? { ...plan, servings } : plan))
    : [...state.plans, { id: planId, recipeId, servings }];
  return validateState({ ...state, plans });
}
export function removePlan(state, planId) {
  return { ...state, plans: state.plans.filter((plan) => plan.id !== planId) };
}
export function groceryList(state, today = todayDate()) {
  const totals = {};
  const stock = availableStock(state, today);
  for (const plan of state.plans)
    for (const { key, required } of needs(RECIPE_MAP[plan.recipeId], plan.servings)) {
      totals[key] = (totals[key] || 0) + required;
    }
  return Object.entries(totals)
    .map(([key, required]) => ({
      key,
      required,
      available: stock[key] || 0,
      missing: Math.max(0, required - (stock[key] || 0)),
    }))
    .filter((item) => item.missing > 0)
    .sort(
      (a, b) =>
        INGREDIENTS[a.key].category.localeCompare(INGREDIENTS[b.key].category) ||
        INGREDIENTS[a.key].name.localeCompare(INGREDIENTS[b.key].name),
    );
}
export function buyIngredient(state, key, expiry = null, today = todayDate()) {
  const item = groceryList(state, today).find((item) => item.key === key);
  requireThat(item, "This ingredient is no longer on the shopping list.");
  requireThat(
    !expiry || (validDate(expiry) && expiry >= today),
    "Choose today's date or a later date for the purchased item.",
  );
  // Each lot is bounded, even if many recipes are planned.
  let next = state,
    remaining = item.missing;
  while (remaining > 0) {
    const chunk = Math.min(remaining, 10000000);
    next = addLot(next, { key, quantity: chunk / 100, expiry });
    remaining -= chunk;
  }
  return next;
}
export function cookRecipe(state, recipeId, servings, today = todayDate(), historyId = id()) {
  requireThat(own(RECIPE_MAP, recipeId), "Unknown recipe.");
  const match = recipeMatch(state, RECIPE_MAP[recipeId], servings, today);
  requireThat(
    match.ready,
    "Not enough ingredients to cook this recipe. Add the missing items first.",
  );
  const deductions = new Map();
  for (const item of match.items) {
    let remaining = item.required;
    for (const lot of orderedLots(state, item.key, today)) {
      const used = Math.min(remaining, lot.quantity);
      deductions.set(lot.id, used);
      remaining -= used;
      if (!remaining) break;
    }
  }
  const lots = state.lots
    .map((lot) => ({ ...lot, quantity: lot.quantity - (deductions.get(lot.id) || 0) }))
    .filter((lot) => lot.quantity > 0);
  const plans = state.plans.flatMap((plan) =>
    plan.recipeId !== recipeId
      ? [plan]
      : plan.servings > servings
        ? [{ ...plan, servings: plan.servings - servings }]
        : [],
  );
  return validateState({
    ...state,
    lots,
    plans,
    history: [{ id: historyId, recipeId, servings, date: today }, ...state.history].slice(0, 500),
  });
}
