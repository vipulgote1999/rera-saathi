#!/usr/bin/env python3
"""Extract Maharashtra ASR (Annual Statement of Rates / Ready Reckoner)
guidance values for curated Pune areas from the official eASR portal
(easr.igrmaharashtra.gov.in, Department of Registration & Stamps).

Method: drives the portal's own ASPX cascading dropdowns
(district -> taluka -> village/zone) with stdlib urllib + cookies,
then parses the published rates table. No data is taken from any
third-party mirror. Rates are government GUIDANCE values for stamp
duty (Rs per sq. metre), not market prices.

Usage:  python3 tools/extract-asr.py [--out js/asr-data.js]
Regenerate yearly when ASR rates are revised (usually 1 April).
"""
import http.cookiejar
import json
import re
import sys
import urllib.parse
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}
BASE = "https://easr.igrmaharashtra.gov.in/eASRCommon.aspx?hDistName=Pune"
cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

DIST = "ctl00$ContentPlaceHolder5$ddlDistrict"
TAL = "ctl00$ContentPlaceHolder5$ddlTaluka"
VIL = "ctl00$ContentPlaceHolder5$ddlVillage"
YEAR = "ctl00$ContentPlaceHolder5$ddlYear"

# (display name, taluka Marathi label, village/zone Marathi search fragment)
TARGETS = [
    ("Moshi", "हवेली", "मोशी"),
    ("Borhadewadi", "हवेली", "बो-हाडवाडी"),
    ("Undri", "हवेली", "उंड्री"),
    ("Baner", "हवेली", "बाणेर"),
    ("Kharadi", "हवेली", "खराडी"),
    ("Viman Nagar", "हवेली", "विमान"),
    ("Wagholi", "हवेली", "वाघोली"),
    ("Hinjewadi", "मुळशी", "हिंजवडी"),
    ("Wakad", "मुळशी", "वाकड"),
]

# The portal grid ships a demo row (open land 3, flats 4, shops 6) and a few
# rows with no flat rate at all. Real zone guidance is tens of thousands of
# Rs/sq m, so anything under this floor must never reach js/asr-data.js.
MIN_PLAUSIBLE_FLATS_PER_SQM = 1000


def fetch(url, data=None):
    r = urllib.request.Request(
        url,
        data=urllib.parse.urlencode(data).encode() if data is not None else None,
        headers=UA,
        method="POST" if data is not None else "GET",
    )
    with opener.open(r, timeout=60) as resp:
        return resp.read().decode("utf-8", "ignore")


def form_fields(html):
    fields = {}
    for m in re.finditer(r"<input[^>]*>", html):
        tag = m.group(0)
        name = re.search(r'name="([^"]*)"', tag)
        if not name:
            continue
        typ = re.search(r'type="([^"]*)"', tag)
        if typ and typ.group(1) in ("radio", "checkbox") and "checked" not in tag:
            continue
        val = re.search(r'value="([^"]*)"', tag)
        fields[name.group(1)] = val.group(1) if val else ""
    for m in re.finditer(r'<select[^>]*name="([^"]*)"[^>]*>(.*?)</select>', html, re.S):
        sel = re.search(r'<option[^>]*value="([^"]*)"[^>]*selected', m.group(2)) or re.search(
            r'<option[^>]*value="([^"]*)"', m.group(2)
        )
        fields[m.group(1)] = sel.group(1) if sel else ""
    return fields


def options(html, suffix):
    m = re.search(rf'<select[^>]*id="[^"]*{suffix}"[^>]*>(.*?)</select>', html, re.S)
    if not m:
        return []
    return re.findall(r'<option[^>]*value="([^"]*)"[^>]*>([^<]*)</option>', m.group(1))


def action_url(html):
    m = re.search(r'<form[^>]*action="([^"]*)"', html)
    return urllib.parse.urljoin(BASE, m.group(1) if m else "eASRCommon.aspx?hDistName=Pune")


def postback(html, target, overrides):
    data = form_fields(html)
    data["__EVENTTARGET"] = target
    data["__EVENTARGUMENT"] = ""
    data.update(overrides)
    return fetch(action_url(html), data)


class _TableParser:
    """Collect <tr> cell texts from the page's tables."""

    def __init__(self):
        self.rows = []
        self._row = None
        self._cell = None

    def feed(self, html_text):
        from html.parser import HTMLParser

        outer = self

        class P(HTMLParser):
            def handle_starttag(self, tag, attrs):
                if tag == "tr":
                    outer._row = []
                elif tag in ("td", "th") and outer._row is not None:
                    outer._cell = ""

            def handle_data(self, data):
                if outer._cell is not None:
                    outer._cell += data

            def handle_endtag(self, tag):
                if tag in ("td", "th") and outer._cell is not None and outer._row is not None:
                    outer._row.append(re.sub(r"\s+", " ", outer._cell).strip())
                    outer._cell = None
                elif tag == "tr" and outer._row is not None:
                    if any(outer._row):
                        outer.rows.append(outer._row)
                    outer._row = None

        P(convert_charrefs=True).feed(html_text)


