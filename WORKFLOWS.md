# WORKFLOWS.md
**WMS_Logistik_PTM — CI/CD, Quality Gates, Monitoring & Rollback**  
_Last updated: 2025-11-07 14:10:18 UTC_

## 🎯 Tujuan & Scope
Template workflow (GitHub Actions/GitLab CI) dengan quality gates, deployment, monitoring, dan rollback.

## 1) Dependencies
- GitHub Actions / GitLab CI
- pnpm, Node.js LTS
- Supabase CLI (opsional)
- Telegram Bot (opsional)

## 2) GitHub Actions
`.github/workflows/ci.yml`
```yaml
name: CI
on:
  push: {{ branches: [ main ] }}
  pull_request: {{ branches: [ main ] }}

jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with: {{ version: 9 }}
      - uses: actions/setup-node@v4
        with: {{ node-version: 18 }}
      - run: pnpm install --frozen-lockfile
      - name: Pre-Generation Validation (no duplicates)
        run: pnpm tsx scripts/pregen_validate.ts --ci-scan
        env:
          SUPABASE_URL: ${{{{ secrets.SUPABASE_URL }}}}
          SUPABASE_SERVICE_ROLE: ${{{{ secrets.SUPABASE_SERVICE_ROLE }}}}
      - name: Lint & Typecheck
        run: |
          pnpm eslint .
          pnpm tsc --noEmit
      - name: Unit Tests
        run: pnpm vitest run --coverage
      - name: Build
        run: pnpm build
      - name: Post-Generation Lint
        run: bash scripts/postgen_lint.sh
      - name: Auto-Docs
        run: pnpm tsx scripts/docs_autoupdate.ts
      - name: Upload Build
        uses: actions/upload-artifact@v4
        with:
          name: build
          path: .next

  deploy-vercel:
    needs: build-test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - name: Vercel Deploy
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{{{ secrets.VERCEL_TOKEN }}}}
          vercel-org-id: ${{{{ secrets.VERCEL_ORG_ID }}}}
          vercel-project-id: ${{{{ secrets.VERCEL_PROJECT_ID }}}}
          working-directory: ./
        env:
          VERCEL_TOKEN: ${{{{ secrets.VERCEL_TOKEN }}}}
```

## 3) GitLab CI
`.gitlab-ci.yml`
```yaml
stages: [test, build, deploy]

cache:
  paths: [ node_modules/ ]

test:
  stage: test
  image: node:18
  script:
    - npm i -g pnpm@9
    - pnpm install --frozen-lockfile
    - pnpm tsx scripts/pregen_validate.ts --ci-scan
    - pnpm eslint .
    - pnpm tsc --noEmit
    - pnpm vitest run --coverage
  artifacts:
    when: always
    paths: [ coverage ]

build:
  stage: build
  image: node:18
  script:
    - npm i -g pnpm@9
    - pnpm install --frozen-lockfile
    - pnpm build
  artifacts:
    paths: [ .next ]

deploy:
  stage: deploy
  image: node:18
  only: [ main ]
  script:
    - echo "Deploy with Vercel CLI or your chosen method"
```

## 4) Quality Gates
- **Pre-generation validation** (duplicate check) wajib
- Lint + Typecheck + Unit Test + Coverage
- Optional: Knip/ts-prune untuk dead-code

## 5) Integrasi Monitoring
- Ambil error dari Vercel logs → kirim Telegram saat threshold tercapai
- Tambahkan healthcheck job terjadwal

## 6) Rollback
- Vercel: redeploy ke commit sebelumnya
- DB: siapkan `rollback.sql` untuk migrasi riskan
- Feature flags untuk mematikan fitur baru
  
## 🧪 Test Cases
- PR dengan file duplikat → CI gagal
- Build sukses → artefak `.next` ter-upload
- Deploy hanya jalan di `main`

## 🧰 Troubleshooting
- `ENOENT` pada script → pastikan path benar dan file executable
- Secrets kosong → isi Secrets (Supabase, Vercel) di platform CI
  
## 🔗 Referensi
- GitHub Actions, GitLab CI, Vercel Action, Supabase CLI
