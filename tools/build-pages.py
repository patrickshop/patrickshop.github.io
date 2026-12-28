#!/usr/bin/env python3
"""Builds the pages search engines need, inside an already assembled site folder.

    python3 tools/build-pages.py _site [version]

- games/<slug>.html: one page per Game Pass game ("Есть ли X в Game Pass?").
- games/index.html: every game as a plain list, plus coming and leaving games.
- data/slugs.json: game id -> page, so the catalog dialog can link to the page.
- data/picks.json: the six games for the home page shelf.
- Fills <span data-count="..."> and <ul data-games="..."> on the landing pages.
- sitemap.xml with lastmod, and pages.json with a hash of every page.
  The previous pages.json is read from the live site, so only pages that
  really changed get a new lastmod and are listed in ../indexnow-urls.txt.
"""
import hashlib
import html
import json
import re
import sys
import unicodedata
import urllib.request
from datetime import date
from pathlib import Path

SITE = "https://patrickshop.github.io"
out = Path(sys.argv[1])
version = sys.argv[2] if len(sys.argv) > 2 else ""
today = date.today().isoformat()

GENRES = {
    "Action & adventure": "Экшен и приключения", "Simulation": "Симуляторы", "Shooter": "Шутеры",
    "Strategy": "Стратегии", "Role playing": "Ролевые игры", "Multi-player Online Battle Arena": "MOBA",
    "Racing & flying": "Гонки и полёты", "Classics": "Классика", "Puzzle & trivia": "Головоломки",
    "Family & kids": "Семейные", "Fighting": "Файтинги", "Platformer": "Платформеры", "Other": "Другие",
    "Sports": "Спорт", "Card & board": "Карточные и настольные",
}
MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа",
          "сентября", "октября", "ноября", "декабря"]

esc = lambda s: html.escape(s or "", quote=True)


def normalize(s):
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[™®©]", "", s).replace("&", " and ")
    return re.sub(r"[^a-z0-9а-яё]+", " ", s).strip()


def slug(s):
    return normalize(s).replace(" ", "-") or "game"


def pretty(title):
    """Store titles carry edition and platform noise nobody searches for."""
    t = re.sub(r"[™®©]", "", title)
    t = re.sub(r"\s*\((Windows|PC|Windows PC)\)\s*$", "", t, flags=re.I)
    t = re.sub(r"\s+for Windows( 10| 11)?\s*$", "", t, flags=re.I)
    # Platform and bundle editions of one game share a page.
    for _ in range(2):
        t = re.sub(r"\s*[-–—:]?\s*(Standard Edition|Cross-Gen Bundle|Cross-Gen Edition|Digital|"
                   r"Xbox One Edition|Xbox Series X\|S( Edition)?|PC Edition|Windows( Edition| 10| 11)?|Game Pass Edition)\s*$",
                   "", t, flags=re.I)
    t = re.sub(r"\s*\(Game Preview\)", " (ранний доступ)", t, flags=re.I)
    return re.sub(r"\s{2,}", " ", t).strip()


def ru_date(iso):
    try:
        y, m, d = (int(x) for x in iso[:10].split("-"))
    except ValueError:
        return ""
    return f"{d} {MONTHS[m - 1]} {y}"


def store_url(gid, title):
    return f"https://www.xbox.com/en-US/games/store/{slug(title)}/{gid}"


def poster(url, w):
    return f"{url}?q=85&w={w}&h={round(w * 1.5)}" if url else ""


def sentence(text, limit):
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return cut[: end + 1] if end > limit * 0.5 else cut.rsplit(" ", 1)[0] + "…"


def plural(n, one, few, many):
    if n % 10 == 1 and n % 100 != 11:
        return one
    return few if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else many


# ---------- catalog ----------
data = json.loads((out / "data/gamepass.json").read_text(encoding="utf-8"))
media = {}
for f in sorted((out / "data/media").glob("*.json")):
    media.update(json.loads(f.read_text(encoding="utf-8")))
console, pc = set(data["console"]), set(data["pc"])
coming, leaving = set(data["coming"]), set(data["leaving"])

