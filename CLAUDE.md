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
- Tabs: Today, Food (Log, Plan, Meals), Shop (List, Pantry), Household (Chores, Regulars, Plants), Me (Body, Train, Beauty, Goals). At most 5 tabs and 4 pages in each.
- `app.js`: state (`S`), saving, routing (`VIEWS` / `BIND`), Food log, Body, Goals, Settings.
- `kitchen.js`: shopping list and pantry. `mealcards.js`: Food › Meals.
- One file per feature for the rest (`tasks.js`, `laundry.js`, `plants.js`, ...). They load before `app.js`, so they hold only functions and constants. New features get their own file.
- `today.js`: the short Today. Urgent things get a card, everything else is one line in the "lines" card. New Today content goes in as a line.
- `theme.js`: light/dark switch, status bars, the cat's mood. `catpet.js`: draws the cat.
- `pixicons.js`: removes emoji from text and turns lone emoji into one-colour icons.
- `style.css`: the only stylesheet.

## Kitchen rules
- Meal cards are the user's own. Never add, seed or preset one from code or data files (cleared on request, 26 Dec 2026).
- Stock is Have / Low / Out. Only `counted()` foods have an amount (`qty`); for all others `qty` is null. Never invent an amount.
- There is one shopping list (`shopItems()`), built fresh each time from planned meals, Low / Out marks and `S.extras`. Never store a second list.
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
- Red means "needs you now", ochre means "running low". Neither is decoration.
- Text is 24 / 17 / 15 / 13 / 12 px, never smaller. Contrast at least 4.5:1. Tap targets at least 36 px, 42 px for main buttons.
- No green or charcoal theme, no neon, no gradients, no pixel fonts or window frames. The cat, plants, bins and laundry stay pixel art.
