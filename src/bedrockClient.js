'use strict';

const { BedrockRuntimeClient } = require('@aws-sdk/client-bedrock-runtime');

let _client = null;

function getClient() {
  if (_client) return _client;

  const region = process.env.AWS_REGION || 'us-east-1';

  // The SDK credential chain automatically handles:
  //   1. AWS_PROFILE env var  →  named profile in ~/.aws/credentials
  //   2. AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_SESSION_TOKEN
  //   3. ECS/EC2 instance metadata (IAM role)
  // No credentials are read from local files here — the SDK does it.
  _client = new BedrockRuntimeClient({ region });

  console.log(`[bedrock] client initialised (region=${region})`);
  return _client;
}

module.exports = { getClient };
