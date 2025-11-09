#!/usr/bin/env bash
# .github/setup-branch-protection.sh
# Usage:
#   export GH_REPO=OWNER/REPO
#   gh auth login
#   bash .github/setup-branch-protection.sh

set -euo pipefail

if [[ -z "${GH_REPO:-}" ]]; then
  echo "Set GH_REPO=OWNER/REPO"; exit 1
fi

gh api -X PUT "repos/${GH_REPO}/branches/main/protection"   -H "Accept: application/vnd.github+json"   -F required_status_checks='{"strict": true, "contexts": ["CI","gitleaks","release-please"]}'   -F enforce_admins=true   -F required_pull_request_reviews='{"required_approving_review_count": 1, "dismiss_stale_reviews": true, "require_code_owner_reviews": false}'   -F restrictions=''   -F required_linear_history=true   -F allow_force_pushes=false   -F allow_deletions=false   -F required_conversation_resolution=true

echo "Branch protection applied to ${GH_REPO}@main"
