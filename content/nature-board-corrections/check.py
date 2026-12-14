#!/usr/bin/env python3
"""Replay every displayed fact against pinned source bytes, not just their hashes."""
import gzip,hashlib,json,pathlib,re
from html.parser import HTMLParser
class Text(HTMLParser):
 def __init__(self):super().__init__();self.output=[];self.skip=0
 def handle_starttag(self,t,a):
  if t in ["script","style"]:self.skip+=1
 def handle_endtag(self,t):
  if t in ["script","style"]:self.skip=max(0,self.skip-1)
 def handle_data(self,x):
  if not self.skip:self.output.append(x)
B=pathlib.Path(__file__).resolve().parent;R=B.parents[1];g=json.loads((B/'nat-916.json').read_text());manifest=json.loads((B/'source-manifest.json').read_text());checks=[]
def claim(key,pattern,label):
 meta=manifest[key];p=B/'sources'/(key+'.pdf')if key=='nei-cornea'else B/'sources'/(key+'.html.gz');raw=p.read_bytes()if p.suffix=='.pdf'else gzip.decompress(p.read_bytes());assert hashlib.sha256(raw).hexdigest()==meta['sha256'];body=(B/'sources'/(key+'.txt')).read_text()
 if key=='nei-cornea':
  assert hashlib.sha256((B/'sources/nei-cornea.txt').read_bytes()).hexdigest()==meta['extractedTextSha256'];assert hashlib.sha256((B/'sources/nei-cornea-page.png').read_bytes()).hexdigest()==meta['renderedPageSha256']
 else:
  parser=Text();parser.feed(raw.decode());body=re.sub(r'\s+',' ',' '.join(parser.output)).strip()
 assert re.search(pattern,body,re.I|re.S),(key,label);checks.append({'source':key,'claim':label,'pattern':pattern,'rawSha256':manifest[key]['sha256']})
claim('seer-appendicular',r'Carpals\s*\(16\).*?Metacarpals\s*\(10\).*?Phalanges\s*\(28\)','Both hands:16 carpals+10 metacarpals+28 phalanges; one hand including wrist=(16+10+28)/2=27.')
assert (16+10+28)/2==27
claim('seer-axial',r'Cervical vertebrae\s*\(7\).*?Thoracic vertebrae\s*\(12\).*?Lumbar vertebrae\s*\(5\).*?Sacrum\s*\(1\).*?Coccyx\s*\(1\)','Adult spine:7+12+5+1+1=26, counting fused sacrum/coccyx as one each.')
assert 7+12+5+1+1==26
claim('seer-axial',r'Ribs\s*\(24\)','24 ribs, not 24 bones in the whole rib cage.')
claim('openstax-bones',r'skull is formed by 22 bones','Skull22, excluding separately counted ear ossicles.')
claim('nidcd-flavor',r'at least five basic taste qualities: sweet, sour, bitter, salty, and umami','Basic taste qualities are sensed by taste cells.')
claim('nidcd-flavor',r'If this channel is blocked.*?odors can.t reach sensory cells in the nose','Blocked passage prevents food aromas reaching smell receptors; loss is not necessarily loss of basic taste.')
claim('nei-cornea',r'central cornea\s+has no blood vessels','Normally avascular central cornea; inspected printed page28 in PDF rendering.')
claim('nei-cornea',r'cornea is the transparent layer at\s+the front of the eye','Plain-language cornea definition.')
claim('seer-heart',r'coronary\s+arteries.*?supply blood to the walls','Heart has coronary blood vessels.')
claim('seer-liver',r'oxygenated blood is brought to the liver by the common hepatic artery','Liver has blood vessels.')
claim('seer-kidney',r'renal artery\s+enters the kidney','Kidney has blood vessels.')
claim('seer-lungs',r'blood in the capillaries occurs across the walls of the alveolar ducts and alveoli','Lungs have blood capillaries.')
claim('seer-small-intestine',r'complete small intestine is approximately 600 cm','Small intestine600cm is an approximate source reference, not a universal exact length.')
claim('seer-large-intestine',r'large intestine.*?approximately five feet\s*\(150 cm','Large intestine150cm approximate reference.')
claim('aans-spinal-cord',r'spinal cord is about 18 inches\s*\(45 centimeters\)','Spinal cord45cm approximate reference.')
claim('seer-food-pipe',r'esophagus is a muscular tube about ten inches\s*\(25 cm','Food pipe25cm approximate reference.')
claim('seer-intestine-width',r'large intestine is larger in diameter than the small intestine','Small/large intestinal names describe diameter, not length.')
for q in g['questions']:
 for key,digest in q['sourceVersions'].items():assert manifest[key]['sha256']==digest,(key,'payload/source mismatch')
