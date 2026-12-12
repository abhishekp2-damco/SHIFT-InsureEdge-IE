---
name: legacy-parity
description: Make a module of the modern InsureEdge app (React/.NET) look and behave identically to the legacy OutSystems app. Usage /legacy-parity <module> e.g. dashboard, quotes-policies, distribution, user-management, user-groups. Logs into both apps, compares screen by screen, fixes the modern UI, tests for regressions, logs bugs in Excel.
---

# Legacy parity for one module

Argument: the module name (`$ARGUMENTS`). If empty, ask which module.
Goal: ~99% visual and behavioural match with legacy for that module, without breaking existing flows. NEVER change anything in legacy (read-only: look, hover, open popups; do not save/delete/submit data).

## Credentials (never write them into repo files, logs or commits)
Read from env vars, or ask the user for them in the session:
- Legacy: `L_USER`, `L_PASS`, URL `https://damco-dev.outsystemsenterprise.com/InsureEdgePortal/Login`
- Modern: `M_USER`, `M_PASS`, URL `http://localhost:3000/login`
Legacy login fields: `#Input_UsernameVal`, `#Input_PasswordVal`, `button[type=submit]`. Modern: `#email`, `#password`. Legacy sessions expire, so log in fresh inside each script.

## Setup
1. Start the app with the `run` skill (API :5000, Vite :3000 with HMR).
2. Playwright: use `playwright-core` with Edge (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`), headless, viewport 1920x1080, dpr 1. Install it in the scratchpad, not in the repo.
3. Helper: `.claude/skills/legacy-parity/capture.js` (`node capture.js legacy|modern <path-or-url> <outdir>`) logs in and takes a full screenshot plus DOM geometry JSON. Extend it with per-screen interactions.

## Procedure
1. **Inventory legacy screens** of the module: list every screen, tab, sub-screen, popup and menu reachable from the module's nav. Record the list.
2. **Capture legacy and modern side by side** for each screen in each of these states:
   - default, scrolled, empty/no-data, data-loaded
   - hover on: nav/rail items, buttons, tiles, table rows, column headers, icons (tooltips)
   - every funnel/filter icon: hover, open popup (both Value and Condition tabs), search inside, Select All, ticked/unticked, Apply/Cancel/Clear, applied-filter chips, popup position near the right edge
   - column-chooser (hamburger) panel, sort (click header; arrow state), pagination, page-size, search box, date pickers, dropdowns, checkboxes, radio, toggles
   - modals/confirmations, validation messages, toasts, breadcrumbs, back buttons, user menu, module drawer
3. **Measure, don't eyeball**: use `getBoundingClientRect` and `getComputedStyle` (font family/size/weight/colour, padding, margins, border, radius, shadow, background, icon svg size/stroke) for the matching element on both sides. Fix anything off by more than 2px or any colour/font difference. Extract legacy SVG icons from legacy DOM (`outerHTML`) rather than approximating.
4. **Fix modern** in the shared layer first (shared components such as `QuotesPolicies/GridHelpers.tsx`, `components/Layout/AppShell.tsx`, `index.css`, per-page CSS) so every screen in the module (and sibling modules) benefits. Scope module-specific CSS under a class such as `.qp-scope.qp-legacy` because `index.css` has global rules that can override same-specificity selectors. Inline styles need `!important` to override.
5. **Behaviour parity**, not just looks: popup placement and clamping to viewport, scroll behaviour (the grid scrolls, not the page), default tick states, disabled states, sorting, filtering semantics, empty states, labels/casing.
6. **Do not break the existing flow**:
   - `cd Frontend && npx tsc --noEmit -p .` must be clean; run the lint/build/unit tests if present (`npm run build`).
   - Re-open every screen of the module and of neighbouring modules that share the changed components; confirm no console errors, no layout regressions, API calls still succeed, and create/edit/delete flows still work.
   - Do not change API contracts, routes, permissions or data unless the legacy difference requires it; if it does (e.g. amounts vs counts), say so and ask first.
7. **Re-capture modern after fixes** and compare against legacy again. Loop until no visible difference remains. Data values differ between environments; that is expected, so compare structure and styling only.
8. **Excel bug log** (standing user requirement): record each fixed bug in the consolidated bug-report workbook, one bug-register sheet and one screenshots sheet per module (legacy vs modern, before/after). Build the module sheets separately and merge at zip level; openpyxl re-save drops images. Write to a new filename if Excel has the file locked.
9. **Report honestly**: list what now matches, what remains different and why (data, backend, role-based items), and an accuracy estimate backed by the comparison.

## Rules
- Legacy is read-only. No form submits, deletes or saves there.
- Do not put credentials into files, commits or Excel.
- Prefer measured values from legacy over guesses; screenshots are evidence, not the spec.
- Keep edits minimal and shared; avoid per-screen one-off hacks.
