"""Verify lossless review data and reveal text. This does not verify trivia truth."""
import collections,hashlib,json,re
from build_preview import ROOT,load_bundle

def digest(v):return hashlib.sha256(json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def rounds(d):
 q=d['questions'];return [q[0],q[1],d['countryGames']['oddOneOut'],q[4],q[3]]if d['gameFamily']=='country'else q
m=json.loads((ROOT/'manifest.json').read_text());b=load_bundle();a=b['all'];reveals=json.loads((ROOT/'review/reveals.json').read_text());counts=collections.Counter();total=0
assert len(a)==421==m['total']
for g in m['games']:
 k=g['id'];d=a[k];assert digest(d)==g['payloadSha256'],(k,'payload differs');counts[d['gameFamily']]+=1;qs=rounds(d);assert len(qs)==5;rs=[]
 assert not re.search(r'[\n\r]| · | — |: ',d['theme']),k
 sheet=(ROOT/g['questions']).read_text()
 for i,q in enumerate(qs,1):
  assert q['detail']and q['detail']in sheet,(k,i,'missing extra info');assert sheet.count('### Reveal / extra info')==5,k;total+=1
  rs.append({'round':i,'detail':q['detail'],**{key:q[key]for key in ['comparisonResult','questionNote','boardContext','rankingTitle']if key in q}})
  if i<=2:assert len(q['options'])==len(set(q['options']))==4 and q['answer']in q['options'],(k,i)
  if i==3:assert len(q['rows'])==4 and q['oddOut'],k
  if i==4:assert len(q['rows'])==4 and sorted(q['order'])==[0,1,2,3],k
  if i==5:assert len(q['rows'])==q['boardLimit']and 5<=q['boardLimit']<=15,k
 assert rs==reveals[k]and digest(rs)==g['revealSha256'],(k,'reveal text differs')
assert dict(counts)==m['categories'];assert total==2105
assert 'A huge ensemble and a towering visual effects effort' in a['pop02']['questions'][1]['detail']
print(json.dumps({'games':len(a),'categories':dict(counts),'full_round_reveals_preserved':total,'lossless_payload_hashes':len(a)},indent=2))
