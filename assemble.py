"""Collect the four tested browser builds into a portable portfolio."""

from pathlib import Path
import shutil
import sys
import json
import re
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parent
WORK = ROOT.parent
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "dist"
OUT.mkdir(exist_ok=True, parents=True)


def copy(src, dest):
    dest.parent.mkdir(exist_ok=True, parents=True)
    shutil.copy2(src, dest)


for fn in [
    "style.css",
    "script.js",
    "assets/Profiles.jpeg",
    "assets/Rahul_Meesala_Resume.pdf",
    "assets/drive.webp",
    "assets/BOOKCARS-LICENSE.txt",
]:
    copy(ROOT / fn, OUT / fn)
page = (ROOT / "index.html").read_text(encoding="utf8")
builds = {
    "expenses": (
        WORK / "Expense-Tracker/dist",
        ["app.css", "app.js", "app.js.LEGAL.txt"],
    ),
    "cars": (
        WORK / "Car-Rental/dist",
        [
            "app.css",
            "app.js",
            "app.js.LEGAL.txt",
            "BOOKCARS-LICENSE.txt",
            "mini.png",
            "midi.png",
            "maxi.png",
            "cover.webp",
        ],
    ),
    "films": (
        WORK / "Movie-Recommendation/web",
        ["app.js", "style.css", "catalog.js", "DATA-LICENSE.txt"],
    ),
    "cohorts": (
        WORK / "Cancer_Detection/web",
        ["style.css", "app.js", "model.json", "visit.js"],
    ),
}
for slug, (src, files) in builds.items():
    for name in files:
        copy(src / name, OUT / slug / name)
    rel = slug + "/index.html"
    html = (src / "index.html").read_text(encoding="utf8")
    if slug == "cohorts":
        model = json.loads((src / "model.json").read_text(encoding="utf8"))
        assert model["synthetic"] is True
        text = json.dumps(model, separators=(",", ":")).replace("<", r"\u003c")
        html = html.replace(
            '<script src="app.js">',
            f'<script type="application/json" id="model-data">{text}</script><script src="app.js">',
        )
        assert 'id="model-data"' in html
    bar = '<div style="background:#101723;color:white;padding:9px 5%;font: 15px/1.4 system-ui,sans-serif;display:flex;align-items:center;justify-content:space-between;gap:12px"><a href="../index.html#projects" style="color:white;text-decoration:underline">Rahul’s portfolio</a><span>Interactive demo</span></div>'
    if slug in {"cars", "expenses"}:
        destination = re.search(r'href="(https://[a-z0-9.-]+/' + slug + '/)"', page)
        assert destination, slug
        # Keep the original browser-only accounts available on their original origin.
        live = destination.group(1)
        bar = bar.replace("Interactive demo", f'<a style="color:white" href="{live}">Open connected app</a>')
        redirect = ("<script>if(location.hostname==='meesalarahul.github.io' && "
                    "!new URLSearchParams(location.search).has('local'))"
                    f"location.replace({json.dumps(live)})</script>")
        html = html.replace("</head>", redirect + "</head>")
    else:
        assert page.count(f'href="{rel}"') == 1, f"Missing project link for {slug}"
    (OUT / rel).write_text(html.replace("<body>", "<body>" + bar), encoding="utf8")
(OUT / "index.html").write_text(page, encoding="utf8")


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for key in ("src", "href"):
            url = a.get(key, "").split("#")[0].split("?")[0]
            if url and ":" not in url:
                assert (current.parent / url).is_file(), url


for current in OUT.rglob("*.html"):
    Links().feed(current.read_text(encoding="utf8"))
print("Checked five pages and local assets in", OUT)
