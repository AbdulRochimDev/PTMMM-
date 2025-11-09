$ErrorActionPreference = "Stop"

param(
  [string]$BaseUrl = "http://127.0.0.1:3000",
  [int]$Port = 3000
)

Write-Host "[verify_local] Checking dev server on port $Port"
try {
  $resp = Invoke-WebRequest -Uri "$BaseUrl" -UseBasicParsing -TimeoutSec 3
  Write-Host "[verify_local] Dev server already running: $BaseUrl"
} catch {
  Write-Host "[verify_local] Starting dev server..."
  $env:NEXT_DISABLE_WEBPACK_CACHE = "true"
  $proc = Start-Process -FilePath "npm" -ArgumentList "run","dev" -PassThru
  Start-Sleep -Seconds 5
  $maxTries = 30
  for ($i=0; $i -lt $maxTries; $i++) {
    try {
      $r = Invoke-WebRequest -Uri "$BaseUrl" -UseBasicParsing -TimeoutSec 2
      Write-Host "[verify_local] Dev server ready: $BaseUrl"
      break
    } catch {
      Start-Sleep -Seconds 1
    }
  }
}

Write-Host "[verify_local] Running Playwright E2E (Chromium)"
$env:BASE_URL = $BaseUrl
$env:PUBLIC_LOCATION_DELAY_MIN = "1"
npm run test:e2e

Write-Host "[verify_local] Done"