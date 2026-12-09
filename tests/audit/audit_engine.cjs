// Audit indépendant (Claude) : moteur de recherche. Corpus SYNTHÉTIQUES ; aucune donnée réelle.
// Usage : node tests/audit/audit_engine.cjs
const A = require('../../site/engine.js');
const doc = (id, title, abstract, authors, kw = [], year = 2025) => ({ id, title, abstract, authors, kw, year, srcs: ['pubmed'] });
const run = (docs, q, o) => A.search(A.buildIndex(docs.map(d => ({ ...d }))), q, o);
const names = r => r.results.map(x => `${x.rid}:${x.rel}%`).join(', ') || '(non trouvé)';

console.log('== E1 acronymes et synonymes (IA / AI / IRM / MRI / AVC)');
const imaging = [doc('d1', 'Deep learning for brain MRI segmentation', 'We use artificial intelligence on medical imaging data.', ['ana'], ['artificial intelligence', 'medical imaging'])];
for (const q of ['IA imagerie médicale', 'AI medical imaging', 'intelligence artificielle imagerie médicale', 'IRM cérébrale apprentissage profond'])
  console.log('  ', JSON.stringify(q).padEnd(46), '->', names(run(imaging, q)));

console.log('== E2 négation et exclusion');
const neg = [doc('n1', 'Neurogenic bladder in multiple sclerosis', 'Study of voiding dysfunction.', ['ms']),
             doc('n2', 'Neurogenic bladder without multiple sclerosis: spinal cord injury', 'Non-MS cohort.', ['sci'])];
for (const q of ['vessie neurogène sans sclérose en plaques', 'neurogenic bladder not multiple sclerosis'])
  console.log('  ', JSON.stringify(q).padEnd(52), '->', names(run(neg, q)), '(la négation est ignorée : « ms » remonte)');

console.log('== E3 biais de volume : 3 mentions faibles vs 1 travail central');
const bias = [doc('b1', 'Sacral neuromodulation for overactive bladder: a randomized trial', 'Sacral neuromodulation in overactive bladder.', ['depth']),
  ...[1, 2, 3].map(i => doc('c' + i, 'Consortium report ' + i, 'A large multicentre consortium of 60 centres. ' + 'Lorem ipsum '.repeat(40) + ' sacral neuromodulation was mentioned once among many topics, bladder overactive.', ['volume']))];
console.log('  ', names(run(bias, 'sacral neuromodulation overactive bladder')), '| depth = 1 travail dédié ; volume = 3 mentions diluées');

console.log('== E4 score relatif : un seul résultat faible affiché « 100 % »');
const weak = [doc('w1', 'Hydrogen storage in porous materials', 'Brief mention of kidney imaging methods.', ['phys'])];
console.log('  ', names(run(weak, 'hydrogen kidney')), '(rel = rapport au meilleur résultat, pas une mesure de pertinence)');

console.log('== E5 radicalisation : paires qui devraient (ou non) coïncider');
for (const [a, b] of [['stimulation', 'stimulating'], ['analysis', 'analyses'], ['diabetes', 'diabetic'], ['rate', 'rats'], ['cell', 'cells'], ['imaging', 'images'], ['neurogenic', 'neurogenesis'], ['surgery', 'surgical'], ['therapy', 'therapeutic']])
  console.log('  ', a.padEnd(12), A.stem(a).padEnd(10), b.padEnd(14), A.stem(b).padEnd(10), A.stem(a) === A.stem(b) ? 'identiques' : 'différents');

console.log('== E6 requête = patronyme (liste « par nom » prioritaire dans atlas.js)');
console.log('   voir tests/audit/audit_ui.py (scénario U3)');

console.log('== E7 plafonds de requête : ≤3 concepts => TOUS dans UN SEUL travail');
const split = [doc('s1', 'Deep learning on retinal images', 'AI method.', ['ia_person'], ['deep learning']), doc('s2', 'Hospital pathway for diabetes', 'Care pathway.', ['ia_person'], ['diabetes'])];
console.log('  ', names(run(split, 'deep learning diabetes')), '(une personne couvrant deux sujets dans deux travaux distincts est invisible : voulu pour la précision, à documenter)');

console.log('== E8 requêtes hors corpus et pièges lexicaux');
const med = [doc('m1', 'Kidney stone surgery outcomes', 'Retrospective.', ['u']), doc('m2', 'Precision oncology in breast cancer', 'Trial.', ['o'])];
for (const q of ['pierre qui roule', 'cancer', 'precision', 'the', 'who works on'])
  console.log('  ', JSON.stringify(q).padEnd(22), '->', names(run(med, q)));
