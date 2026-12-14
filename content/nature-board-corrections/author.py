#!/usr/bin/env python3
"""Local NAT-916 authoring only. Never writes existing payloads or calendars."""
import concurrent.futures,datetime,gzip,hashlib,html,json,pathlib,re,subprocess,sys
from html.parser import HTMLParser
B=pathlib.Path(__file__).resolve().parent;R=B.parents[1];S=B/'sources'
def sha(x):return hashlib.sha256(x).hexdigest()
def write(p,d):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def read(p):return json.loads(p.read_text())
URLS={
 'seer-axial':'https://training.seer.cancer.gov/anatomy/skeletal/divisions/axial.html',
 'seer-appendicular':'https://training.seer.cancer.gov/anatomy/skeletal/divisions/appendicular.html',
 'nidcd-flavor':'https://www.nidcd.nih.gov/health/taste-disorders',
 'seer-heart':'https://training.seer.cancer.gov/anatomy/cardiovascular/heart/structure.html',
 'seer-liver':'https://training.seer.cancer.gov/anatomy/digestive/regions/accessory.html',
 'seer-kidney':'https://training.seer.cancer.gov/anatomy/urinary/components/kidney.html',
 'seer-lungs':'https://training.seer.cancer.gov/anatomy/respiratory/passages/bronchi.html',
 'seer-small-intestine':'https://training.seer.cancer.gov/ugi/anatomy/intestine.html',
 'seer-large-intestine':'https://seer.cancer.gov/seertools/glossary/view/5522db5de4b0bc5c16c067ed/',
 'aans-spinal-cord':'https://www.aans.org/patients/conditions-treatments/anatomy-of-the-spine-and-peripheral-nervous-system/',
 'seer-food-pipe':'https://training.seer.cancer.gov/ugi/anatomy/esophagus.html',
 'seer-intestine-width':'https://training.seer.cancer.gov/anatomy/digestive/regions/intestine.html'
}
class Text(HTMLParser):
 def __init__(self):super().__init__();self.output=[];self.skip=0
 def handle_starttag(self,t,a):
  if t in ['script','style']:self.skip+=1
 def handle_endtag(self,t):
  if t in ['script','style']:self.skip=max(0,self.skip-1)
 def handle_data(self,x):
  if not self.skip:self.output.append(x)
def text(raw):
 p=Text();p.feed(raw.decode());return re.sub(r'\s+',' ',' '.join(p.output)).strip()
