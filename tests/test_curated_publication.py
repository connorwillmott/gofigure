import copy
import base64
import gzip
import io
import json
import shutil
import subprocess
import sys
import tempfile
import tarfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
sys.path.insert(0,str(ROOT/'content/curated-2026-12-20-publication'))
import curated_publication as p
import sports_mix
import library_archive
import metadata_archive


class MetadataArchiveTests(unittest.TestCase):
    def fixture(self, base):
        (base/'revisions').mkdir(parents=True)
        objects={'release.json':{'schemaVersion':1,'fixture':'current'},'revisions/before-team-spacing-release.json':{'fixture':'before'}}
        bodies={name:p.encoded(obj)for name,obj in objects.items()}
        for name,body in bodies.items():(base/name).write_bytes(body)
        for name in metadata_archive.READERS:shutil.copy2(ROOT/p.BASE/name,base/name)
        (base/'publication-lock.json').write_bytes(p.encoded({'releaseCanonicalSha256':p.digest(objects['release.json'])}))
        metadata_archive.build(base)
        return bodies

    def test_cold_javascript_reader_restores_both_exact_files_and_is_idempotent(self):
        with tempfile.TemporaryDirectory()as name:
            base=Path(name);bodies=self.fixture(base)
            for file in bodies:(base/file).unlink()
            source='const r=require('+json.dumps(str(ROOT/p.BASE/'metadata-reader.cjs'))+');r.ensure('+json.dumps(str(base))+');r.ensure('+json.dumps(str(base))+');'
            subprocess.run(['node','-e',source],check=True,capture_output=True)
            self.assertEqual({file:(base/file).read_bytes()for file in bodies},bodies)
            self.assertEqual(metadata_archive.hydrate(base)['hydrated'],0)

    def test_bad_archive_fails_closed_instead_of_missing_plan_fallback(self):
        with tempfile.TemporaryDirectory()as name:
            root=Path(name);base=root/p.BASE;self.fixture(base);part=next((base/'metadata-archive').glob('part-*.b64'));part.write_bytes(b'X'+part.read_bytes()[1:]);(base/'release.json').unlink()
            with patch.object(p,'ROOT',root),self.assertRaisesRegex(AssertionError,'part changed'):p.policy()
            self.assertFalse((base/'release.json').exists())
            source='require('+json.dumps(str(ROOT/p.BASE/'metadata-reader.cjs'))+').ensure('+json.dumps(str(base))+');'
            result=subprocess.run(['node','-e',source],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0);self.assertIn('Metadata archive part changed',result.stderr)

    def test_corrupt_existing_metadata_is_not_replaced_or_partly_hydrated(self):
        with tempfile.TemporaryDirectory()as name:
            base=Path(name);self.fixture(base);(base/'release.json').write_bytes(b'corrupt');(base/metadata_archive.TARGETS[1]).unlink()
            with self.assertRaisesRegex(AssertionError,'refusing replacement'):metadata_archive.hydrate(base)
            self.assertEqual((base/'release.json').read_bytes(),b'corrupt');self.assertFalse((base/metadata_archive.TARGETS[1]).exists())


