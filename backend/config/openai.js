const OpenAI = require('openai');

let client = null;

/**
 * Lazy-initialised OpenAI client.
 * Returns null when OPENAI_API_KEY is not set, which triggers fallback behaviour.
 */
function getClient() {
  if (!client && process.env.OPENAI_API_KEY) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 15000 });
  }
  return client;
}

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

module.exports = { getClient, MODEL };
