const assert = require('node:assert/strict');
const A = require('../site/engine');
const P = require('../site/project');
const D = require('../site/discovery');
const {series,comparePeriods,csv} = require('../site/observatory');
const {detect} = require('../site/signals');

const researchers = ['a','b','c','d','e','f','g'].map(id=>({id, name:'Marie Nom'+id, orcid:id==='e'?'orcid':null}));
researchers.push({id:'i', name:'M Initiale'});
const people = new Map(researchers.map(r=>[r.id,r]));
const works = [
  ['a','Neurogenic bladder','a'], ['b','Signal processing','b'],
  ['c','Signal processing pollution','c'], ['d','Signal processing air','d'],
  ['e','Signal processing','e'], ['f','Signal processing','i'],
  ['g','Signal protein processing','g'], ['h','Collective work','ac'],
  ['j','More work','cde'], ['k','Work with partial names','ai'],
  ['l','Indirect connection','if'], ['m','Trial','ag']
].map(([id,title,authors])=>({id,title,authors:[...authors],year:2025,
    type:id==='m'?'trial':'article',url:'https://hal.science/'+id}));
const corpus = {researchers, works, meta:{years:[2025,2025]},
  observatory:{pubmed:[[2022,'42','History']]},
  prior:{coverage:{pubmed:[2022]}, rows:[['pubmed',0,['a','b'],['b']]]}};
const graph = D.graph(corpus);
assert.equal(graph.period,'2022–2025');
assert.equal(graph.archive('a')[0].url,'https://pubmed.ncbi.nlm.nih.gov/42');
assert.equal(graph.records.get('pmid:42').identifiers[0],'b');
assert.equal(graph.path('a','d',true,1).length,0);
assert.deepEqual(graph.path('a','d').map(x=>x.to),['c','d']);
assert.equal(graph.path('a','b',false).length,0);
assert.equal(graph.path('a','b')[0].doc.year,2022);
assert.equal(graph.path('a','g').length,0);
assert.equal(graph.path('a','f').length,0);
assert.deepEqual(graph.introductions('a').map(x=>x.target),['d','e']);
assert.equal(D.semantic(corpus),null);

const values = works.flatMap(doc => doc.id==='e' || doc.id==='a' ? [10,-10] : [10,10]);
const data = {size:2, vectors:Buffer.from(values).toString('base64')};
const semantic = D.semantic({...corpus,semantic:data});
assert.throws(()=>D.semantic({...corpus,semantic:{size:3,vectors:data.vectors}}));
assert.ok(semantic.similarity(works[0],works[4])>0.999);
assert.equal(semantic.related(works[0],()=>true,1)[0].doc.id,'e');
const idx = A.buildIndex(works);
const topicHits = P.retrieve(A,idx,'vessie neurogène');
const methodHits = P.retrieve(A,idx,'traitement du signal');
assert.equal(methodHits.length,5);
const args={topicHits,methodHits,graph,people,A,anchor:'a',outside:true,works};
assert.deepEqual(P.partners(args).map(x=>x.hit.rid).sort(),['d','e']);
assert.equal(P.partners({...args,includePartial:true,outside:false}).length,5);
assert.equal(P.partners({...args,orcidOnly:true})[0].hit.rid,'e');
assert.equal(P.partners({...args,outside:false}).find(x=>x.hit.rid==='b').common.year,2022);
assert.equal(P.partners({...args,semantic})[0].hit.rid,'e');
const draft = {topic:'vessie neurogène',method:'traitement du signal',context:'air',question:''};
assert.equal(P.partners({...args,draft})[0].hit.rid,'d');
assert.deepEqual(P.ideas(A,idx,'Je souhaite étudier la vessie neurogène grâce au traitement du signal').map(x=>x.text),
                 ['vessie neurogène','traitement du signal']);

const years = [2020,2021,2022,2023,2024,2025];
const records = years.flatMap((year,i)=>Array.from({length:10+i},(_,j)=>[year,j,
  i>=3 && j<4 ? 'air quality air quality' : 'Other']));
const groups = detect(records,years,3,()=>true,r=>r[2],()=>true);
assert.equal(groups.find(x=>x.label==='air quality').match(records.at(-1)),false);
const matrix = series(records,years,groups,()=>true);
const air = matrix.rows.find(x=>x.label==='air quality');
const pooled = comparePeriods(air,matrix.totals,years,3);
assert.equal(pooled.late.count,12);
assert.equal(pooled.delta,100*12/42);
matrix.totals.set(2021,0);
assert.equal(comparePeriods(air,matrix.totals,years,3).delta,null);
assert.equal(comparePeriods(air,matrix.totals,years,1).delta,air.change);
assert.equal(csv([['é"a','=2+2',' @test',-2]]),'\ufeff"é""a";"\'=2+2";"\' @test";"-2"\r\n');
console.log('Tests réseau, historique, classement, expressions et CSV OK');
