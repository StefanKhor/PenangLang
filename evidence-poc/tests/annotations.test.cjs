const {test}=require('node:test'),assert=require('node:assert/strict');
const {bindAnnotations}=require('../server/annotations.cjs');
const annotation=()=>({label:'Surface line',observation:'May be a reflection.',certainty:'uncertain',partIndex:0,position:[0,.5,.1],normal:[0,0,1],sourceImage:2,sourceRegion:[.2,.3,.3,.2]});
const sources=[{source:'front.jpg',evidenceIndex:0},{source:'walkthrough.mp4',evidenceIndex:1,time:4.2}];
test('annotation links to the selected source frame, not its index in the full library',()=>{const [a]=bindAnnotations({parts:[{}],damageAnnotations:[annotation()]},sources);assert.equal(a.sourceName,'walkthrough.mp4');assert.equal(a.sourceTime,4.2);assert.equal(a.evidenceIndex,1);assert.equal(a.certainty,'uncertain')});
test('reject invented source references and out-of-image close-up regions',()=>{assert.throws(()=>bindAnnotations({parts:[{}],damageAnnotations:[{...annotation(),sourceImage:3}]},sources),/invalid source/);assert.throws(()=>bindAnnotations({parts:[{}],damageAnnotations:[{...annotation(),sourceRegion:[.9,.3,.4,.2]}]},sources),/source region/)});
test('empty findings do not fabricate damage',()=>{assert.deepEqual(bindAnnotations({parts:[{}],damageAnnotations:[]},sources),[])});
