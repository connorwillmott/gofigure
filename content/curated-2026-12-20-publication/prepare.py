"""Build a bounded, real evidence registry and exact future publication plan.

Authoring inputs are read-only. Missing holiday pins leave this package pending.
Large provider originals are referenced by their actual bytes/hash, not silently
relabelled as archived inside this smaller publication package.
"""
import copy
import gzip
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE.parents[1]
FINAL = ROOT / 'drafts/curated-games-2026-12-20'
sys.path.insert(0, str(ROOT / 'scripts'))
sys.path.insert(0, str(BASE))
import curated_publication as pub
from data_library import Library


def read(p):
    p=Path(p)
    body=p.read_bytes()
    return json.loads(gzip.decompress(body) if p.suffix=='.gz' else body)


def write(p, value):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(pub.encoded(value))


def pin(p):
    return pub.sha(Path(p).read_bytes())


def relative(p):
    return str(Path(p).relative_to(ROOT))


def rounds(g):
    return [g['questions'][0],g['questions'][1],g['countryGames']['oddOneOut'],g['questions'][4],g['questions'][3]] if g.get('countryGames',{}).get('oddOneOut') else g['questions']


def urls(value):
    found=[]
    if isinstance(value,str) and value.startswith(('https://','http://')): found.append(value)
    elif isinstance(value,dict):
        for x in value.values():found.extend(urls(x))
    elif isinstance(value,list):
        for x in value:found.extend(urls(x))
    return list(dict.fromkeys(found))


def local_references(value):
    if isinstance(value,str):
        if not value.startswith(('https://','http://')) and '/' in value and re.search(r'\.(json|gz|raw|txt|csv|zip|pdf)$',value):yield value
    elif isinstance(value,dict):
        for x in value.values():yield from local_references(x)
    elif isinstance(value,list):
        for x in value:yield from local_references(x)


