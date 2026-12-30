#!/usr/bin/env python3
"""Validate content and build dist/pest-study.html.

Content layout:
  content/study.json           manual metadata + the practice card
  content/chapters/chNN.json   {"sections": [...]} for each chapter, merged in file-name order
  content/figures/*.svg        diagrams, referenced from a figure as "svgFile": "fig-1-1.svg"
  content/images/*.jpg|png     photo crops, referenced as "imgFile": "p4-thistle.jpg"
  content/narration.json       timing of the recorded narration (written by tools/narrate.py)

Usage: python3 tools/build.py
Fails loudly on any content error so a broken card never ships.
"""
import base64
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
# MANUAL=<name> builds another manual: its content is in manuals/<name>/ (same layout as content/), its page is
# dist/<name>-study.html and its recordings are in dist/audio-<name>/. Without it: the Core manual, as always.
import os
MANUAL = os.environ.get("MANUAL", "").strip()
CONTENT = ROOT / "manuals" / MANUAL if MANUAL else ROOT / "content"
TEMPLATE = ROOT / "app" / "template.html"
OUT = ROOT / "dist" / (f"{MANUAL}-study.html" if MANUAL else "pest-study.html")

errors, warnings = [], []
BLOCK_KINDS = ("h", "box", "p", "list", "ol", "fig", "gallery")
# Multiple-choice answers are shuffled on screen, so an explanation must never point at a choice by its
# letter ("so C is wrong") or position ("that last one"). It would point at the wrong choice after a shuffle.
BY_LETTER = re.compile(
    r"(?:\b(?i:choices?|options?)\s+\(?[A-F]\)?(?![a-z])"
    r"|\b[A-F]\)?,?\s+(?:and|or)\s+\(?[A-F]\b(?![a-z'])"
    r"|(?:^|[.!?:]\s+)[A-F]\s+(?:is|are|was|has|describes?|says?)\b"
    r"|(?:\bso|\bbut|\band|\bonly|\bsays)\s+[A-F]\b(?![a-z'°])"
    r"|\b(?i:that|the) (?i:last|first|second|third|fourth) (?i:one|choice|option|answer|statement)\b)")
MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def load():
    data = json.loads((CONTENT / "study.json").read_text(encoding="utf-8"))
    chapters = sorted((CONTENT / "chapters").glob("*.json"))
    merged = []
    for path in chapters:
        try:
            ch = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            err(f"{path.name}: invalid JSON: {e}")
            continue
        merged.extend(ch.get("sections", []))
    practice = [s for s in data.get("sections", []) if s.get("practice")]
    other = [s for s in data.get("sections", []) if not s.get("practice")]
    data["sections"] = other + merged + practice
    return data


def resolve_figures(s, where):
    for f in s.get("figures", []):
        if "svgFile" in f:
            path = CONTENT / "figures" / f.pop("svgFile")
            if not path.exists():
                err(f"{where}: missing {path.relative_to(ROOT)}")
                continue
            svg = path.read_text(encoding="utf-8").strip()
            svg = re.sub(r"<\?xml[^>]*\?>", "", svg)
            svg = re.sub(r">\s+<", "><", svg)
            f["svg"] = svg
        if "imgFile" in f:
            path = CONTENT / "images" / f.pop("imgFile")
            mime = MIME.get(path.suffix.lower())
            if not path.exists() or not mime:
                err(f"{where}: missing or unsupported image {path.relative_to(ROOT)}")
                continue
            f["img"] = f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


def check_text(where, t):
    if not isinstance(t, str) or not t.strip():
        err(f"{where}: empty sentence")
    elif len(t) > 1500:
        err(f"{where}: sentence over 1500 chars")
    elif t.count("**") % 2:
        err(f"{where}: unbalanced ** in {t[:60]!r}")


