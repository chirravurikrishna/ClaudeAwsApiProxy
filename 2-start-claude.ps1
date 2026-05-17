# ── Start Claude Code pointed at the local proxy ─────────────────────────────
$env:ANTHROPIC_BASE_URL = "http://localhost:3000"
$env:ANTHROPIC_API_KEY  = "dummy"

Write-Host "ANTHROPIC_BASE_URL = $env:ANTHROPIC_BASE_URL" -ForegroundColor Green
Write-Host "Launching Claude Code ..." -ForegroundColor Green

claude
