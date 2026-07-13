# Task 1: Semantic layout hooks and accessible mobile controls

Read this as the complete requirements for this task.

## Goal

Add structural hooks for a mobile navigation drawer without changing existing file-manager workflows.

## Files

- Modify `templates/index.html`.
- Create `tests/test_index.py` using the Python standard library `unittest` module.

## Required behaviour

1. The rendered index route contains `id="sidebarToggle"` and `id="sidebarScrim"`.
2. `sidebarToggle` is a `type="button"` control with `aria-label="Открыть навигацию"` and `aria-expanded="false"`.
3. The button appears in the header before the breadcrumbs.
4. The scrim appears immediately after the existing sidebar `aside`.
5. Do not remove, rename, or change any existing JavaScript handlers or IDs.
6. The test must use `app.app.test_client()` and assert a 200 response plus the two IDs.

## TDD cycle

1. First create the test and run `python -m unittest tests.test_index -v`; it must fail because hooks are absent.
2. Add only the required HTML.
3. Re-run the same command; it must pass.
4. Run `python -m unittest discover -v`.

## Constraints

- Preserve Flask endpoints and existing JavaScript function names.
- No new runtime dependencies.
- Keep all visible Russian labels encoded as UTF-8.
- Do not modify CSS or JavaScript in this task.
