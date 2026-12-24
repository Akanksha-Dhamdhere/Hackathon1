const { MODEL_ID, contentHash, embedTexts, prepareEmbeddingText } = require('./embeddings');
const { searchHistoricalVectors } = require('./postgres');

function eligibleHistory(history, categories) {
  const categoriesById = new Map(categories.map((category) => [category.category_id, category]));
  return history.filter((record) => {
    const category = categoriesById.get(record.category_id);
    return category && record.complaint_text &&
      !record.sensitive && !record.identity_hiding &&
      !category?.sensitive && !category?.identity_hiding;
  });
}

async function saveEmbeddings(pool, records, vectors) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const batchSize = 50;
    for (let offset = 0; offset < records.length; offset += batchSize) {
      const batch = records.slice(offset, offset + batchSize);
      const values = [];
      const tuples = batch.map((record, index) => {
        const vector = vectors[offset + index];
        const rowValues = [record.grievance_id, MODEL_ID, contentHash(record.complaint_text), vector];
        return `(${rowValues.map((value) => {
          values.push(value);
          return `$${values.length}${values.length % 4 === 0 ? '::REAL[]' : ''}`;
        }).join(', ')})`;
      });
      await client.query(
        `INSERT INTO historical_grievance_embeddings
          (grievance_id, model_id, content_hash, embedding)
        VALUES ${tuples.join(', ')}
        ON CONFLICT (grievance_id) DO UPDATE SET
          model_id = EXCLUDED.model_id,
          content_hash = EXCLUDED.content_hash,
          embedding = EXCLUDED.embedding,
          embedded_at = NOW()
        WHERE historical_grievance_embeddings.model_id <> EXCLUDED.model_id
          OR historical_grievance_embeddings.content_hash <> EXCLUDED.content_hash`,
        values
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function ensureHistoricalVectorIndex(pool, categories, history) {
  const records = eligibleHistory(history, categories);
  const eligibleIds = records.map((record) => record.grievance_id);
  await pool.query(
    `DELETE FROM historical_grievance_embeddings
    WHERE model_id <> $1 OR NOT (grievance_id = ANY($2::TEXT[]))`,
    [MODEL_ID, eligibleIds]
  );
  const result = await pool.query(
    `SELECT grievance_id, model_id, content_hash
    FROM historical_grievance_embeddings`
  );
  const indexed = new Map(result.rows.map((row) => [row.grievance_id, row]));
  const missing = records.filter((record) => {
    const entry = indexed.get(record.grievance_id);
    return !entry || entry.model_id !== MODEL_ID || entry.content_hash !== contentHash(record.complaint_text);
  });

  if (missing.length) {
    const vectors = await embedTexts(missing.map((record) => record.complaint_text));
    await saveEmbeddings(pool, missing, vectors);
  }
  return { indexed: records.length, generated: missing.length };
}

async function findHistoricalEvidence(pool, text, location = {}, limit = 5, preferredCategoryId = '') {
  if (!prepareEmbeddingText(text)) return [];
  const [embedding] = await embedTexts([text]);
  const rows = await searchHistoricalVectors(
    pool,
    embedding,
    MODEL_ID,
    String(location.taluka || ''),
    preferredCategoryId,
    limit
  );
  return rows.map((record) => ({
    ...record,
    similarity: Number(Number(record.similarity).toFixed(3)),
    relevance_score: Number(Number(record.relevance_score).toFixed(3))
  }));
}

module.exports = { eligibleHistory, ensureHistoricalVectorIndex, findHistoricalEvidence };
