---
name: Python asset toolchain
description: Avoid native Pillow import failures when running the project's image-processing tools.
---

Run Pillow-backed asset tools with a Python version matching the installed native modules. In this workspace, bare `python` may resolve to Python 3.12 while `.pythonlibs` contains Python 3.13 wheels.

**Why:** The shell's default interpreter produced a Pillow `_imaging` import error, while the installed Python 3.13 executable loaded Pillow and NumPy successfully.

**How to apply:** Check the interpreter version before reinstalling packages; use the matching versioned executable for image packing and other native Python tooling.

Use `.copy()` before mutating a Pillow image created with `Image.fromarray`.

**Why:** Such images can be read-only views. In this environment `ImageDraw.floodfill` silently left the array-backed image unchanged, breaking connected-background and component masks without an exception.

**How to apply:** Make flood-fill targets writable, and assert that the filled component has a plausible nonzero area before exporting assets.
