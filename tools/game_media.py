"""Small lookup files for the game dialog. Images and videos stay on Microsoft CDNs."""
import json
import re
from html import unescape


def summarize(local):
    short = local.get('ShortDescription') or ''
    full = local.get('ProductDescription') or ''
    text = full if len(short) < 120 and len(full) > len(short) else short
    text = ' '.join(unescape(re.sub('<[^>]+>', ' ', text)).split())
    if len(text) > 680:
        end = max(text.rfind(ch, 160, 680) for ch in '.!?')
        text = text[:end+1] if end >= 0 else text[:675].rsplit(' ', 1)[0] + '…'
    return text


def trailer_url(url):
    # Xbox Store serves legacy Microsoft asset paths from its current video CDN.
    return url.replace('https://cdn-dynmedia-1.microsoft.com/', 'https://cdn.trailers.xboxservices.com/trailers/00000000-0000-0000-0000-000000000000/') if url else None


def collect(local):
    images = {}
    for image in local.get('Images') or []:
        url = image.get('Uri') or ''
        if url.startswith('//'):
            url = 'https:' + url
        if url.startswith('https://'):
            images.setdefault(image.get('ImagePurpose'), []).append(url)
    photos = list(dict.fromkeys(images.get('Screenshot', [])))[:6]
    art = next((images[k][0] for k in ('SuperHeroArt', 'BrandedKeyArt', 'TitledHeroArt') if k in images), '')
    videos = [v for v in local.get('CMSVideos') or [] if (v.get('HLS') or '').startswith('https://')]
    def rank(v):
        caption = (v.get('Caption') or '').lower()
        return (bool(re.search('launch|релиз|выходу|запуск', caption)), v.get('VideoPurpose') == 'HeroTrailer')
    video = max(videos, key=rank, default={})
    return dict(description=summarize(local), developer=local.get('DeveloperName'), publisher=local.get('PublisherName'),
                art=art, screens=photos, trailer=trailer_url(video.get('HLS')), title=local.get('ProductTitle'))


def update_media(ids, directory, get):
    groups = {}
    for start in range(0, len(ids), 20):
        batch = ','.join(ids[start:start+20])
        response = get('https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=' + batch + '&market=US&languages=ru-RU,en-US')
        for product in response.get('Products', []):
            key = product['ProductId']
            if product.get('LocalizedProperties') and re.fullmatch('[A-Z0-9]+', key):
                groups.setdefault(key[-1], {})[key] = collect(product['LocalizedProperties'][0])
    directory.mkdir(exist_ok=True)
    for suffix, items in groups.items():
        (directory / (suffix+'.json')).write_text(json.dumps(items, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    entries = [item for group in groups.values() for item in group.values()]
    print(len(entries), 'games;', sum(bool(v['trailer']) for v in entries), 'trailers;', sum(bool(v['screens']) for v in entries), 'galleries')
