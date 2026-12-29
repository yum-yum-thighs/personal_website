"""Check case-sensitive local links and offline data before publishing."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
files = set(subprocess.check_output(
    ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    cwd=ROOT,
).decode().split("\0"))
errors = []
checked = 0


def check(source, href):
    global checked
    url = urlsplit(href)
    if url.scheme or url.netloc or not url.path:
        return
    target = (source.parent / unquote(url.path)).resolve()
    if target.is_dir():
        target /= "index.html"
    checked += 1
    if not target.is_file() or target.relative_to(ROOT).as_posix() not in files:
        errors.append(f"{source.relative_to(ROOT)} links to missing {href}")


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for attr, value in attrs:
            if attr in {"src", "href", "poster"} and value:
                check(self.source, value)


for folder in ("", "art", "diary", "physics", "physics/fluidity", "resume"):
    for path in (ROOT / folder).glob("*.html"):
        parser = Links()
        parser.source = path
        parser.feed(path.read_text(encoding="utf8"))
        parser.close()

gallery = ROOT / "art/gallery.json"
for item in json.loads(gallery.read_text(encoding="utf8")):
    for key in ("web", "thumbnail", "poster", "highRes"):
        if item.get(key):
            check(gallery, item[key])

websites = ROOT / "art/websites.js"
for entry in websites.read_text(encoding="utf8").splitlines():
    if "url:" not in entry:
        continue
    icon = re.search(r"""icon:\s*['"]([^'"]+)['"]""", entry)
    if icon:
        check(websites, icon[1])
    else:
        errors.append(f"Missing project icon in {entry}")
    if not re.search(r"""category:\s*['"](?:game|website)['"]""", entry):
        errors.append(f"Missing or invalid Art category in {entry}")

physics = ROOT / "physics/links.json"
links = json.loads(physics.read_text(encoding="utf8"))
for group in links.values():
    for item in group:
        check(physics, item["url"])
page = physics.with_name("index.html").read_text(encoding="utf8")
offline = page.split('<script id="offline"', 1)[1].split(">", 1)[1].split("</script>", 1)[0]
if links != json.loads(offline):
    errors.append("Run python scripts/sync_physics.py to refresh the offline links.")

if errors:
    raise SystemExit("\n".join(errors))
print(f"Verified {checked} local references and the offline Physics links.")
