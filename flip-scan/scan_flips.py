#!/usr/bin/env python3
"""Scan local Craigslist for easy flips + garage sales, then build a Google Maps route.

  python3 scan_flips.py
  python3 scan_flips.py --no-ebay
  python3 scan_flips.py --max-stops 7 --min-score 4

Never contacts sellers. Never invents eBay sold prices.
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

HOME = "1980 Madras St SE, Salem, OR 97306"
CL_SITE = "https://salem.craigslist.org"
POSTAL = "97306"
SEARCH_MILES = 35

SKIP_CITIES = ("portland", "beaverton", "hillsboro", "gresham", "vancouver wa")

CATEGORIES = {
    "zip": "free",
    "gms": "garage/estate",
    "vga": "video games",
    "ele": "electronics",
    "tla": "tools",
    "tag": "toys/games",
    "pho": "photo",
    "jwl": "jewelry",
}

FLIP_KEYWORDS = (
    "lego", "pokemon", "nintendo", "playstation", "xbox", "sega", "gamecube",
    "n64", "game boy", "gameboy", "switch", "crt", "dewalt", "milwaukee",
    "makita", "snap-on", "craftsman", "hot wheels", "tonka", "diecast",
    "vintage", "camera", "canon", "nikon", "guitar", "amp", "vinyl",
    "gold", "sterling", "925", "pyrex", "toolbox", "packout", "m18", "m12", "20v",
    "estate", "multi-family", "multi family", "huge", "tools", "electronics",
    "ham", "radio", "antique", "collectible", "flea", "treasure", "opal",
)

SKIP_KEYWORDS = (
    "wanted", "looking for", "looking to buy", "iso ", "mattress", "couch", "sofa",
    "recliner", "sectional", "crib", "car seat", "stroller",
    "free kittens", "chickens", "rooster", "cockerel", "boxes for moving",
)

# Bogus mapaddress fragments from bad HTML parsing
BAD_ADDRESS = re.compile(
    r"^(NA|2026 craigslist|\d{4} after|OPENING DAY|Saturday, August)",
    re.I,
)

GARAGE_HINTS = ("garage", "yard sale", "estate sale", "moving sale", "multi-family")

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
)
TIMEOUT = 25
PAUSE = (0.5, 1.2)

OUT_DIR = Path(__file__).resolve().parent / "out"


@dataclass
class Listing:
    title: str
    url: str
    price: str
    category: str
    location: str = ""
    posted: str = ""
    snippet: str = ""
    address: str = ""
    hours: str = ""
    score: int = 0
    ebay_sold: str = "no sold comps found"
    ebay_query: str = ""
    why: str = ""
    verdict: str = "SKIP"
    is_garage: bool = False


def fetch(url: str) -> tuple[int, str]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/rss+xml,application/json,*/*;q=0.9",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            raw = resp.read()
            charset = resp.headers.get_content_charset() or "utf-8"
            return resp.status, raw.decode(charset, errors="replace")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace") if e.fp else ""
        return e.code, body
    except Exception as e:
        return 0, str(e)


def pause() -> None:
    time.sleep(random.uniform(*PAUSE))


# ---------------------------------------------------------------------------
# Craigslist sources
# ---------------------------------------------------------------------------

def rss_url(cat: str) -> str:
    q = urllib.parse.urlencode(
        {"format": "rss", "postal": POSTAL, "search_distance": str(SEARCH_MILES)}
    )
    return f"{CL_SITE}/search/{cat}?{q}"


def jsonsearch_url(cat: str) -> str:
    q = urllib.parse.urlencode({"postal": POSTAL, "search_distance": str(SEARCH_MILES)})
    return f"{CL_SITE}/jsonsearch/{cat}?{q}"


def html_search_url(cat: str) -> str:
    q = urllib.parse.urlencode(
        {"postal": POSTAL, "search_distance": str(SEARCH_MILES), "sort": "date"}
    )
    return f"{CL_SITE}/search/{cat}?{q}"


def parse_rss(xml_text: str, category: str) -> list[Listing]:
    listings: list[Listing] = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return listings
    items = root.findall("item") or list(root.iter("item"))
    for item in items:
        title = _text(item, "title")
        link = _text(item, "link")
        desc = _text(item, "description")
        date = _text(item, "dc:date") or _text(item, "pubDate")
        if not title or not link:
            continue
        price, loc = split_cl_title(title)
        listings.append(
            Listing(
                title=re.sub(r"\s+", " ", title).strip(),
                url=link.split("?")[0],
                price=price,
                category=category,
                location=loc,
                posted=date,
                snippet=strip_html(desc)[:280],
            )
        )
    return listings


def _text(el: ET.Element, tag: str) -> str:
    child = el.find(tag) or el.find(tag.split(":")[-1])
    return (child.text or "").strip() if child is not None else ""


def split_cl_title(title: str) -> tuple[str, str]:
    price = "Free" if title.lower().startswith("free") else "?"
    m = re.search(r"\$[\d,]+(?:\.\d{2})?", title)
    if m:
        price = m.group(0)
    loc = ""
    loc_m = re.search(r"\(([^)]+)\)\s*$", title)
    if loc_m:
        loc = loc_m.group(1).strip()
    return price, loc


def strip_html(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s or "")).strip()


def flatten_jsonsearch(data) -> list[dict]:
    posts: list[dict] = []

    def walk(x):
        if isinstance(x, list):
            for i in x:
                walk(i)
        elif isinstance(x, dict) and ("PostingID" in x or "PostingTitle" in x):
            posts.append(x)
        elif isinstance(x, dict):
            for v in x.values():
                walk(v)

    walk(data)
    return posts


def parse_jsonsearch(body: str, category: str) -> list[Listing]:
    listings: list[Listing] = []
    try:
        data = json.loads(body)
    except json.JSONDecodeError:
        return listings
    for p in flatten_jsonsearch(data):
        title = (p.get("PostingTitle") or "").strip()
        url = (p.get("PostingURL") or "").strip()
        if not title or not url:
            continue
        price = p.get("price") or p.get("Ask") or "?"
        if price in ("", None):
            price = "Free" if category == "free" else "?"
        loc = (p.get("Location") or p.get("City") or "").strip()
        listings.append(
            Listing(
                title=title,
                url=url.split("?")[0],
                price=str(price) if price != "?" else "?",
                category=category,
                location=loc,
            )
        )
    return listings


class StaticSearchParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.items: list[dict] = []
        self._in_result = False
        self._in_title = self._in_price = self._in_loc = False
        self._href = self._title = self._price = self._loc = ""

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = dict(attrs)
        cls = ad.get("class") or ""
        if tag == "li" and "cl-static-search-result" in cls:
            self._in_result = True
            self._href = self._title = self._price = self._loc = ""
        if not self._in_result:
            return
        if tag == "a" and ad.get("href"):
            self._href = ad["href"]
        if tag == "div":
            if cls == "title":
                self._in_title = True
            elif cls == "price":
                self._in_price = True
            elif cls == "location":
                self._in_loc = True

    def handle_endtag(self, tag: str) -> None:
        if tag == "li" and self._in_result:
            if self._href and self._title:
                self.items.append(
                    {
                        "title": re.sub(r"\s+", " ", self._title).strip(),
                        "url": self._href,
                        "price": self._price.strip(),
                        "location": re.sub(r"\s+", " ", self._loc).strip(),
                    }
                )
            self._in_result = False
        if tag == "div":
            self._in_title = self._in_price = self._in_loc = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self._title += data
        elif self._in_price:
            self._price += data
        elif self._in_loc:
            self._loc += data


def parse_static_html(html: str, category: str) -> list[Listing]:
    p = StaticSearchParser()
    p.feed(html)
    out: list[Listing] = []
    for it in p.items:
        price = it["price"] or ("Free" if category == "free" else "?")
        out.append(
            Listing(
                title=it["title"],
                url=it["url"].split("?")[0],
                price=price,
                category=category,
                location=it["location"],
            )
        )
    return out


def fetch_category(cat: str, label: str) -> tuple[list[Listing], str | None]:
    """Try RSS → jsonsearch → static HTML."""
    url = rss_url(cat)
    status, body = fetch(url)
    pause()
    if status == 200 and ("<item" in body.lower() or "<rdf" in body.lower()):
        batch = parse_rss(body, label)
        if batch:
            return batch, None

    url = jsonsearch_url(cat)
    status, body = fetch(url)
    pause()
    if status == 200 and body.strip().startswith(("[", "{")):
        batch = parse_jsonsearch(body, label)
        if batch:
            return batch, f"{label}: used jsonsearch (RSS HTTP {status if status != 200 else 'empty'})"

    url = html_search_url(cat)
    status, body = fetch(url)
    pause()
    if status == 200:
        batch = parse_static_html(body, label)
        if batch:
            return batch, f"{label}: used static HTML (RSS blocked)"

    return [], f"{label}: all sources failed (last HTTP {status}) {url}"


# ---------------------------------------------------------------------------
# Enrichment
# ---------------------------------------------------------------------------

class PostingParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.body: list[str] = []
        self.mapaddr: list[str] = []
        self._body = False
        self._map = False
        self._depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = dict(attrs)
        iid = ad.get("id") or ""
        cls = ad.get("class") or ""
        if iid == "postingbody":
            self._body = True
            self._depth = 1
        elif self._body:
            self._depth += 1
        if "mapaddress" in cls:
            self._map = True

    def handle_endtag(self, tag: str) -> None:
        if self._body:
            self._depth -= 1
            if self._depth <= 0:
                self._body = False
        if tag in ("div", "p", "span") and self._map:
            self._map = False

    def handle_data(self, data: str) -> None:
        if self._body:
            self.body.append(data)
        if self._map:
            self.mapaddr.append(data)


MAPADDR_RE = re.compile(r'class="[^"]*mapaddress[^"]*"[^>]*>([^<]+)', re.I)
HOURS_RE = re.compile(
    r"((?:mon|tue|wed|thu|fri|sat|sun|today|hours?|open)[^.<]{0,100}"
    r"\d{1,2}\s*(?::\d{2})?\s*(?:am|pm)[^.<]{0,60})",
    re.I,
)


def enrich_listing(listing: Listing) -> Listing:
    status, html = fetch(listing.url)
    pause()
    if status != 200 or not html:
        return listing

    pp = PostingParser()
    try:
        pp.feed(html)
    except Exception:
        pass

    body = re.sub(r"\s+", " ", "".join(pp.body)).strip()
    body = re.sub(r"^.*?QR Code Link to This Post", "", body, flags=re.I)
    listing.snippet = body[:400]

    map_raw = re.sub(r"\s+", " ", "".join(pp.mapaddr)).strip()
    mm = MAPADDR_RE.search(html)
    if mm and not map_raw:
        map_raw = mm.group(1).strip()
    map_raw = re.sub(r"\s*google map.*$", "", map_raw, flags=re.I).strip()

    if map_raw and not BAD_ADDRESS.search(map_raw):
        listing.address = map_raw
        if listing.location and listing.location.lower() not in listing.address.lower():
            listing.address = f"{listing.address}, {listing.location}"
        if "OR" not in listing.address.upper() and "oregon" not in listing.address.lower():
            listing.address = f"{listing.address}, OR"

    hm = HOURS_RE.search(body) or HOURS_RE.search(html)
    if hm:
        listing.hours = hm.group(1).strip()[:140]

    if listing.price in ("?", ""):
        pm = re.search(r'itemprop="price"\s+content="([^"]+)"', html)
        if pm:
            listing.price = pm.group(1)
    return listing


# ---------------------------------------------------------------------------
# Scoring
# ---------------------------------------------------------------------------

def score(listing: Listing) -> Listing:
    text = f"{listing.title} {listing.snippet} {listing.location}".lower()
    if any(k in text for k in SKIP_KEYWORDS):
        listing.score = -10
        listing.why = "skip keyword"
        listing.verdict = "SKIP"
        return listing
    if any(c in (listing.location or "").lower() for c in SKIP_CITIES):
        listing.score = -5
        listing.why = "out of area"
        listing.verdict = "SKIP"
        return listing

    hits = [k for k in FLIP_KEYWORDS if k in text]
    listing.score = len(hits) * 3
    listing.is_garage = listing.category == "garage/estate" or any(
        h in text for h in GARAGE_HINTS
    )
    if listing.is_garage:
        listing.score += 2
    if any(w in text for w in ("lot", "tons of", "huge", "multi")):
        listing.score += 2
    if listing.price in ("Free", "$0", "free", "0"):
        listing.score += 1

    pm = re.search(r"\$(\d+)", listing.price or "")
    if pm:
        n = int(pm.group(1))
        if 1 <= n <= 60 and hits:
            listing.score += 3
        elif n >= 400:
            listing.score -= 2

    listing.why = ", ".join(hits[:6]) if hits else (
        "garage/estate volume" if listing.is_garage else "weak flip signal"
    )
    listing.verdict = "GO" if listing.score >= 6 else ("BUY" if listing.score >= 4 else "SKIP")
    return listing


def ebay_sold_hint(listing: Listing) -> Listing:
    query = re.sub(r"\s+", " ", re.sub(r"[^\w\s\-]", " ", listing.title))
    query = re.sub(
        r"\b(for sale|fs|lot of|huge|estate|garage sale)\b", "", query, flags=re.I
    ).strip()[:80]
    listing.ebay_query = query
    if not query or listing.score < 4:
        return listing

    url = "https://www.ebay.com/sch/i.html?" + urllib.parse.urlencode(
        {"_nkw": query, "LH_Sold": 1, "LH_Complete": 1, "_ipg": 20, "_sop": 13}
    )
    status, html = fetch(url)
    pause()
    if status != 200 or "Security Measure" in html or "captcha" in html.lower():
        listing.ebay_sold = "no sold comps found"
        return listing
    prices = [
        int(p.replace(",", ""))
        for p in re.findall(r"\$([0-9,]{1,6})(?:\.\d{2})?", html)
    ]
    prices = [p for p in prices if 5 <= p <= 2000]
    if len(prices) < 3:
        listing.ebay_sold = "no sold comps found"
        return listing
    prices.sort()
    lo, hi = prices[0], prices[-1]
    mid = prices[len(prices) // 2]
    listing.ebay_sold = f"${lo}–${hi} (median ~${mid}) from public sold page"
    return listing


# ---------------------------------------------------------------------------
# Route
# ---------------------------------------------------------------------------

def maps_url(origin: str, stops: list[str]) -> str:
    if not stops:
        q = urllib.parse.quote(origin)
        return f"https://www.google.com/maps/search/?api=1&query={q}"
    stops = stops[:10]
    dest = stops[-1]
    via = stops[:-1]
    parts = {
        "api": "1",
        "origin": origin,
        "destination": dest,
        "travelmode": "driving",
    }
    if via:
        parts["waypoints"] = "|".join(via)
    return "https://www.google.com/maps/dir/?" + urllib.parse.urlencode(parts, safe="|,")


def has_street_address(addr: str) -> bool:
    if not addr or BAD_ADDRESS.search(addr):
        return False
    return bool(re.search(r"\d{1,6}\s+\w", addr))


def pick_route_stops(listings: list[Listing], max_stops: int) -> list[Listing]:
    with_addr = [
        l
        for l in listings
        if has_street_address(l.address) and l.score >= 2 and l.verdict != "SKIP"
    ]
    garages = [l for l in with_addr if l.is_garage]
    pickups = [l for l in with_addr if not l.is_garage]
    garages.sort(key=lambda l: l.score, reverse=True)
    pickups.sort(key=lambda l: l.score, reverse=True)
    chosen: list[Listing] = []
    seen: set[str] = set()
    for l in garages + pickups:
        key = l.address.lower()
        if key in seen:
            continue
        seen.add(key)
        chosen.append(l)
        if len(chosen) >= max_stops:
            break
    return chosen


# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------

def render_markdown(
    hits: list[Listing],
    route_listings: list[Listing],
    route: str,
    errors: list[str],
    notes: list[str],
) -> str:
    now = datetime.now().astimezone()
    lines = [
        f"# Flip scan — {now.strftime('%a %b %d %Y %I:%M %p').lstrip()}",
        "",
        f"Home: {HOME}",
        f"Hits scoring ≥ threshold: {len(hits)}",
        "",
    ]
    if notes:
        lines += ["## Notes", ""] + [f"- {n}" for n in notes] + [""]

    lines += [
        "## Today's route",
        "",
        f"[Open in Google Maps]({route})",
        "",
    ]
    if route_listings:
        for i, l in enumerate(route_listings, 1):
            pin = l.address or l.location or "(no street)"
            hrs = f" — {l.hours}" if l.hours else ""
            lines.append(f"{i}. **{l.title}** — {l.price}{hrs} — {pin}")
            lines.append(f"   {l.url}")
            lines.append(f"   **{l.verdict}** · {l.why} · eBay: {l.ebay_sold}")
            lines.append("")
    else:
        lines.append("_No pin-able addresses in this run._")
        lines.append("")

    lines += ["## Other hits (not on the route)", ""]
    routed = {l.url for l in route_listings}
    extras = [l for l in hits if l.url not in routed and l.verdict != "SKIP"][:25]
    if not extras:
        lines.append("_None._")
    for l in extras:
        lines.append(
            f"- **{l.verdict}** [{l.title}]({l.url}) — {l.price} ({l.location or '?'}) · {l.why}"
        )
    if errors:
        lines += ["", "## Fetch errors", ""] + [f"- {e}" for e in errors]
    lines.append("")
    return "\n".join(lines)


def run(args: argparse.Namespace) -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    all_listings: list[Listing] = []
    errors: list[str] = []
    notes: list[str] = []

    print(f"Scanning {CL_SITE} within {SEARCH_MILES} mi of {POSTAL}…")
    used_fallback = False
    for cat, label in CATEGORIES.items():
        batch, err = fetch_category(cat, label)
        if batch:
            print(f"  {label}: {len(batch)} posts")
            all_listings.extend(batch)
            if err:
                notes.append(err)
                used_fallback = True
        elif err:
            errors.append(err)
            print(f"  ! {label}: {err}")

    if used_fallback:
        notes.append("Craigslist RSS often 403s from datacenter IPs; jsonsearch/static HTML used.")

    uniq: dict[str, Listing] = {}
    for l in all_listings:
        uniq[l.url] = l
    listings = [score(l) for l in uniq.values()]
    listings = [l for l in listings if l.score > 0]
    listings.sort(key=lambda l: l.score, reverse=True)

    top = listings[: max(args.enrich, args.max_stops * 3)]
    print(f"Opening top {len(top)} posts for addresses…")
    for l in top:
        enrich_listing(l)
        if args.ebay:
            ebay_sold_hint(l)

    hits = [l for l in listings if l.score >= args.min_score]
    route_listings = pick_route_stops(hits, args.max_stops)
    stops = []
    for l in route_listings:
        pin = l.address
        if pin and "OR" not in pin.upper():
            pin = f"{pin}, OR"
        stops.append(pin)

    route = maps_url(HOME, stops)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    md_path = OUT_DIR / f"flips-{stamp}.md"
    json_path = OUT_DIR / f"flips-{stamp}.json"
    url_path = OUT_DIR / "route-url.txt"

    md = render_markdown(hits, route_listings, route, errors, notes)
    md_path.write_text(md, encoding="utf-8")
    json_path.write_text(
        json.dumps(
            {
                "home": HOME,
                "generated": datetime.now(timezone.utc).isoformat(),
                "maps_url": route,
                "errors": errors,
                "notes": notes,
                "hits": [asdict(l) for l in hits[:50]],
                "route": [asdict(l) for l in route_listings],
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    url_path.write_text(route + "\n", encoding="utf-8")

    print()
    print(md)
    print(f"\nWrote {md_path}")
    print(f"Maps: {route}")
    return 0 if hits or not errors else 1


def main() -> int:
    p = argparse.ArgumentParser(description="Craigslist flip scan + Google Maps route")
    p.add_argument("--max-stops", type=int, default=7)
    p.add_argument("--min-score", type=int, default=3)
    p.add_argument("--enrich", type=int, default=20)
    p.add_argument("--no-ebay", dest="ebay", action="store_false")
    p.set_defaults(ebay=True)
    return run(p.parse_args())


if __name__ == "__main__":
    sys.exit(main())
