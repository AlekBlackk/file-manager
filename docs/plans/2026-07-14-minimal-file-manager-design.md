# Minimal file manager UI design

## Goal

Refresh the existing Flask file manager without changing its API or core file-management flows. The interface should feel strict, modern, and calm in both light and dark themes, while staying practical on phones.

## Visual direction

- Neutral surfaces, restrained shadows, thin borders, and a single blue accent.
- Clear hierarchy: navigation, path and search controls, then content.
- A consistent 4/8-pixel spacing scale, Inter typography, and a small set of reusable color tokens.
- Light and dark themes use equivalent semantic tokens for surfaces, text, borders, interactive states, and danger actions.

## Layout

- Desktop keeps a narrow sidebar for Files, Trash, and storage usage.
- The header groups back navigation, breadcrumbs, search, theme switch, and the primary Upload action.
- Folder cards are compact and low-emphasis; files use a spacious, readable table.
- Modals, bulk actions, upload progress, previews, toasts, and context menus inherit the same surface, border, and state system.
- On smaller screens, the sidebar becomes an off-canvas panel, the header wraps cleanly, and actions retain at least a 44px target.

## Interaction and accessibility

- Focus states remain clearly visible for keyboard users.
- Hover, pressed, selected, disabled, and destructive states are distinguishable in both themes.
- Motion is short and functional, and disabled under `prefers-reduced-motion`.
- Existing JavaScript entry points and backend endpoints remain intact.

## Verification

- Run static syntax checks for JavaScript and Python.
- Launch the Flask app and verify the root route and file API.
- Inspect the responsive UI in desktop and mobile viewports, including dark mode.
