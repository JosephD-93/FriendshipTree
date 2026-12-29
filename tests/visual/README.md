# Daily visual regression tests

The fixture renders the real DailyActivityGrid with synthetic data, real styles, and a seeded watch journal. No user data or external requests are needed. Six Chromium viewports cover phone, crowded day, large text, compact settings, light/dark palettes, and tablet orientations. Geometry assertions and interactions fail CI when a title overlaps a time, the main activity column is too narrow, a journey photo covers a film, or a photo stack loses entries. Full timeline and viewport screenshots plus report.json are uploaded even on failure.

Run locally after npm ci:
```sh
npm install --prefix /tmp/ft-visual --no-save --package-lock=false playwright@1.51.1 pngjs@7.0.0
/tmp/ft-visual/node_modules/.bin/playwright install chromium
FT_VISUAL_DEPS=/tmp/ft-visual node tests/visual/daily.mjs
```

The first run establishes **candidate** screenshots, not approved references. Review them, then commit only the six full timeline PNGs (not viewport, diff, or failure screenshots) into tests/visual/baseline/. Subsequent CI runs automatically compare against those approved references (0.5% changed pixels, per-pixel RGB tolerance 24). Missing references and dimension changes fail when baseline mode is active. Deliberate design changes require explicit reference review and replacement; CI never rewrites a baseline. Use the same Chromium version and runner for comparable captures.

These are browser checks of actual web components, not Android launcher/Capacitor native UI screenshots. Native widgets, real sensor data, protected symptom data, and device-specific rendering remain separate test targets.
