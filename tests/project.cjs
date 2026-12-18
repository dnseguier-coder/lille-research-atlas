const assert = require('node:assert/strict');
const A = require('../site/engine');
const P = require('../site/project');
const {series} = require('../site/observatory');

const records = [
  [2020,'a','hydrogen',['phys','chim']], [2020,'b','other',['info']],
  [2022,'c','hydrogen',['phys']]
];
const matrix = series(records,[2020,2021,2022],[
  {label:'phys',match:r=>r[3].includes('phys')},
  {label:'chim',match:r=>r[3].includes('chim')}
],()=>true);
assert.equal(matrix.totals.get(2020),2);
assert.equal(matrix.share(matrix.rows[0],2020),50);
assert.equal(matrix.rows[0].change,50);
assert.equal(matrix.share(matrix.rows[0],2021),null);
assert.equal(matrix.rows[1].by.get(2020)[0][1],'a');

const people = new Map(['first','known','other','third'].map(id=>[id,{name:id}]));
const docs = [
  ['bladder','Neurogenic bladder',['first']],
  ['signal','Signal processing',['known','other','third']],
  ['link','Unrelated work',['first','known']],
  ['missing','Signal processing',['first']],
  ['declaration','Signal processing',['first']]
].map(([id,title,authors])=>({id,title,authors,url:id==='missing'?'':'https://hal.science/'+id,declared:id==='declaration'}));
const idx = A.buildIndex(docs);
const topicHits = P.retrieve(A,idx,'vessie neurogène');
const methodHits = P.retrieve(A,idx,'traitement du signal');
assert.equal(methodHits.length,3);
assert.equal(P.retrieve(A,idx,'vessie neurogène sujet inconnu').length,0);
const args={works:docs,anchor:'first',topicHits,methodHits,people,A};
assert.deepEqual(P.partners({...args,outside:true}).map(r=>r.hit.rid),['other','third']);
assert.equal(P.partners({...args,outside:false}).find(r=>r.hit.rid==='known').common.id,'link');
assert.equal(P.network(docs,'first').size,1);
console.log('Tests atelier et observatoire OK');