def check(data):
    sections = data.get("sections")
    if not isinstance(sections, list):
        err("sections must be a list")
        return
    sids, qids = set(), set()
    for s in sections:
        sid = s.get("id")
        where = f"section {sid!r}"
        if not sid or sid in sids:
            err(f"{where}: missing or duplicate id")
        sids.add(sid)
        for key in ("title", "chapter", "body", "questions"):
            if key not in s:
                err(f"{where}: missing {key}")
        pages = s.get("pages")
        if pages is not None and not (isinstance(pages, list) and 1 <= len(pages) <= 2 and all(isinstance(p, int) for p in pages)):
            err(f"{where}: pages must be null or [start, end] integers")
        if pages and len(pages) == 1:
            s["pages"] = [pages[0], pages[0]]
        resolve_figures(s, where)
        for f in s.get("figures", []):
            if not f.get("id"):
                err(f"{where}: a figure has no id (title {f.get('title')!r})")
        figs = {f.get("id"): f for f in s.get("figures", [])}
        used = set()
        lines = 0

        def fig_texts(fid):
            f = figs.get(fid)
            if not f:
                err(f"{where}: figure {fid!r} not defined")
                return []
            used.add(fid)
            if not (f.get("svg") or f.get("img") or f.get("photo")):
                err(f"{where}: figure {fid!r} needs svg, img, or a photo reference")
            return [f.get("title", "")] + f.get("explain", [])

        for b in s.get("body", []):
            kinds = [k for k in BLOCK_KINDS if k in b]
            texts = []
            if "box" in b:
                extra = [k for k in kinds if k not in ("box", "p", "list", "ol")]
                if extra or not any(k in b for k in ("p", "list", "ol")):
                    err(f"{where}: a box block takes a title plus p/list/ol, got {list(b)}")
                texts = [b["box"]] + b.get("p", []) + b.get("list", []) + b.get("ol", [])
            elif len(kinds) != 1:
                err(f"{where}: each body block needs exactly one of {BLOCK_KINDS}, got {list(b)}")
                continue
            elif kinds[0] == "h":
                texts = [b["h"]]
            elif kinds[0] in ("p", "list", "ol"):
                texts = b[kinds[0]]
            elif kinds[0] == "fig":
                texts = fig_texts(b["fig"])
            elif kinds[0] == "gallery":
                for fid in b["gallery"]:
                    texts += fig_texts(fid)
            lines += len(texts)
            for t in texts:
                check_text(where, t)
        for fid in figs:
            if fid not in used:
                warn(f"{where}: figure {fid!r} defined but not placed in body")
        if lines > 95:
            err(f"{where}: {lines} spoken lines; split the section (max 95)")
        qs = s.get("questions", [])
        if not s.get("practice") and len(qs) < 3:
            warn(f"{where}: only {len(qs)} questions")
        for q in qs:
            qid = q.get("id")
            qw = f"{where} question {qid!r}"
            if not qid or qid in qids:
                err(f"{qw}: missing or duplicate id")
            qids.add(qid)
            if q.get("src") not in ("review", "test"):
                err(f"{qw}: src must be 'review' or 'test'")
            if not q.get("q"):
                err(f"{qw}: missing q")
            if not q.get("ref"):
                err(f"{qw}: missing ref (where in the pages the answer is)")
            kind = q.get("kind")
            if kind == "mc":
                ch = q.get("choices")
                if not isinstance(ch, list) or not 2 <= len(ch) <= 6:
                    err(f"{qw}: mc needs 2-6 choices")
                elif not isinstance(q.get("answer"), int) or not 0 <= q["answer"] < len(ch):
                    err(f"{qw}: mc answer must be a valid choice index")
                else:
                    if len(set(c.strip().lower() for c in ch)) != len(ch):
                        err(f"{qw}: duplicate choices")
                    refers = any(w in c.lower() for c in ch for w in ("all of the above", "none of the above", "both a", "a and b", "a and c", "b and c"))
                    if refers and not q.get("fixed"):
                        err(f"{qw}: choices refer to other choices; set \"fixed\": true")
                    m = None if q.get("fixed") else BY_LETTER.search(q.get("why", ""))
                    if m:
                        err(f"{qw}: why names a choice by letter or position ({m.group(0).strip()!r}); choices are shuffled, so restate the fact instead")
            elif kind == "tf":
                if not isinstance(q.get("answer"), bool):
                    err(f"{qw}: tf answer must be true/false")
            elif kind == "short":
                if not isinstance(q.get("answer"), str) or not q["answer"].strip():
                    err(f"{qw}: short answer must be a string")
                keys = q.get("keys")
                if keys is not None and not (isinstance(keys, list) and all(isinstance(g, (str, list)) for g in keys)):
                    err(f"{qw}: keys must be a list of strings or lists of alternatives")
                if "ordered" in q and not (q["ordered"] is True and keys):
                    err(f"{qw}: ordered must be true and needs keys (the key groups are then required in order)")
            else:
                err(f"{qw}: kind must be mc, tf, or short")
            if q.get("style") not in (None, "recall", "scenario", "not"):
                err(f"{qw}: style must be recall, scenario, or not")


