"""Stage only the five public pages and the two hosted backend modules."""
from pathlib import Path
import json
import shutil
import sys
import re

HERE = Path(__file__).resolve().parent
REPOS = HERE.parent.parent
STAGE = Path(sys.argv[1]).resolve()
assert (STAGE / ".openai/hosting.json").is_file()
assert json.loads((STAGE / ".openai/hosting.json").read_text())["d1"] == "DB"
PAGES = Path(sys.argv[2]).resolve()
STATIC = STAGE / "public"
canonical = "https://meesalarahul.github.io/Portfolio/"

def copy(source, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, dest)

for src in PAGES.rglob("*"):
    if not src.is_file():
        continue
    rel = src.relative_to(PAGES)
    assert rel.parts[0] in {"index.html", "style.css", "script.js", "cars", "expenses", "films", "cohorts", "assets"}
    copy(src, STATIC / rel)

html = (STATIC / "index.html").read_text(encoding="utf8")
for slug, project, module in [("cars","Car-Rental","fleet.mjs"),("expenses","Expense-Tracker","ledger.mjs")]:
    html = re.sub('href="https://[a-z0-9.-]+/' + slug + '/"', f'href="/{slug}/"',html)
    app = REPOS / project
    for filename in ["worker.mjs",module]:
        copy(app / filename, STAGE / project / filename)
    head = (app / "dist/online.html").read_text(encoding="utf8")
    assert 'data-mode="server"' in head
    bar = ('<div style="background:#101723;color:white;padding:9px 5%;font:15px/1.4 system-ui,sans-serif;'
           'display:flex;align-items:center;justify-content:space-between;gap:12px">'
           f'<a href="{canonical}#projects" style="color:white">Rahul’s portfolio</a>'
           f'<a style="color:white" href="{canonical}{slug}/?local=1">Earlier browser data</a></div>')
    (STATIC / slug / "index.html").write_text(head.replace('<body>', '<body>'+bar), encoding="utf8")
(STATIC / "index.html").write_text(html.replace('</head>', f'<link rel="canonical" href="{canonical}"></head>'),encoding="utf8")
for f in ["worker.mjs", "api.mjs", "build.mjs", "test.mjs", "package.json"]:
    copy(HERE / f, STAGE / f)
for migration in (HERE / "drizzle").glob("*.sql"):
    copy(migration, STAGE / "drizzle" / migration.name)
(STAGE / ".gitignore").write_text("dist/\nnode_modules/\n.wrangler/\n*.sqlite*\n.env*\nfiles.json\n",encoding="utf8")
print("Prepared hosted portfolio with two connected apps.")
