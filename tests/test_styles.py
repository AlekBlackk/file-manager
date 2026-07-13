import unittest
from pathlib import Path


class StylesheetContractTest(unittest.TestCase):
    def test_stylesheet_includes_required_design_system_hooks(self):
        stylesheet = (
            Path(__file__).resolve().parents[1] / "static" / "css" / "style.css"
        ).read_text(encoding="utf-8")

        for required_hook in (
            "--surface-page:",
            "--surface-panel:",
            "--text-primary:",
            "--border-subtle:",
            ".dark-mode {",
            "@media (max-width: 768px)",
            "@media (prefers-reduced-motion: reduce)",
            ".sidebar-open .sidebar",
            ":focus-visible",
        ):
            with self.subTest(required_hook=required_hook):
                self.assertIn(required_hook, stylesheet)

    def test_stylesheet_keeps_mobile_controls_accessible(self):
        stylesheet = (
            Path(__file__).resolve().parents[1] / "static" / "css" / "style.css"
        ).read_text(encoding="utf-8")

        for required_rule in (
            ".file-row",
            "#sidebarToggle:active",
            ".search-bar input:focus-visible",
            ".modal-input:focus-visible",
            "@media (min-width: 769px)",
            ".action-btn, .folder-btn, .bulk-btn, .upload-close, .menu-item",
        ):
            with self.subTest(required_rule=required_rule):
                self.assertIn(required_rule, stylesheet)

    def test_stylesheet_has_readable_action_foregrounds_and_pressed_states(self):
        stylesheet = (
            Path(__file__).resolve().parents[1] / "static" / "css" / "style.css"
        ).read_text(encoding="utf-8")

        for required_rule in (
            "--on-accent:",
            "--on-danger:",
            ".nav-item:active",
            ".folder-btn:active, .action-btn:active",
            ".btn-cancel:active, .btn-confirm-danger:active",
            ".preview-action-btn:active",
            ".preview-close:active",
            ".delete-all-link:active",
        ):
            with self.subTest(required_rule=required_rule):
                self.assertIn(required_rule, stylesheet)

    def test_folder_card_reserves_a_footer_for_actions(self):
        stylesheet = (
            Path(__file__).resolve().parents[1] / "static" / "css" / "style.css"
        ).read_text(encoding="utf-8")

        for required_rule in (
            ".file-card.folder-card",
            ".folder-card .folder-controls",
            "padding-bottom: 58px",
            "bottom: 8px",
        ):
            with self.subTest(required_rule=required_rule):
                self.assertIn(required_rule, stylesheet)


if __name__ == "__main__":
    unittest.main()
