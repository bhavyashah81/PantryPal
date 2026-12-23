# PantryPal

## Overview

PantryPal is a web app that helps people figure out what to cook using the ingredients they already have at home. It keeps track of pantry items, recommends recipes based on available quantities and approaching expiry dates, and creates a grocery list for anything that's missing.

## Why I built PantryPal

I wanted to make it easier to plan meals without buying ingredients that are already sitting in the fridge or pantry. It can be easy to forget about food until its best-before date has passed, especially when you're cooking for yourself or sharing a kitchen with other people. PantryPal brings your ingredients, recipe ideas and grocery list into one place, so you can use what you have before heading to the store.

## Features

- **Digital pantry:** Add, edit and remove ingredients, including quantities and optional expiry or best-before dates. If you have two packages of the same ingredient with different dates, you can track them separately.
- **Recipe matching:** Browse 20 recipes and see how closely each one matches your pantry, which ingredients you already have and how much of each missing ingredient you need. You can also change the number of servings, and the recipe quantities adjust automatically.
- **Expiry-based recommendations:** Ingredients with dates coming up within three days are prioritized when recommending recipes, so you can plan meals around food you want to use first.
- **Smart grocery list:** Add the recipes you want to make to your shopping plan, and PantryPal combines the ingredients needed for all of them before subtracting what you already have. Mark an ingredient as bought to add it to your pantry and update the list.
- **Dietary preferences:** Filter recipes by vegetarian, vegan or recipes with no listed gluten-containing ingredients, as well as by meal, search terms or cooking time.
- **Automatic inventory updates:** Once you finish cooking, mark the recipe as cooked and PantryPal deducts the quantities used from your pantry, starting with the batches with the earliest tracked dates. Your cooking history is saved too.

## Screenshots

These are screenshots from the running app, captured during the automated browser test. The ingredients in the screenshots were added through the app; new users start with an empty pantry.

**My pantry**

<img src="docs/screenshots/pantry.png" alt="PantryPal pantry showing ingredient quantities and upcoming dates" width="850">

**Recipe recommendations**

<img src="docs/screenshots/recipes.png" alt="Recipe matches with percentages, missing ingredients and expiry-based recommendations" width="850">

**Shopping list**

<img src="docs/screenshots/shopping.png" alt="Shopping list combining the missing ingredients for two planned recipes" width="850">

**Mobile layout**

<img src="docs/screenshots/mobile.png" alt="PantryPal displayed in a phone-sized browser" width="320">

[Empty pantry](docs/screenshots/welcome.png) · [Recipe details and cooking instructions](docs/screenshots/recipe-detail.png)

## Tech stack

- JavaScript, HTML and CSS for the web interface and recipe matching logic.
- Node.js for serving the app.
- Browser storage to save pantry items, preferences, shopping plans and cooking history without requiring an account.
- Node.js test runner and Playwright for automated tests, with GitHub Actions running the checks on each push.

## How to run it

Install Node.js 20 or newer, then run the following commands in a terminal:

```bash
git clone https://github.com/bhavyashah81/PantryPal.git
cd PantryPal
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in your browser while the app is running. No API keys, database setup or package installation is required.

The app starts with an empty pantry so you can add your own ingredients. Your data is saved in the browser on the device you're using, so reopening the app in the same browser keeps your pantry and shopping plan. Different devices and browsers have separate pantries.

## How it works

For example, imagine you've got 180 g of pasta, 120 g of spinach, 250 g of tomatoes, 4 cloves of garlic, 25 ml of olive oil, 10 g of salt and 50 g of cheddar in your kitchen, and your spinach has a date coming up tomorrow.

1. Open **My pantry**, add each ingredient with its quantity and enter a date for the spinach.
2. Go to **Find recipes**. Tomato & spinach pasta will be recommended because you already have the ingredients to make it, and it uses the spinach with the approaching date.
3. Open the recipe, select two servings and check the ingredients and cooking instructions. If you also want to make the lemon chickpea bowl, add both recipes to your shopping plan.
4. Open **Shopping list** to see the combined ingredients you're missing. For example, the pasta needs 240 g of tomatoes and the bowl needs 100 g, so with 250 g already in your pantry, you'll need another 90 g. Mark the tomatoes as bought once you purchase them.
5. After making the pasta, select **Mark cooked**. PantryPal removes the amounts used from your available inventory, including the 120 g of spinach, and records the meal in your cooking history.

The percentages represent the average amount you have for each recipe ingredient compared with the amount required, so having half of an ingredient counts as partial coverage. The app uses listed ingredient units consistently, excludes batches past their tracked date from recipe matches, and keeps different batches separate to use the earliest dates first. Tracked dates are planning reminders rather than a determination of whether food is safe to eat, and dietary filters are based on the listed recipe ingredients rather than a guarantee about individual products or allergies.

## Testing

```bash
npm test
npm run check
```

All 17 automated tests and the desktop and mobile browser tests passed in [GitHub Actions](https://github.com/bhavyashah81/PantryPal/actions/runs/51457161220). The automated tests cover ingredient quantities, expiry dates, recipe matching, dietary filters, combined shopping lists, purchases, cooking deductions, saved data and HTTP delivery.

To run the browser tests yourself:

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/browser-smoke.mjs
```

The browser tests start the actual app in an isolated environment, use its visible controls to add ingredients, create shopping plans, purchase ingredients, cook recipes and check that data survives a page refresh. They also exercise a phone-sized viewport rather than a physical phone. Screenshots are saved in `artifacts/` and uploaded by GitHub Actions.
