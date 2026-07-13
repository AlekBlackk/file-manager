# Minimal File Manager UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the file manager into a strict, responsive UI with matching light and dark themes while retaining every current file-management workflow.

**Architecture:** Keep the Flask API and existing JavaScript behaviour unchanged. Rework the HTML only where responsive navigation needs semantic hooks; centralize all visual changes in CSS custom properties and component styles so all dynamically created JavaScript elements inherit the new system.

**Tech Stack:** Flask, Jinja HTML, vanilla JavaScript, CSS, Font Awesome, Inter.

## Global Constraints

- Preserve all existing Flask endpoints and JavaScript function names.
- Support light and dark themes through semantic CSS custom properties.
- Support desktop and a 375px-wide mobile viewport without horizontal scrolling.
- Preserve keyboard focus visibility and respect `prefers-reduced-motion`.
- Do not add build tooling or runtime dependencies.

---

### Task 1: Add semantic layout hooks and accessible controls

**Files:**
- Modify: `templates/index.html`
- Test: browser smoke check of `/`

**Interfaces:**
- Consumes: existing `setMode`, `goUp`, `filterFiles`, `toggleTheme`, and upload-input handlers in `static/js/main.js`.
- Produces: stable `sidebarToggle`, `sidebarScrim`, and `mainShell` elements for CSS and the mobile navigation helper.

- [ ] **Step 1: Write the failing smoke test**

```python
def test_index_contains_mobile_navigation_hooks(client):
    page = client.get('/').get_data(as_text=True)
    assert 'id="sidebarToggle"' in page
    assert 'id="sidebarScrim"' in page
```

- [ ] **Step 2: Run it to verify it fails**

Run: `python -m pytest tests/test_index.py::test_index_contains_mobile_navigation_hooks -q`

Expected: FAIL because the template does not yet expose the mobile navigation hooks.

- [ ] **Step 3: Add the minimal semantic markup**

```html
<button id="sidebarToggle" class="icon-button sidebar-toggle"
        type="button" aria-label="Открыть навигацию" aria-expanded="false">
    <i class="fa-solid fa-bars"></i>
</button>
<div id="sidebarScrim" class="sidebar-scrim" aria-hidden="true"></div>
```

Place the button before the breadcrumbs inside `header`, and the scrim immediately after `aside.sidebar`. Preserve existing `onclick` handlers and current element IDs.

- [ ] **Step 4: Run the smoke test**

Run: `python -m pytest tests/test_index.py -q`

Expected: PASS.

### Task 2: Implement the minimal dual-theme design system

**Files:**
- Modify: `static/css/style.css`
- Test: CSS token and responsive-rule checks

**Interfaces:**
- Consumes: `.dark-mode` is toggled on `body` by existing JavaScript.
- Produces: `--surface-*`, `--text-*`, `--border-*`, and `--accent-*` tokens used by all existing interface components.

- [ ] **Step 1: Write the failing CSS checks**

```python
def test_styles_define_dual_theme_tokens():
    css = Path('static/css/style.css').read_text(encoding='utf-8')
    assert '--surface-page:' in css
    assert '.dark-mode {' in css
    assert '@media (max-width: 768px)' in css
```

- [ ] **Step 2: Run them to verify failure**

Run: `python -m pytest tests/test_styles.py -q`

Expected: FAIL because the semantic token does not exist.

- [ ] **Step 3: Replace raw component colours with tokens and refresh components**

```css
:root {
  --surface-page: #f7f8fa;
  --surface-panel: #ffffff;
  --surface-muted: #f1f3f5;
  --text-primary: #20242c;
  --text-secondary: #667085;
  --border-subtle: #e7e9ee;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
}
.dark-mode {
  --surface-page: #101217;
  --surface-panel: #181b21;
  --surface-muted: #232832;
  --text-primary: #f5f7fa;
  --text-secondary: #aab2c0;
  --border-subtle: #2c323d;
  --accent: #60a5fa;
  --accent-hover: #93c5fd;
}
```

Use these tokens throughout the sidebar, header, cards, rows, menus, modals, uploads, previews, and toast. Set 44px minimum control height for touch controls, a visible `:focus-visible` ring, 160–220ms transition timings, and a reduced-motion override. Add a mobile rule that turns the sidebar into a translated drawer and stacks header controls.

- [ ] **Step 4: Run CSS checks**

Run: `python -m pytest tests/test_styles.py -q`

Expected: PASS.

### Task 3: Wire mobile drawer behaviour without changing core workflows

**Files:**
- Modify: `static/js/main.js`
- Test: Node syntax validation and browser smoke test

**Interfaces:**
- Consumes: `sidebarToggle`, `sidebarScrim`, and `.sidebar` from Task 1.
- Produces: `setSidebarOpen(isOpen)` and click/keyboard listeners for the off-canvas navigation.

- [ ] **Step 1: Write the failing static check**

```python
def test_mobile_navigation_handler_is_present():
    script = Path('static/js/main.js').read_text(encoding='utf-8')
    assert 'function setSidebarOpen' in script
```

- [ ] **Step 2: Run it to verify failure**

Run: `python -m pytest tests/test_scripts.py -q`

Expected: FAIL because the function is not present.

- [ ] **Step 3: Add the isolated drawer helper**

```js
function setSidebarOpen(isOpen) {
    document.body.classList.toggle('sidebar-open', isOpen);
    document.getElementById('sidebarToggle').setAttribute('aria-expanded', String(isOpen));
}
document.getElementById('sidebarToggle').addEventListener('click', () => {
    setSidebarOpen(!document.body.classList.contains('sidebar-open'));
});
document.getElementById('sidebarScrim').addEventListener('click', () => setSidebarOpen(false));
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setSidebarOpen(false);
});
```

Also close the drawer when a `.nav-item` is selected on small screens. Do not alter existing file, upload, sort, context-menu, preview, or theme functions.

- [ ] **Step 4: Validate syntax and checks**

Run: `node --check static/js/main.js; python -m pytest tests/test_scripts.py -q`

Expected: JavaScript syntax is valid and tests PASS.

### Task 4: Verify the redesigned interface end-to-end

**Files:**
- Modify: none
- Test: Flask route, API response, manual desktop/mobile and light/dark checks

**Interfaces:**
- Consumes: completed template, CSS, and JavaScript changes.
- Produces: verified responsive UI without API regressions.

- [ ] **Step 1: Check the server import and endpoint**

Run: `python -c "import app; print(app.app.url_map)"`

Expected: command exits 0 and lists `/` and `/api/files`.

- [ ] **Step 2: Run the server and test routes**

Run: `python app.py`

Expected: Flask serves `http://127.0.0.1:5000`; verify `GET /` returns 200 and `GET /api/files` returns JSON with `folders`, `files`, and `storage`.

- [ ] **Step 3: Check visual states**

At desktop width, confirm sidebar, search, upload button, file rows, folder cards, modal, selection, and context-menu states. At 375px, confirm drawer opening/closing, no horizontal overflow, usable header actions, and readable rows. Repeat both sizes with `.dark-mode` enabled.

- [ ] **Step 4: Confirm reduced-motion and keyboard cues**

Enable reduced motion, tab through header and list controls, and verify a visible focus ring and no essential animation.
