import unittest

import app


class IndexRouteTest(unittest.TestCase):
    def test_index_includes_mobile_navigation_hooks(self):
        response = app.app.test_client().get('/')

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'id="sidebarToggle"', response.data)
        self.assertIn(b'id="sidebarScrim"', response.data)

        toggle_start = response.data.index(b'<button id="sidebarToggle"')
        toggle_end = response.data.index(b'>', toggle_start)
        toggle = response.data[toggle_start:toggle_end]
        self.assertIn(b'type="button"', toggle)
        self.assertIn('aria-label="Открыть навигацию"'.encode('utf-8'), toggle)
        self.assertIn(b'aria-expanded="false"', toggle)
        self.assertLess(
            response.data.index(b'id="sidebarToggle"'),
            response.data.index(b'id="breadcrumbs"'),
        )


if __name__ == '__main__':
    unittest.main()
