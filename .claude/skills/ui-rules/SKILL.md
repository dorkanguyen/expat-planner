---
name: ui-rules
description: This project's UI rules. Use before designing, mocking up, styling or changing any screen, tab, card or component of the expat planner.
---

# Expat planner UI rules

1. **Mockup first.** Show a new UI idea as an artifact mockup and wait for approval before writing code.
2. **One screen, no scrolling.** Every tab fits 1366×700 (laptop). Use paging, tabs or pop-ups instead of scroll, including inside cards.
3. **Glanceable.** Plain sentences + big numbers. A user understands the tab in 5 seconds; no chart that needs decoding.
4. **Serious, not playful.** No tickets, stamps, pictograms or cartoon props. Real charts (like the liked radar) are fine. Motion only short and functional (150–250 ms, ease-out), never decorative.
5. **Only verified data.** Show a figure only if it has an official source (`fact()` status verified). Missing data → say "no reliable data", never a guess.
6. **English** for all app text.

Design help: `frontend-design` for visual direction, `emil-design-eng` for interaction polish, `dataviz` for charts — these rules win where they disagree.
