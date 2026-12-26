import test from "node:test";
import assert from "node:assert/strict";
import { INGREDIENTS, RECIPES, RECIPE_MAP } from "../public/recipes.js";
import {
  emptyState,
  addLot,
  editLot,
  removeLot,
  parseState,
  toUnits,
  formatQuantity,
  validDate,
  dayDifference,
  dateOffset,
  expiryStatus,
  recipeMatch,
  recommendations,
  availableStock,
  matchesDiet,
  setDiet,
  planRecipe,
  removePlan,
  groceryList,
  buyIngredient,
  cookRecipe,
} from "../public/core.js";
const DAY = "2026-12-23";
const pasta = RECIPE_MAP["spinach-pasta"];
const stock = (recipe, servings = 1, expiry = null) =>
  recipe.ingredients.reduce(
    (s, { key, quantity }) => addLot(s, { key, quantity: quantity * servings, expiry }),
    emptyState(),
  );
const qty = (s, key) => availableStock(s, DAY)[key] || 0;

test("the original recipe catalog uses unique IDs, known ingredients, valid units and steps", () => {
  assert.equal(RECIPES.length, 20);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  for (const recipe of RECIPES) {
    assert.ok(recipe.steps.length >= 2);
    assert.equal(new Set(recipe.ingredients.map((i) => i.key)).size, recipe.ingredients.length);
    for (const { key, quantity } of recipe.ingredients) {
      assert.ok(Object.hasOwn(INGREDIENTS, key));
      assert.ok(toUnits(quantity * 8) > 0);
    }
  }
});
test("first visit has no preloaded pantry, plans or history", () => {
  assert.deepEqual(parseState(null), emptyState());
  assert.equal(recipeMatch(emptyState(), pasta, 1, DAY).percent, 0);
  assert.equal(recommendations(emptyState(), { today: DAY }).filter((m) => m.ready).length, 0);
});
test("validate quantities, canonical units, and calendar dates", () => {
  assert.equal(toUnits("0.25"), 25);
  assert.equal(toUnits(0.1 + 0.2), 30);
  assert.equal(formatQuantity(125, "lemon"), "1.25");
  assert.equal(formatQuantity(125, "spinach"), "1.25 g");
  for (const invalid of [0, -1, "", Infinity, NaN, 0.001, 100001, "abc"])
    assert.throws(() => toUnits(invalid));
  assert.equal(validDate("2024-02-29"), true);
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2026-12-32"), false);
  assert.equal(dayDifference("2027-01-01", "2026-12-31"), 1);
  assert.equal(dateOffset("2026-12-31", 1), "2027-01-01");
});
test("add, edit and remove separate batches without changing other batches", () => {
  const s = addLot(
    addLot(emptyState(), { key: "spinach", quantity: 80, expiry: "2026-12-24" }, "first"),
    { key: "spinach", quantity: 50 },
    "second",
  );
  const next = editLot(s, "first", { quantity: 25, expiry: "2026-12-25" });
  assert.equal(qty(s, "spinach"), 13000);
  assert.equal(qty(next, "spinach"), 7500);
  assert.equal(qty(removeLot(next, "first"), "spinach"), 5000);
  assert.throws(() => editLot(next, "missing", { quantity: 1 }));
});
test("invalid catalog keys and custom ingredient handling", () => {
  assert.throws(() => addLot(emptyState(), { key: "__proto__", quantity: 1 }));
  assert.throws(() => addLot(emptyState(), { key: "egg", quantity: 1, expiry: "2026-02-31" }));
  const s = addLot(emptyState(), { key: null, name: "Basil", unit: "g", quantity: 20 });
  assert.equal(s.lots[0].name, "Basil");
  assert.deepEqual(availableStock(s, DAY), {});
  const known = addLot(s, { name: "spinach", unit: "g", quantity: 20 });
  assert.equal(qty(known, "spinach"), 2000);
  assert.throws(() => addLot(s, { name: "Spinach", unit: "ml", quantity: 20 }));
});
test("expiry statuses distinguish today, next three days, past and undated", () => {
  assert.equal(expiryStatus("2026-12-22", DAY), "past");
  assert.equal(expiryStatus(DAY, DAY), "soon");
  assert.equal(expiryStatus("2026-12-26", DAY), "soon");
  assert.equal(expiryStatus("2026-12-27", DAY), "later");
  assert.equal(expiryStatus(null, DAY), "unknown");
});
test("past-date batches are excluded from matches and shopping calculations", () => {
  let s = stock(pasta);
  s = addLot(removeLot(s, s.lots.find((l) => l.key === "spinach").id), {
    key: "spinach",
    quantity: 60,
    expiry: "2026-12-22",
  });
  const match = recipeMatch(s, pasta, 1, DAY);
  assert.equal(match.ready, false);
  assert.equal(match.missing[0].key, "spinach");
  assert.equal(match.missing[0].missing, 6000);
  assert.equal(groceryList(planRecipe(s, pasta.id, 1), DAY)[0].missing, 6000);
});
test("matching uses partial quantities and exact serving amounts", () => {
  let s = stock(pasta);
  assert.equal(recipeMatch(s, pasta, 1, DAY).ready, true);
  assert.equal(recipeMatch(s, pasta, 1, DAY).percent, 100);
  const doubled = recipeMatch(s, pasta, 2, DAY);
  assert.equal(doubled.percent, 50);
  assert.equal(doubled.ready, false);
  assert.equal(doubled.missing.find((i) => i.key === "spinach").missing, 6000);
  const lot = s.lots.find((l) => l.key === "spinach");
  s = editLot(s, lot.id, { quantity: 30 });
  const partial = recipeMatch(s, pasta, 1, DAY);
  assert.equal(partial.percent, 92);
  assert.equal(partial.missing[0].missing, 3000);
});
test("smart recommendations prioritize ready recipes and approaching-date ingredients", () => {
  let s = stock(pasta);
  const bowl = RECIPE_MAP["chickpea-bowl"];
  for (const item of bowl.ingredients) s = addLot(s, { ...item, expiry: DAY });
  const results = recommendations(s, { today: DAY });
  assert.equal(results[0].recipe.id, bowl.id);
  assert.equal(results[0].ready, true);
  assert.ok(results[0].expiring > 0);
  assert.equal(recipeMatch(s, pasta, 1, DAY).ready, true);
  assert.ok(recommendations(emptyState(), { today: DAY, sort: "quick" })[0].recipe.minutes <= 5);
});
test("search, meal categories and diet filters work together", () => {
  const s = setDiet(emptyState(), "vegan");
  const results = recommendations(s, { query: "chickpea", category: "Dinner", today: DAY });
  assert.deepEqual(
    results.map((i) => i.recipe.id),
    ["coconut-curry"],
  );
  assert.ok(recommendations(s, { today: DAY }).every((i) => matchesDiet(i.recipe, "vegan")));
  assert.equal(matchesDiet(RECIPE_MAP["fruit-yogurt"], "vegan"), false);
  assert.equal(matchesDiet(RECIPE_MAP["chicken-wrap"], "vegetarian"), false);
  assert.equal(matchesDiet(pasta, "gluten-free"), false);
  assert.equal(matchesDiet(RECIPE_MAP["chickpea-bowl"], "gluten-free"), true);
});
test("two planned recipes combine demand before deducting inventory", () => {
  let s = addLot(emptyState(), { key: "tomato", quantity: 100 });
  s = planRecipe(planRecipe(s, pasta.id, 1, "a"), "chickpea-bowl", 2, "b");
  assert.equal(groceryList(s, DAY).find((i) => i.key === "tomato").missing, 22000);
  s = planRecipe(s, pasta.id, 2);
  assert.equal(s.plans.length, 2);
  assert.equal(s.plans[0].id, "a");
  assert.equal(groceryList(s, DAY).find((i) => i.key === "tomato").missing, 34000);
  s = removePlan(s, "a");
  assert.equal(groceryList(s, DAY).find((i) => i.key === "tomato").missing, 10000);
});
test("mark bought adds exactly the missing quantity and immediately recomputes list", () => {
  let s = planRecipe(stock(pasta), pasta.id, 2);
  s = buyIngredient(s, "spinach", "2026-12-25", DAY);
  assert.equal(qty(s, "spinach"), 12000);
  assert.equal(
    groceryList(s, DAY).some((i) => i.key === "spinach"),
    false,
  );
  assert.throws(() => buyIngredient(s, "spinach", null, DAY));
  assert.throws(() => buyIngredient(s, "pasta", "2026-12-22", DAY));
});
test("cooking deducts earliest-dated batches before undated batches, leaves past batches", () => {
  let s = stock(pasta);
  s = removeLot(s, s.lots.find((l) => l.key === "spinach").id);
  s = addLot(s, { key: "spinach", quantity: 100 }, "undated");
  s = addLot(s, { key: "spinach", quantity: 15, expiry: "2026-12-25" }, "later");
  s = addLot(s, { key: "spinach", quantity: 30, expiry: DAY }, "first");
  s = addLot(s, { key: "spinach", quantity: 90, expiry: "2026-12-22" }, "past");
  s = planRecipe(s, pasta.id, 2);
  const cooked = cookRecipe(s, pasta.id, 1, DAY, "history");
  assert.equal(cooked.lots.find((l) => l.id === "undated").quantity, 8500);
  assert.equal(cooked.lots.find((l) => l.id === "past").quantity, 9000);
  assert.equal(
    cooked.lots.some((l) => ["first", "later"].includes(l.id)),
    false,
  );
  assert.equal(cooked.plans[0].servings, 1);
  assert.deepEqual(cooked.history, [{ id: "history", recipeId: pasta.id, servings: 1, date: DAY }]);
  assert.equal(s.history.length, 0);
});
test("cooking a fully planned meal removes that plan, records history and never creates negative inventory", () => {
  const s = planRecipe(stock(pasta, 2), pasta.id, 2);
  const cooked = cookRecipe(s, pasta.id, 2, DAY);
  assert.equal(cooked.lots.length, 0);
  assert.equal(cooked.plans.length, 0);
  assert.equal(groceryList(cooked, DAY).length, 0);
  assert.equal(cooked.history.length, 1);
  assert.throws(() => cookRecipe(cooked, pasta.id, 1, DAY));
  assert.throws(() => cookRecipe(s, pasta.id, 0, DAY));
  assert.throws(() => cookRecipe(s, pasta.id, 9, DAY));
});
test("insufficient-stock cooking is rejected atomically", () => {
  const s = addLot(emptyState(), { key: "spinach", quantity: 100 });
  const before = structuredClone(s);
  assert.throws(() => cookRecipe(s, pasta.id, 1, DAY), /Not enough ingredients/);
  assert.deepEqual(s, before);
});
test("serialization preserves separate lots, plans, history and preferences; malformed data rejected", () => {
  let s = setDiet(stock(pasta, 2), "vegetarian");
  s = planRecipe(s, pasta.id, 2);
  s = cookRecipe(s, pasta.id, 1, DAY);
  assert.deepEqual(parseState(JSON.stringify(s)), s);
  assert.throws(() => parseState("{"));
  assert.throws(() => parseState(JSON.stringify({ ...s, version: 2 })));
  assert.throws(() => parseState(JSON.stringify({ ...s, lots: [s.lots[0], s.lots[0]] })));
  assert.throws(() =>
    parseState(JSON.stringify({ ...s, plans: [{ recipeId: "bad", id: "b", servings: 1 }] })),
  );
});
