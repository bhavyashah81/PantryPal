import { INGREDIENTS, RECIPES, RECIPE_MAP } from "./recipes.js";
import {
  DIETS,
  UNITS,
  emptyState,
  ingredientInfo,
  todayDate,
  dayDifference,
  expiryStatus,
  formatQuantity,
  addLot,
  editLot,
  removeLot,
  setDiet,
  recommendations,
  recipeMatch,
  matchesDiet,
  planRecipe,
  removePlan,
  groceryList,
  buyIngredient,
  cookRecipe,
} from "./core.js";

import { STORAGE, readPantry, savePantry } from "./storage.js";
const main = document.querySelector("#main"),
  dialog = document.querySelector("#dialog"),
  status = document.querySelector("#status");
const e = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const labels = {
  pantry: "My pantry",
  recipes: "Find recipes",
  shopping: "Shopping list",
  history: "Cooking history",
};
const icons = {
  Produce: "🥬",
  "Grains & bread": "🌾",
  Protein: "🥫",
  "Dairy & alternatives": "🥛",
  "Pantry staples": "🫙",
  Other: "📦",
};
const foodIcons = {
  "spinach-pasta": "🍝",
  "chickpea-bowl": "🥗",
  "veggie-rice": "🍚",
  "overnight-oats": "🥣",
  "lentil-soup": "🍲",
  "avocado-toast": "🥑",
  "tofu-stirfry": "🥦",
  "potato-hash": "🍳",
  "blackbean-tacos": "🌮",
  "fruit-yogurt": "🍎",
  "mushroom-toast": "🍄",
  "quinoa-salad": "🥗",
  "coconut-curry": "🍛",
  "tuna-salad": "🐟",
  "chicken-wrap": "🌯",
  "zucchini-pasta": "🍝",
  "couscous-salad": "🥙",
  "banana-smoothie": "🥤",
  "tomato-omelette": "🍳",
  "bean-potatoes": "🥔",
};
const dietLabels = {
  all: "No preference",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  "gluten-free": "No listed gluten ingredients",
};
const servingOptions = (value) =>
  Array.from(
    { length: 8 },
    (_, index) =>
      `<option value="${index + 1}" ${index + 1 === value ? "selected" : ""}>${index + 1}</option>`,
  ).join("");
let state = emptyState(),
  storageBlocked = false,
  day = todayDate(),
  toastTimer,
  view = "pantry";
let pantryFilters = { query: "", status: "all" },
  recipeFilters = { query: "", category: "all", sort: "smart", servings: 1 };
let restoreFocus = null;
function notify(message, error = false) {
  clearTimeout(toastTimer);
  status.textContent = message;
  status.className = "toast" + (error ? " error" : "");
  status.hidden = false;
  toastTimer = setTimeout(() => {
    status.hidden = true;
  }, 5500);
}
function load() {
  try {
    state = readPantry();
    storageBlocked = false;
  } catch (error) {
    storageBlocked = true;
    notify(error.message, true);
  }
}
function change(fn) {
  if (storageBlocked) throw new Error("Saved data couldn't be read. Changes are disabled.");
  // Re-read before each update to preserve changes made in other tabs.
  const next = fn(readPantry());
  savePantry(next);
  state = next;
  render();
}
function selectView() {
  const hash = location.hash.slice(1);
  view = Object.hasOwn(labels, hash) ? hash : "pantry";
  render();
}
function navigate(name) {
  if (view !== name || location.hash !== "#" + name) location.hash = name;
  else render();
}
const heading = (title, description, action = "") =>
  `<div class="page-heading"><div><h1>${e(title)}</h1><p>${e(description)}</p></div>${action}</div>`;
const empty = (icon, title, description, action = "") =>
  `<section class="empty"><span class="empty-icon" aria-hidden="true">${icon}</span><h2>${e(title)}</h2><p>${e(description)}</p>${action}</section>`;
const button = (label, action, id = "", cls = "primary") =>
  `<button class="${cls}" type="button" data-action="${action}"${id ? ` data-id="${e(id)}"` : ""}>${e(label)}</button>`;
