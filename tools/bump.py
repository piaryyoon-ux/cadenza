#!/usr/bin/env python3
"""Bump the cache-busting query on the entry module and internal imports.

Usage: python3 tools/bump.py <version>
GitHub Pages serves assets with max-age=600, so every deploy needs a fresh
query string or a returning browser keeps the old modules.
"""
import re
import sys
import pathlib

ver = sys.argv[1] if len(sys.argv) > 1 else "0"
root = pathlib.Path(__file__).resolve().parent.parent

index = root / "index.html"
s = index.read_text()
s = re.sub(r'src="\./src/main\.js(\?v=[0-9a-z]+)?"',
           'src="./src/main.js?v=%s"' % ver, s)
index.write_text(s)

for f in sorted((root / "src").glob("*.js")):
    s = f.read_text()
    s = re.sub(r"(from ['\"]\./[A-Za-z0-9]+\.js)(\?v=[0-9a-z]+)?(['\"])",
               lambda m: "%s?v=%s%s" % (m.group(1), ver, m.group(3)), s)
    f.write_text(s)
print("cache-bust version:", ver)
