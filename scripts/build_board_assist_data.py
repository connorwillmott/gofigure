#!/usr/bin/env python3
"""Build separate, source-backed hint data for the opt-in Round 5 prototype."""
import json
from html.parser import HTMLParser
from pathlib import Path
from build_country_theme_games import ROOT, load_source_data, playable_rows, country_name, FAMILIAR_COUNTRIES

class TableParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows=[]; self.row=None; self.cell=None
    def handle_starttag(self,tag,attrs):
        if tag=='tr': self.row=[]
        if tag in ('td','th'): self.cell=[]
    def handle_data(self,data):
        if self.cell is not None:self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in ('td','th') and self.cell is not None:
            if self.row is not None:self.row.append(''.join(self.cell).strip())
            self.cell=None
        if tag=='tr' and self.row is not None:self.rows.append(self.row);self.row=None

def main():
    import argparse
    parser=argparse.ArgumentParser();parser.add_argument('--m49-html',type=Path)
    args=parser.parse_args();geo_path=ROOT/'content/board-assist-geography.json'
    if args.m49_html:
        html=args.m49_html.read_text();start=html.index('<table id = "downloadTableEN"');end=html.index('</table>',start)
        table=TableParser();table.feed(html[start:end]);continents={}
        for row in table.rows:
            if len(row)<12 or len(row[10])!=2:continue
            region=row[3]
            if region=='Americas':region='South America' if row[7]=='South America' else 'North America'
            continents[row[10]]=region
        assert len(continents)>200
        geo_path.write_text(json.dumps({'source':'https://unstats.un.org/unsd/methodology/m49/overview/','note':'UN geographic regions; Central America and the Caribbean are grouped with North America.','continents':continents},indent=2,ensure_ascii=False)+'\n')
    geo=json.loads(geo_path.read_text())
    sources={d['id']:d for d in load_source_data()['datasets']}
    out=ROOT/'dist/assist-content';out.mkdir(exist_ok=True)
    manifest=json.loads((ROOT/'content/theme-editions/manifest.json').read_text())
    for theme in manifest['themes']:
        payload=json.loads((ROOT/'content/theme-editions'/theme['file']).read_text());board=payload['questions'][3]
        rows=playable_rows(sources[payload['sourceDatasets'][4]]);n=board['boardLimit']
        # Three nearby outsiders and five familiar contenders make plausible decoys.
        decoys=rows[n:n+3]
        available=[r for r in rows[n+3:] if r not in decoys]
        available.sort(key=lambda r:(r['iso3'] not in FAMILIAR_COUNTRIES,r['gameRank']))
        decoys+=available[:5]
        shortlist=[r['iso2'] for r in rows[:n]+decoys]
        ranks={r['iso2']:{'name':country_name(r),'rank':i+1,'continent':geo['continents'][r['iso2']]} for i,r in enumerate(rows)}
        assert len(set(shortlist))==len(shortlist) and n+5<=len(shortlist)<=18
        data={'source':board['source'],'year':board['year'],'geographySource':geo['source'],'shortlist':shortlist,'countries':ranks}
        (out/theme['file']).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    page=(ROOT/'tools/assist-review/index.html').read_text().replace('../../dist/','../').replace('../../content/theme-editions/','../theme-content/')
    (ROOT/'dist/assist-review').mkdir(exist_ok=True)
    (ROOT/'dist/assist-review/index.html').write_text(page)
    # The shared welcome artwork is relative to the entry page.
    import shutil
    shutil.copy2(ROOT/'dist/atlas-route.svg',ROOT/'dist/assist-review/atlas-route.svg')
    print('Built assist-only metadata and review entry for 15 themes; standard theme payloads untouched.')

if __name__=='__main__':main()
