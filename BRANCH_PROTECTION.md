# BRANCH_PROTECTION.md
Rekomendasi Branch Protection Rules (GitHub) untuk `main`:

**Rules:**
1. Require a pull request before merging (min 1 approval).
2. Require status checks to pass before merging:
   - CI
   - gitleaks
   - release-please
3. Require linear history.
4. Dismiss stale pull request approvals when new commits are pushed.
5. Restrict who can push to matching branches (opsional, jika butuh).
6. Require conversation resolution before merging.
7. Require signed commits (opsional).

**Langkah via GitHub UI:**
- Settings → Branches → Branch protection rules → Add rule → Pattern: `main` → Checklist sesuai di atas.

**Via GitHub CLI (butuh `gh` dan permission admin):**
Lihat `.github/setup-branch-protection.sh`.
