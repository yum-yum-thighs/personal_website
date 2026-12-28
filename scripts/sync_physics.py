"""Refresh the offline Physics page from the same data as the served page."""
import json
from pathlib import Path

folder = Path(__file__).resolve().parents[1] / "physics"
page = folder / "index.html"
source = page.read_text(encoding="utf-8")
data = json.loads((folder / "links.json").read_text(encoding="utf-8"))
start = source.index(">", source.index('<script id="offline"')) + 1
end = source.index("</script>", start)
payload = json.dumps(data, indent=2).replace("<", r"\u003c")
page.write_bytes((source[:start] + payload + source[end:]).encode("utf-8"))
