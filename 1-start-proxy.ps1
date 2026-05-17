# ── Start the Claude-to-Bedrock proxy ────────────────────────────────────────
$env:ANTHROPIC_BASE_URL = ""   # clear so proxy itself doesn't loop
$env:ANTHROPIC_API_KEY  = ""

Set-Location "E:\Code\ClaudeAwsApiProxy"
Write-Host "Starting proxy at http://127.0.0.1:3000 ..." -ForegroundColor Cyan
npm start
