# Changelog

## 2.1.0 (2026-12-17)
- Opt-in auto mode that removes matches while scanning (one-time warning).
- Scans the whole Likes list by itself, with a live counter.
- Artist matching, "never touch" list, per-run limit, slow/normal speed.
- Esc stops a run; CSV export; "Open liked songs" and "Back to top" buttons; collapsible panel.
- Fix: only the like toggle is ever pressed, never dislike.
- Automatic updates through `@updateURL`.
- Simulated-page test suite (jsdom).

## 2.0.0
- Rewrite: preview before removal, confirmation dialog, stop button.
- No writing system is selected by default; user-editable keywords.
- Unicode Script property matching; stops at the end of the list; copy list to clipboard.
