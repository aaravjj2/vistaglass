import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateTourDraft,tourBrief,toggleQuestion,hasQuestion,COORDINATOR_PROMPTS,type TourDraft} from './vistaglass-tour.ts';
const d:TourDraft={path:'virtual',target:'October 2027',guests:'140',package:'momentum',slot:'Saturday afternoon',questions:'Lodging'};
test('tour draft clearly does not claim submission',()=>{assert.deepEqual(validateTourDraft(d),[]);const s=tourBrief(d);assert.match(s,/DRAFT ONLY/);assert.match(s,/not sent, reserved or confirmed/);assert.match(s,/140/);});
test('tour draft rejects incomplete or over-capacity values',()=>{for(const p of [{guests:'226'},{package:'micro' as const,guests:'51'},{target:''},{slot:''},{guests:'1e2'}]){assert.ok(validateTourDraft({...d,...p}).length);assert.throws(()=>tourBrief({...d,...p}));}});
test('coordinator checklist toggles a prompt into and out of the free-text questions',()=>{
 for(const prompt of COORDINATOR_PROMPTS){
  assert.equal(hasQuestion('',prompt),false);
  const added=toggleQuestion('',prompt);
  assert.equal(hasQuestion(added,prompt),true);
  assert.equal(toggleQuestion(added,prompt),'');
 }
});
test('coordinator checklist preserves visitor-typed text and never invents payment schedules or amounts',()=>{
 const withPrompt=toggleQuestion('Lodging','Payment terms');
 assert.equal(withPrompt,'Lodging, Payment terms');
 assert.equal(hasQuestion(withPrompt,'Lodging'),true);
 assert.equal(toggleQuestion(withPrompt,'Payment terms'),'Lodging');
 for(const prompt of COORDINATOR_PROMPTS)assert.doesNotMatch(prompt,/\$|\d/);
});
