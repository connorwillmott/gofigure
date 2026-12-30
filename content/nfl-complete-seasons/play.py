"""Run the existing browser suite, with a strict assertion for the original draft logos."""

import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
suite = root / "content/curated-2026-12-20-publication"
source = (suite / "browser.cjs").read_text()
# The original harness blocks external requests before sending them. Require the
# exact seven legacy image URLs for Draft Night and zero requests elsewhere.
assert source.count("expect(external).toEqual([]);") == 1
source = source.replace(
    "expect(external).toEqual([]);",
    """if (item.id === 'NFL-015') {
 const codes = ['lv','nyj','ari','ten','nyg','kc','wsh'];
 expect([...new Set(external)].sort()).toEqual(codes.map(code=>'https://a.espncdn.com/i/teamlogos/nfl/500/'+code+'.png').sort());
} else expect(external).toEqual([]);""",
)
setup = "c.entries=()=>require('../nfl-complete-seasons/changes.json').entries.map(({id,date,file})=>({game:'nfl',key:id,id,date,file:path.join(c.root,'dist/nfl',file),group:'nfl'}));"
source = source.replace(
    "c=require('./browser-common.cjs');", "c=require('./browser-common.cjs');\n" + setup
)
assert setup in source
with tempfile.NamedTemporaryFile(suffix=".cjs", dir=suite, mode="w") as f:
    f.write(source)
    f.flush()
    subprocess.run(["node", f.name], cwd=root, check=True)
