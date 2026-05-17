'use strict';

require('dotenv').config({ override: true });

const express = require('express');
const { ConverseCommand } = require('@aws-sdk/client-bedrock-runtime');
const { getClient } = require('./bedrockClient');
const { convertRequest } = require('./anthropicToBedrock');
const { convertResponse } = require('./bedrockToAnthropic');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// ── Middleware ────────────────────────────────────────────────────────────────

app.use(express.json({ limit: '4mb' }));

// Log every inbound request without exposing prompt content.
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ── Routes ────────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    model: process.env.BEDROCK_QWEN_MODEL_ID || '(not set)',
    region: process.env.AWS_REGION || 'us-east-1',
  });
});

app.post('/v1/messages', async (req, res) => {
  try {
    const body = req.body;

    // Reject streaming — not implemented yet.
    if (body.stream === true) {
      return res.status(400).json({
        type: 'error',
        error: {
          type: 'unsupported_feature',
          message: 'Streaming is not implemented yet. Set stream=false or omit the field.',
        },
      });
    }

    // Convert Anthropic request → Bedrock ConverseCommand input.
    // Throws with statusCode 400 if messages is missing/empty,
    // or 500 if BEDROCK_QWEN_MODEL_ID is not set.
    const converseInput = convertRequest(body);

    console.log(
      `[proxy] → Bedrock modelId=${converseInput.modelId} ` +
      `messages=${converseInput.messages.length} ` +
      `maxTokens=${converseInput.inferenceConfig?.maxTokens ?? '(default)'}`
    );

    const client = getClient();
    const command = new ConverseCommand(converseInput);
    const bedrockResponse = await client.send(command);

    console.log(
      `[proxy] ← Bedrock stopReason=${bedrockResponse.stopReason} ` +
      `inputTokens=${bedrockResponse.usage?.inputTokens} ` +
      `outputTokens=${bedrockResponse.usage?.outputTokens}`
    );

    // Convert Bedrock response → Anthropic response shape.
    const anthropicResponse = convertResponse(bedrockResponse);
    return res.json(anthropicResponse);

  } catch (err) {
    return handleError(err, res);
  }
});

// 404 catch-all.
app.use((_req, res) => {
  res.status(404).json({ type: 'error', error: { type: 'not_found', message: 'Route not found' } });
});

// ── Error handling ────────────────────────────────────────────────────────────

function handleError(err, res) {
  const status = err.statusCode || 500;

  // AWS SDK errors have a $fault and $metadata field.
  if (err.$fault || err.$metadata) {
    const awsCode = err.name || err.code || 'AWSError';
    console.error(`[proxy] AWS error ${awsCode}: ${err.message}`);

    if (awsCode === 'AccessDeniedException' || awsCode === 'AuthFailure') {
      return res.status(403).json({
        type: 'error',
        error: {
          type: 'permission_error',
          message: `AWS credential or permission error: ${err.message}`,
        },
      });
    }

    if (awsCode === 'ResourceNotFoundException' || awsCode === 'ValidationException') {
      return res.status(400).json({
        type: 'error',
        error: {
          type: 'invalid_request_error',
          message: `Bedrock model error: ${err.message}`,
        },
      });
    }

    return res.status(502).json({
      type: 'error',
      error: {
        type: 'api_error',
        message: `Bedrock error (${awsCode}): ${err.message}`,
      },
    });
  }

  // JSON parse errors from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      type: 'error',
      error: { type: 'invalid_request_error', message: 'Request body is not valid JSON' },
    });
  }

  console.error(`[proxy] internal error (${status}): ${err.message}`);
  return res.status(status).json({
    type: 'error',
    error: {
      type: status === 400 ? 'invalid_request_error' : 'api_error',
      message: err.message,
    },
  });
}

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Claude-to-Bedrock proxy listening on http://127.0.0.1:${PORT}`);
  console.log(`  BEDROCK_QWEN_MODEL_ID : ${process.env.BEDROCK_QWEN_MODEL_ID || '(not set — set this before sending requests)'}`);
  console.log(`  AWS_REGION            : ${process.env.AWS_REGION || 'us-east-1 (default)'}`);
  console.log(`  AWS_PROFILE           : ${process.env.AWS_PROFILE || '(using default credential chain)'}`);
});
