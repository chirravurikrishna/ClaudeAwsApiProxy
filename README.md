# Claude-to-Bedrock Proxy

A local Node.js proxy that accepts **Anthropic Messages API** requests from Claude Code and forwards them to **AWS Bedrock** (Qwen 3.6) using the Bedrock `ConverseCommand`.

```
Claude Code  →  http://localhost:3000/v1/messages  →  AWS Bedrock (Qwen)
```

---

## Project layout

```
ClaudeAwsApiProxy/
├── src/
│   ├── server.js              # Express entry point, route handlers
│   ├── anthropicToBedrock.js  # Converts Anthropic request → Bedrock ConverseCommand input
│   ├── bedrockToAnthropic.js  # Converts Bedrock response → Anthropic response shape
│   └── bedrockClient.js       # AWS SDK BedrockRuntimeClient singleton
├── .env.example               # Copy to .env and fill in your values
├── package.json
└── README.md
```

---

## Prerequisites

- Node.js 20 or later
- An AWS account with Bedrock model access granted for your Qwen model
- AWS credentials configured (profile, env vars, or IAM role)

---

## Setup (PowerShell)

### 1 — Install dependencies

```powershell
cd e:\Code\ClaudeAwsApiProxy
npm install
```

### 2 — Create your `.env` file

```powershell
Copy-Item .env.example .env
notepad .env   # fill in your values
```

Minimum required values:

```
AWS_PROFILE=DEV
AWS_REGION=us-east-1
BEDROCK_QWEN_MODEL_ID=qwen.qwen-3-6b-instruct-v1
```

> **Tip — find the exact model ID:**
> Open the [Bedrock console](https://console.aws.amazon.com/bedrock/home) → Model catalog → search "Qwen" → copy the model ID from the details page.

### 3 — (Alternative) Set credentials via environment variables instead of a profile

```powershell
$env:AWS_PROFILE = "DEV"
$env:AWS_REGION  = "us-east-1"
$env:BEDROCK_QWEN_MODEL_ID = "qwen.qwen-3-6b-instruct-v1"
```

### 4 — Start the proxy

Production start:
```powershell
npm start
```

Development start (auto-restarts on file changes, requires Node 18+):
```powershell
npm run dev
```

You should see:
```
Claude-to-Bedrock proxy listening on http://127.0.0.1:3000
  BEDROCK_QWEN_MODEL_ID : qwen.qwen-3-6b-instruct-v1
  AWS_REGION            : us-east-1
  AWS_PROFILE           : DEV
```

---

## Configure Claude Code to use the proxy

Claude Code reads the `ANTHROPIC_BASE_URL` environment variable.  
Set it in the same PowerShell session before launching Claude Code:

```powershell
$env:ANTHROPIC_BASE_URL = "http://localhost:3000"
$env:ANTHROPIC_API_KEY  = "dummy-not-used-by-proxy"
claude
```

Or add both to your `.env` file if you run Claude Code with a wrapper that loads it.

> `ANTHROPIC_API_KEY` must be set to *something* — Claude Code validates that it is non-empty, but the proxy never forwards it to AWS.

---

## Health check

```powershell
Invoke-RestMethod http://localhost:3000/health
```

Expected output:
```json
{ "status": "ok", "model": "qwen.qwen-3-6b-instruct-v1", "region": "us-east-1" }
```

---

## Test request (PowerShell)

```powershell
$body = @{
    model      = "ignored-by-proxy"
    max_tokens = 256
    messages   = @(
        @{ role = "user"; content = "Say hello in exactly five words." }
    )
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
    -Uri    "http://localhost:3000/v1/messages" `
    -Method POST `
    -ContentType "application/json" `
    -Body   $body
```

---

## Test request (curl — Git Bash / WSL)

```bash
curl -s -X POST http://localhost:3000/v1/messages \
  -H "Content-Type: application/json" \
  -d '{
    "model": "ignored-by-proxy",
    "max_tokens": 256,
    "messages": [
      { "role": "user", "content": "Say hello in exactly five words." }
    ]
  }' | jq .
```

---

## Known limitations

| Limitation | Detail |
|---|---|
| **Streaming not supported** | `stream: true` returns a 400 error. Set `stream: false` or omit the field. |
| **Tool use not supported** | Claude tool-use content blocks (`tool_use`, `tool_result`) are silently skipped with a console warning. Bedrock `toolUse` response blocks are also dropped. A `TODO` comment marks where to add this. |
| **Image / vision content** | Image content blocks are silently dropped. |
| **Model routing ignored** | The `model` field in the Anthropic request is ignored; the proxy always uses `BEDROCK_QWEN_MODEL_ID`. |
| **Qwen-specific parameters** | Advanced Qwen sampling parameters (top-k, repetition-penalty, etc.) are not mapped. Extend `inferenceConfig` in `anthropicToBedrock.js` if needed. |
| **Localhost only** | The server binds to `127.0.0.1` only. Do not expose this port publicly. |
