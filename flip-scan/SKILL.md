---
name: Flip sourcing scan
description: Use this when scanning Craigslist and garage/estate sales for resale and building a Google Maps day route.
---

# Flip sourcing scan

Scan local Craigslist (and garage/estate listings) for items that flip on eBay or Facebook Marketplace, then build a driving route for today.

## Constraints

- Do not email, text, or call sellers.
- Do not invent prices. Use public eBay sold/active pages only (`LH_Sold=1&LH_Complete=1`). If those pages captcha or 403, write `no sold comps found` and skip a max-offer number.
- Skip Portland-metro unless a lot is huge and clearly worth the drive.
- Prefer lots over singles. Skip broken furniture, mattresses, couches, clothes piles, household junk.

## Defaults (override if the user names another market)

- Home: 1980 Madras St SE, Salem, OR 97306
- Area: Salem, Keizer, Stayton, Lyons, Albany (~35 miles)
- Hunt: free (working electronics, tools, vintage smalls); for-sale (consoles, games, CRTs, vintage smalls, DeWalt/Milwaukee/Lego/cameras); garage/yard/estate sales mentioning those, or huge multi-family/estate lots.

## Steps

1. Try `python3 scan_flips.py --no-ebay` in this folder first. If listings look real, use that report and Maps URL.
2. If Craigslist 403s, browse:
   - `https://www.craigslist.org/search/area/salem` for `gms`, `zip`, `vga`, `tla`, `tag`, `ele`
   - Newest first. Open promising posts. Pull street address, hours, price, photos.
3. For priced hits, open a public eBay sold search. Quote a low–high range only from that page. Never guess.
4. Build today's route from **home**, garage/estate stops first (opening time order), then cheap pickups that have a street. Cap at 7 stops. Drop the farthest detour if the drive blows past a last-day close.
5. Give the user:
   - A Google Maps directions URL (`https://www.google.com/maps/dir/?api=1&origin=...&destination=...&waypoints=A|B&travelmode=driving`)
   - For each stop: link, price or Free / hours+address, sold range or `no sold comps found`, BUY/SKIP/GO, max offer only if comps loaded, why.
6. Stay quiet on junk. Only surface things worth leaving the house for.

## Maps URL shape

```
https://www.google.com/maps/dir/?api=1&origin=1980+Madras+St+SE,+Salem,+OR+97306&destination=LAST&waypoints=STOP1|STOP2&travelmode=driving
```