games = {}  # slug -> merged game
for gid in [*data["console"], *data["pc"], *data["coming"]]:
    if gid not in data["games"]:
        continue
    title, img, genre, release, *rest = data["games"][gid]
    compat = rest[0] if rest else []
    name = pretty(title)
    s = slug(re.sub(r"\s*\(ранний доступ\)", "", name))  # addresses stay Latin
    info = media.get(gid, {})
    g = games.setdefault(s, {"slug": s, "name": name, "ids": [], "one": False, "series": False, "pc": False,
                             "coming": True, "leaving": False, "img": img, "genre": genre, "release": release or "",
                             "desc": "", "developer": "", "publisher": "", "store": store_url(gid, title)})
    g["ids"].append(gid)
    if gid in console:
        g["one"] |= "ConsoleGen8" in compat
        g["series"] |= "ConsoleGen9" in compat
    g["pc"] |= gid in pc
    g["coming"] &= gid in coming and gid not in console and gid not in pc
    g["leaving"] |= gid in leaving
    if len(info.get("description") or "") > len(g["desc"]):
        g["desc"] = info["description"]
        g["developer"] = info.get("developer") or g["developer"]
        g["publisher"] = info.get("publisher") or g["publisher"]
        g["img"] = img or g["img"]
    if not g["release"] and release:
        g["release"] = release

for g in games.values():
    g["platforms"] = [p for p, on in (("Xbox Series X|S", g["series"]), ("Xbox One", g["one"]), ("ПК", g["pc"])) if on]
    g["url"] = f"/games/{g['slug']}"

catalog = sorted(games.values(), key=lambda g: g["name"].lower())
released = [g for g in catalog if not g["coming"] and g["release"] and "1990" < g["release"] <= today]
newest = sorted(released, key=lambda g: g["release"], reverse=True)


# ---------- shared page shell, taken from help.html ----------
def absolute(s):
    s = re.sub(r'(href|src)="(?!https?:|#|/|mailto:)([^"]+)"', r'\1="/\2"', s)
    return s


tpl = (out / "help.html").read_text(encoding="utf-8")
head_tpl = tpl[: tpl.index("</head>")]
body_open = tpl[tpl.index("<body"): tpl.index("<main>")]
tail = tpl[tpl.index('<div class="wrap return-offer">'):]
head_tpl = re.sub(r"<title>.*?</title>\n", "", head_tpl)
head_tpl = re.sub(r'<meta (name="description"|property="og:(title|description|url|type)")[^>]*>\n', "", head_tpl)
head_tpl = re.sub(r'<link rel="canonical"[^>]*>\n', "", head_tpl)
head_tpl = absolute(head_tpl)
body_open = absolute(body_open.replace(' aria-current="page"', "")).replace('class="inner help-page"', 'class="inner {cls}"')
tail = absolute(tail)


