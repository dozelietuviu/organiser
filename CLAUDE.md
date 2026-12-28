# Organiser: how to change it

Plain HTML, CSS and JavaScript. No build step. GitHub Pages serves `main`, so a push is a release.
The app is in daily use on a phone and its data exists only there (localStorage key `organiser.v2`).

## Every change
1. `git pull origin main`.
2. One topic per commit. Collect small tweaks to the same screen into one release.
3. New file? Add it to `index.html` and to `FILES` in `sw.js`.
4. Raise `VERSION` in `sw.js`.
5. Run `python3 tools/check.py`. Fix everything it reports.
6. Look at the changed screen at 412 px wide, light and dark, before pushing.

## Where things are
- The app looks after four things for one person: the household, health, appearance and goals.
- Tabs: Today, Household (Chores, Shopping, Pantry, Upkeep), Health (Food, Plates, Train, Body), Appearance (Skin, Body care, Hair, Products), Goals. At most 5 tabs and 4 pages in each.
- `page()` is the page you are on; `go('plates')` opens one by its name in `SUBTABS`.
- `app.js`: state (`S`), saving, routing (`VIEWS` / `BIND`), Food, Body, Goals, Settings.
- `kitchen.js`: shopping list and pantry. `levels.js`: ingredient levels, shops and the shelf tiles. `plates.js`: plates (plan, pack, eat, ideas). `platepix.js`: draws food to scale on five dishes (side plate 20 cm, bowl, toast, yoghurt, box; food sizes in cm in `FOOD_SHAPES`) and knows each food's group and first weight.
- `foodicons.js`: one small picture per ingredient (whole beetroot, jar, bowl), used on every tile. A new ingredient needs its own picture there; the first pattern that matches wins, so check it isn't caught by another food.
  The two drawings stay separate: kitchen pictures (jars, bowls, whole vegetables) on tiles, served food (cut, to scale) on plates. Never put a tile picture on a plate.
  A wrap with something in it is drawn rolled and cut in half, with the plate's own fillings in the cut (`drawWrap`); fruit, yoghurt and other carbs lie beside it.
- `pairings.js`: "Goes well with" in the plate window: pairs and flavours per protein.
- `beauty.js`: the Appearance pages, with `skinplan.js`, `bodyplan.js`, `laser.js`.
- One file per feature for the rest (`tasks.js`, `laundry.js`, `plants.js`, ...). They load before `app.js`, so they hold only functions and constants. New features get their own file.
- `holiday.js`: holiday mode. Anything that fills or falls due with time must use `homeMs()` (skips holiday days) or check `onHoliday()`.
- `updates.js`: fetches a new version when the app is opened again and reloads by itself, never under an open window.
- `today.js`: the short Today. Urgent things get a card, everything else is one line in the "lines" card. New Today content goes in as a line.
- `theme.js`: light/dark switch, status bars, the cat's mood. `catpet.js`: draws the cat.
- `pixicons.js`: removes emoji from text and turns lone emoji into one-colour icons.
- `style.css`: the only stylesheet.

## Kitchen rules
- One person. Cooking for two was taken out on 27 Dec 2026 ("for now"); the old data is in `S.archive.mealCards` and foods with the category `FOR_TWO` stay out of the lists.
- A plate = foods with grams, Planned, Packed or Eaten. Planned and packed ones are in `S.plan[day].plates[meal]`, eaten ones are log entries that share a `plate` id. Weight is the main measure, as it lies on the plate (cooked). A cooked food has `buyAs` so the list buys the raw one.
- Kept plates (`S.usuals`) are the user's own. Never add, seed or preset one from code or data files. Ideas (`PLATE_IDEAS`) are only shown, never stored.
- Ingredients live in the pantry: the plate window offers the pantry shelf, and anything put on a plate gets a pantry line. Out may be planned and goes on the list.
- Ingredients are sorted by kind (`kindOf`: Protein, Vegetables, Fruit, Carbs, Dairy, Flavour and extras; garlic, ginger, herbs, lemon and pickles are flavour). The level (`levelOf(f)`) is only a mark on the tile and a buying rule: `ess` always at home (house mark, on the list when low or out; keep these few and lasting), `often` when a planned plate needs it or the user adds it, `hard` hard to get (mountain mark, last on its shelf, never in ideas). Defaults are `lvl` in `data/foods.json`; the user's choice is in `S.levels`. New ingredients have `wait` and stay off the list until the user has gone through them.
- An `often` ingredient marked low or out does not go on the list by itself. When nothing fresh is planned, the list offers `freshDialog()`.
- Shops (`shopOf(f)`): Lidl weekly, Maxima every 14 days in its own part of the list, IKI as backup. Ideas may use a Maxima food only as optional (`?`).
- Ideas are for one of four meals, about 350 / 450 / 200 / 200 kcal, protein first. Oil is counted, never drawn. Breakfast ideas marked `home` don't travel to work.
- Food outside a plate is logged with the search (own foods, then Open Food Facts) or the scanner.
- Stock is Have / Low / Out. Only `counted()` foods have an amount (`qty`); for all others `qty` is null. Never invent an amount.
- The pantry page: ingredients by kind, then You make these, Other food, Drinks, Household. In each part: at home first, then Out, most used first. Out is drawn as an empty outline, never as a dimmed picture, with "On list" when it's on the shopping list.
- There is one shopping list (`shopItems()`), built fresh each time from planned plates, Low / Out marks and `S.extras`. Never store a second list.
- Ticking = bought = in the pantry at once. Unticking restores the saved copy.
- Anything that deletes or removes gets Undo: `const s = snap()` before, `toast('…', s)` after. No "are you sure" windows for things Undo can fix.

## Data safety
- Never rename or remove a stored field without a migration.
- A migration runs once behind its own flag (`S.somethingV1`), and keeps removed items in `S.archive`.
- No personal names, prices or health data in the code. The repository is public.

## Design: Japandi
Rice paper, oat and sumi ink, with one signature colour: aubergine (`--plum`). Calm, plain, spacious.
- Aubergine marks what is chosen, where you are, progress, and the sun (day) or crescent moon (night) beside the page title. Don't use it for backgrounds or add a second accent.
- Colours are the names in section 1 of `style.css`. No raw hex elsewhere in the stylesheet. Pixel art keeps its muted palettes in its own file.
- Edit the existing rule. Never add an override block at the end, and no `!important` (the two exceptions are `[hidden]` and reduced motion).
- Buttons: outline by default, `.primary` (oat) for the usual next step, aubergine only for a window's main button.
- Honey (`--star`) is only for the star and border of a suggested food in the plate window (asked for by the user).
- Red means "needs you now", ochre means "running low". Neither is decoration.
- Text is 24 / 17 / 15 / 13 / 12 px, never smaller. Contrast at least 4.5:1. Tap targets at least 36 px, 42 px for main buttons.
- No green or charcoal theme, no neon, no gradients, no pixel fonts or window frames. The cat, plants, bins, laundry and plates stay pixel art.