class LibraryArchiveTests(unittest.TestCase):
    def fixture(self, root):
        directory=root/'library/snapshots';directory.mkdir(parents=True)
        manifest=b'{"transportFixture":true}\n';(root/'library/manifest.json').write_bytes(manifest)
        (root/'publication-lock.json').write_bytes(p.encoded({'boundedLibraryManifestSha256':p.sha(manifest),'unchangedPin':'keep'}))
        bodies={character*64+'.json.gz':gzip.compress(p.encoded({'fixture':character}),mtime=0)for character in ['1','2']}
        for name,body in bodies.items():(directory/name).write_bytes(body)
        library_archive.build(root,validate_library=False,part_chars=1024)
        return bodies

    def test_reproducible_archive_partial_hydration_exact_bytes_and_idempotence(self):
        with tempfile.TemporaryDirectory()as name:
            root=Path(name);bodies=self.fixture(root);before={str(f.relative_to(root)):f.read_bytes()for f in(root/'library-archive').iterdir()}
            library_archive.build(root,validate_library=False,part_chars=1024)
            self.assertEqual(before,{str(f.relative_to(root)):f.read_bytes()for f in(root/'library-archive').iterdir()})
            (root/'library/snapshots'/next(iter(bodies))).unlink()
            self.assertEqual(library_archive.hydrate(root)['hydrated'],1)
            self.assertEqual({f.name:f.read_bytes()for f in(root/'library/snapshots').iterdir()},bodies)
            self.assertEqual(library_archive.hydrate(root)['hydrated'],0)
            self.assertEqual(json.loads((root/'publication-lock.json').read_bytes())['unchangedPin'],'keep')

    def test_changed_part_fails_before_any_snapshot_is_written(self):
        with tempfile.TemporaryDirectory()as name:
            root=Path(name);self.fixture(root);shutil.rmtree(root/'library/snapshots');part=next((root/'library-archive').glob('part-*.b64'));part.write_bytes(b'X'+part.read_bytes()[1:])
            with self.assertRaisesRegex(AssertionError,'part changed'):library_archive.hydrate(root)
            self.assertFalse((root/'library/snapshots').exists())

    def test_corrupt_existing_snapshot_is_never_silently_replaced(self):
        with tempfile.TemporaryDirectory()as name:
            root=Path(name);bodies=self.fixture(root);one,two=list(bodies);target=root/'library/snapshots'/one;target.write_bytes(b'corrupt');(root/'library/snapshots'/two).unlink()
            with self.assertRaisesRegex(AssertionError,'refusing replacement'):library_archive.hydrate(root)
            self.assertEqual(target.read_bytes(),b'corrupt');self.assertFalse((root/'library/snapshots'/two).exists())

    def test_tar_path_traversal_rejected_even_with_updated_transport_hashes(self):
        with tempfile.TemporaryDirectory()as name:
            root=Path(name);self.fixture(root);shutil.rmtree(root/'library/snapshots');buffer=io.BytesIO()
            with tarfile.open(fileobj=buffer,mode='w')as archive:
                info=tarfile.TarInfo('../escape.json.gz');info.size=1;archive.addfile(info,io.BytesIO(b'x'))
            body=gzip.compress(buffer.getvalue(),mtime=0);transport=base64.b64encode(body)+b'\n';directory=root/'library-archive';part=directory/'part-0001.b64';part.write_bytes(transport)
            manifest=json.loads((directory/'manifest.json').read_bytes());manifest.update(archiveBytes=len(body),archiveSha256=p.sha(body),parts=[{'file':part.name,'bytes':len(transport),'sha256':p.sha(transport)}]);raw=p.encoded(manifest);(directory/'manifest.json').write_bytes(raw)
            lock=json.loads((root/'publication-lock.json').read_bytes());lock['libraryArchive']['sha256']=p.sha(raw);(root/'publication-lock.json').write_bytes(p.encoded(lock))
            with self.assertRaisesRegex(AssertionError,'Unsafe/duplicate'):library_archive.hydrate(root)
            self.assertFalse((root/'escape.json.gz').exists());self.assertFalse((root/'library/snapshots').exists())


class CuratedPublicationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.plan=p.read_file(p.PLAN)

    def mapping(self):
        # Calendar-structure unit tests do not confer source/holiday admission.
        x=copy.deepcopy(self.plan)
        x['ready']=True
        return x

    def test_exact_apply_inverse_idempotence_and_no_input_mutation(self):
        x=self.mapping()
        with patch.object(p,'policy',return_value=x):
            for name,e in x['calendars'].items():
                old=copy.deepcopy(e['before']);after=p.apply(name,old)
                self.assertEqual(after,e['after'])
                self.assertEqual(p.apply(name,after),after)
                self.assertEqual(p.historical(name,after),old)
                self.assertEqual(p.historical(name,old),old)
                self.assertEqual(old,e['before'])

    def test_all91_protected_rows_and_all108_old_future_ids_remain(self):
        x=self.mapping();p.validate_plan(x);past=0;future=0
        for game in p.GAMES:
            e=x['calendars'][p.calendar_path(game)];key=p.row_key(game)
            past+=sum(r['date']<='2026-12-20'for r in e['before'][key])
            old={p.identity(r)for r in e['before'][key]if r['date']>='2026-12-21'}
            future+=len(old)
            self.assertTrue(old<={p.identity(r)for r in e['after'][key]})
        self.assertEqual((past,future),(91,108))

    def test_entire_future_sports_queues_have_no_three_team_run(self):
        for game in ['nfl','mlb']:
            e=self.plan['calendars'][p.calendar_path(game)];rows=[r for r in e['after']['releases']if r['date']>='2026-12-21']
            self.assertLessEqual(sports_mix.max_team_streak(rows,e['sportsMix']['taxonomy']),2)
            self.assertEqual(len(e['sportsMix']['taxonomy']),len(rows))

    def test_sports_taxonomy_counts_eras_seasons_dynasties_and_hidden_payload_hook(self):
        for game,title,raw in [('nfl','Patriots · 2006–2016',None),('nfl','The 2013 season','2013 season · Broncos'),('mlb','The Yankees Dynasty',None),('mlb','The 2004 season · Boston finally wins',None)]:
            self.assertTrue(sports_mix.classify(game,title,raw)['teamCentric'])
        for game,title in [('nfl','Hall of Fame Quarterbacks'),('nfl','The 2026 draft class'),('nfl','The Manning Brothers'),('mlb','Home Run Hitters')]:
            self.assertFalse(sports_mix.classify(game,title)['teamCentric'])

    def test_three_team_mutation_is_rejected_even_with_new_calendar_digest(self):
        x=self.mapping();e=x['calendars']['dist/nfl/schedule.json'];rows=e['after']['releases'];team_indices=[i for i,r in enumerate(rows)if r['date']>='2026-12-21'and e['sportsMix']['taxonomy'][r['id']]['teamCentric']][:3]
        for source,target in zip(team_indices,range(len(rows)-3,len(rows))):
            a,b=copy.deepcopy(rows[source]),copy.deepcopy(rows[target]);a['date'],b['date']=b['date'],a['date'];rows[source],rows[target]=b,a
        e['afterSha256']=p.digest(e['after'])
        with self.assertRaisesRegex(AssertionError,'bunches more than two'):p.validate_plan(x)

    def test_ordered_overlay_inverse_composition(self):
        first=self.mapping();second=copy.deepcopy(first);second['admissions']=[]
        for name,e in second['calendars'].items():
            e['before']=copy.deepcopy(e['after']);e['beforeSha256']=p.digest(e['before'])
        e=second['calendars']['dist/nfl/schedule.json'];rows=e['after']['releases'];free=[i for i,r in enumerate(rows)if r['date']>='2026-12-21'and r['date']not in e['sportsMix']['locks']and not e['sportsMix']['taxonomy'][r['id']]['teamCentric']];a,b=free[:2]
        one,two=copy.deepcopy(rows[a]),copy.deepcopy(rows[b]);one['date'],two['date']=two['date'],one['date'];rows[a],rows[b]=two,one
        for index,row in enumerate(rows):
            if 'queuePosition'in row:row['queuePosition']=index+1
        e['afterSha256']=p.digest(e['after']);p.validate_plan(second)
        path='dist/nfl/schedule.json';original=first['calendars'][path]['before']
        with patch.object(p,'policy',return_value=first):intermediate=p.apply(path,original)
        with patch.object(p,'policy',return_value=second):
            last=p.apply(path,intermediate);restored=p.historical(path,last)
        with patch.object(p,'policy',return_value=first):self.assertEqual(p.historical(path,restored),original)

    def test_legacy_inverse_preserves_only_exact_prefix_and_valid_later_tail(self):
        x=self.mapping();path='dist/history/schedule.json';e=x['calendars'][path];future=copy.deepcopy(e['after']);row=copy.deepcopy(future['releases'][-1]);row.update(edition='LATER-ONLY-FIXTURE',id='LATER-ONLY-FIXTURE',date=str(p.date.fromisoformat(row['date'])+p.timedelta(days=1)));future['releases'].append(row)
        with patch.object(p,'policy',return_value=x):
            restored=p.for_legacy_audit(path,future)
            self.assertEqual(restored['releases'][:-1],e['before']['releases'])
            self.assertEqual(restored['releases'][-1]['date'],str(p.date.fromisoformat(e['before']['releases'][-1]['date'])+p.timedelta(days=1)))
            with self.assertRaisesRegex(AssertionError,'exact authorized'):p.historical(path,future)
            future['releases'][-1]['date']=str(p.date.fromisoformat(future['releases'][-1]['date'])+p.timedelta(days=1))
            with self.assertRaisesRegex(AssertionError,'not consecutive'):p.for_legacy_audit(path,future)

    def test_arbitrary_future_or_past_calendar_mutation_rejected(self):
        x=self.mapping()
        with patch.object(p,'policy',return_value=x):
            for name,e in x['calendars'].items():
                game=next(g for g in p.GAMES if p.calendar_path(g)==name);key=p.row_key(game)
                for position in [0,-1]:
                    bad=copy.deepcopy(e['after']);bad[key][position]['date']='2026-12-20'
                    with self.assertRaises(AssertionError):p.historical(name,bad)

    def test_changed_baseline_or_expected_hash_rejected(self):
        for field in ['before','after']:
            x=self.mapping();e=x['calendars']['dist/nfl/schedule.json'];e[field]['startDate']='2000-01-01'
            with self.assertRaises(AssertionError):p.validate_plan(x)

    def test_gap_even_with_recomputed_after_digest_rejected(self):
        x=self.mapping();e=x['calendars']['dist/nfl/schedule.json'];e['after']['releases'][-1]['date']='2029-01-01';e['afterSha256']=p.digest(e['after'])
        with self.assertRaisesRegex(AssertionError,'gap'):p.validate_plan(x)

    def test_duplicate_and_dropped_old_id_rejected(self):
        for duplicate in [True,False]:
            x=self.mapping();e=x['calendars']['dist/nfl/schedule.json'];rows=e['after']['releases'];row=next(r for r in rows if r['date']=='2026-12-21')
            row['id']=rows[-1]['id']if duplicate else 'NOT-ADMITTED'
            e['afterSha256']=p.digest(e['after'])
            with self.assertRaises(AssertionError):p.validate_plan(x)

    def test_protected_row_change_even_with_recomputed_digest_rejected(self):
        x=self.mapping();e=x['calendars']['dist/pop/schedule.json'];e['after']['releases'][0]['theme']='Changed';e['afterSha256']=p.digest(e['after'])
        with self.assertRaisesRegex(AssertionError,'Today/past'):p.validate_plan(x)

    def test_old_payload_route_and_sports_day_are_not_date_positions(self):
        for field in ['day','file']:
            x=self.mapping();e=x['calendars']['dist/nfl/schedule.json'];row=next(r for r in e['after']['releases']if r['id']=='NFL-017');row[field]=999 if field=='day'else 'changed.json';e['afterSha256']=p.digest(e['after'])
            with self.assertRaisesRegex(AssertionError,'identity/content'):p.validate_plan(x)

    def test_holiday_reservation_cannot_be_silently_replaced(self):
        x=self.mapping();x['holidaySlots'][0]['id']='ARBITRARY'
        with self.assertRaisesRegex(AssertionError,'Holiday slot'):p.validate_plan(x)

    def test_pending_holiday_package_cannot_publish(self):
        x=self.mapping();x['pending']=[{'reason':'Unreviewed source'}]
        with self.assertRaisesRegex(AssertionError,'Unresolved'):p.check(x,public=False)

    def test_changed_value_scope_or_alias_cannot_reuse_admission(self):
        if not self.plan['ready']:self.skipTest('Waiting for exact completed root source/usage review')
        for field in ['value','scope','alias']:
            x=self.mapping();x['pending']=[]
            entry=next(e for e in x['admissions']if e['game']=='nfl')
            original_read=p.read_file
            def changed_read(name):
                value=original_read(name)
                if name==entry['payload']['source']:
                    if field=='value':value['questions'][0]['rows'][0][2]='999999'
                    elif field=='scope':value['questions'][0]['year']='1900'
                    else:value.setdefault('aliases',{})['unrelated alias']='Wrong person'
                return value
            with patch.object(p,'read_file',side_effect=changed_read):
                with self.assertRaisesRegex(AssertionError,'Public round changed|Displayed facts|Publication changed'):p.check(x,public=False)

    def test_missing_or_unknown_library_version_rejected(self):
        x=self.mapping();x['pending']=[];x['admissions'][0]['rounds'][0]['version']='0'*64
        with self.assertRaisesRegex(AssertionError,'Public round changed|evidence version|evidence links'):p.check(x,public=False)

    def test_actual_sports_loaders_prefer_inline_then_explicit_catalog(self):
        source=r"""
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
(async()=>{for(const game of ['nfl','mlb'])for(const kind of ['inline','explicit','fallback']){
 const payload={id:'TEST',entity:'team',aliases:{chiefs:'Kansas City Chiefs'}};
 if(kind==='inline')payload.guessNames=['Kansas City Chiefs','Philadelphia Eagles'];
 if(kind!=='fallback')payload.playerCatalog='exact-custom.json';
 const calls=[],schedule={releases:[{id:'TEST',date:'2026-12-21',file:'test.json'}]},names=['Custom name'];
 class Clock extends Date{constructor(...a){super(...(a.length?a:['2026-12-21T20:00:00Z']));}}
 const ctx=vm.createContext({window:{GoFigureUrlContext:{}},document:{querySelector:()=>({innerHTML:''})},location:{hostname:'playgofigure.com',search:''},Date:Clock,Intl,URLSearchParams,console,fetch:async url=>{calls.push(url);return {ok:true,json:async()=>url.endsWith('schedule.json')?schedule:url.endsWith('test.json')?payload:names};}});
 vm.runInContext(fs.readFileSync('dist/'+game+'/catalog.js','utf8'),ctx);const result=await ctx.window.GoFigureCatalog;
 assert.ok(result.payload);assert.equal(result.payload.aliases.chiefs,'Kansas City Chiefs');
 if(kind==='inline'){assert.equal(calls.length,2);assert.equal(result.payload.guessNames[0],'Kansas City Chiefs');}
 else assert.ok(calls.at(-1).endsWith(kind==='explicit'?'exact-custom.json':game==='nfl'?'teams.json':'players.json'));
 }console.log('six actual-loader picker contracts');})().catch(e=>{console.error(e);process.exit(1)});
"""
        result=subprocess.run(['node','-e',source],cwd=ROOT,text=True,capture_output=True,check=True)
        self.assertIn('six actual-loader picker contracts',result.stdout)

    def test_shared_public_router_all_planned_dates_and_pacific_midnight(self):
        result=subprocess.run(['node','content/curated-2026-12-20-publication/routes.cjs','--planned'],cwd=ROOT,text=True,capture_output=True,check=True)
        report=json.loads(result.stdout)
        self.assertEqual(report['games'],len(self.plan['admissions']))
        self.assertEqual(report['calendarRows'],414)
        self.assertTrue(report['pacificMidnight']and report['noCycling'])

    def test_browser_result_requires_actual_date_hash_scoring_and_completion(self):
        admission={'release':{'date':'2027-01-07'}}
        good={'gameDate':'2027-01-07','candidateHash':'payload','runtimeHash':'payload','uiHash':'ui','mode':'correct','score':15,'roundPoints':[2,2,2,4,5],'reviewedRounds':5,'reloaded':True,'shared':True,'viewport':{'width':390}}
        self.assertEqual(p.browser_result(good,admission,'payload','ui'),('correct','phone'))
        for key,value in [('gameDate','2027-01-08'),('runtimeHash','stale'),('uiHash','stale'),('score',14),('reviewedRounds',4),('shared',False)]:
            bad={**good,key:value}
            with self.subTest(key=key),self.assertRaises(AssertionError):p.browser_result(bad,admission,'payload','ui')

    def test_bound_browser_proof_rejects_stale_ui_source_or_execution_bytes(self):
        with tempfile.TemporaryDirectory()as name:
            root=Path(name);base=root/p.BASE;base.mkdir(parents=True)
            for file,body in [('dist/test.json',b'{"a":1}'),('dist/nfl/catalog.js',b'loader'),('report.json',b'actual report bytes')]:
                target=root/file;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(body)
            source_sha=p.sha((root/'dist/test.json').read_bytes());loader_sha=p.sha((root/'dist/nfl/catalog.js').read_bytes())
            for asset in p.AUXILIARY_ASSETS:
                target=root/asset;target.parent.mkdir(parents=True,exist_ok=True)
                if not target.exists():target.write_bytes(b'actual auxiliary asset')
            plan={'admissions':[{'payload':{'public':'dist/test.json','sha256':source_sha}}],'loaderOutputs':[{'public':'dist/nfl/catalog.js','sha256':loader_sha}]}
            report={'releaseCanonicalSha256':p.digest(plan),'uiFiles':{'dist/game.js':'ui'},'uiHash':'ui','auxiliaryAssets':{a:p.sha((root/a).read_bytes())for a in p.AUXILIARY_ASSETS},'payloads':{'dist/test.json':source_sha},'loaders':{'dist/nfl/catalog.js':loader_sha},'reports':[{'file':'report.json','sha256':p.sha((root/'report.json').read_bytes())}],'games':1,'flows':4}
            file=base/'browser-verification.json';file.write_bytes(p.encoded(report));(base/'publication-lock.json').write_bytes(p.encoded({'browserVerificationSha256':p.sha(file.read_bytes())}))
            with patch.object(p,'ROOT',root),patch.object(p,'ui_files',return_value={'dist/game.js':'ui'}),patch.object(p,'ui_hash',return_value='ui'):
                p.verify_browser(plan)
                with patch.object(p,'ui_hash',return_value='stale'):
                    with self.assertRaisesRegex(AssertionError,'Shared UI'):p.verify_browser(plan)
                changed=copy.deepcopy(plan);changed['admissions'][0]['payload']['sha256']='stale'
                with self.assertRaisesRegex(AssertionError,'another release|selected payload'):p.verify_browser(changed)
                (root/'report.json').write_bytes(b'changed execution report')
                with self.assertRaisesRegex(AssertionError,'execution report changed'):p.verify_browser(plan)

    def test_js_inverse_agrees_with_python(self):
        if not self.plan['ready']:self.skipTest('Waiting for actual root holiday admission')
        source="const p=require('./lib/curated-publication'),assert=require('assert/strict');const r=p.plan();for(const[k,v]of Object.entries(r.calendars))assert.deepEqual(p.historical(k,v.after),v.before);const path='dist/history/schedule.json',e=r.calendars[path],future=structuredClone(e.after),last=structuredClone(future.releases.at(-1));last.edition=last.id='LATER-FIXTURE';const d=new Date(last.date+'T12:00Z');d.setUTCDate(d.getUTCDate()+1);last.date=d.toISOString().slice(0,10);future.releases.push(last);const restored=p.forLegacyAudit(path,future);assert.deepEqual(restored.releases.slice(0,-1),e.before.releases);assert.throws(()=>p.historical(path,future));future.releases.at(-1).date='2099-01-01';assert.throws(()=>p.forLegacyAudit(path,future),/not consecutive/);console.log('six exact inverses');"
        result=subprocess.run(['node','-e',source],cwd=ROOT,text=True,capture_output=True,check=True)
        self.assertIn('six exact inverses',result.stdout)

    def test_actual_ready_publication_strict_admission(self):
        if not self.plan['ready']:self.skipTest('Waiting for actual root holiday admission')
        result=p.check(public=True)
        self.assertEqual(result['rounds'],5*result['games'])


if __name__=='__main__':unittest.main()
