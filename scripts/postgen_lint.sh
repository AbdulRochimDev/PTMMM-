#!/usr/bin/env bash
set -euo pipefail
echo "[postgen] ESLint + TypeCheck"
pnpm eslint .
pnpm tsc --noEmit
echo "[postgen] OK"
