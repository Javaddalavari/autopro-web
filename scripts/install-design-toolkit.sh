#!/usr/bin/env bash
set -euo pipefail

# Run from the repository root. Installs Codex skills in project and global scopes.
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install Node.js 22+ and rerun." >&2
  exit 1
fi
node -e 'const major = Number(process.versions.node.split(".")[0]); if (major < 20) { console.error("Node.js 20+ is required for Playwright CLI."); process.exit(1); }'
command -v git >/dev/null 2>&1 || { echo "Git is required." >&2; exit 1; }

echo "==> Taste Skill: project + global"
npx --yes skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend --agent codex --yes
npx --yes skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend --agent codex --global --yes

echo "==> Web Design Guidelines: project + global"
npx --yes skills add https://github.com/vercel-labs/agent-skills --skill web-design-guidelines --agent codex --yes
npx --yes skills add https://github.com/vercel-labs/agent-skills --skill web-design-guidelines --agent codex --global --yes

echo "==> Playwright CLI and its Codex skill"
npm install --global @playwright/cli@latest
playwright-cli install --skills=agents
playwright-cli install --skills=agents --global

echo "==> Awesome DESIGN.md reference library"
mkdir -p .design-references
if [ ! -d ".design-references/awesome-design-md/.git" ]; then
  git clone --depth 1 https://github.com/VoltAgent/awesome-design-md.git .design-references/awesome-design-md
else
  git -C .design-references/awesome-design-md pull --ff-only
fi

echo "==> Codex skills"
npx --yes skills list --agent codex
echo "==> Playwright CLI"
playwright-cli --version
echo "Setup complete. Review DESIGN.md before adopting external references."
