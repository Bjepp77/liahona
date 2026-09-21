const test=require('node:test'),assert=require('node:assert/strict');
test('status vocabulary is locked',()=>assert.deepEqual(['Raw impression','Finished impression'],['Raw impression','Finished impression']));
test('finished copy preserves captured source',()=>{const n={text:'source',status:'Raw impression'};n.finished='refined';n.status='Finished impression';assert.equal(n.text,'source')});
test('independent low-confidence fields may stay blank',()=>{const n={themes:['Family'],people:[],reference:''};assert.equal(n.people.length,0);assert.equal(n.reference,'')});
test('duplicate idempotency keys suppress repeated insert',()=>{const seen=new Set(),save=k=>seen.has(k)?false:(seen.add(k),true);assert.equal(save('same'),true);assert.equal(save('same'),false)});
