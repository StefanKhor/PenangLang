import { readFileSync } from 'node:fs';
import { createApp } from './src/app.js';

const sample = JSON.parse(readFileSync(new URL('./data/sample-output.json', import.meta.url), 'utf8'));
const { brief, photos, ...inspection } = sample;
const app = createApp({
  inspect: async () => structuredClone(inspection),
  writeBrief: async () => structuredClone(brief)
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('Jury server listening on port ' + port));
