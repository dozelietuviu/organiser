# Organiser

Looks after four things for one person: the household, health, appearance and goals. It runs from the phone's home screen, works offline and costs nothing to run.
All personal data stays on the phone (localStorage), with a backup under Settings.

- **Household:** chores, shopping list, pantry, laundry, bins, bags and plants.
- **Health:** food by plates (planned, packed, eaten, by weight), extras by search or barcode, training, weight, sleep, cycle, vitamins.
- **Appearance:** skin, body care, hair, products.
- **Goals:** goals, weekly report, vision board.

- `data/foods.json`: the starter food list (no prices or personal names; those are pasted in privately via Settings > Paste data). The app merges it in on start.
- `CLAUDE.md`: how the app is put together and the rules for changing it. `tools/check.py`: run before every push.
- No build step: plain HTML, CSS and JavaScript, hosted on GitHub Pages.
