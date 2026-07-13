# Task 2: Strict minimal dual-theme design system

Read this as the complete requirements for this task.

## Goal

Redesign the existing interface in `static/css/style.css` into a calm, strict, modern file manager in both light and dark modes. Keep the existing HTML structure and JavaScript behaviour operational.

## Files

- Modify `static/css/style.css` only.
- Create `tests/test_styles.py` using Python standard-library `unittest`.

## TDD requirement

Create the test first and run `python -m unittest tests.test_styles -v`. It must fail because `--surface-page` is absent. Only then change CSS. At the end run the focused test and `python -m unittest discover -v`.

## Required test assertions

Read `static/css/style.css` as UTF-8 and assert all of the following strings are present:

```python
'--surface-page:'
'--surface-panel:'
'--text-primary:'
'--border-subtle:'
'.dark-mode {'
'@media (max-width: 768px)'
'@media (prefers-reduced-motion: reduce)'
'.sidebar-open .sidebar'
':focus-visible'
```

## Required design tokens

Define semantic tokens in both `:root` and `.dark-mode`. At minimum include:

```css
--surface-page
--surface-panel
--surface-muted
--text-primary
--text-secondary
--border-subtle
--accent
--accent-hover
--focus-ring
--shadow-sm
```

Use strict neutral surfaces, thin borders, restrained shadows, and a single blue accent. The visual direction is minimal and functional: no gradients, glassmorphism, excessive rounded cards, or decorative animation.

## Component requirements

1. Keep all existing selectors that the template or JavaScript relies on, including `.sidebar`, `.main-content`, `header`, `.search-bar`, `.btn-header`, `.btn-upload`, `.files-grid`, `.file-card`, `.recent-list`, `.file-row`, `.modal-overlay`, `.modal-card`, `.context-menu`, `.upload-widget`, `#toast`, `.preview-overlay`, and `.dark-mode`.
2. Apply the semantic tokens consistently to the page, sidebar, header, search, folder cards, file rows, bulk toolbar, modals, menus, upload widget, preview, and toast.
3. Buttons and other direct controls must have a clear pressed/hover state, visible `:focus-visible` outline, and a minimum 44px touch target where practical. Do not remove current active/selected/danger states.
4. Retain light and dark visual parity: text, borders, row hover, selection, form controls, and destructive actions must be readable in both themes.
5. Use only short functional transitions (160-220ms) and disable nonessential transitions/animations under `prefers-reduced-motion: reduce`.
6. Add mobile rules at `max-width: 768px`: sidebar becomes an off-canvas drawer, `.sidebar-scrim` overlays content, `.sidebar-open .sidebar` opens the drawer, header and actions wrap without horizontal scroll, search expands to full row, file metadata can simplify, and the layout remains usable at 375px wide.
7. Add styles for Task 1 hooks: `#sidebarToggle` remains hidden on desktop and appears as a 44px icon button on mobile; `.sidebar-scrim` is inactive by default and visible while `.sidebar-open` is set.

## Constraints

- Preserve all Flask endpoints and existing JavaScript function names.
- No new runtime dependencies and no changes to HTML or JavaScript in this task.
- Keep styles valid standard CSS and retain the existing Font Awesome icon compatibility.
- Avoid visual changes that hide existing actions or alter the upload, preview, selection, context-menu, modal, and deletion workflows.
