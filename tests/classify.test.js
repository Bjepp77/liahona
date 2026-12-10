const test=require('node:test'),assert=require('node:assert/strict');
const load=()=>import('../classify.mjs');
test('files family, people and a scripture reference',async()=>{const {classify}=await load();assert.deepEqual(classify('Reading Mosiah chapter 4 with Lorenzo and the kids'),{themes:['Family','Parenting','Scripture'],people:['Lorenzo'],reference:'Mosiah 4'})});
test('keeps at most three themes',async()=>{const {classify}=await load();assert.equal(classify('family prayer scripture work').themes.length,3)});
test('leaves fields blank when it is not sure',async()=>{const {classify}=await load();assert.deepEqual(classify('A quiet feeling this morning'),{themes:[],people:[],reference:''})});
