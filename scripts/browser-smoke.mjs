import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createApp } from "../server.mjs";
import { todayDate, dateOffset } from "../public/core.js";
const server = createApp();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const today = todayDate(),
  yesterday = dateOffset(today, -1),
  tomorrow = dateOffset(today, 1),
  later = dateOffset(today, 7);
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  mkdirSync("artifacts", { recursive: true });
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  const go = async (name) => {
    await page.getByRole("navigation").getByRole("button", { name, exact: false }).click();
    await page.getByRole("heading", { name, exact: true }).waitFor();
  };
  const local = () => page.evaluate(() => JSON.parse(localStorage.getItem("pantrypal-v1")));
  const add = async (key, quantity, date = "") => {
    await page.getByRole("button", { name: "+ Add ingredient", exact: true }).first().click();
    const modal = page.getByRole("dialog");
    await modal.getByLabel("Ingredient", { exact: true }).selectOption(key);
    await modal.locator('[name="quantity"]').fill(String(quantity));
    if (date) await modal.locator('[name="expiry"]').fill(date);
    await modal.getByRole("button", { name: "Add ingredient", exact: true }).click();
    await modal.waitFor({ state: "hidden" });
  };
  const openRecipe = async (id) => {
    await page
      .locator(`[data-recipe="${id}"]`)
      .getByRole("button", { name: "View recipe", exact: true })
      .click();
    await page.getByRole("dialog").waitFor();
    return page.getByRole("dialog");
  };
  await page.goto(base);
  await page.getByRole("heading", { name: "Your pantry is empty", exact: true }).waitFor();
  assert.equal(await local(), null);
  await page.screenshot({ path: "artifacts/welcome.png", fullPage: true });
  await page.getByRole("button", { name: "+ Add ingredient", exact: true }).first().click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await local(), null);
  // Populate a real user pantry through the visible forms, not injected browser state.
  await add("spinach", 100, tomorrow);
  await add("spinach", 20, yesterday);
  await add("tomato", 250, later);
  await add("pasta", 180);
  await add("garlic", 4);
  await add("oil", 25);
  await add("salt", 10);
  await add("cheese", 50);
  await add("chickpeas", 100, later);
  await page.reload();
  assert.equal((await local()).lots.length, 9);
  await page.getByLabel("Search pantry").fill("spinach");
  assert.equal(await page.locator("[data-lot]").count(), 2);
  await page.getByLabel("Filter pantry by date").selectOption("past");
  assert.equal(await page.locator("[data-lot]").count(), 1);
  await page.getByLabel("Filter pantry by date").selectOption("all");
  const fresh = page.locator("[data-lot]").filter({ hasText: "Tomorrow" });
  await fresh.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").locator('[name="quantity"]').fill("120");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  assert.ok((await local()).lots.some((lot) => lot.key === "spinach" && lot.quantity === 12000));
  await page.getByLabel("Search pantry").fill("");
  await page.locator("#status").waitFor({ state: "hidden", timeout: 8000 });
  await page.screenshot({ path: "artifacts/pantry.png", fullPage: true });
  // Test custom items and removing a selected lot.
  await add("egg", 2);
  await page.getByLabel("Search pantry").fill("eggs");
  await page.locator("[data-lot]").getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Remove ingredient", exact: true }).click();
  assert.ok(!(await local()).lots.some((lot) => lot.key === "egg"));
  await page.getByRole("button", { name: "+ Add ingredient", exact: true }).first().click();
  await page.getByRole("dialog").getByLabel("Ingredient", { exact: true }).selectOption("custom");
  await page.getByRole("dialog").getByLabel("Ingredient name").fill("Fresh basil");
  await page.getByRole("dialog").locator('[name="quantity"]').fill("20");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add ingredient", exact: true })
    .click();
  assert.ok((await local()).lots.some((lot) => lot.name === "Fresh basil"));
  // Match and sort the existing ingredients, change servings and check actual shortfalls.
  await go("Find recipes");
  assert.equal(
    await page.locator('[data-recipe="spinach-pasta"] .match-label').textContent(),
    "100% match",
  );
  assert.match(await page.locator('[data-recipe="spinach-pasta"]').textContent(), /Ready to cook/);
  await page.getByLabel("Diet", { exact: true }).selectOption("vegan");
  assert.equal(await page.locator('[data-recipe="spinach-pasta"]').count(), 0);
  assert.ok(await page.locator('[data-recipe="chickpea-bowl"]').count());
  await page.reload();
  assert.equal(await page.getByLabel("Diet", { exact: true }).inputValue(), "vegan");
  await page.getByLabel("Diet", { exact: true }).selectOption("all");
  await page.getByLabel("Search recipes").fill("spinach");
  assert.ok(await page.locator('[data-recipe="spinach-pasta"]').count());
  assert.equal(await page.locator('[data-recipe="banana-smoothie"]').count(), 0);
  await page.getByLabel("Search recipes").fill("");
  await page.screenshot({ path: "artifacts/recipes.png", fullPage: false });
  const modal = await openRecipe("spinach-pasta");
  await modal.getByLabel("Servings", { exact: true }).selectOption("3");
  assert.equal(
    await modal.getByRole("button", { name: "Mark cooked", exact: true }).isDisabled(),
    true,
  );
  assert.match(await modal.textContent(), /Missing 60 g/);
  await modal.getByLabel("Servings", { exact: true }).selectOption("2");
  assert.equal(
    await modal.getByRole("button", { name: "Mark cooked", exact: true }).isDisabled(),
    false,
  );
  await page.screenshot({ path: "artifacts/recipe-detail.png" });
  await modal.getByRole("button", { name: "Add to shopping plan", exact: true }).click();
  await openRecipe("chickpea-bowl");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add to shopping plan", exact: true })
    .click();
  await go("Shopping list");
  // 240g tomatoes for two pastas + 100g for one bowl, less 250g in pantry.
  const tomato = page.locator('[data-shop="tomato"]');
  assert.match(await tomato.textContent(), /Need 90 g/);
  await page.locator("#status").waitFor({ state: "hidden", timeout: 8000 });
  await page.screenshot({ path: "artifacts/shopping.png", fullPage: true });
  await tomato.getByRole("button", { name: "Mark bought", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Expiry or best-before date").fill(tomorrow);
  await page.getByRole("button", { name: "Add to pantry", exact: true }).click();
  assert.equal(await tomato.count(), 0);
  assert.ok((await local()).lots.some((lot) => lot.key === "tomato" && lot.quantity === 9000));
  await page.getByLabel("Servings for Lemon chickpea bowl").selectOption("2");
  assert.match(await page.locator('[data-shop="tomato"]').textContent(), /Need 100 g/);
  await page.getByLabel("Servings for Lemon chickpea bowl").selectOption("1");
  // Cook two planned pasta servings, using the soonest dated tomato batch first.
  const pastaPlan = page.locator(".plan-row").filter({ hasText: "Tomato & spinach pasta" });
  await pastaPlan.getByRole("button", { name: "View recipe", exact: true }).click();
  await page.getByRole("button", { name: "Mark cooked", exact: true }).click();
  assert.equal(await pastaPlan.count(), 0);
  assert.equal((await local()).history[0].servings, 2);
  assert.equal((await local()).lots.filter((lot) => lot.key === "spinach").length, 1);
  assert.equal((await local()).lots.find((lot) => lot.key === "spinach").expiry, yesterday);
  assert.ok(!(await local()).lots.some((lot) => lot.key === "tomato" && lot.expiry === tomorrow));
  await go("Cooking history");
  await page.locator("#main").getByText("Tomato & spinach pasta", { exact: true }).waitFor();
  await page.reload();
  await page.locator("#main").getByText("Tomato & spinach pasta", { exact: true }).waitFor();
  await go("Shopping list");
  assert.equal(await page.locator(".plan-row").count(), 1);
  await page.locator(".plan-row").getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("heading", { name: "Plan something delicious", exact: true }).waitFor();
  // Separate device: fresh, no leaked pantry data. Real mobile-sized browser.
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const phone = await mobile.newPage();
  phone.on("pageerror", (error) => errors.push(error.message));
  await phone.goto(base);
  await phone.getByRole("heading", { name: "Your pantry is empty", exact: true }).waitFor();
  assert.equal(
    await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await phone.getByRole("button", { name: "+ Add ingredient", exact: true }).first().click();
  await phone.getByRole("dialog").getByLabel("Ingredient", { exact: true }).selectOption("avocado");
  await phone.getByRole("dialog").locator('[name="quantity"]').fill("1");
  await phone
    .getByRole("dialog")
    .getByRole("button", { name: "Add ingredient", exact: true })
    .click();
  await phone.locator("[data-lot]").getByText("Avocados", { exact: true }).waitFor();
  await phone.locator("#status").waitFor({ state: "hidden", timeout: 8000 });
  for (const nav of await phone.getByRole("navigation").getByRole("button").all()) {
    const box = await nav.boundingBox();
    assert.ok(box.x + box.width <= 390);
  }
  await phone.screenshot({ path: "artifacts/mobile.png", fullPage: true });
  await phone
    .getByRole("navigation")
    .getByRole("button", { name: "Find recipes", exact: true })
    .click();
  await phone.getByRole("heading", { name: "Find recipes", exact: true }).waitFor();
  assert.equal(
    await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await phone
    .locator('[data-recipe="avocado-toast"]')
    .getByRole("button", { name: "View recipe" })
    .click();
  assert.equal(
    await phone.getByRole("dialog").getByRole("button", { name: "Mark cooked" }).isDisabled(),
    true,
  );
  assert.equal(
    await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Desktop and mobile browser tests passed: empty start, add/edit/remove, persisted state, filters, servings, combined shopping, purchases, expiry-first cooking, history and responsive layout.",
  );
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