def check_answer_key(data):
    """Every review question must match the manual's printed key (answer-key.json).

    The Core key is a list of letters per chapter. The household key is a map ("2": "C", "6A": "B"), because its
    matching questions have lettered items, and there every entry must have its question."""
    path = CONTENT / "answer-key.json"
    if not path.exists():
        return
    key = json.loads(path.read_text(encoding="utf-8"))["chapters"]
    asked = set()
    for s in data["sections"]:
        for q in s.get("questions", []):
            if q.get("src") != "review":
                continue
            qw = f"review question {q.get('id')!r}"
            m = re.match(r"c(\d+)-", q.get("id", ""))
            n = re.search(r"Review question (\d+)", q.get("ref", "")) or re.search(r"-r(\d+)$", q.get("id", ""))
            if not m or not n:
                err(f"{qw}: cannot read chapter from id or 'Review question N' from ref")
                continue
            ch = key.get(str(int(m.group(1))))
            if isinstance(ch, dict) and "answers" not in ch:
                no = re.search(r"Review question (\d+[A-Z]?)", q.get("ref", ""))
                want = ch.get(no.group(1)) if no else None
                got = chr(ord("A") + q["answer"]) if isinstance(q.get("answer"), int) else None
                if q.get("kind") != "mc" or got != want:
                    err(f"{qw}: answer {got} disagrees with the printed key ({want})")
                if no and not q["id"].endswith("-r" + no.group(1).lower()):
                    err(f"{qw}: id and 'Review question {no.group(1)}' do not match")
                asked.add((str(int(m.group(1))), no.group(1) if no else ""))
                continue
            num = int(n.group(1))
            if not ch or num > len(ch["answers"]):
                warn(f"{qw}: no Appendix A answer for chapter {int(m.group(1))} question {num}")
                continue
            if q.get("kind") != "mc":
                err(f"{qw}: review questions must be mc to check against Appendix A")
                continue
            want = ord(ch["answers"][num - 1]) - ord("A")
            if q.get("answer") != want:
                got = chr(ord("A") + q["answer"]) if isinstance(q.get("answer"), int) else q.get("answer")
                err(f"{qw}: answer {got} disagrees with Appendix A ({ch['answers'][num - 1]})")
    for c, ch in key.items():
        for no in ({} if "answers" in ch else ch):
            if (c, no) not in asked and any(x.get("id", "").startswith(f"c{int(c):02d}-") for x in data["sections"]):
                err(f"answer-key.json: chapter {c} question {no} is not asked on any card")


def add_narration(data):
    """Put the timing of every recording that still matches its card's text into the page.

    The audio itself is not in the page: tools/narrate.py writes one MP3 per card, published next to the page.
    A card whose text changed since it was recorded is left out, and the page reads it with a live voice.
    """
    path = CONTENT / "narration.json"
    if not path.exists():
        return
    import narrate
    recorded = json.loads(path.read_text(encoding="utf-8"))
    cards, stale = {}, []
    for s in data["sections"]:
        lines = narrate.spoken_lines(s)
        e = recorded.get("cards", {}).get(s["id"])
        if not lines:
            continue
        fits = (e and e.get("h") == narrate.text_hash(lines) and len(e["t"]) == 2 * len(lines)
                and [len(x) for x in e["w"]] == [len(narrate.display_words(t)) for _, t in lines])
        if fits:
            cards[s["id"]] = {k: e[k] for k in ("h", "p", "d", "t", "w")}
        else:
            stale.append(s["id"])
    data["narration"] = {"voice": recorded.get("voice"), "cards": cards}
    total = len(cards) + len(stale)
    print(f"narration: {len(cards)} of {total} cards have a recording that matches their text")
    if stale:
        warn("no current recording (run tools/narrate.py, then publish the new audio files): " + ", ".join(stale[:12]) + (" ..." if len(stale) > 12 else ""))


