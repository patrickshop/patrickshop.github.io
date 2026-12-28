#!/usr/bin/env python3
"""Download the Xbox Game Pass catalog (en-US) into data/gamepass.json.

Microsoft's game lists can't be read from a browser on another site (no CORS),
so the site reads this snapshot instead. Run it from the site folder whenever
you want fresh data (Game Pass usually changes twice a month):

    python3 tools/update-gamepass.py

Then upload data/gamepass.json to the hosting. No extra packages needed.
"""
from game_media import update_media
import json
import pathlib
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

MARKET, LANG = "US", "en-US"
MOSCOW = timezone(timedelta(hours=3))  # the date shown on the site is Moscow time
LISTS = {
    "console": "f6f1f99f-9b49-4ccd-b3bf-4d9767a77f5e",  # All console games
    "pc": "fdd9e2a7-0fee-49f6-ad69-4354098401ff",       # All PC games
    "coming": "095bda36-f5cd-43f2-9ee1-0a72f371fb96",   # Coming to Game Pass
    "leaving": "393f05bf-e596-4ef6-9487-6d4fa0eab987",  # Leaving soon
}
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "gamepass.json"


def get(url):
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "gamepass-snapshot/1.0"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                return json.load(res)
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2)


def sigl(list_id):
    data = get(f"https://catalog.gamepass.com/sigls/v2?id={list_id}&language={LANG}&market={MARKET}")
    return [item["id"] for item in data if "id" in item]


def details(ids):
    games = {}
    for start in range(0, len(ids), 20):
        batch = ",".join(ids[start:start + 20])
        data = get(f"https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds={batch}&market={MARKET}&languages={LANG}")
        for product in data.get("Products", []):
            local = product["LocalizedProperties"][0]
            images = {img["ImagePurpose"]: img["Uri"] for img in local.get("Images", [])}
            poster = images.get("Poster") or images.get("BoxArt") or ""
            release = (product.get("MarketProperties") or [{}])[0].get("OriginalReleaseDate", "")[:10]
            games[product["ProductId"]] = [
                local.get("ProductTitle", "").strip(),
                ("https:" + poster) if poster.startswith("//") else poster,
                (product.get("Properties") or {}).get("Category") or "",
                release,
                (product.get("Properties") or {}).get("XboxConsoleGenCompatible") or [],
            ]
    return games


def main():
    lists = {name: sigl(list_id) for name, list_id in LISTS.items()}
    every = list(dict.fromkeys(i for ids in lists.values() for i in ids))
    games = details(every)
    # Drop ids Microsoft returned no details for, so the page never shows blanks.
    lists = {name: [i for i in ids if i in games and games[i][0]] for name, ids in lists.items()}
    if len(lists["console"]) < 50 or len(lists["pc"]) < 50:
        sys.exit("Catalog looks incomplete, keeping the old file.")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"updated": datetime.now(MOSCOW).date().isoformat(), "market": MARKET, "games": games, **lists},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    update_media(list(games), OUT.parent / "media", get)
    print(f"Saved {OUT.name}: {len(games)} games, "
          + ", ".join(f"{name} {len(ids)}" for name, ids in lists.items()))


if __name__ == "__main__":
    if "--media-only" in sys.argv:
        update_media(list(json.loads(OUT.read_text(encoding="utf8"))["games"]), OUT.parent / "media", get)
    else:
        main()
