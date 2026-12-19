/* Sensibilité au sujet, à méthode constante. Ne mesure pas la pertinence. */
const A = require('../site/engine');
const P = require('../site/project');
const D = require('../site/discovery');
const corpus = JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8'));
const graph = D.graph(corpus), semantic = D.semantic(corpus);
const idx = A.buildIndex(corpus.works);
const people = new Map(corpus.researchers.map(r => [r.id, r]));
const topics = ['vessie neurogène', 'diabète', 'hydrogène', 'sommeil', 'épilepsie',
                'cancer du sein', 'pollution', 'douleur', 'imagerie', 'climat'];
for (const method of ['traitement du signal', 'apprentissage profond']) {
  const methodHits = P.retrieve(A, idx, method);
  let ref;
  console.log(method);
  for (const topic of topics) {
    const topicHits = P.retrieve(A, idx, topic).filter(h=>!graph.partial.has(h.rid));
    if (!topicHits.length) {console.log(topic, 'aucune fiche'); continue;}
    const leads = P.partners({A,people,works:corpus.works,graph,semantic,topicHits,methodHits,
      anchor:topicHits[0].rid, outside:true, draft:{topic,method,question:'',context:''}});
    const ids = leads.slice(0,5).map(l=>l.hit.rid);
    if (!ref) ref = ids;
    console.log(topic, leads.length, 'dont',ids.filter(id=>ref.includes(id)).length+'/'+ids.length,'en commun avec la première sélection');
    if (process.argv.includes('--titles') && (topic==='vessie neurogène' || topic==='pollution')) {
      for (const lead of leads.slice(0,5)) console.log('  ', lead.hit.evidence[0].doc.title);
    }
  }
}