def add_flashcards(data):
    """content/flashcards.json: basic terms. Every card names a study card (sid) and quotes that card's own
    sentences word for word, so a definition cannot drift away from the manual's text. "def" is the short
    definition shown as a choice in the 4-choice mode: it must not name the term, and no two may be the same."""
    path = CONTENT / "flashcards.json"
    if not path.exists():
        return
    try:
        cards = json.loads(path.read_text(encoding="utf-8")).get("cards", [])
    except json.JSONDecodeError as e:
        err(f"flashcards.json: invalid JSON: {e}")
        return
    lines = {}
    for s in data["sections"]:
        out = []
        for b in s.get("body", []):
            for k in ("p", "list", "ol"):
                if isinstance(b.get(k), list):
                    out += [x.replace("**", "") for x in b[k] if isinstance(x, str)]
        lines[s["id"]] = out
    ids, defs, keep = set(), {}, []
    for c in cards:
        cid = c.get("id", "?")
        where = f"flashcards.json {cid}"
        if not re.fullmatch(r"fc-[a-z0-9-]+", cid) or cid in ids:
            err(f"{where}: id must be unique and look like fc-c04-wettable-powder")
        ids.add(cid)
        term, d, sid, quote = c.get("term", ""), c.get("def", ""), c.get("sid"), c.get("quote")
        if not term or len(term) > 80 or not d or len(d) > 240:
            err(f"{where}: needs a term (80 characters at most) and a def (240 at most)")
        if sid not in lines:
            err(f"{where}: sid {sid!r} is not a study card")
            continue
        if not isinstance(quote, list) or not quote:
            err(f"{where}: needs quote, the card's own sentences")
            continue
        for q in quote:
            if q not in lines[sid]:
                err(f"{where}: this sentence is not in card {sid}, word for word: {q[:70]!r}")
        head = re.sub(r"\(.*?\)", "", term).strip().lower()
        if head and head in d.lower():
            err(f"{where}: the def names the term ({head!r}); it is shown as a choice and must not")
        if d in defs:
            err(f"{where}: same def as {defs[d]}")
        defs[d] = cid
        keep.append({"id": cid, "term": term, "def": d, "sid": sid, "quote": quote})
    data["flash"] = keep
    print(f"flashcards: {len(keep)} terms")


def add_pestid(data):
    """content/pestid.json (household manual only so far): "Name the pest", photos and descriptions to put a name to.
    A description quotes its card's own sentences ("src", word for word), holds no number that is not in them and
    does not say the pest's name. A photo is a figure of a card ("fig"), which gives the caption, the page and the card. Where
    that figure shows two pests or part of a caption, "imgFile" is the picture shown instead. "like" are the pests offered as wrong answers: three at least, all look-alikes."""
    path = CONTENT / "pestid.json"
    if not path.exists():
        return
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        err(f"pestid.json: invalid JSON: {e}")
        return
    lines, figs = {}, {}
    for s in data["sections"]:
        lines[s["id"]] = [x.replace("**", "") for b in s.get("body", []) for k in ("p", "list", "ol") if isinstance(b.get(k), list) for x in b[k]]
        for f in s.get("figures", []):
            figs.setdefault(f["id"], s["id"])
    pests, groups, seen, keep = raw.get("pests", []), raw.get("groups", []), set(), []
    names = {p.get("id"): p.get("name") for p in pests}
    if len(set(names.values())) != len(pests):
        err("pestid.json: two pests have the same id or name")

    def likes(where, own, ids):
        if len(set(ids)) < 3 or own in ids or any(i not in names for i in ids):
            err(f"{where}: like must name three or more other pests of the file")

    def new_id(where, i, pat):
        if not re.fullmatch(pat, i or "") or i in seen:
            err(f"{where}: bad or repeated id {i!r}")
        seen.add(i)

    for p in pests:
        pid = p.get("id", "?")
        where = f"pestid.json {pid}"
        new_id(where, pid, r"pi-[a-z-]+")
        if p.get("group") not in groups or p.get("sid") not in lines or not p.get("tell") or not (p.get("photos") or p.get("clues")):
            err(f"{where}: needs a listed group, a study card (sid), a tell and at least one photo or clue")
        likes(where, pid, p.get("like", []))
        head = re.sub(r"\(.*?\)", "", p.get("name", "")).strip().lower()
        out = {k: p.get(k) for k in ("id", "name", "group", "sid", "like", "tell")}
        out["photos"], out["clues"] = [], []
        for ph in p.get("photos", []):
            w = f"{where} {ph.get('id')}"
            new_id(w, ph.get("id"), re.escape(pid) + r"-p\d")
            if "like" in ph:
                likes(w, pid, ph["like"])
            q = {k: ph[k] for k in ("id", "ask", "why", "note", "like") if k in ph}
            if ph.get("fig") not in figs:
                err(f"{w}: no card has the figure {ph.get('fig')!r}")
            q.update(fig=ph.get("fig"), sid=figs.get(ph.get("fig")))
            if "imgFile" in ph:
                img = CONTENT / "images" / ph["imgFile"]
                if not img.is_file() or img.suffix.lower() not in MIME:
                    err(f"{w}: missing or unsupported image {ph['imgFile']}")
                    continue
                q["img"] = f"data:{MIME[img.suffix.lower()]};base64," + base64.b64encode(img.read_bytes()).decode()
            if head in (ph.get("ask", "") + " " + ph.get("note", "")).lower():
                err(f"{w}: the question names the pest")
            out["photos"].append(q)
        for c in p.get("clues", []):
            w = f"{where} {c.get('id')}"
            new_id(w, c.get("id"), re.escape(pid) + r"-d\d")
            if "like" in c:
                likes(w, pid, c["like"])
            t, src = c.get("t", ""), c.get("src") or {}
            for sid, qs in src.items():
                for q in qs:
                    if q not in lines.get(sid, []):
                        err(f"{w}: this sentence is not in card {sid}, word for word: {q[:70]!r}")
            said = " ".join(q for qs in src.values() for q in qs)
            num = r"\d+(?:,\d{3})*(?:/\d+)?"
            odd = set(re.findall(num, t)) - set(re.findall(num, said))
            if not t or len(t) > 320 or not said or odd:
                err(f"{w}: needs a text (320 characters at most) and src, and no number that src does not have {sorted(odd)}")
            if head and head in t.lower():
                err(f"{w}: the description names the pest ({head!r})")
            out["clues"].append({k: c[k] for k in ("id", "t", "src", "like") if k in c})
        keep.append(out)
    data["pestid"] = {"groups": groups, "pests": keep}
    print(f"name the pest: {len(keep)} pests, {sum(len(p['photos']) for p in keep)} photos, {sum(len(p['clues']) for p in keep)} descriptions")


