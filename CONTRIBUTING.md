# Contributing

Thanks for your interest in contributing! Whether you want to tweak game balance, design a new level or theme, fix a bug, or share a gameplay idea, you are welcome here.

> **No coding experience required:** Opening an issue with a bug report, gameplay suggestion, or accessibility improvement is just as valuable as a pull request.

## Quick Contributor Workflow

1. **Fork** this repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/<your-username>/<repo>.git
   cd <repo>
   ```
3. **Bootstrap** the project (requires Node.js 20+):
   ```bash
   ./setup
   ```
4. **Create a branch** for your change:
   ```bash
   git checkout -b my-tweak
   ```
5. **Play & iterate locally:**
   ```bash
   ./serve
   ```
6. **Run all quality checks** before committing:
   ```bash
   ./check
   ```
7. **Push and open a Pull Request** back to the upstream repository.

## Helpful Tips

- **Auto-format your code:** Run `npm run format` (Prettier) and `npm run lint:fix` (ESLint) anytime.
- **Keep `COGNOTIK.md` player-friendly:** `COGNOTIK.md` is shown to everyday players in the Cognotik Games arcade. If you add a new feature, describe it in plain, warm, jargon-free language there (save developer details for `README.md`).
- **Keep asset paths relative:** Avoid leading `/` paths in HTML, CSS, or JS so forks deploy cleanly to GitHub Pages subpaths.
- **Test pure logic:** When adding or changing game rules, add a fast unit test in `tests/` and verify with `./test`.
