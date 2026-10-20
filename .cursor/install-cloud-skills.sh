#!/usr/bin/env bash
set -euo pipefail

# Installs Isaiah's user-level skills onto a Cloud Agent VM.
# Source of truth: https://github.com/IsaiahCalvo/agent-skills
# Keep that repo listed in environment.json repositoryDependencies so the
# GitHub token for this environment can clone it.

REPO_URL="${AGENT_SKILLS_REPO:-https://github.com/IsaiahCalvo/agent-skills.git}"
DEST="${HOME}/.cursor/skills"

if [ -d "${DEST}/.git" ]; then
  git -C "${DEST}" fetch --depth 1 origin
  git -C "${DEST}" reset --hard origin/main
else
  rm -rf "${DEST}"
  git clone --depth 1 "${REPO_URL}" "${DEST}"
fi

for name in .claude .agents .codex; do
  mkdir -p "${HOME}/${name}"
  rm -rf "${HOME}/${name}/skills"
  ln -sfn "${DEST}" "${HOME}/${name}/skills"
done