def parse_rates(html):
    """Parse the ASR urban rates grid by its own Marathi headers.
    Columns as published: उपविभाग (subdivision) | खुली जमीन (open land) |
    निवासी सदनिका (residential/flats, one combined column in this grid) |
    ऑफ़ीस (office) | दुकाने (shops) | औद्योगिक (industrial) | एकक (unit).
    Positional sanity: shops > office > residential-flats > open land, and
    industrial is published as 0 (not applicable) in residential zones.
    """
    parser = _TableParser()
    parser.feed(html)
    header_idx = None
    col = {}
    for idx, row in enumerate(parser.rows):
        joined = " ".join(row)
        if "उपविभाग" in joined and "खुली जमीन" in joined:
            header_idx = idx
            for pos, cell in enumerate(row):
                if "उपविभाग" in cell:
                    col["subdivision"] = pos
                elif "खुली जमीन" in cell:
                    col["openLand"] = pos
                elif "निवासी" in cell:
                    col["residentialFlats"] = pos
                elif "ऑफ़ीस" in cell or "ऑफिस" in cell:
                    col["office"] = pos
                elif "दुकाने" in cell:
                    col["shops"] = pos
                elif "औद्योगिक" in cell:
                    col["industrial"] = pos
            break
    if header_idx is None:
        return []

    def num(cell):
        digits = re.sub(r"[^\d]", "", cell or "")
        if not digits:
            return None
        v = int(digits)
        return v or None  # portal publishes 0 for not-applicable

    rows = []
    for row in parser.rows[header_idx + 1:]:
        if len(row) <= max(col.values()):
            continue
        sub = row[col["subdivision"]]
        if not sub or sub == "SurveyNo":
            continue
        flats = num(row[col["residentialFlats"]]) if "residentialFlats" in col else None
        # Sample/demo rows and missing flat rates are not guidance.
        if flats is None or flats < MIN_PLAUSIBLE_FLATS_PER_SQM:
            continue
        rows.append(
            {
                "subdivision": sub[:160],
                "openLandPerSqm": num(row[col["openLand"]]) if "openLand" in col else None,
                "residentialFlatsPerSqm": flats,
                "officePerSqm": num(row[col["office"]]) if "office" in col else None,
                "shopsPerSqm": num(row[col["shops"]]) if "shops" in col else None,
                "industrialPerSqm": num(row[col["industrial"]]) if "industrial" in col else None,
            }
        )
    return rows


def main():
    out_path = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "js/asr-data.js"
    html = fetch(BASE)
    districts = {label.strip(): v for v, label in options(html, "ddlDistrict")}
    talukas_by_district = {}
    areas = []
    years = options(html, "ddlYear")
    year = years[0][0] if years else "unknown"
    for display, taluka_mr, fragment in TARGETS:
        talukas = {label.strip(): v for v, label in options(html, "ddlTaluka")}
        if taluka_mr not in talukas_by_district:
            # taluka options depend only on district (already Pune via query param);
            # the dropdowns are present on first load, so cache them directly.
            talukas_by_district[taluka_mr] = talukas
        if taluka_mr not in talukas:
            print(f"SKIP {display}: taluka {taluka_mr} not found", file=sys.stderr)
            continue
        _, html2 = None, postback(html, TAL, {DIST: districts.get("पुणे", ""), TAL: talukas[taluka_mr]})
        villages = options(html2, "ddlVillage")
        match = next((v for v, l in villages if fragment in l), None)
        if not match:
            print(f"SKIP {display}: village fragment {fragment} not in {taluka_mr} list", file=sys.stderr)
            continue
        _, html3 = None, postback(html2, VIL, {DIST: districts.get("पुणे", ""), TAL: talukas[taluka_mr], VIL: match})
        rows = parse_rates(html3)
        if not rows:
            print(f"SKIP {display}: no rates rows parsed", file=sys.stderr)
            continue
        print(f"OK {display}: {len(rows)} sub-rows")
        areas.append({"area": display, "taluka": taluka_mr, "rows": rows})
        html = html2  # keep session state warm; district/taluka re-posted each time

    import datetime

    meta = {
        "source": "Maharashtra Annual Statement of Rates (ASR / Ready Reckoner), Dept. of Registration & Stamps (IGR)",
        "url": "https://easr.igrmaharashtra.gov.in/",
        "year": year,
        "fetchedOn": datetime.date.today().isoformat(),
        "unit": "Rs per sq. metre (guidance value for stamp duty — NOT market price)",
        "areas": [a["area"] for a in areas],
    }
    body = f"""// GENERATED by tools/extract-asr.py — do not edit by hand.
// Source: {meta['source']}, {meta['url']}
// Year: {year}; fetched {meta['fetchedOn']}. {meta['unit']}.
export const ASR_META = {json.dumps(meta, ensure_ascii=False)};
export const ASR_AREAS = {json.dumps(areas, ensure_ascii=False)};
"""
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write(body)
    print(f"Wrote {len(areas)} areas to {out_path}")


if __name__ == "__main__":
    main()