const statusLabel = (date) => {
  if (!date) return "No date";
  const days = dayDifference(date, day);
  return days < 0
    ? "Past date"
    : days === 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : days <= 3
          ? `In ${days} days`
          : "Later";
};
const prettyDate = (date) =>
  date
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(date + "T00:00:00Z"))
    : "";
function render() {
  day = todayDate();
  document.querySelector("#topbar-current").textContent = labels[view];
  document.querySelector("#pantry-count").textContent = state.lots.length || "";
  document.querySelector("#shopping-count").textContent = groceryList(state, day).length || "";
  for (const button of document.querySelectorAll("[data-view]")) {
    const current = button.dataset.view === view;
    button.classList.toggle("active", current);
    if (current) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  if (view === "pantry") renderPantry();
  if (view === "recipes") renderRecipes();
  if (view === "shopping") renderShopping();
  if (view === "history") renderHistory();
}
function renderPantry() {
  const soon = state.lots.filter((lot) => expiryStatus(lot.expiry, day) === "soon").length;
  const past = state.lots.filter((lot) => expiryStatus(lot.expiry, day) === "past").length;
  const ready = recommendations(state, { today: day }).filter((result) => result.ready).length;
  main.innerHTML =
    heading(
      "My pantry",
      "Keep track of what you have, use ingredients before their date, and find something delicious to cook.",
      button("+ Add ingredient", "add"),
    ) +
    `<div class="metrics"><div class="metric"><div class="metric-label">Pantry items</div><div class="metric-value">${state.lots.length}</div><div class="metric-note">Individual batches</div></div><div class="metric alert"><div class="metric-label">Expiring soon</div><div class="metric-value">${soon}</div><div class="metric-note">${past ? past + " past their date" : "Within the next 3 days"}</div></div><div class="metric"><div class="metric-label">Ready to cook</div><div class="metric-value">${ready}</div><div class="metric-note">Recipes for one person</div></div></div>` +
    `<section class="hero"><div><h2>${soon ? "Use it while it's here." : "Cook with what you have."}</h2><p>${soon ? `${soon} pantry item${soon === 1 ? " is approaching its tracked date" : "s are approaching their tracked dates"}. See recipes that make use of those ingredients first.` : "Find meals using your own ingredients, keep an eye on dates, and build a shopping list for just the things you need."}</p>${button("Find recipes →", "go-recipes")}</div><div class="mini-list"><span>✓ Match your ingredients</span><span>✓ Prioritize upcoming dates</span><span>✓ Shop for what's missing</span></div></section>` +
    `<div class="section-head"><h2>Your ingredients</h2><span class="muted">${state.lots.length} item${state.lots.length === 1 ? "" : "s"}</span></div>` +
    (state.lots.length
      ? `<div class="searchbar"><input id="pantry-search" type="search" aria-label="Search pantry" placeholder="Search your ingredients…" value="${e(pantryFilters.query)}"><select id="pantry-filter" aria-label="Filter pantry by date">${[
          ["all", "All dates"],
          ["soon", "Approaching date"],
          ["past", "Past date"],
          ["later", "Later"],
          ["unknown", "No date"],
        ]
          .map(
            ([value, label]) =>
              `<option value="${value}" ${pantryFilters.status === value ? "selected" : ""}>${label}</option>`,
          )
          .join("")}</select></div><div id="pantry-list"></div>`
      : empty(
          "🧺",
          "Your pantry is empty",
          "Add ingredients you already have at home. You can track quantities and optionally enter the date shown on the package.",
          button("+ Add ingredient", "add"),
        ));
  if (state.lots.length) renderPantryList();
}
function renderPantryList() {
  const holder = document.querySelector("#pantry-list");
  if (!holder) return;
  const grouped = {};
  for (const lot of state.lots) {
    const info = ingredientInfo(lot);
    if (
      pantryFilters.query &&
      !info.name.toLowerCase().includes(pantryFilters.query.trim().toLowerCase())
    )
      continue;
    if (pantryFilters.status !== "all" && expiryStatus(lot.expiry, day) !== pantryFilters.status)
      continue;
    (grouped[info.category] ??= []).push({ ...lot, info });
  }
  holder.innerHTML =
    Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([category, lots]) =>
          `<section class="list-group"><div class="group-header"><span>${e(category)}</span><span>${lots.length}</span></div>${lots
            .sort(
              (a, b) =>
                (a.expiry || "9999").localeCompare(b.expiry || "9999") ||
                a.info.name.localeCompare(b.info.name),
            )
            .map(
              (lot) =>
                `<div class="lot-row" data-lot="${e(lot.id)}"><div class="lot-name"><span class="ingredient-icon" aria-hidden="true">${icons[category]}</span><strong>${e(lot.info.name)}</strong></div><span class="lot-qty">${e(formatQuantity(lot.quantity, lot.key, lot.unit))}</span><div class="lot-date"><span class="status-pill ${expiryStatus(lot.expiry, day)}">${e(statusLabel(lot.expiry))}</span>${lot.expiry ? `<div class="row-date">${e(prettyDate(lot.expiry))}</div>` : ""}</div><div class="lot-actions">${button("Edit", "edit", lot.id, "quiet small")}${button("Remove", "remove", lot.id, "quiet small")}</div></div>`,
            )
            .join("")}</section>`,
      )
      .join("") ||
    empty(
      "⌕",
      "No matching ingredients",
      "Try a different name or date filter.",
      button("Clear filters", "clear-pantry", "", "secondary"),
    );
}
function renderRecipes() {
  main.innerHTML =
    heading(
      "Find recipes",
      "Browse original recipes and see how closely they match the ingredients in your pantry.",
      button("View shopping list →", "go-shopping", "", "secondary"),
    ) +
    `<section class="recipe-filters"><div class="filter-row"><label>Search recipes<input id="recipe-search" type="search" placeholder="Search meals or ingredients" value="${e(recipeFilters.query)}"></label><label>Diet<select id="recipe-diet" aria-label="Diet">${DIETS.map((diet) => `<option value="${diet}" ${state.preferences.diet === diet ? "selected" : ""}>${e(dietLabels[diet])}</option>`).join("")}</select></label><label>Meal<select id="recipe-category" aria-label="Meal">${["all", "Breakfast", "Lunch", "Dinner"].map((cat) => `<option value="${cat}" ${recipeFilters.category === cat ? "selected" : ""}>${cat === "all" ? "All meals" : cat}</option>`).join("")}</select></label><label>Sort by<select id="recipe-sort" aria-label="Sort by">${[
      ["smart", "Recommended"],
      ["match", "Best match"],
      ["quick", "Quickest"],
    ]
      .map(
        ([key, label]) =>
          `<option value="${key}" ${recipeFilters.sort === key ? "selected" : ""}>${label}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Servings<select id="recipe-servings" aria-label="Servings">${servingOptions(recipeFilters.servings)}</select></label></div><p class="hint">Matches use your tracked quantities. Dietary filters use the listed ingredients; check product labels and individual needs.</p></section><div id="recipe-list"></div>`;
  renderRecipeList();
}
function renderRecipeList() {
  const holder = document.querySelector("#recipe-list");
  if (!holder) return;
  const results = recommendations(state, { ...recipeFilters, today: day });
  if (!results.length) {
    holder.innerHTML = empty(
      "⌕",
      "No matching recipes",
      "Try changing your search or filters.",
      button("Reset filters", "clear-recipes", "", "secondary"),
    );
    return;
  }
  const cards = results.map(
    ({ recipe, percent, ready, missing, expiring }) =>
      `<article class="recipe-card" data-recipe="${recipe.id}"><div class="recipe-banner ${recipe.color}"><span class="food-icon" aria-hidden="true">${foodIcons[recipe.id]}</span><span class="meal-type">${e(recipe.category)}</span></div><div class="recipe-body"><h3>${e(recipe.title)}</h3><p>${e(recipe.description)}</p><div class="recipe-meta"><span>◷ ${recipe.minutes} min</span><span class="match-label">${percent}% match</span></div><progress class="meter" max="100" value="${percent}" aria-label="${percent}% ingredient match"></progress><div class="recipe-extra">${ready ? '<span class="status-pill later">✓ Ready to cook</span>' : `${missing.length} ingredient${missing.length === 1 ? "" : "s"} missing`}${expiring ? ` <span class="status-pill soon">Uses ${expiring} expiring ingredient${expiring === 1 ? "" : "s"}</span>` : ""}</div>${button("View recipe", "recipe", recipe.id, "secondary small")}</div></article>`,
  );
  holder.innerHTML = `<div class="section-head"><h2>${results.length} recipe${results.length === 1 ? "" : "s"}</h2><span class="muted">${results.filter((result) => result.ready).length} ready to cook</span></div><div class="recipe-grid">${cards.join("")}</div>`;
}
function renderShopping() {
  const list = groceryList(state, day);
  main.innerHTML =
    heading(
      "Shopping list",
      "Choose recipes you want to make. PantryPal combines their needs and subtracts the ingredients already in your pantry.",
      button("+ Find recipes", "go-recipes"),
    ) +
    (state.plans.length
      ? `<div class="shopping-grid"><section class="panel"><h2>Planned recipes</h2><p class="hint">Change servings or remove a recipe to update your list.</p>${state.plans.map((plan) => `<div class="plan-row"><div><strong>${e(RECIPE_MAP[plan.recipeId].title)}</strong><small>${button("View recipe", "plan-detail", plan.id, "quiet small")}</small></div><div class="plan-actions"><select data-plan="${e(plan.id)}" aria-label="Servings for ${e(RECIPE_MAP[plan.recipeId].title)}">${servingOptions(plan.servings)}</select>${button("Remove", "remove-plan", plan.id, "quiet small")}</div></div>`).join("")}</section><section class="panel"><div class="section-head"><h2>To buy</h2><span class="muted">${list.length} ingredient${list.length === 1 ? "" : "s"}</span></div>${list.length ? shoppingRows(list) : '<div class="all-set">✓ All ingredients are available in your pantry.</div>'}</section></div>`
      : empty(
          "🛒",
          "Plan something delicious",
          "Open a recipe and add it to your shopping plan. Missing ingredients will appear here automatically.",
          button("Browse recipes", "go-recipes"),
        ));
}
function shoppingRows(list) {
  const groups = {};
  for (const item of list) (groups[INGREDIENTS[item.key].category] ??= []).push(item);
  return (
    '<p class="hint">Mark an ingredient bought to add that quantity to your pantry. The list updates automatically.</p>' +
    Object.entries(groups)
      .map(
        ([category, items]) =>
          `<h3 class="shop-cat">${e(category)}</h3>${items.map((item) => `<div class="shop-row" data-shop="${item.key}"><div><strong>${e(INGREDIENTS[item.key].name)}</strong><small>Need ${e(formatQuantity(item.missing, item.key))} · Have ${e(formatQuantity(item.available, item.key))}</small></div>${button("Mark bought", "buy", item.key, "secondary small")}</div>`).join("")}`,
      )
      .join("")
  );
}
function renderHistory() {
  main.innerHTML =
    heading(
      "Cooking history",
      "Every meal you mark cooked appears here, and the quantities used are deducted from your pantry.",
      button("Find recipes", "go-recipes", "", "secondary"),
    ) +
    (state.history.length
      ? `<div class="list-group">${state.history.map((entry) => `<div class="history-row"><span class="food-icon" aria-hidden="true">${foodIcons[entry.recipeId]}</span><div><strong>${e(RECIPE_MAP[entry.recipeId].title)}</strong><div class="muted">${entry.servings} serving${entry.servings === 1 ? "" : "s"}</div></div><span class="muted">${e(prettyDate(entry.date))}</span></div>`).join("")}</div>`
      : empty(
          "🍽️",
          "No meals cooked yet",
          "When you mark a recipe cooked, PantryPal updates the ingredient quantities and records the meal.",
          button("Find recipes", "go-recipes"),
        ));
}
function openDialog(title, description, body, footer, wide = false) {
  if (!dialog.open) restoreFocus = document.activeElement;
  dialog.classList.toggle("wide", wide);
  dialog.innerHTML = `<div class="dialog-head"><div><h2 id="dialog-title">${e(title)}</h2>${description ? `<p>${e(description)}</p>` : ""}</div><button class="close" type="button" data-action="close" aria-label="Close">×</button></div><div class="dialog-body">${body}<div class="validation" role="alert" hidden></div></div>${footer ? `<div class="dialog-foot">${footer}</div>` : ""}`;
  if (!dialog.open) dialog.showModal();
}
function closeDialog() {
  if (dialog.open) dialog.close();
}
dialog.addEventListener("close", () => {
  if (restoreFocus?.isConnected) restoreFocus.focus();
  restoreFocus = null;
});
function formError(error) {
  const box = dialog.querySelector(".validation");
  if (box) {
    box.textContent = error.message;
    box.hidden = false;
  } else notify(error.message, true);
}
const cancel = () => button("Cancel", "close", "", "secondary");
function ingredientOptions() {
  const groups = {};
  for (const [key, info] of Object.entries(INGREDIENTS))
    (groups[info.category] ??= []).push([key, info]);
  return (
    '<option value="">Choose an ingredient</option>' +
    Object.entries(groups)
      .map(
        ([cat, items]) =>
          `<optgroup label="${e(cat)}">${items
            .sort((a, b) => a[1].name.localeCompare(b[1].name))
            .map(
              ([key, info]) => `<option value="${key}">${e(info.name)} (${e(info.unit)})</option>`,
            )
            .join("")}</optgroup>`,
      )
      .join("") +
    '<option value="custom">Other ingredient…</option>'
  );
}
function addDialog() {
  openDialog(
    "Add ingredient",
    "Add each package or batch separately if it has a different date.",
    `<form id="ingredient-form" class="ingredient-fields"><label>Ingredient<select name="key" aria-label="Ingredient" required>${ingredientOptions()}</select></label><div id="custom-fields" hidden><div class="field-grid"><label>Ingredient name<input name="name" maxlength="80" placeholder="e.g. Basil"></label><label>Unit<select name="unit">${UNITS.map((unit) => `<option>${unit}</option>`).join("")}</select></label></div><p class="hint">Custom ingredients can be tracked but are not matched to recipes unless they match a catalog name and unit.</p></div><div class="field-grid"><label>Quantity <span id="quantity-unit" class="hint">Choose an ingredient first</span><input name="quantity" type="number" min="0.01" max="100000" step="0.01" required placeholder="e.g. 100"></label><label>Expiry or best-before date<input type="date" name="expiry"><span class="hint">Optional · use the date on the package.</span></label></div></form>`,
    cancel() +
      `<button type="submit" form="ingredient-form" class="primary">Add ingredient</button>`,
  );
  dialog.querySelector('[name="key"]').focus();
}
function editDialog(lot) {
  const info = ingredientInfo(lot);
  openDialog(
    "Edit " + info.name,
    "Update the remaining quantity or tracked date.",
    `<form id="edit-form" data-id="${e(lot.id)}" class="ingredient-fields"><div class="field-grid"><label>Quantity (${e(info.unit)})<input name="quantity" type="number" min="0.01" max="100000" step="0.01" required value="${lot.quantity / 100}"></label><label>Expiry or best-before date<input type="date" name="expiry" value="${e(lot.expiry || "")}"></label></div></form>`,
    cancel() + `<button type="submit" form="edit-form" class="primary">Save changes</button>`,
  );
}
function removeDialog(lot) {
  openDialog(
    "Remove " + ingredientInfo(lot).name + "?",
    "This removes the selected batch from your pantry and updates your recipe matches.",
    "<p>Other batches of the same ingredient will remain in your pantry.</p>",
    cancel() + button("Remove ingredient", "confirm-remove", lot.id, "danger"),
  );
}
function preferencesDialog() {
  openDialog(
    "Dietary preferences",
    "Choose your default filter when browsing recipes.",
    `<form id="preferences-form"><label>Diet<select name="diet">${DIETS.map((diet) => `<option value="${diet}" ${state.preferences.diet === diet ? "selected" : ""}>${e(dietLabels[diet])}</option>`).join("")}</select></label><p class="hint">These filters are based on ingredients, not an allergy or food-safety guarantee.</p></form>`,
    cancel() +
      '<button type="submit" form="preferences-form" class="primary">Save preferences</button>',
  );
}
function detailDialog(recipe, servings) {
  const result = recipeMatch(state, recipe, servings, day);
  const plan = state.plans.find((item) => item.recipeId === recipe.id);
  const diets = ["vegetarian", "vegan", "gluten-free"]
    .filter((diet) => matchesDiet(recipe, diet))
    .map((diet) => dietLabels[diet]);
  openDialog(
    recipe.title,
    recipe.description,
    `<div class="recipe-detail-meta"><span class="muted">◷ ${recipe.minutes} min · ${e(recipe.category)}${diets.length ? " · " + e(diets.join(" · ")) : ""}</span><label>Servings<select id="detail-servings" aria-label="Servings" data-id="${recipe.id}">${servingOptions(servings)}</select></label></div><div><div class="section-head"><h3>Ingredients</h3><span class="match-label">${result.percent}% match</span></div><progress class="meter" max="100" value="${result.percent}" aria-label="${result.percent}% ingredient match"></progress>${result.items.map((item) => `<div class="ingredient-line"><div><strong>${e(INGREDIENTS[item.key].name)}</strong><small>Have ${e(formatQuantity(item.available, item.key))}${item.soon ? " · " + e(formatQuantity(item.soon, item.key)) + " from batches approaching their date" : ""}</small></div><span><strong>${e(formatQuantity(item.required, item.key))}</strong><small class="${item.missing ? "missing" : "check"}">${item.missing ? "Missing " + e(formatQuantity(item.missing, item.key)) : "✓ Available"}</small></span></div>`).join("")}</div><div><h3>How to make it</h3><ol class="step-list">${recipe.steps.map((step) => `<li>${e(step)}</li>`).join("")}</ol></div><p class="detail-note">${result.ready ? "Mark cooked after making this meal to deduct the quantities above, using batches with the earliest dates first." : "Add this recipe to your shopping plan to calculate what's missing. Past-date batches are not counted."}</p>`,
    button(
      plan ? "Update shopping plan" : "Add to shopping plan",
      "save-plan",
      recipe.id,
      "secondary",
    ) +
      `<button type="button" class="primary" data-action="cook" data-id="${recipe.id}" ${result.ready ? "" : "disabled"}>Mark cooked</button>`,
    true,
  );
}
function buyDialog(key) {
  const item = groceryList(state, day).find((item) => item.key === key);
  if (!item) {
    notify("This ingredient is no longer missing.");
    return;
  }
  openDialog(
    "Add purchased " + INGREDIENTS[key].name.toLowerCase(),
    "The missing quantity will be added to your pantry.",
    `<div class="detail-note">${e(formatQuantity(item.missing, key))} of ${e(INGREDIENTS[key].name.toLowerCase())}</div><form id="buy-form" data-id="${key}"><label>Expiry or best-before date<input name="expiry" type="date" min="${day}"><span class="hint">Optional. You can update the batch later.</span></label></form>`,
    cancel() + '<button type="submit" form="buy-form" class="primary">Add to pantry</button>',
  );
}
function runAction(action, id) {
  if (action === "close") {
    closeDialog();
    return;
  }
  if (action === "go-recipes") {
    navigate("recipes");
    return;
  }
  if (action === "go-shopping") {
    navigate("shopping");
    return;
  }
  if (action === "add") {
    addDialog();
    return;
  }
  if (action === "clear-pantry") {
    pantryFilters = { query: "", status: "all" };
    render();
    return;
  }
  if (action === "clear-recipes") {
    recipeFilters = { query: "", category: "all", sort: "smart", servings: 1 };
    change((s) => setDiet(s, "all"));
    return;
  }
  if (action === "edit" || action === "remove") {
    const lot = state.lots.find((lot) => lot.id === id);
    if (lot) (action === "edit" ? editDialog : removeDialog)(lot);
    return;
  }
  if (action === "confirm-remove") {
    change((s) => removeLot(s, id));
    closeDialog();
    notify("Ingredient removed.");
    return;
  }
  if (action === "recipe" && Object.hasOwn(RECIPE_MAP, id)) {
    detailDialog(RECIPE_MAP[id], recipeFilters.servings);
    return;
  }
  if (action === "plan-detail") {
    const plan = state.plans.find((p) => p.id === id);
    if (plan) detailDialog(RECIPE_MAP[plan.recipeId], plan.servings);
    return;
  }
  if (action === "remove-plan") {
    change((s) => removePlan(s, id));
    notify("Recipe removed from your shopping plan.");
    return;
  }
  if (action === "buy") {
    buyDialog(id);
    return;
  }
  if (action === "save-plan" || action === "cook") {
    const servings = Number(dialog.querySelector("#detail-servings").value);
    if (action === "save-plan") {
      change((s) => planRecipe(s, id, servings));
      closeDialog();
      notify("Shopping plan updated.");
    } else {
      change((s) => cookRecipe(s, id, servings, day));
      closeDialog();
      notify("Meal recorded. Your pantry and shopping list are updated.");
    }
  }
}
document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-view]");
  if (nav) {
    navigate(nav.dataset.view);
    return;
  }
  if (event.target.closest("#preferences")) {
    preferencesDialog();
    return;
  }
  const action = event.target.closest("[data-action]");
  if (action && !action.disabled) {
    try {
      runAction(action.dataset.action, action.dataset.id);
    } catch (error) {
      dialog.open ? formError(error) : notify(error.message, true);
    }
  }
});
document.addEventListener("input", (event) => {
  if (event.target.id === "pantry-search") {
    pantryFilters.query = event.target.value;
    renderPantryList();
  }
  if (event.target.id === "recipe-search") {
    recipeFilters.query = event.target.value;
    renderRecipeList();
  }
});
document.addEventListener("change", (event) => {
  const t = event.target;
  try {
    if (t.id === "pantry-filter") {
      pantryFilters.status = t.value;
      renderPantryList();
    }
    if (t.id === "recipe-diet") change((s) => setDiet(s, t.value));
    if (t.id === "recipe-category") {
      recipeFilters.category = t.value;
      renderRecipeList();
    }
    if (t.id === "recipe-sort") {
      recipeFilters.sort = t.value;
      renderRecipeList();
    }
    if (t.id === "recipe-servings") {
      recipeFilters.servings = Number(t.value);
      renderRecipeList();
    }
    if (t.dataset.plan) {
      const plan = state.plans.find((p) => p.id === t.dataset.plan);
      if (plan) change((s) => planRecipe(s, plan.recipeId, Number(t.value)));
    }
    if (t.id === "detail-servings") {
      detailDialog(RECIPE_MAP[t.dataset.id], Number(t.value));
      dialog.querySelector("#detail-servings").focus();
    }
    if (t.name === "key" && t.form?.id === "ingredient-form") {
      const custom = t.value === "custom",
        fields = dialog.querySelector("#custom-fields");
      fields.hidden = !custom;
      fields.querySelector("[name=name]").required = custom;
      document.querySelector("#quantity-unit").textContent = custom
        ? "Use selected unit"
        : Object.hasOwn(INGREDIENTS, t.value)
          ? "Use " + INGREDIENTS[t.value].unit
          : "Choose an ingredient first";
    }
  } catch (error) {
    dialog.open ? formError(error) : notify(error.message, true);
  }
});
dialog.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target,
    data = Object.fromEntries(new FormData(form));
  try {
    if (form.id === "ingredient-form") {
      change((s) =>
        addLot(s, {
          ...data,
          key: data.key === "custom" ? null : data.key,
          quantity: data.quantity,
        }),
      );
      closeDialog();
      notify("Ingredient added to your pantry.");
    } else if (form.id === "edit-form") {
      change((s) => editLot(s, form.dataset.id, data));
      closeDialog();
      notify("Ingredient updated.");
    } else if (form.id === "preferences-form") {
      change((s) => setDiet(s, data.diet));
      closeDialog();
      notify("Preferences saved.");
    } else if (form.id === "buy-form") {
      change((s) => buyIngredient(s, form.dataset.id, data.expiry || null, day));
      closeDialog();
      notify("Purchased ingredient added to your pantry.");
    }
  } catch (error) {
    formError(error);
  }
});
window.addEventListener("hashchange", () => {
  closeDialog();
  selectView();
});
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE || event.key === null) {
    load();
    closeDialog();
    render();
  }
});
window.addEventListener("focus", () => {
  if (day !== todayDate()) {
    closeDialog();
    render();
  }
});
setInterval(() => {
  if (day !== todayDate()) {
    closeDialog();
    render();
  }
}, 60000);
load();
selectView();
