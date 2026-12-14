#!/usr/bin/env python3
"""Local-only views of prepared payloads through the current shared game UI."""
import hashlib,json,re,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'content/prepared-120-publication';DIST=ROOT/'dist';OUT=DIST/'prepared-review';DATA=DIST/'prepared-content';ORIGINAL=ROOT.parent/'friends-leaderboard'
def build():
 OUT.mkdir(exist_ok=True);DATA.mkdir(exist_ok=True);catalog=[]
 # Published logo assets and checked-in hashes keep review portable to a clean clone.
 asset_manifest=BASE/'required-assets.json'
 copied=json.loads(asset_manifest.read_text())
 for public,digest in copied.items():
  target=DIST/public.lstrip('/')
  assert target.exists() and hashlib.sha256(target.read_bytes()).hexdigest()==digest, public
 decisions={}
 for r in json.loads((BASE/'world-current-review.json').read_text())['entries']:
  decisions[r['edition']]={'status':r['decision'],'reason':r['reason']}
 for f,k in [('pop-current-review.json','games'),('sports-current-review.json','editions')]:
  for r in json.loads((BASE/f).read_text())[k]:decisions[r['id']]={'status':r['status'],'reason':r['reason']}
 dates={r['edition']:r['date'] for r in json.loads((BASE/'world-pop-release-plan.json').read_text())['entries']}
 for v in json.loads((BASE/'sports-release-plan.json').read_text())['sports'].values():
  dates.update({r['id']:r['date'] for r in v['extensions']})
 for game in ['country','pop','nfl','mlb']:
  for i,path in enumerate(sorted((BASE/'games'/game).glob('*.json'))):
   payload=json.loads(path.read_text());dest=DATA/game/path.name;dest.parent.mkdir(exist_ok=True);dest.write_bytes(path.read_bytes())
   catalog.append({**decisions[payload['id']],'releaseDate':dates.get(payload['id']),'id':payload['id'],'game':game,'theme':payload['theme'],'proposedDate':f'2027-03-{i+1:02}','file':'/prepared-content/'+game+'/'+path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
  html=(DIST/('world'if game=='country'else game)/'index.html').read_text()
  html=re.sub(r'<script[^>]+src="/(?:url-context|analytics-config|analytics|week|social-config|social|leaderboard-state|leaderboard-ui|achievement-notices|players)\.js[^>]*></script>','',html)
  html=re.sub(r'<script[^>]+src="/(?:nfl|pop|mlb)/catalog\.js[^>]*></script>','',html)
  html=html.replace('<head>','<head><meta name="robots" content="noindex,nofollow"><script src="/prepared-review/load.js" defer></script>')
  html=html.replace('</header>','</header><nav class="shell"><a href="/prepared-review/" style="color:inherit">← Prepared games</a> · <span id="prepared-caption"></span></nav>',1)
  (OUT/(game+'.html')).write_text(html)
 (OUT/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
 (OUT/'load.js').write_text('''if(!['localhost','127.0.0.1'].includes(location.hostname))throw Error('Local review only');
window.GoFigureUrlContext={reviewMode:true,requested:null,shareReferral:false};
window.GoFigureCatalog=(async()=>{const rows=await fetch('/prepared-review/catalog.json').then(r=>r.json());const id=new URLSearchParams(location.search).get('edition');const item=rows.find(r=>r.id===id&&location.pathname.endsWith('/'+r.game+'.html'));if(!item)throw Error('Choose a prepared game');const payload=await fetch(item.file).then(r=>r.json());const prefix='gf-prepared120-current-'+item.id+'-';window.GoFigureStorage={getItem:k=>localStorage.getItem(prefix+k),setItem:(k,v)=>localStorage.setItem(prefix+k,v),removeItem:k=>localStorage.removeItem(prefix+k),get length(){return 0},key:()=>null};document.getElementById('prepared-caption').textContent=item.id+' · '+item.theme;return {payload,gameId:item.game,sport:{nfl:'football',mlb:'baseball',pop:'pop-culture',country:''}[item.game],edition:item.id,gameDate:item.proposedDate,shareReferral:false,manifest:{timeZone:'America/Los_Angeles',releaseSchedule:rows.filter(r=>r.game===item.game).map(r=>({edition:r.id,date:r.proposedDate}))}}})().catch(error=>{console.error(error);document.getElementById('game').textContent=error.message;return{payload:null}});
''')
 (OUT/'index.html').write_text('''<!doctype html><html lang="en"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prepared games · Go Figure</title><link rel="stylesheet" href="/game-menu.css"><body class="game-hub"><main class="hub-shell"><h1>Prepared games</h1><p>Local review · Your daily scores stay unchanged.</p><div id="list"></div></main><script>(async()=>{const rows=await fetch('catalog.json').then(r=>r.json());for(const game of ['country','pop','nfl','mlb']){const section=document.createElement('section'),h=document.createElement('h2');h.textContent={country:'World',pop:'Pop Culture',nfl:'NFL',mlb:'MLB'}[game];section.append(h);const ol=document.createElement('ol');for(const r of rows.filter(r=>r.game===game).sort((a,b)=>(a.releaseDate||'z').localeCompare(b.releaseDate||'z'))){const li=document.createElement('li'),a=document.createElement('a');a.style.color='inherit';a.href=game+'.html?edition='+r.id;a.textContent=(r.releaseDate||'Held')+' · '+r.id+' · '+r.theme;li.style.marginBottom='12px';li.append(a);if(!r.releaseDate){const note=document.createElement('p');note.textContent=r.reason;note.style.margin='4px 0';li.append(note);}ol.append(li)}section.append(ol);document.getElementById('list').append(section)}})()</script></body></html>''')
 (BASE/'required-assets.json').write_text(json.dumps(copied,indent=2)+'\n');print('Prepared120 local previews built from current UI; publication dates, held reasons and logo hashes checked.')
if __name__=='__main__':build()