def page(path, title, description, body, cls, ld=None, image=None):
    meta = (f"<title>{esc(title)}</title>\n<meta name=\"description\" content=\"{esc(description)}\">\n"
            f"<link rel=\"canonical\" href=\"{SITE}{path}\">\n<meta property=\"og:type\" content=\"website\">\n"
            f"<meta property=\"og:title\" content=\"{esc(title)}\">\n<meta property=\"og:description\" content=\"{esc(description)}\">\n"
            f"<meta property=\"og:url\" content=\"{SITE}{path}\">\n")
    head = head_tpl.replace("<meta name=\"theme-color\"", meta + "<meta name=\"theme-color\"", 1)
    if image:
        head = re.sub(r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{esc(image)}">', head)
        head = re.sub(r'<meta property="og:image:(width|height|alt)"[^>]*>\n', "", head)
    if ld:
        head += '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>\n"
    return head + "</head>\n" + body_open.replace("{cls}", cls) + "<main>\n<div class=\"ice-line\" aria-hidden=\"true\"></div>\n" + body + tail


def tile(g, w=160):
    tag = "скоро" if g["coming"] else "уходит" if g["leaving"] else ""
    badge = f'<span class="gp-badge">{tag}</span>' if tag else ""
    return (f'<li><a href="{g["url"]}"><img src="{esc(poster(g["img"], w))}" alt="" width="{w}" height="{round(w * 1.5)}" '
            f'loading="lazy" decoding="async">{badge}<span>{esc(g["name"])}</span></a></li>')


def similar(g, n=8):
    same = [x for x in newest if x["genre"] == g["genre"] and x is not g]
    rest = [x for x in newest if x is not g and x not in same]
    start = sum(map(ord, g["slug"])) % max(1, len(same) - n) if len(same) > n else 0
    return (same[start:start + n] + rest)[:n]


# ---------- game pages ----------
(out / "games").mkdir(exist_ok=True)
crumbs_ld = lambda items: {"@type": "BreadcrumbList", "itemListElement": [
    {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(items)]}

for g in catalog:
    where = ", ".join(g["platforms"]) or "Xbox и ПК"
    genre = GENRES.get(g["genre"], g["genre"] or "")
    if g["coming"]:
        status, answer = "Скоро в Game Pass", (
            f"Пока нет, но {esc(g['name'])} скоро появится в каталоге Xbox Game Pass Ultimate"
            + (f" — выход {ru_date(g['release'])}" if g["release"] > today else "") + ". Подписку можно оформить заранее.")
    elif g["leaving"]:
        status, answer = "Скоро уйдёт из Game Pass", (
            f"Да, {esc(g['name'])} пока есть в Xbox Game Pass Ultimate на {esc(where)}, но скоро покинет каталог. Успей пройти.")
    else:
        status, answer = "В Game Pass", (
            f"Да, {esc(g['name'])} входит в каталог Xbox Game Pass Ultimate на {esc(where)}. Отдельно покупать игру не нужно — она доступна по подписке.")
    facts = [("Платформы", where), ("Жанр", genre), ("Разработчик", g["developer"]),
             ("Издатель", g["publisher"]), ("Дата выхода", ru_date(g["release"]) if "1990" < g["release"] < "9000" else "")]
    facts_html = "".join(f"<div><dt>{k}</dt><dd>{esc(v)}</dd></div>" for k, v in facts if v)
    desc = esc(g["desc"]) if g["desc"] else "Описание появится позже."
    body = f"""<article class="wrap section game-page">
<nav class="crumbs" aria-label="Навигация"><a href="/catalog.html">Каталог игр</a><span aria-hidden="true">/</span><a href="/games/">Все игры Game Pass</a></nav>
<div class="gp-top">
<img class="gp-cover" src="{esc(poster(g['img'], 400))}" alt="{esc(g['name'])}" width="400" height="600" fetchpriority="high">
<div class="gp-head">
<p class="gp-status{' is-soon' if g['coming'] else ' is-leaving' if g['leaving'] else ''}">{status}</p>
<h1>{esc(g['name'])} в Game Pass</h1>
<p class="gp-meta">{esc(' · '.join(x for x in (genre, where) if x))}</p>
<div class="gp-answer"><h2>Есть ли {esc(g['name'])} в Game Pass?</h2><p>{answer}</p></div>
<div class="gp-actions"><a class="btn primary" href="/index.html#prices">Выбрать срок Game Pass Ultimate</a><a class="more" href="{esc(g['store'])}" target="_blank" rel="noopener">Игра на xbox.com<svg aria-hidden="true"><use href="#arrow"/></svg></a></div>
<p class="gp-channel"><svg aria-hidden="true"><use href="#tg"/></svg>Что пришло в Game Pass и что скоро уйдёт — каждый день в <a href="https://t.me/patrickshopxbox" target="_blank" rel="noopener">нашем Telegram-канале</a></p>
</div>
</div>
<div class="gp-about">
<section><h2>Об игре</h2><p>{desc}</p></section>
<dl class="gp-facts">{facts_html}</dl>
</div>
<section class="gp-more"><h2>Ещё в Game Pass</h2><ul class="gp-grid">{''.join(tile(x) for x in similar(g))}</ul>
<a class="more" href="/games/">Все игры списком<svg aria-hidden="true"><use href="#chev"/></svg></a></section>
</article>
"""
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "VideoGame", "name": g["name"], "url": SITE + g["url"], "image": poster(g["img"], 600),
         "description": sentence(g["desc"], 300), "genre": genre, "gamePlatform": g["platforms"],
         **({"author": {"@type": "Organization", "name": g["developer"]}} if g["developer"] else {}),
         **({"publisher": {"@type": "Organization", "name": g["publisher"]}} if g["publisher"] else {}),
         **({"datePublished": g["release"][:10]} if "1990" < g["release"] < "9000" else {})},
        crumbs_ld([("Каталог игр", "/catalog.html"), ("Все игры Game Pass", "/games/"), (g["name"], g["url"])])]}
    lead = ("скоро в Xbox Game Pass" if g["coming"] else f"в Xbox Game Pass Ultimate на {where}")
    description = f"{g['name']} {lead}. " + sentence(g["desc"], 150 - len(g["name"]) - len(lead))
    (out / "games" / f"{g['slug']}.html").write_text(
        page(g["url"], f"{g['name']} в Game Pass — есть ли в подписке · PatrickShop", description, body, "game-page-body",
             ld, poster(g["img"], 600)), encoding="utf-8")

