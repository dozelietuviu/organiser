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
- `app.js`: state (`S`), saving, routing (`VIEWS` / `BIND`), Food, Body, Goals, Settings.
- One file per feature for the rest (`tasks.js`, `laundry.js`, `plants.js`, ...). They load before `app.js`, so they hold only functions and constants. New features get their own file.
- `theme.js`: light/dark switch, status bars, the cat's mood. `catpet.js`: draws the cat.
- `pixicons.js`: removes emoji from text and turns lone emoji into one-colour icons.
- `style.css`: the only stylesheet.

## Data safety
- Never rename or remove a stored field without a migration.
- A migration runs once behind its own flag (`S.somethingV1`), and keeps removed items in `S.archive`.
- No personal names, prices or health data in the code. The repository is public.

## Design: Japandi
Rice paper, oat, wood and sumi ink. Calm, plain, spacious.
- Colours are the names in section 1 of `style.css`. No raw hex elsewhere in the stylesheet. Pixel art keeps its muted palettes in its own file.
- Edit the existing rule. Never add an override block at the end, and no `!important` (the two exceptions are `[hidden]` and reduced motion).
- Buttons: outline by default, `.primary` (oat) for the usual next step, ink only for a window's main button.
- Red means "needs you now", ochre means "running low". Neither is decoration.
- Text is 24 / 17 / 15 / 13 / 12 px, never smaller. Contrast at least 4.5:1. Tap targets at least 36 px, 42 px for main buttons.
- No green or charcoal theme, no neon, no gradients, no pixel fonts or window frames. The cat, plants, bins and laundry stay pixel art.