FRAME = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
         '<style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}'
         'html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}'
         'img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>')
SEARCH = ("A study page for a pesticide applicator certification manual. It shows the manual as short study cards that are read aloud, "
          "asks quiz questions after each card, and keeps the reader's progress, weak questions and day streak. "
          "It also has a test made of the manual's own review questions and flashcards for key terms. A quiz app, flashcard deck and audiobook in one.")


def main():
    data = load()
    check(data)
    check_answer_key(data)
    add_flashcards(data)
    add_pestid(data)
    if not errors:
        add_narration(data)
    for w in warnings:
        print("warning:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        sys.exit(1)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = TEMPLATE.read_text(encoding="utf-8").replace("__CONTENT__", payload, 1)
    # A short name for this exact page: the hash of everything else in it. The page's field log reports it.
    if html.count("__BUILD__") != 1:
        print("ERROR: the template must hold __BUILD__ exactly once")
        sys.exit(1)
    html = html.replace("__BUILD__", hashlib.sha1(html.encode("utf-8")).hexdigest()[:10], 1)
    # The artifact server takes a whole HTML document. This is the frame the first publishing tool put around the
    # page (read back from the live Core page on 2026-12-27), so a page published now looks the same as before.
    brand = (data.get("manual") or {}).get("brand")
    title = f"{brand} Study" if brand else "Pest Applicator Study"
    if html.count("<title>Pest Applicator Study</title>") != 1:
        print("ERROR: the template must hold its <title> exactly once")
        sys.exit(1)
    html = html.replace("<title>Pest Applicator Study</title>", f"<title>{title}</title>\n<meta name=\"claude:search\" content=\"{SEARCH}\">", 1)
    html = FRAME + "\n" + html.rstrip("\n") + "\n</body></html>\n"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    real = [s for s in data["sections"] if not s.get("practice")]
    nq = sum(len(s["questions"]) for s in real)
    nr = sum(1 for s in real for q in s["questions"] if q.get("src") == "review")
    print(f"built {OUT.relative_to(ROOT)}: {len(real)} cards, {nq} questions ({nr} review), {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
