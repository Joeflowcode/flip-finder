# Flip scan (Cursor)

Scans Salem-area Craigslist for easy eBay / local flips and garage/estate sales, then builds a Google Maps driving route from your house.

Does **not** email or text sellers. Does **not** invent eBay prices. If sold pages fail (captcha), it says `no sold comps found`.

## Run

```bash
cd flip-scan
python3 scan_flips.py --no-ebay
```

Open `out/route-url.txt` or the Maps link in `out/flips-YYYY-MM-DD.md`.

Flags:

```bash
python3 scan_flips.py --no-ebay          # skip sold lookup (faster, fewer blocks)
python3 scan_flips.py --max-stops 5
python3 scan_flips.py --min-score 4
```

## Data sources

1. Craigslist RSS (fast when allowed)
2. **jsonsearch** API (fallback when RSS 403s)
3. Static HTML on search pages (last resort)

## Edit for your market

Top of `scan_flips.py`: `HOME`, `CL_SITE`, `POSTAL`, `SEARCH_MILES`, keyword lists.

Stdlib only. Python 3.10+.
