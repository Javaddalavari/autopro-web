# Codex Design Toolkit

This repository uses four complementary tools:

| Tool | Purpose |
|---|---|
| Taste Skill | Establish a deliberate visual direction before frontend implementation |
| Web Design Guidelines | Review web UI for accessibility, usability, and interface-quality issues |
| Awesome DESIGN.md | Browse third-party design-system references; this is a reference library, not an executable skill |
| Playwright CLI | Exercise the running site in a real browser and capture screenshots |

## Install in both scopes

From the repository root, run:

    bash scripts/install-design-toolkit.sh

The script targets Codex and installs:
- Taste Skill in project and global scopes.
- Vercel Web Design Guidelines in project and global scopes.
- Playwright CLI globally, plus its agent skill in project and global scopes.
- Awesome DESIGN.md references under .design-references/awesome-design-md.

Requirements: Node.js 20+ for Playwright CLI (Node.js 22+ recommended for current Taste Skill scripts), npm, and Git. The script does not modify application dependencies, Supabase, deployment settings, or production data.

## Verify

    npx skills list --agent codex
    npx skills list --agent codex --global
    playwright-cli --version

## Use on a web UI task

1. Read DESIGN.md before changing visual design.
2. Use Taste Skill to establish the page direction.
3. Implement the UI while following DESIGN.md.
4. Run Web Design Guidelines against changed web UI.
5. Start the app using the repository's documented dev command.
6. Use Playwright CLI to test the primary user journey and capture screenshots.
7. Report actual test results and unresolved issues.

Do not run browser tests against third-party sites unless authorized. Use only accounts and test data intended for testing.
