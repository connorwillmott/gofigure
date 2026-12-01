#!/usr/bin/env python3
"""Check themed question payloads against the saved official source tables."""
import json
from pathlib import Path
from build_country_theme_games import ROOT, DATA_PATH, OUTPUT_DIR, playable_rows, country_name, format_value, visible_rows, load_source_data


def audit():
    sources = {d['id']: d for d in load_source_data()['datasets']}
    themes = json.loads((OUTPUT_DIR / 'manifest.json').read_text())['themes']
    notes = {
        'connected-world': 'Kept the connections-versus-people definition; account board stops before the displayed cutoff tie.',
        'healthy-lives': 'Moved doctors to the board; births attended by health workers is now a four-country ranking, not an arbitrary subset of 100% ties.',
        'power-and-fuel': 'Electricity use per person is the board; clean cooking is a ranking. Renewable energy explicitly includes biomass.',
        'water-we-use': 'Renewable freshwater is the board; basic drinking-water access is MC. The board no longer cuts through 100% ties.',
        'school-days': 'Replaced gross enrollment and final-year intake with adult reading/writing and total primary pupils. The final board uses one common year with India, China, the US, Brazil, Indonesia, Pakistan and Nigeria all reporting. School-law years is a ranking, not a blind country board.',
        'women-around-world': 'Parliament seats replaces the final-year school intake board. Final-year intake remains the most technical odd-one-out question; watch player feedback before scheduling.',
        'money-across-borders': 'Personal transfers replaces the second exports/imports MC set; imports moves to the board.',
        'getting-around': 'Air passengers are counted by registered airline, including overseas trips. Large distance-weighted values are compacted without changing their amounts.',
        'island-nations': 'All lists use the stated island-country scope, including the board and odd-one-out.',
        'weather-report': 'The climate period is visible once. Rainfall and seasonal range provide different MC tasks.',
    }
    lines = ['# Country theme question and UI review', '',
             'Scope: all 15 themed country days and all 75 active rounds. This checks saved source tables, not a new download of every source.', '',
             '## Changes', '',
             '- One theme title; preview controls moved below the game.',
             '- One visible date/period; concise context and expandable source definitions.',
             '- Mixed MC country examples no longer display misleading global rank numbers.',
             '- All boards contain a complete, consecutive top 7–10 within the eligible country scope. A cutoff cannot split a tie at displayed precision.',
             '- Three boards with large 100% ties replaced; school and women boards made easier to understand.', '',
             '## Question-by-question review', '']
    seen = set()
    for theme in themes:
        payload = json.loads((OUTPUT_DIR / theme['file']).read_text())
        active = [payload['questions'][0], payload['questions'][1], payload['countryGames']['oddOneOut'], payload['questions'][4], payload['questions'][3]]
        assert len(set(payload['sourceDatasets'])) == 5
        lines += ['### ' + theme['title'], '', notes.get(theme['themeId'], 'Kept the measures and checked the clue mix, source period, denominators, and round order.'), '']
        for slot, (q, source_id) in enumerate(zip(active, payload['sourceDatasets']), 1):
            source = sources[source_id]
            seen.add(source_id)
            assert q['indicatorCode'] == source['indicatorCode']
            assert q['source'] == source['sourceUrl'] and q['year']
            eligible = playable_rows(source)
            lookup = {country_name(row): row for row in eligible}
            for flag, name, value, rank in q['rows']:
                assert name in lookup, (theme['title'], slot, name)
                assert value == format_value(source, lookup[name]), (theme['title'], slot, name, value)
            if slot < 3:
                assert len(set(q['options'])) == 4 and q['options'].count(q['answer']) == 1
                assert len(set(row[1] for row in q['rows'])) == 10
                assert q['clueSample'] is True
            elif slot == 3:
                assert [row[1] for row in q['rows']] == [country_name(row) for row in eligible[:5]]
                assert [row[3] for row in q['rows']] == [1, 2, 3, 4, 5]
                odd = q['oddOut']
                assert odd['country'] in lookup
                assert odd['rank'] > 5
                assert odd['value'] == format_value(source, lookup[odd['country']])
                assert lookup[odd['country']]['value'] < eligible[4]['value']
            elif slot == 4:
                assert len(q['rows']) == 4 and len(set(row[2] for row in q['rows'])) == 4
            else:
                n = q['boardLimit']
                assert 7 <= n <= 10
                assert q['rows'] == visible_rows(source, eligible[:10])
                assert [row[3] for row in q['rows']] == list(range(1, 11))
                assert format_value(source, eligible[n - 1]) != format_value(source, eligible[n]), 'Board splits a displayed tie'
            lines += [f"{slot}. **{q['answer']}** — {q['year']}", '']
            if slot < 3:
                lines += ['   Opening clues: ' + '; '.join(f'{r[1]} {r[2]}' for r in q['rows'][:5]) + '.', '',
                          '   Choices: ' + '; '.join(q['options']) + '.', '']
            elif slot == 5:
                lines += [f"   Complete top {q['boardLimit']}: " + ', '.join(r[1] for r in q['rows'][:q['boardLimit']]) + '.', '']
    assert len(seen) == 75
    lines += ['## Remaining editorial judgment', '',
              'Passing checks confirms consistency with the stored source observations and playable behavior. It does not measure human difficulty. Water stress, the Women Around the World intake question, and distance-weighted transport are still the most technical subjects; keep these drafts in review and use player feedback before scheduling them.', '']
    (ROOT / 'content/country-theme-player-review.md').write_text('\n'.join(lines))
    print(f'PASS: {len(themes)} themes, 75 source mappings, all values/years/scopes, 30 MC answer keys, 15 odd-one-out groups, 15 rankings, and 15 complete boards with fair cutoffs.')


if __name__ == '__main__':
    audit()