# ---------- all games ----------
groups = {}
for g in catalog:
    first = g["name"][:1].upper()
    groups.setdefault(first if first.isalpha() else "0–9", []).append(g)
letters = sorted(groups, key=lambda k: (k != "0–9", k))


def item(g):
    tags = "".join(f'<span class="gp-tag">{t}</span>' for t in (("скоро",) if g["coming"] else ()) + (("уходит",) if g["leaving"] else ()))
    plat = " · ".join(p.replace("Xbox Series X|S", "Series X|S") for p in g["platforms"])
    return f'<li><a href="{g["url"]}">{esc(g["name"])}</a>{tags}<small>{esc(plat)}</small></li>'


soon = [g for g in catalog if g["coming"]]
going = [g for g in catalog if g["leaving"]]
total = sum(1 for g in catalog if not g["coming"])
upd = ru_date(data.get("updated", today))
shelves = ""
for title, anchor, items in (("Скоро в Game Pass", "soon", soon), ("Скоро уйдут из Game Pass", "leaving", going),
                             ("Новое в каталоге", "new", newest[:12])):
    if items:
        shelves += f'<section class="gp-more" id="{anchor}"><h2>{title}</h2><ul class="gp-grid">{"".join(tile(x) for x in items)}</ul></section>\n'
nav = "".join(f'<a href="#l-{i}">{esc(k)}</a>' for i, k in enumerate(letters))
lists = "".join(f'<section class="gp-letter" id="l-{i}"><h2>{esc(k)}</h2><ul>{"".join(item(g) for g in groups[k])}</ul></section>'
                for i, k in enumerate(letters))
body = f"""<article class="wrap section game-page all-games">
<nav class="crumbs" aria-label="Навигация"><a href="/catalog.html">Каталог игр</a><span aria-hidden="true">/</span><span>Все игры</span></nav>
<h1>Все игры Xbox Game Pass</h1>
<p class="gp-lead">{total} {plural(total, 'игра', 'игры', 'игр')} в каталоге Game Pass Ultimate для Xbox и ПК, а также новинки, которые скоро выйдут, и игры, которые скоро уйдут. Каталог обновляется автоматически по данным Microsoft, последний раз — {upd}.</p>
<div class="gp-actions"><a class="btn primary" href="/index.html#prices">Выбрать срок Game Pass Ultimate</a><a class="more" href="/catalog.html">Поиск по каталогу<svg aria-hidden="true"><use href="#chev"/></svg></a></div>
{shelves}<nav class="gp-letters" aria-label="По алфавиту">{nav}</nav>
{lists}
</article>
"""
(out / "games/index.html").write_text(page(
    "/games/", "Все игры Xbox Game Pass — список, новинки и что уходит · PatrickShop",
    f"Полный список игр Xbox Game Pass Ultimate: {total} игр для Xbox Series X|S, Xbox One и ПК. Что скоро выйдет и что скоро уйдёт из каталога.",
    body, "game-page-body", {"@context": "https://schema.org", **crumbs_ld([("Каталог игр", "/catalog.html"), ("Все игры Game Pass", "/games/")])}),
    encoding="utf-8")

# ---------- links for the catalog dialog ----------
# The home page shelf needs six games, not the whole 200 KB catalog: give it its own small file.
PICKS = ["9NP1P1WFS0LB", "9NKX70BBCDRN", "9N116V0599HB", "9P4NJFH17MRT", "9PH9X0760B0T", "9NXVC0482QS5"]
_avail = set(data["console"]) | set(data["pc"])
_pick_ids = [i for i in dict.fromkeys(PICKS + data["console"]) if i in _avail and len(data["games"].get(i, [])) > 1
             and data["games"][i][1]][:6]
