# Task 1 review package

This workspace has no Git metadata, so a commit-range diff cannot be generated. Review the complete task brief, report, and current files named below.

## Current task-owned files

### `tests/test_index.py`

```python
import unittest

import app


class IndexRouteTest(unittest.TestCase):
    def test_index_includes_mobile_navigation_hooks(self):
        response = app.app.test_client().get('/')

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'id="sidebarToggle"', response.data)
        self.assertIn(b'id="sidebarScrim"', response.data)
```

### `templates/index.html` excerpts

```html
</aside>
<div id="sidebarScrim"></div>

<main class="main-content" id="dropZone">
  <header>
    <div style="display: flex; align-items: center; flex: 1;">
      <button id="backBtn" class="btn-nav-back" onclick="goUp()">...</button>
      <button id="sidebarToggle" type="button" aria-label="Открыть навигацию" aria-expanded="false">
        <i class="fa-solid fa-bars"></i>
      </button>
      <div id="breadcrumbs" class="breadcrumbs">...</div>
```
