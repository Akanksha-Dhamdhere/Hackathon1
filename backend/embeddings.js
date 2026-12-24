const crypto = require('crypto');

const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const DIMENSIONS = 384;
const BATCH_SIZE = 16;
let extractorPromise;

function prepareEmbeddingText(text) {
  return String(text || '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, ' ')
    .replace(/\b(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}\b/g, ' ')
    .replace(/\b\d{12}\b/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function contentHash(text) {
  return crypto.createHash('sha256').update(prepareEmbeddingText(text)).digest('hex');
}

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = import('@huggingface/transformers')
      .then(({ pipeline }) => pipeline('feature-extraction', MODEL_ID, { dtype: 'q8' }))
      .catch((error) => {
        extractorPromise = undefined;
        throw new Error(`Could not load local embedding model ${MODEL_ID}: ${error.message}`, { cause: error });
      });
  }
  return extractorPromise;
}

function validateVector(vector, index) {
  if (!Array.isArray(vector) || vector.length !== DIMENSIONS ||
      vector.some((value) => !Number.isFinite(value))) {
    throw new Error(`Embedding ${index} must contain ${DIMENSIONS} finite numbers.`);
  }
  return vector;
}

async function embedTexts(texts) {
  if (!Array.isArray(texts)) throw new TypeError('Embedding input must be an array of strings.');
  if (!texts.length) return [];
  const inputs = texts.map(prepareEmbeddingText);
  if (inputs.some((text) => !text)) throw new Error('Cannot create an embedding from empty text.');

  const extractor = await getExtractor();
  const embeddings = [];
  for (let offset = 0; offset < inputs.length; offset += BATCH_SIZE) {
    const batch = inputs.slice(offset, offset + BATCH_SIZE);
    const tensor = await extractor(batch, {
      pooling: 'mean',
      normalize: true,
      truncation: true,
      max_length: 128
    });
    const rows = tensor.tolist();
    if (!Array.isArray(rows) || rows.length !== batch.length) {
      throw new Error('Local embedding model returned an unexpected batch shape.');
    }
    rows.forEach((row, index) => embeddings.push(validateVector(row, offset + index)));
  }
  return embeddings;
}

module.exports = { MODEL_ID, DIMENSIONS, prepareEmbeddingText, contentHash, embedTexts };
