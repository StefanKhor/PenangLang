import OpenAI from 'openai';
import { inspectionPrompt, inspectionSchema, defectSchema, briefPrompt, briefSchema } from './prompts.js';

// Validate model replies independently of the SDK's structured-output enforcement.
function validate(value, schema, path = 'reply') {
  const fail = () => { throw new Error('Invalid model output at ' + path); };
  if (schema.enum && !schema.enum.includes(value)) fail();
  switch (schema.type) {
    case 'object':
      if (!value || typeof value !== 'object' || Array.isArray(value)) fail();
      for (const key of schema.required) {
        if (!Object.hasOwn(value, key)) fail();
        validate(value[key], schema.properties[key], path + '.' + key);
      }
      if (Object.keys(value).some(key => !Object.hasOwn(schema.properties, key))) fail();
      break;
    case 'array':
      if (!Array.isArray(value)) fail();
      value.forEach((item, i) => validate(item, schema.items, path + '[' + i + ']'));
      break;
    case 'integer':
    case 'number':
      if (!Number.isFinite(value) || (schema.type === 'integer' && !Number.isInteger(value)) ||
          value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity)) fail();
      break;
    default:
      if (typeof value !== schema.type) fail();
  }
}

export function makeInspect(callModel) {
  return async function inspect({ photos, complaint, record, defects }) {
    const content = [
      { type: 'text', text: JSON.stringify({
        complaint, record, defects,
        photos: photos.map(({ side, source }, index) => ({ index, side, source }))
      }) },
      ...photos.map(({ dataUrl }) => ({ type: 'image_url', image_url: { url: dataUrl } }))
    ];
    const out = await callModel({ system: inspectionPrompt, content, schema: inspectionSchema, schemaName: 'inspection' });
    validate(out, inspectionSchema);
    for (const { headline } of out.evidence) {
      if (!headline.trim() || headline.trim().split(/\s+/).length > 8) {
        throw new Error('Invalid evidence headline');
      }
    }
    const checkDefect = defect => {
      validate(defect, defectSchema);
      if (defect.photo >= photos.length) throw new Error('Defect refers to an absent photo');
    };
    out.defects.forEach(checkDefect);
    if (defects !== undefined) {
      if (!Array.isArray(defects)) throw new Error('Invalid scanner defects');
      defects.forEach(checkDefect);
      return { ...out, defects };
    }
    return out;
  };
}

export async function openaiCallModel({ system, content, schema, schemaName }) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set');
  if (!model) throw new Error('OPENAI_MODEL is not set');
  const client = new OpenAI({ apiKey, timeout: 60_000, maxRetries: 0 });
  const response = await client.chat.completions.create({
    model,
    messages: [{ role: 'system', content: system }, { role: 'user', content }],
    response_format: { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } }
  });
  const choice = response.choices[0];
  if (choice?.finish_reason !== 'stop' || choice.message.refusal || !choice.message.content) {
    throw new Error('Model did not return a complete structured response');
  }
  return JSON.parse(choice.message.content);
}

export function makeWriteBrief(callModel) {
  return async function writeBrief({ item, complaint, record, defects, evidence }) {
    const { history, ...juryRecord } = record;
    const content = [{ type: 'text', text: JSON.stringify({ item, complaint, record: juryRecord, defects, evidence: evidence.filter(e => e.check !== "history") }) }];
    const out = await callModel({ system: briefPrompt, content, schema: briefSchema, schemaName: 'case_brief' });
    validate(out, briefSchema);
    return out;
  };
}
