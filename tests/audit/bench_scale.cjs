// Audit indépendant (Claude) : mise à l'échelle du moteur côté navigateur (mesuré sous Node, CPU de ce serveur).
// Corpus SYNTHÉTIQUE : vocabulaire de Zipf, résumés de ~170 mots. Usage : node --expose-gc tests/audit/bench_scale.cjs 10000 50000 150000
const A = require('../../site/engine.js');
let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const V = 30000, vocab = Array.from({ length: V }, (_, i) => 'w' + i.toString(36) + 'x');
const zipf = () => vocab[Math.min(V - 1, Math.floor(Math.pow(V, rnd()) - 1))];
const sent = n => Array.from({ length: n }, zipf).join(' ');
for (const N of process.argv.slice(2).map(Number)) {
  global.gc && global.gc(); const m0 = process.memoryUsage().heapUsed;
  const works = Array.from({ length: N }, (_, i) => ({ id: 'w' + i, title: sent(12), abstract: sent(170), kw: [sent(2), sent(2), sent(2)], authors: ['r' + Math.floor(rnd() * N * 0.9), 'r' + Math.floor(rnd() * N * 0.9)], year: 2015 + (i % 11), srcs: ['hal'] }));
  const jsonMB = Buffer.byteLength(JSON.stringify(works)) / 1e6;
  let t = performance.now(); const idx = A.buildIndex(works); const tb = performance.now() - t;
  global.gc && global.gc(); const heap = (process.memoryUsage().heapUsed - m0) / 1e6;
  const qs = [[vocab[2], vocab[5]].join(' '), vocab[50] + ' ' + vocab[120] + ' ' + vocab[800], vocab[1]];
  const ts = qs.map(q => { const a = performance.now(); A.search(idx, q, { limit: 15 }); return Math.round(performance.now() - a); });
  console.log(`N=${String(N).padStart(6)} | JSON brut ${jsonMB.toFixed(0).padStart(4)} Mo | index ${Math.round(tb).toString().padStart(6)} ms | tas JS ${heap.toFixed(0).padStart(5)} Mo | recherche (2 termes fréquents / 3 moyens / 1 très fréquent) ${ts.join(' / ')} ms`);
}
