"""Give a Loop Lab release one cache key across its HTML, styles, images and ES modules."""
from pathlib import Path
import re
import sys

directory = Path(sys.argv[1])
revision = sys.argv[2]
if not re.fullmatch(r"[0-9a-f]{40}", revision):
    raise ValueError("Expected a full Git tree hash")

def version_assets(path, pattern):
    source = path.read_text(encoding="utf-8")
    def replace(match):
        target = match["path"]
        if not (path.parent / target).is_file():
            raise FileNotFoundError(f"{path.name} references missing asset {target}")
        return match["prefix"] + target + "?v=" + revision
    path.write_text(re.sub(pattern, replace, source), encoding="utf-8")

# Only rewrite staged files. Local source imports stay usable in Node and browsers.
version_assets(directory / "index.html", r"""(?P<prefix>\b(?:src|href)=["'])(?P<path>(?!/|[a-z]+:)[^"'?#]+)(?=["'])""")
version_assets(directory / "style.css", r"""(?P<prefix>url\(["']?)(?P<path>art/[^)'"?#]+)(?=["']?\))""")
for suffix in ("*.js", "*.mjs"):
    for module in directory.glob(suffix):
        version_assets(module, r"""(?P<prefix>\bfrom\s*["'])(?P<path>\./[^"'?#]+\.m?js)(?=["'])""")
