'use strict';

/**
 * Converts an Anthropic Messages API request body into a Bedrock ConverseCommand input.
 *
 * Anthropic shape:
 *   { model, max_tokens, temperature, system, messages, stream }
 *
 * Bedrock ConverseCommand shape:
 *   {
 *     modelId,
 *     messages: [{ role, content: [{ text }] }],
 *     system:   [{ text }],
 *     inferenceConfig: { maxTokens, temperature }
 *   }
 */
function convertRequest(anthropicBody) {
  const { max_tokens, temperature, system, messages } = anthropicBody;

  if (!Array.isArray(messages) || messages.length === 0) {
    const err = new Error('Request must include a non-empty "messages" array');
    err.statusCode = 400;
    throw err;
  }

  const bedrockMessages = messages.map(convertMessage);

  const input = {
    modelId: getModelId(),
    messages: bedrockMessages,
  };

  if (system) {
    input.system = [{ text: typeof system === 'string' ? system : JSON.stringify(system) }];
  }

  input.inferenceConfig = {};
  if (max_tokens != null) input.inferenceConfig.maxTokens = max_tokens;
  if (temperature != null) input.inferenceConfig.temperature = temperature;

  return input;
}

function convertMessage(msg) {
  const role = msg.role === 'assistant' ? 'assistant' : 'user';
  const content = convertContent(msg.content, role);
  return { role, content };
}

function convertContent(content, role) {
  if (typeof content === 'string') {
    return [{ text: content }];
  }

  if (Array.isArray(content)) {
    const blocks = [];
    for (const block of content) {
      if (block.type === 'text') {
        blocks.push({ text: block.text });
      } else {
        // Tool use, tool result, image, etc. are not supported by this proxy yet.
        // TODO: add tool_use / tool_result support by mapping to Bedrock toolUse / toolResult blocks.
        console.warn(
          `[anthropicToBedrock] ignoring unsupported content block type="${block.type}" in ${role} message`
        );
      }
    }
    if (blocks.length === 0) {
      // Avoid sending an empty content array which Bedrock rejects.
      blocks.push({ text: '(empty)' });
    }
    return blocks;
  }

  console.warn('[anthropicToBedrock] unexpected content shape; treating as empty string');
  return [{ text: '' }];
}

function getModelId() {
  const modelId = process.env.BEDROCK_QWEN_MODEL_ID;
  if (!modelId) {
    const err = new Error(
      'BEDROCK_QWEN_MODEL_ID environment variable is not set. ' +
      'Set it to the Bedrock model ID for Qwen (e.g. qwen.qwen-3-6b-instruct-v1).'
    );
    err.statusCode = 500;
    throw err;
  }
  return modelId;
}

module.exports = { convertRequest };
