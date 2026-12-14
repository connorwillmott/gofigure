"""Release safety regressions. Every mutation is an in-memory override, never a repo write."""
import copy
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('publication_audit', ROOT / 'scripts/audit_prepared_120_publication.py')
a = importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)


class PublicationIntegrity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = a.Store(ROOT)
        cls.baseline = a.validate_protected(cls.store)
        cls.originals = a.validate_archive(cls.store)
        cls.sources = a.validate_sources(cls.store, cls.originals)

    def changed(self, path, update):
        value = copy.deepcopy(self.store.read(path))
        update(value)
        return a.Store(ROOT, {path: a.encoded(value)})

    def test_final_release_passes_with_80_selected_and_40_excluded(self):
        selected = a.validate_publication(self.store, self.baseline, self.sources)
        self.assertEqual({g: len(ids) for g, ids in selected.items()}, a.COUNTS)

    def test_existing_player_result_would_not_be_redefined(self):
        path = next(iter(self.baseline['payloads']))
        store = self.changed(path, lambda p: p['questions'][0].update(answer='Changed answer'))
        for locked in (False, True):
            with self.subTest(release_lock=locked), self.assertRaisesRegex(AssertionError, 'Protected payloads changed'):
                a.validate_protected(store, release_lock=locked)

    def test_ui_changes_are_allowed_in_ongoing_ci_but_not_release_lock(self):
        path = 'dist/game.js'
        store = a.Store(ROOT, {path: self.store.bytes(path) + b'\n// accidental change\n'})
        a.validate_protected(store)
        a.validate_publication(store, self.baseline, self.sources)
        with self.assertRaisesRegex(AssertionError, 'Protected applicationAssets changed'):
            a.validate_protected(store, release_lock=True)

    def future_fixture(self):
        """A valid later World and History release, only in memory."""
        overrides = {}
        world_path = 'dist/content/manifest.json'
        world = copy.deepcopy(self.store.read(world_path))
        world_id, world_file = 'FUTURE-world-fixture', 'themes/future-world-fixture.json'
        tomorrow = str(a.date.fromisoformat(world['releaseSchedule'][-1]['date']) + a.timedelta(days=1))
        world['releaseSchedule'].append({'date': tomorrow, 'edition': world_id})
        world['themeEditions'].append({'id': world_id, 'index': max(e['index'] for e in world['themeEditions']) + 1, 'file': world_file, 'theme': 'Future fixture'})
        payload = copy.deepcopy(self.sources['RUNWAY-extra-011'][1])
        payload['id'], payload['theme'] = world_id, 'Future fixture'
        overrides[world_path] = a.encoded(world)
        overrides['dist/content/' + world_file] = a.encoded(payload)
        history_path = 'dist/history/schedule.json'
        history = copy.deepcopy(self.store.read(history_path))
        payload = copy.deepcopy(self.store.read('dist/history/' + history['releases'][-1]['file']))
        payload['id'], payload['theme'] = 'HIS-future-fixture', 'Future fixture'
        tomorrow = str(a.date.fromisoformat(history['releases'][-1]['date']) + a.timedelta(days=1))
        history['releases'].append({'date': tomorrow, 'edition': payload['id'], 'file': 'games/future-fixture.json', 'theme': payload['theme'], 'number': len(history['releases']) + 1})
        overrides[history_path] = a.encoded(history)
        overrides['dist/history/games/future-fixture.json'] = a.encoded(payload)
        return overrides

    def test_later_world_and_history_releases_are_allowed_only_in_ongoing_mode(self):
        store = a.Store(ROOT, self.future_fixture())
        a.validate_protected(store)
        a.validate_publication(store, self.baseline, self.sources)
        # Later legitimate UI work can make the strict mode fail an earlier asset
        # check too; ongoing CI must remain green in either case.
        with self.assertRaises(AssertionError):
            a.validate_protected(store, release_lock=True)
        with self.assertRaisesRegex(AssertionError, 'Release-lock calendar contains additional releases'):
            a.validate_publication(store, self.baseline, self.sources, release_lock=True)

    def test_later_history_metadata_and_old_prefix_are_still_protected(self):
        for update in (lambda p: p.update(timeZone='UTC'), lambda p: p['releases'][0].update(theme='Reassigned')):
            store = self.changed('dist/history/schedule.json', update)
            with self.assertRaisesRegex(AssertionError, 'Established calendar'):
                a.validate_protected(store)

    def test_gap_in_a_later_extension_is_rejected_by_ongoing_ci(self):
        overrides = self.future_fixture()
        world = a.json.loads(overrides['dist/content/manifest.json'])
        world['releaseSchedule'][-1]['date'] = str(a.date.fromisoformat(world['releaseSchedule'][-1]['date']) + a.timedelta(days=1))
        overrides['dist/content/manifest.json'] = a.encoded(world)
        with self.assertRaisesRegex(AssertionError, 'append is not consecutive'):
            a.validate_protected(a.Store(ROOT, overrides))

    def test_original_archive_is_tied_to_old_review(self):
        signoff_path = a.BASE + '/review-signoff.json'
        key = next(k for k in self.store.read(signoff_path)['files'] if '/games/country/' in k)
        store = self.changed(signoff_path, lambda p: p['files'].__setitem__(key, '0' * 64))
        with self.assertRaisesRegex(AssertionError, 'Archive does not match old signoff'):
            a.validate_archive(store)

    def test_a_different_year_cannot_reassign_an_established_game(self):
        path = 'dist/pop/schedule.json'
        store = self.changed(path, lambda p: p['releases'][0].update(date='2026-12-04'))
        with self.assertRaisesRegex(AssertionError, 'Established calendar prefix changed'):
            a.validate_protected(store)

    def test_append_gap_is_rejected_even_if_plan_and_calendar_agree(self):
        plan_path = a.BASE + '/world-pop-release-plan.json'
        plan = copy.deepcopy(self.store.read(plan_path))
        record = next(r for r in plan['entries'] if r['game'] == 'country')
        record['date'] = '2026-12-20'
        path = 'dist/content/manifest.json'
        manifest = copy.deepcopy(self.store.read(path))
        manifest['releaseSchedule'][len(self.baseline['calendars'][path]['releaseSchedule'])]['date'] = record['date']
        store = a.Store(ROOT, {plan_path: a.encoded(plan), path: a.encoded(manifest)})
        with self.assertRaisesRegex(AssertionError, 'not consecutive'):
            a.validate_publication(store, self.baseline, self.sources)

    def test_held_edition_cannot_replace_a_planned_release(self):
        path = 'dist/content/manifest.json'
        manifest = copy.deepcopy(self.store.read(path))
        first_planned = len(self.baseline['calendars'][path]['releaseSchedule'])
        manifest['releaseSchedule'][first_planned]['edition'] = 'RUNWAY-extra-003'
        # A later release could legitimately repair this previously held ID. It
        # still cannot replace one of the immutable eighty planned assignments.
        store = a.Store(ROOT, {path: a.encoded(manifest)})
        with self.assertRaisesRegex(AssertionError, 'absent from manifest|another edition|duplicate/missing'):
            a.validate_publication(store, self.baseline, self.sources)

    def test_new_world_fact_change_cannot_hide_behind_new_review_hash(self):
        path = a.BASE + '/games/country/runway-extra-011.json'
        payload = copy.deepcopy(self.store.read(path))
        payload['questions'][0]['rows'][0][2] = '999.0M'
        review_path = a.BASE + '/world-current-review.json'
        review = copy.deepcopy(self.store.read(review_path))
        for record in review['entries']:
            if record['edition'] == payload['id']:
                record['reviewedSHA256'] = a.sha(a.encoded(payload))
        store = a.Store(ROOT, {path: a.encoded(payload), review_path: a.encoded(review)})
        with self.assertRaisesRegex(AssertionError, 'Unrecorded source/fact changes'):
            a.validate_sources(store, self.originals)

    def test_pop_question_values_cannot_be_changed_by_a_scope_repair(self):
        path = a.BASE + '/games/pop/pop-052.json'
        store = self.changed(path, lambda p: p['questions'][4]['rows'][0].__setitem__(1, 'A made-up song'))
        with self.assertRaisesRegex(AssertionError, 'Unrecorded source/fact changes'):
            a.validate_sources(store, self.originals)

    def test_alias_compatibility_receipt_cannot_redirect_to_someone_else(self):
        path = a.BASE + '/runtime-compatibility-repairs.json'
        def redirect(records):
            next(r for r in records if r['field'].startswith('aliases.'))['after'] = 'batman'
        store = self.changed(path, redirect)
        with self.assertRaisesRegex(AssertionError, 'Alias target changes identity'):
            a.validate_sources(store, self.originals)

    def test_sports_picker_relocation_preserves_all_names_and_order(self):
        record = self.store.read(a.BASE + '/sports-release-plan.json')['sports']['nfl']['extensions'][0]
        public_path = self.store.relative('dist/nfl/' + record['file'])
        payload = self.store.read(public_path)
        picker_path = self.store.relative('dist/nfl/' + payload['playerCatalog'])
        store = self.changed(picker_path, lambda names: names.reverse())
        with self.assertRaisesRegex(AssertionError, 'Sports picker relocation changed names'):
            a.validate_publication(store, self.baseline, self.sources)

    def test_sports_question_change_cannot_be_smuggled_into_relocation(self):
        record = self.store.read(a.BASE + '/sports-release-plan.json')['sports']['mlb']['extensions'][0]
        public_path = self.store.relative('dist/mlb/' + record['file'])
        store = self.changed(public_path, lambda p: p['questions'][0].update(answer='Changed stat'))
        with self.assertRaisesRegex(AssertionError, 'Sports question/alias/data changed'):
            a.validate_publication(store, self.baseline, self.sources)


if __name__ == '__main__':
    unittest.main()
