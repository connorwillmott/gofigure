#!/usr/bin/env python3
"""Replay the exact future Fruit board against frozen primary workbook cells."""
import gzip,hashlib,io,json,math,zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'content/nature-board-corrections';NS={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def check_fruit():
 proof=json.loads((BASE/'fruit-r4-proof.json').read_text());payload=json.loads((BASE/'fruit-nat-912-r4.json').read_text());books={}
 assert hashlib.sha256((BASE/'fruit-nat-912-r4.json').read_bytes()).hexdigest()==proof['payloadSha256']
 for key,source in proof['sources'].items():
  raw=gzip.decompress((ROOT/source['file']).read_bytes());assert hashlib.sha256(raw).hexdigest()==source['sha256']
  if source['file'].endswith('.xlsx.gz'):books[key]=zipfile.ZipFile(io.BytesIO(raw))
 def cells(series):
  book=books[series['sourceKey']];tree=ET.fromstring(book.read(series['sheetXml']));items={c.attrib['r']:c for c in tree.findall('.//s:c',NS)}
  def cell(ref):
   c=items[ref];value=c.find('s:v',NS);assert value is not None
   if c.attrib.get('t')=='s':
    strings=ET.fromstring(book.read('xl/sharedStrings.xml'));return ''.join(strings.findall('s:si',NS)[int(value.text)].itertext())
   return value.text
  assert [str(round(float(cell(ref))))for ref in series['yearCells']]==['2022','2023','2024']
  values=[float(cell(ref))for ref in series['valueCells']];assert all(math.isclose(a,b,rel_tol=1e-12)for a,b in zip(values,series['values']))
  assert math.isclose(sum(values)/3,series['mean'],rel_tol=1e-12)
  return sum(values)/3
 series=proof['completeNamedSeries'];assert len(series)==25
 assert {s['valueCells'][0][:-2]for s in series if s['sheet']=='G-36'}==set('BCDEFGHIJKLMNOPQRSTUV')
 assert sum(s['sheet']=='E-1'for s in series)==3 and sum(s['sheet']=='G-13'for s in series)==1
 means=[cells(s)for s in series];assert means==sorted(means,reverse=True)
 assert [s['rank']for s in series]==list(range(1,26))
 board=payload['questions'][4];assert board['rows']==[['',s['name'],f'{m:.1f} lb']for s,m in zip(series[:10],means[:10])]
 assert series[10]['name']=='Lemons' and series[9]['name']=='Cantaloupe'
 assert cells(proof['otherMelonsAggregate'])<means[9]
 assert board['suggestions']=='spelling' and board['boardLimit']==10
 old=json.loads((ROOT/proof['previousPayload']['path']).read_text());assert payload['questions'][:4]==old['questions'][:4]
 print('Fruit: 25 complete named series, 78 source cells incl. excluded aggregate, cutoff and published revision preserved')
if __name__=='__main__':check_fruit()