def freeze(key,url):
 p=S/(key+'.html.gz');meta=S/(key+'.receipt.json');p.parent.mkdir(parents=True,exist_ok=True)
 if p.exists():assert sha(gzip.decompress(p.read_bytes()))==read(meta)['sha256'];return
 raw=subprocess.run(['curl','--fail','--location','--silent','--show-error','--max-time','45','--retry','1',url],capture_output=True,check=True).stdout
 body=text(raw);assert len(body)>500,(key,'empty response');p.write_bytes(gzip.compress(raw,mtime=0));(S/(key+'.txt')).write_text(body+'\n');write(meta,{'url':url,'sha256':sha(raw),'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'rawBytes':len(raw),'acquisition':'New primary/provider educational reference retrieval; exact claims replayed separately.'});print(key,len(raw),flush=True)
def pdf():
 key='nei-cornea';url='https://www.nei.nih.gov/sites/default/files/2021-12/NEI-StrategicPlan-VisionForTheFuture_508_edit.pdf';p=S/(key+'.pdf')
 if not p.exists():
  raw=subprocess.run(['curl','--fail','--location','--silent','--show-error','--max-time','45',url],capture_output=True,check=True).stdout;assert raw.startswith(b'%PDF');p.write_bytes(raw);write(S/(key+'.receipt.json'),{'url':url,'sha256':sha(raw),'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'rawBytes':len(raw),'reference':'NEI Strategic Plan 2020–2025, printed page28; cornea has no blood vessels; educational context only.'})
def fetch():
 pdf()
 with concurrent.futures.ThreadPoolExecutor(max_workers=4)as pool:list(pool.map(lambda z:freeze(*z),URLS.items()))
 freeze('openstax-bones','https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system')
 freeze('fda-allergens','https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies')

def receipt(key):
 meta=read(S/(key+'.receipt.json'));p=S/(key+'.pdf')if key=='nei-cornea'else S/(key+'.html.gz');raw=p.read_bytes()if p.suffix=='.pdf'else gzip.decompress(p.read_bytes());assert sha(raw)==meta['sha256'];return meta
def q(kind,answer,prompt,pairs,keys,detail,**extra):
 refs=[receipt(k)for k in keys];return dict(type=kind,answer=answer,prompt=prompt,rows=[['',n,v]for n,v in pairs],options=[],source=refs[0]['url']+('#page=28'if keys[0]=='nei-cornea'else''),attribution='National Eye Institute · NIH'if keys[0]=='nei-cornea'else'NIDCD · NIH'if keys[0]=='nidcd-flavor'else'NCI SEER · NIH',sourceKeys=keys,sourceVersions={k:r['sha256']for k,r in zip(keys,refs)},additionalSources=[{'url':r['url'],'label':r['url'].split('/')[2]}for r in refs[1:]],evidenceSources=[],year='',detail=detail,questionNote='',**extra)
def build():
 qs=[]
 first=q('choice','Bones','What do the numbers count?',[('One hand + wrist','27'),('Spine','26'),('Ribs','24'),('Skull','22')],['seer-appendicular','seer-axial','openstax-bones'],'These are standard adult bone counts. A hand includes the wrist; the spine counts the fused sacrum and tailbone as one each. The skull count excludes the six tiny middle-ear bones.')
 first.update(options=['Bones','Muscles','Joints','Tendons'],questionNote='Standard adult counts',year='Adult anatomy reference',unit='bones',hideRows=False);qs.append(first)
 second=q('choice','Food aromas','Which part of flavor is most affected by a blocked nose?',[],['nidcd-flavor'],'Your tongue can still sense basic tastes such as sweet and salty. Smell helps you recognize the wider flavor of food. A blocked nose keeps many food aromas from reaching smell receptors.')
 second.update(options=['Food aromas','Sweetness','Saltiness','Sourness'],hideRows=True);qs.append(second)
 correct='Cornea (clear front of eye)';third=q('odd-one-out',correct,'Which normally has no blood vessels?',[(n,'Has blood vessels')for n in ['Heart','Liver','Kidney','Lung']],['nei-cornea','seer-heart','seer-liver','seer-kidney','seer-lungs'],'The cornea is the clear front of your eye. It normally has no blood vessels, which helps it stay transparent.')
 third.update(oddRule=True,comparisonPrompt=third['prompt'],oddOut={'flag':'','country':correct,'value':'No blood vessels'});qs.append(third)
 fourth=q('ranking','Body-part length','Rank from longest to shortest',[('Small intestine','600 cm'),('Large intestine','150 cm'),('Spinal cord','45 cm'),('Food pipe','25 cm')],['seer-small-intestine','seer-large-intestine','aans-spinal-cord','seer-food-pipe','seer-intestine-width'],'These are approximate adult reference lengths, not exact lengths for every person. The small intestine is longer than the large intestine: “small” refers to its width. The food pipe is also called the esophagus.')
 fourth.update(rankingTitle='Body-part length',rankingDirection='descending',questionNote='Approximate adult lengths · cm',year='Adult reference figures',unit='cm',order=[0,1,2,3]);qs.append(fourth)
 original=read(B/'board-template.json');board=original['questions'][4];assert board['sourceVersions']['fda-allergens']==receipt('fda-allergens')['sha256'];qs.append(board)
 names=original['guessNames']+['Bread','Pasta','Noodles','Chocolate','Honey','Olive','Ginger','Cinnamon','Cumin','Oregano','Basil','Mint','Parsley','Beefsteak','Oyster','Clam','Mussel','Scallop','Octopus','Squid','Gluten','Lactose']
 aliases=dict(original['aliases']);extra={'cows milk':'milk','cowsmilk':'milk','dairy milk':'milk','chicken egg':'eggs','chicken eggs':'eggs','hens egg':'eggs','hens eggs':'eggs','groundnut':'peanuts','peanut nuts':'peanuts','almond':'tree nuts','walnut':'tree nuts','cashew':'tree nuts','pecan':'tree nuts','pistachio':'tree nuts','hazelnut':'tree nuts','filbert':'tree nuts','filberts':'tree nuts','crustacean':'crustacean shellfish','prawn':'crustacean shellfish','shrimps':'crustacean shellfish','crabs':'crustacean shellfish','lobsters':'crustacean shellfish','salmons':'fish','trout':'fish','sardine':'fish','sardines':'fish','anchovy':'fish','anchovies':'fish','flounder':'fish','halibut':'fish','haddock':'fish','tilapia':'fish','soy bean':'soybeans','soy beans':'soybeans','soya bean':'soybeans','soya beans':'soybeans'};aliases.update(extra)
 data=dict(id='NAT-916',revision=1,gameFamily='nature-science',theme='The Human Body',area='Nature & Science',entity='food',entities='foods',questions=qs,guessNames=list(dict.fromkeys(names)),aliases=aliases,editorialNotes='Four new body questions, followed by the complete FDA nine-allergen statutory list. Approximate length references use the same units and gaps large enough to survive normal variation. No food-board answers appear in the first four rounds. No menu of correct answers; suggestions disabled.',reviewStatus='source/structure and alias review pending; local only')
 write(B/'nat-916.json',data)
 # Pin all local sources, with exact raw response bytes and separate derived text.
 manifest={}
 for p in S.glob('*.receipt.json'):
  key=p.name.removesuffix('.receipt.json');r=receipt(key);manifest[key]={**r,'file':str((S/(key+'.pdf')if key=='nei-cornea'else S/(key+'.html.gz')).relative_to(R))}
 manifest['nei-cornea'].update(extractedTextSha256=sha((S/'nei-cornea.txt').read_bytes()),renderedPageSha256=sha((S/'nei-cornea-page.png').read_bytes()),extraction='macOS PDFKit; rendered printed page28 and visually verified the paragraph about central corneal blood vessels.');write(B/'source-manifest.json',manifest);print('Built NAT-916; source/alias/browser checks still required.')
if __name__=='__main__':
 build()if '--build'in sys.argv else fetch()
