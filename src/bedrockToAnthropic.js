'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * Converts a Bedrock ConverseCommand response into an Anthropic Messages API response.
 *
 * Bedrock ConverseCommand response shape:
 *   {
 *     output: { message: { role, content: [{ text }] } },
 *     stopReason: 'end_turn' | 'max_tokens' | 'stop_sequence' | 'tool_use',
 *     usage: { inputTokens, outputTokens, totalTokens }
 *   }
 *
 * Anthropic response shape:
 *   {
 *     id, type, role, model, content, stop_reason, stop_sequence, usage
 *   }
 */
function convertResponse(bedrockResponse) {
  const message = bedrockResponse?.output?.message;
  const stopReason = mapStopReason(bedrockResponse?.stopReason);
  const usage = mapUsage(bedrockResponse?.usage);

  const content = [];

  if (message?.content && Array.isArray(message.content)) {
    for (const block of message.content) {
      if (block.text != null) {
        content.push({ type: 'text', text: block.text });
      } else if (block.toolUse) {
        // TODO: map Bedrock toolUse blocks to Anthropic tool_use content blocks.
        console.warn('[bedrockToAnthropic] ignoring unsupported toolUse block in Bedrock response');
      } else {
        console.warn('[bedrockToAnthropic] ignoring unknown block type in Bedrock response:', Object.keys(block));
      }
    }
  }

  return {
    id: `msg_${uuidv4().replace(/-/g, '')}`,
    type: 'message',
    role: 'assistant',
    model: 'bedrock-qwen-proxy',
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage,
  };
}

function mapStopReason(bedrockReason) {
  switch (bedrockReason) {
    case 'end_turn':      return 'end_turn';
    case 'max_tokens':    return 'max_tokens';
    case 'stop_sequence': return 'stop_sequence';
    case 'tool_use':      return 'tool_use';
    default:
      if (bedrockReason) {
        console.warn(`[bedrockToAnthropic] unknown stopReason="${bedrockReason}", mapping to end_turn`);
      }
      return 'end_turn';
  }
}

function mapUsage(bedrockUsage) {
  return {
    input_tokens:  bedrockUsage?.inputTokens  ?? 0,
    output_tokens: bedrockUsage?.outputTokens ?? 0,
  };
}

module.exports = { convertResponse };
