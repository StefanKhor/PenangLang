import { createApp } from './src/app.js';
import { makeInspect, makeWriteBrief, openaiCallModel } from './src/ai.js';

const app = createApp({
  inspect: makeInspect(openaiCallModel),
  writeBrief: makeWriteBrief(openaiCallModel)
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('Jury server listening on port ' + port));
