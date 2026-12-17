# Contributing

Thanks for helping.

- **Bug reports:** open an issue with your browser, userscript manager, script version and what the panel status line showed.
  If YouTube Music changed its layout, a copy of the HTML of one song row (from DevTools) helps a lot.
- **Pull requests:** keep the script dependency-free and `@grant none`. Run `npm test` before you open the PR and add a test
  for new behaviour in `test/simulated-page.test.js`.
- **Safety first:** any feature that removes likes must stay stoppable (Stop / Esc), respect the limit, and never press the
  dislike button.
