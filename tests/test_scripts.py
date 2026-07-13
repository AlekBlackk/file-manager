import unittest
from pathlib import Path


class MobileNavigationScriptTest(unittest.TestCase):
    def test_mobile_drawer_has_keyboard_and_scrim_controls(self):
        script = (
            Path(__file__).resolve().parents[1] / "static" / "js" / "main.js"
        ).read_text(encoding="utf-8")

        for required_code in (
            "function setSidebarOpen(isOpen)",
            "sidebarToggle",
            "sidebarScrim",
            "aria-expanded",
            "event.key === 'Escape'",
            "window.matchMedia('(max-width: 768px)').matches",
        ):
            with self.subTest(required_code=required_code):
                self.assertIn(required_code, script)

    def test_single_item_delete_copy_does_not_embed_long_file_names(self):
        script = (
            Path(__file__).resolve().parents[1] / "static" / "js" / "main.js"
        ).read_text(encoding="utf-8")

        self.assertIn(
            "desc.textContent = 'Объект будет перемещён в корзину.';", script
        )
        self.assertIn(
            "desc.textContent = 'Этот объект будет удалён безвозвратно.';", script
        )

    def test_folder_items_expose_the_footer_layout_hook(self):
        script = (
            Path(__file__).resolve().parents[1] / "static" / "js" / "main.js"
        ).read_text(encoding="utf-8")

        self.assertIn("file-card searchable-item folder-card", script)


if __name__ == "__main__":
    unittest.main()
