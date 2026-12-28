#!/usr/bin/env python3
"""Tells Yandex and Bing which pages changed, so they recrawl them within hours.

    python3 tools/indexnow.py indexnow-urls.txt

IndexNow needs no account: the key below is public and is also served
from the site root as <key>.txt to prove the site is ours.
"""
import json
import sys
import urllib.request

KEY = "e576d446da53c1a898998a18e5e25b77"
HOST = "patrickshop.github.io"
urls = [u for u in open(sys.argv[1], encoding="utf-8").read().split() if u][:10000]
if not urls:
    print("nothing changed")
    sys.exit(0)
body = json.dumps({"host": HOST, "key": KEY, "keyLocation": f"https://{HOST}/{KEY}.txt", "urlList": urls}).encode()
for endpoint in ("https://yandex.com/indexnow", "https://api.indexnow.org/indexnow"):
    req = urllib.request.Request(endpoint, body, {"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print(endpoint, r.status, len(urls), "urls")
    except Exception as e:  # a search engine being down must not fail the publish
        print(endpoint, "failed:", e)