def main():
    selection=read(BASE/'selection.json')
    # Preserve the actual December20 six-calendar baseline on first preparation.
    initial=BASE/'baseline.json'
    if not initial.exists():
        plan=read(FINAL/'review/publishing-integration-plan.json')
        calendars={pub.calendar_path(g):pub.read_file(pub.calendar_path(g)) for g in pub.GAMES}
        assert sum(len([r for r in c[pub.row_key(g)] if r['date']<='2026-12-20']) for g,c in zip(pub.GAMES,calendars.values()))==91
        for g in pub.GAMES:
            item=plan['currentRunway']['categories'][g]
            assert pin(ROOT/pub.calendar_path(g))==item['rawSha256'],'Baseline differs from measured authorizing review'
        write(initial,{'calendars':calendars,'protectedPublicFiles':plan['existingPublicPayloadAndPickerPins']})
    baseline=read(initial)
    subprocess.run(['node',str(BASE/'materialize.cjs')],cwd=ROOT,check=True)
    inputs=read(BASE/'inputs.json')['records']
    # Discard only this builder's obsolete uncompressed copies. Their identical
    # immutable runtime snapshots now live in gzip, not in the author originals.
    for obsolete in (BASE/'prepared').rglob('*.json'):obsolete.unlink()
    integrity=read(FINAL/'review/combined-integrity.json')
    source_limits={(x['game'],x['round']):x['sourceConfidence'] for x in integrity['sourceArchiveLimits']['rounds']}
    lineage={}
    for x in read(FINAL/'review/sports-lineage.json'):lineage[(x['finalId'],x['round'])]=x
    for g in read(FINAL/'review/world-nature-final-current-lineages.json')['games']:
        for x in g['lineage']:lineage[(g['id'],x['round'])]=x
    for name,key in [('pop-history-current-bundle.json','games'),('pop-history-four-rescues-freeze.json','records'),('history-rescues-receipts.json','records')]:
        doc=read(FINAL/'review'/name)
        for g in doc[key]:
            for x in g['roundLineage']:lineage[(g['id'],x['round'])]=x
    for file in selection.get('holidayLineages',[]):
        if not (ROOT/file).exists():continue
        doc=read(ROOT/file)
        groups=doc.get('games',doc.get('records',[])) if isinstance(doc,dict) else doc
        for g in groups:
            ident=g.get('id',g.get('finalId'))
            for x in g.get('roundLineage',g.get('lineage',[])):lineage[(ident,x['round'])]=x
    artifact_map={}
    def artifact(declared):
        candidates=[Path(declared),ROOT/declared,FINAL/declared]
        source=next((x.resolve() for x in candidates if x.is_file()),None)
        if not source:return {'declared':declared,'available':False,'note':'Not archived here; retain source-confidence/fetch-failure limitations, not a fabricated checksum.'}
        if str(source) in artifact_map:return artifact_map[str(source)]
        data=source.read_bytes();h=pub.sha(data)
        record={'original':str(source),'sha256':h,'bytes':len(data),'availableInAuthoringCheckout':True}
        # Small exact proof/extract/provider records are portable. Large provider
        # originals stay explicitly external; this package never claims full raw
        # archive coverage merely because an error page or summary exists.
        if len(data)<=262144 or (source.suffix=='.json' and len(data)<=2000000):
            target=BASE/'artifacts'/(h+source.suffix)
            if not target.exists():target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
            record['included']=relative(target)
        else:record['availability']='Original bytes hashed in authoring checkout; not copied into bounded publication evidence. Use exact referenced original for a full raw replay.'
        artifact_map[str(source)]=record
        return record
    review_names=['sports-independent.json','sports-required-repairs-verification.json','world-nature-independent.json','world-nature-final-player-screen.json','world-nature-independent-repairs.json','pop-history-independent.json','history-rescues-independent-repairs.json','combined-integrity.json']
    reviews=[artifact(relative(FINAL/'review'/f)) for f in review_names]
    for h in selection['holidays']:
        for field in ['authorFinalists','independentReview']:
            if h.get('finalPins',{}).get(field):reviews.append(artifact(h['finalPins'][field]))
    lib=Library(BASE/'library')
    recency={x['key']:x for x in read(FINAL/'review/recency-2026-12-20.json')['records']}
    admissions=[];missing=[]
    for item in inputs:
        original=read(ROOT/item['preparedFile']);public=copy.deepcopy(original)
        transforms=[]
        for key in ['reviewStatus','playerCatalog']:
            if key in public:public.pop(key);transforms.append('Remove '+key+'; exact inline hydrated names/aliases remain')
        links=[]
        for i,(oq,q) in enumerate(zip(rounds(original),rounds(public)),1):
            lin=lineage.get((item['id'],i))
            if lin is None:missing.append({'id':item['id'],'round':i,'reason':'No supplied final holiday lineage pin yet'});lin={'status':'PENDING actual holiday final source lineage'}
            refs=[artifact(x) for x in dict.fromkeys(local_references(lin))]
            source_urls=list(dict.fromkeys(urls(oq)+urls(lin)))
            claims={k:copy.deepcopy(oq[k]) for k in ['answer','rows','oddOut','detail','tidbit','comparisonResult','boardContext','questionNote','year'] if k in oq}
            dataset_id='curated-2026-12-20/'+item['id']+'/q'+str(i)
            dataset={'id':dataset_id,'title':item['theme']+' · round '+str(i),'game':item['game'] if item['game'] in ['country','nfl','mlb','pop'] else 'shared','period':str(oq.get('year',oq.get('periodLabel',''))),'scope':oq.get('boardContext') or oq.get('detail') or item['theme'],'unit':'Display claims as printed; no inferred raw precision','sources':source_urls,'records':[{'questionClaims':claims,'precision':'Rows are display strings. Any source-native values remain explicitly attributed inside lineage; no unrounded values are invented.'}],'provenance':{'category':item['game'],'candidateFile':item['candidateFile'],'candidateRawSha256':item['candidateRawSha256'],'preparedHash':item['preparedHash'],'lineage':lin,'sourceArtifacts':refs,'reviewArtifacts':reviews,'sourceConfidence':source_limits.get((item['id'],i),lin.get('sourceConfidence',{})),'registration':'New bounded local evidence registration. Not an assertion that the separate full shared library already contains this dataset, nor independent sourcing by this importer.'}}
            if not source_urls:missing.append({'id':item['id'],'round':i,'reason':'Missing actual source URL'});continue
            version=lib.add(dataset)
            q['sourceKeys']=[dataset_id];q['sourceVersions']={dataset_id:version}
            usage='curated-publication:'+item['id']+':q'+str(i)
            approval=selection.get('rootAdmission')
            completed_review=None
            if isinstance(approval,dict) and approval.get('status')=='approved-local-publication':
                completed_review={'basis':approval['basis'],'reviewedAt':approval['reviewedAt'],'scope':'Root source/editorial admission; actual public browser execution is separate.'}
            lib.question(usage,{'question':q},{dataset_id:version},context={'game':item['game'],'edition':item['id'],'round':i,'theme':item['theme'],'answer':q.get('answer')},review=completed_review)
            links.append({'round':i,'datasetId':dataset_id,'version':version,'usageKey':usage,'publicRoundSha256':pub.digest(q),'claims':claims})
        transforms.append('Attach actual newly written bounded-library dataset IDs and returned immutable versions; retain draftSourceTags as authoring tags')
        target=BASE/'published'/item['group']/(item['id'].lower()+'.json');write(target,public)
        public_file=('dist/content' if item['game']=='country' else 'dist/'+item['game'])+'/curated-2026-12-20/'+target.name
        board=rounds(public)[4];a={**item,'payload':{'source':relative(target),'public':public_file,'sha256':pin(target)},'publicCanonicalSha256':pub.digest(public),'rounds':links,'transforms':transforms,'boardReview':{'size':len(board['rows']),'basis':'Exact independently reviewed frozen closed set; natural5–13 exceptions preserved, not padded or truncated.'},'reviews':reviews}
        if item['key'] in recency:
            rr=recency[item['key']];assert rr['recommendation']=='keep_exception'
            a['recognitionException']={'reason':rr['reason'],'familiarAnswers':rr['boardAnswers'],'review':artifact(relative(FINAL/'review/recency-2026-12-20.json'))}
        admissions.append(a)
    write(BASE/'artifacts.json',{'status':'Exact bounded source/proof inventory; absence/external bytes remain explicit','artifacts':list(artifact_map.values()),'missingRawCaptureLimits':integrity['sourceArchiveLimits']['selectedMissingRawCaptures'],'archiveWarning':integrity['sourceArchiveLimits']['warning']})
    p={'schemaVersion':1,'authorizedOn':'2026-12-20','protectedThrough':'2026-12-20','effectiveFrom':'2026-12-21','timeZone':'America/Los_Angeles','baselineCommit':'457e8510d6b54bb7b3a16e40c1b1c439e2aa5f38','ready':False,'pending':missing,'admissions':admissions,'protectedPublicFiles':baseline['protectedPublicFiles'],'holidaySlots':selection['holidays'],'calendars':{},'loaderOutputs':selection.get('loaderOutputs',[]),'selection':selection}
    by_id={a['id']:a for a in admissions}
    for game in pub.GAMES:
        path=pub.calendar_path(game);before=baseline['calendars'][path];after=copy.deepcopy(before);key=pub.row_key(game)
        oldfuture=[copy.deepcopy(r) for r in before[key] if r['date']>='2026-12-21'];oldbyid={pub.identity(r):r for r in oldfuture};anchors=selection['anchors'].get(game,{})
        new=[a for a in admissions if a['game']==game];oldmax=max((r.get('day',0) for r in before[key]),default=0)
        for i,a in enumerate(new,1):
            a['release']={'date':'PENDING','id':a['id'],'day':oldmax+i,'file':'curated-2026-12-20/'+Path(a['payload']['public']).name} if game in ('nfl','mlb') else {'date':'PENDING','edition':a['id'],'theme':a['theme'],'file':'curated-2026-12-20/'+Path(a['payload']['public']).name,'number':0}
            if game=='country':a['release']={'date':'PENDING','edition':a['id']};a['manifestEntry']={'id':a['id'],'index':max(e['index']for e in before['themeEditions'])+i,'file':'curated-2026-12-20/'+Path(a['payload']['public']).name,'theme':a['theme']}
            if a['id']in selection.get('releaseLabels',{}):a['release']['themeLabel']=selection['releaseLabels'][a['id']]
        # Keep established old dates except explicit insertion slots. Displaced
        # editions remain in an explicit tail ledger, never silently deleted.
        slots={r['date']:r for r in oldfuture};deferred=[]
        for day,ident in anchors.items():
            if ident not in by_id:missing.append({'game':game,'date':day,'id':ident,'reason':'Reserved holiday payload/pins pending'});continue
            if day in slots:deferred.append(slots[day])
            slots[day]=copy.deepcopy(by_id[ident]['release'])
        pending_new=[a for a in new if a['id'] not in anchors.values()]
        preferred=selection.get('orders',{}).get(game,[])
        pending_new.sort(key=lambda a:(preferred.index(a['id']) if a['id']in preferred else len(preferred),a['id']))
        # Fill every initial History/Nature gap, then alternate displaced old
        # editions and the remaining new assets on the extended runway.
        tail=[]
        while deferred or pending_new:
            if deferred:tail.append(deferred.pop(0))
            if pending_new:tail.append(copy.deepcopy(pending_new.pop(0)['release']))
        end=max([r['date'] for r in oldfuture]+list(anchors) if oldfuture or anchors else ['2026-12-20'])
        day=date(2026,12,21)
        while str(day)<=end:
            if str(day)not in slots and tail:slots[str(day)]=tail.pop(0)
            day+=timedelta(days=1)
        for row in tail:slots[str(day)]=row;day+=timedelta(days=1)
        ordered=[copy.deepcopy(r) for r in before[key] if r['date']<='2026-12-20']
        for day,row in sorted(slots.items()):
            row['date']=day
            if 'number'in row:row['number']=len(ordered)+1
            if 'queuePosition'in row:row['queuePosition']=len(ordered)+1
            ordered.append(row)
            if pub.identity(row)in by_id:by_id[pub.identity(row)]['release']=copy.deepcopy(row)
        after[key]=ordered
        if game=='country':after['themeEditions'].extend(a['manifestEntry']for a in new)
        moves=[{'id':pub.identity(r),'from':oldbyid[pub.identity(r)]['date'],'to':r['date'],'reason':'Displaced by an explicitly selected strong/holiday edition; retained once in the mixed future queue.'}for r in ordered if pub.identity(r)in oldbyid and r['date']!=oldbyid[pub.identity(r)]['date']]
        p['calendars'][path]={'before':before,'beforeSha256':pub.digest(before),'after':after,'afterSha256':pub.digest(after),'replacements':[],'deferrals':moves,'provisionalAssignmentChanges':[x for x in selection.get('assignmentChanges',[])if x['game']==game]}
    from sports_mix import rebalance
    for game in ['nfl','mlb']:
        path=pub.calendar_path(game);entry=p['calendars'][path]
        titles={}
        for row in entry['after']['releases']:
            if row['date']<'2026-12-21':continue
            a=by_id.get(row['id']);payload=read(ROOT/a['payload']['source'])if a else read(ROOT/'dist'/game/row['file'])
            titles[row['id']]={'title':row.get('themeLabel')or payload.get('theme',''),'payloadTheme':payload.get('theme','')}
        locks={**selection['anchors'].get(game,{}),**selection.get('fixedSportsSlots',{}).get(game,{})}
        balanced,mix=rebalance(game,entry['after'],titles,locks)
        entry['after']=balanced;entry['afterSha256']=pub.digest(balanced);entry['sportsMix']=mix
        oldbyid={row['id']:row for row in entry['before']['releases']if row['date']>='2026-12-21'}
        entry['deferrals']=[{'id':row['id'],'from':oldbyid[row['id']]['date'],'to':row['date'],'reason':'User-authorized mixed sports queue; exact old edition and day/file identity retained.'}for row in balanced['releases']if row['id']in oldbyid and row['date']!=oldbyid[row['id']]['date']]
        for row in balanced['releases']:
            if row['id']in by_id:by_id[row['id']]['release']=copy.deepcopy(row)
    p['pending']=missing
    # Final holiday admission includes independent review/browser pins supplied
    # by root; file existence alone is deliberately insufficient.
    pin_errors=[]
    for h in selection['holidays']:
        pins=h.get('finalPins',{})
        if not pins:pin_errors.append('Missing final pins: '+h['id']);continue
        if pins.get('payloadSha256')!=pin(ROOT/h['file']):pin_errors.append('Holiday payload pin differs: '+h['id'])
        for field in ['authorFinalists','independentReview']:
            location=pins.get(field);expected=pins.get(field+'Sha256')
            if not location or not expected or not (ROOT/location).is_file() or pin(ROOT/location)!=expected:pin_errors.append('Missing/different '+field+' pin: '+h['id'])
    p['pending'].extend({'reason':reason}for reason in pin_errors)
    admission=selection.get('rootAdmission')
    p['ready']=not missing and not pin_errors and isinstance(admission,dict) and admission.get('status')=='approved-local-publication'
    if not p['ready']:p['pending'].append({'reason':'Four holiday final source/lineage/review pins must be supplied before local calendar application.'})
    write(BASE/'release.json',p)
    write(BASE/'sources.json',{'registry':'Bounded Library manifest and immutable gzip snapshots','manifest':relative(BASE/'library/manifest.json'),'manifestSha256':pin(BASE/'library/manifest.json'),'datasets':sum(len(a['rounds'])for a in admissions),'sourcePrecision':'Displayed claims remain displayed; no fabricated raw precision or full-archive assertion.','sourceArchiveLimits':integrity['sourceArchiveLimits'],'readOnlySharedLibraryUntouched':True})
    if p['ready']:
        pub.validate_plan(p)
        write(BASE/'publication-lock.json',{'releaseCanonicalSha256':pub.digest(p),'boundedLibraryManifestSha256':pin(BASE/'library/manifest.json'),'authorization':'Root source/editorial verdict, exact source versions and future mapping; no deployment authorization or browser claim implied.'})
    print(json.dumps({'prepared':len(admissions),'roundDatasets':sum(len(a['rounds'])for a in admissions),'ready':p['ready'],'pending':len(p['pending'])}))


if __name__=='__main__':main()
