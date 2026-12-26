# PantryPal

I wanted to plan dinner around food I already had, especially the ingredients that needed using up soon. PantryPal matches your pantry to 20 recipes, scales quantities with the serving count and puts only missing ingredients on your shopping list.

[**Try PantryPal**](https://bhavyashah81.github.io/PantryPal/) · Start with your own ingredients. Your pantry stays in this browser.

![PantryPal recipe matches with ingredients and serving controls](docs/screenshots/recipes.png)

## Example Use Case

1. **My pantry** — Add 250 g of tomatoes and a bag of spinach with tomorrow’s date.
2. **Find recipes** — Look for tomato and spinach pasta. See what’s covered, change the number of servings or filter by dietary preference.
3. **Shopping list** — Plan two dishes that need 240 g and 100 g of tomatoes. PantryPal combines them before subtracting your 250 g, so the list shows 90 g.
4. **Mark cooked** — Once the ingredients are available, cooking the dish deducts quantities from the earliest dated batches first. Your cooking history records what you made.

[Pantry](docs/screenshots/pantry.png) · [Grocery list](docs/screenshots/shopping.png) · [Recipe details](docs/screenshots/recipe-detail.png) · [Mobile layout](docs/screenshots/mobile.png)

## How to Run

Use Node.js 20 or newer. No account or API keys are needed.

```sh
git clone https://github.com/bhavyashah81/PantryPal.git
cd PantryPal
npm start
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). The pantry starts empty. Data stays in this browser on this device. Clearing site data removes it.

## How Matching Works

[The recipe catalog](public/recipes.js) uses a consistent unit for each ingredient. [The matching code](public/core.js) checks the fraction of each required quantity you have, caps it at 100% and averages the results. Having half the spinach earns partial credit. Extra tomatoes can’t cover missing pasta.

Dates and ingredient filters help with planning. Ingredients past their tracked date are excluded from matches. Check the food and product labels separately for safety and allergens.

## Testing

Run `npm test` for the inventory, recipe and server tests. Run `npm run check` for syntax checks. [GitHub Actions](https://github.com/bhavyashah81/PantryPal/actions/workflows/ci.yml) also exercises grocery planning, purchases, cooking and saved state at desktop and phone-sized viewports.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/browser-smoke.mjs
```