# Verify the FDA's complete list and start date from the actual pinned response.
claim('fda-allergens',r'The major food allergens are milk, eggs, fish, Crustacean shellfish, tree nuts, peanuts, wheat, soybeans, and sesame','Complete statutory nine-food list, not merely nine words found elsewhere in the page.')
for name,pattern in [('Milk',r'\bmilk\b'),('Eggs',r'\beggs\b'),('Fish',r'\bfish\b'),('Crustacean shellfish',r'Crustacean shellfish'),('Tree nuts',r'tree nuts'),('Peanuts',r'peanuts'),('Wheat',r'\bwheat\b'),('Soybeans',r'soybeans'),('Sesame',r'sesame')]:claim('fda-allergens',pattern,'FDA major-allergen group: '+name)
claim('fda-allergens',r'(January 1, 2023|January 1.*,? 2023|Jan\. 1, 2023)','Sesame labeling requirement effective2023.')
assert [q['type']for q in g['questions']]==['choice','choice','odd-one-out','ranking','country-board'];assert all(isinstance(q['options'],list)for q in g['questions'])
for q in g['questions'][:2]:assert len(q['options'])==len(set(q['options']))==4 and q['answer']in q['options']
assert g['questions'][0]['rows']==[['','One hand + wrist','27'],['','Spine','26'],['','Ribs','24'],['','Skull','22']]
assert g['questions'][2]['oddRule']and g['questions'][2]['oddOut']['country']=='Cornea (clear front of eye)'
rank=g['questions'][3];assert [int(r[2].split()[0])for r in rank['rows']]==[600,150,45,25]and rank['order']==[0,1,2,3]
board=g['questions'][4];assert board['unrankedBoard']and board['boardLimit']==9 and len(board['rows'])==9 and board['suggestions']is False
expected=['Milk','Eggs','Fish','Crustacean shellfish','Tree nuts','Peanuts','Wheat','Soybeans','Sesame'];assert [r[1]for r in board['rows']]==expected
assert not any(any(n.lower()in str(q['rows']).lower()for n in expected)for q in g['questions'][:4]),'Earlier round gave away board answers'
# Compare all first-four questions against current and held Nature payloads.
prior=json.loads((B/'prior-question-signatures.json').read_text())['editions']
def sig(q):return q['type'],q['answer'],tuple(sorted(tuple(r[:3])for r in q['rows'])),q.get('prompt')
for q in g['questions'][:4]:assert all(sig(q)!=sig(oldq)for old in prior for oldq in old['questions']),'Reused an old question'
report={'edition':g['id'],'payloadSha256':hashlib.sha256((B/'nat-916.json').read_bytes()).hexdigest(),'status':'source/structure checked; browser and alias results separate','sourceClaimsReplayed':len(checks),'sources':len(manifest),'sourceChecks':checks,'priorPayloadVersionsCompared':len(prior),'priorDistinctEditionsCompared':len({x['id']for x in prior}),'sameEarlierQuestions':0,'limits':['Reference anatomy counts can vary between individuals; standard adult counts and fusion conventions are explicit.','Lengths are approximate provider reference figures; no claim every adult has these lengths.','FDA board is the statutory major-allergen set, not every food that can cause an allergy.','This is educational game content; no clinical advice.','No empirical audience enjoyment claims; current UI checked separately.']};(B/'source-review.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:v for k,v in report.items()if k not in ['sourceChecks','limits']}))
