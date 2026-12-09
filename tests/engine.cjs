const assert = require('node:assert/strict');
const A = require('../site/engine.js');
const seed = require('../site/data/corpus.json');
const idx = A.buildIndex(seed.works);
const tests = require('../site/data/queries.json').queries;
for (const q of tests) {
  for (const lang of ['fr', 'en']) {
    const out = A.search(idx, q[lang], {limit: 5});
    if (q.control) assert.ok(out.notFound);
    if (q.id === 'q1') assert.ok(out.results.length);
    assert.ok(out.results.length <= 5);
    for (const r of out.results) {
      assert.ok(r.evidence.length);
      assert.ok(r.evidence.every(e => e.doc.authors.includes(r.rid)));
    }
  }
}
for (const q of ['vessie astronomie', 'patients astronomie', 'constructor']) {
  assert.ok(A.search(idx, q).notFound, q);
}
assert.ok(!A.highlight('<img src=x onerror=alert(1)>', new Set(['img'])).includes('<img'));
const doc = {title: 'spinal', authors: ['x']};
assert.ok(A.search(A.buildIndex([doc]), 'moelle épinière').notFound);
assert.ok(A.search(A.buildIndex([{title: 'sclérose en plaques', authors: ['x']}]), 'multiple sclerosis').results.length);
assert.ok(A.search(idx, Array.from({length: 33}, (_, i) => 'term' + i).join(' ')).tooLong);
const cross = A.buildIndex([{title:'Precision agriculture in Lille',authors:['p']},
  {title:'Non-neurogenic bladder',authors:['x']},{title:'Breast cancer',authors:['y'],srcs:['hal']}]);
assert.ok(A.search(cross,'precision agriculture Brittany').notFound);
assert.ok(A.search(cross,'vessie neurogène').notFound);
assert.ok(A.search(cross,'cancer du sein',{docFilter:()=>false}).notFound);
assert.equal(A.search(cross,'cancer du sein').results[0].rid,'y');
console.log('Tests moteur OK');