(out / "data/picks.json").write_text(json.dumps([[i, data["games"][i][0], data["games"][i][1]] for i in _pick_ids],
                                                ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
(out / "data/slugs.json").write_text(json.dumps({gid: g["slug"] for g in catalog for gid in g["ids"]},
                                                separators=(",", ":")), encoding="utf-8")

# ---------- numbers and game shelves on the landing pages ----------
counts = {"total": total, "pc": sum(1 for g in catalog if g["pc"] and not g["coming"]),
          "series": sum(1 for g in catalog if g["series"] and not g["coming"]),
          "one": sum(1 for g in catalog if g["one"] and not g["coming"])}
shelf = {"new": newest[:8], "pc-new": [g for g in newest if g["pc"]][:8],
         "console-new": [g for g in newest if g["series"]][:8], "soon": soon[:8], "leaving": going[:8]}
for f in out.glob("*.html"):
    s = f.read_text(encoding="utf-8")
    s2 = re.sub(r'(<span data-count="(\w+)">)[^<]*(</span>)', lambda m: f"{m[1]}{counts[m[2]]} {plural(counts[m[2]], 'игра', 'игры', 'игр')}{m[3]}" if m[2] in counts else m[0], s)
    s2 = re.sub(r'(<ul class="gp-grid" data-games="([\w-]+)">)</ul>',
                lambda m: m[1] + "".join(tile(x) for x in shelf.get(m[2], [])) + "</ul>", s2)
    if s2 != s:
        f.write_text(s2, encoding="utf-8")

# ---------- versions for the new pages ----------
if version:
    for f in (out / "games").glob("*.html"):
        s = f.read_text(encoding="utf-8")
        f.write_text(re.sub(r'(href|src)="(/[a-z-]+\.(css|js))"', rf'\1="\2?v={version}"', s), encoding="utf-8")

# ---------- short addresses: /xbox instead of /xbox.html ----------
# GitHub Pages serves /xbox from xbox.html, so links, canonical addresses and the sitemap drop ".html".
def short(text):
    text = re.sub(r'(href=")(/?)index\.html', lambda m: m[1] + "/", text)
    text = re.sub(r'(href=")(/?)((?:games/)?[a-z0-9-]+)\.html', r"\1\2\3", text)
    return re.sub(r"(patrickshop\.github\.io/)index\.html", r"\1", re.sub(
        r"(patrickshop\.github\.io/(?:games/)?[a-z0-9-]+)\.html", r"\1", text))


for f in list(out.glob("*.html")) + list((out / "games").glob("*.html")):
    s = f.read_text(encoding="utf-8")
    s2 = short(s)
    if s2 != s:
        f.write_text(s2, encoding="utf-8")

# ---------- sitemap, change tracking ----------
try:
    with urllib.request.urlopen(SITE + "/pages.json", timeout=20) as r:
        before = json.load(r)
except Exception:
    before = {}

skip = {"404.html"}
urls = []
for f in sorted(out.glob("*.html")) + sorted((out / "games").glob("*.html")):
    if f.name in skip or f.name.startswith(("yandex_", "google")):  # search engine ownership files
        continue
    rel = f.relative_to(out).as_posix()
    path = "/" if rel == "index.html" else "/games/" if rel == "games/index.html" else "/" + re.sub(r"\.html$", "", rel)
    text = re.sub(r"\?v=[0-9a-f]+", "", f.read_text(encoding="utf-8"))
    canon = re.search(r'<link rel="canonical" href="([^"]+)"', text)
    # A page that names another page as the main one (/xbox → home) stays out of the sitemap,
    # but search engines are still told it changed, so they notice the new main address sooner.
    own = not canon or canon.group(1).rstrip("/") == (SITE + path).rstrip("/")
    urls.append((path, hashlib.sha1(text.encode()).hexdigest()[:16], own))

pages, changed, rows = {}, [], []
for path, h, own in urls:
    old = before.get(path) or {}
    mod = old.get("lastmod") if old.get("hash") == h else today
    if old.get("hash") != h:
        changed.append(SITE + path)
    pages[path] = {"hash": h, "lastmod": mod}
    if not own:
        continue
    pri = "1.0" if path == "/" else "0.9" if path in ("/catalog", "/games/") else "0.5" if path.startswith("/games/") else "0.8"
    if path == "/privacy":
        pri = "0.2"
    rows.append(f"  <url><loc>{SITE}{path}</loc><lastmod>{mod}</lastmod><priority>{pri}</priority></url>")

(out / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                 + "\n".join(rows) + "\n</urlset>\n", encoding="utf-8")
(out / "pages.json").write_text(json.dumps(pages, separators=(",", ":")), encoding="utf-8")
(out.parent / "indexnow-urls.txt").write_text("\n".join(changed), encoding="utf-8")
print(f"{len(catalog)} game pages, {len(rows)} urls in sitemap, {len(changed)} changed")
