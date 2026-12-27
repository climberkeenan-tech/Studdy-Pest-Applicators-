#!/usr/bin/env python3
"""Add questions to cards of the household manual that are already typed (their body text is left alone).

usage: python3 tools/add_questions.py <file>

Markup: "@to c01-s12" picks the card, then questions as in tools/mk_household.py (? ?s ?n ?t ?r, = right, - wrong,
@ ref, ! why). The manual's own exercise questions (?r) go in front of the card's questions, in the manual's
order. New test questions go behind them with the next free number, so no id that is live ever changes.
A question whose text is already on the card is skipped, so the file can be run twice.
"""
import json, pathlib, re, sys
CH = pathlib.Path(__file__).resolve().parent.parent / "manuals" / "household" / "chapters"

def parse(text):
    sid = q = None; out = []
    for raw in text.splitlines():
        l = raw.strip()
        if not l or l.startswith("//"): continue
        if l.startswith("@to "): sid = l[4:].strip(); q = None; continue
        m = re.match(r"\?([snr]?)\s+(.*)", l)
        if m:
            kind, t = m.groups(); q = {"src": "test", "kind": "mc", "q": t, "choices": [], "answer": None}
            if kind == "r":
                no, t = t.split(" ", 1); q.update(src="review", q=t); q["_no"] = no
            if kind in "sn" and kind: q["style"] = {"s": "scenario", "n": "not"}[kind]
            out.append((sid, q)); continue
        if l[0] in "=-":
            if l[0] == "=": q["answer"] = len(q["choices"])
            q["choices"].append(l[1:].strip())
        elif l[0] == "@": q["ref"] = l[1:].strip()
        elif l[0] == "!": q["why"] = l[1:].strip()
        else: sys.exit("cannot read: " + l)
    return out

def main():
    files, n = {}, 0
    for sid, q in parse(pathlib.Path(sys.argv[1]).read_text()):
        f = CH / f"ch{sid[1:3]}.json"
        if f not in files: files[f] = json.loads(f.read_text())
        s = next(x for x in files[f]["sections"] if x["id"] == sid)
        if any(x["q"] == q["q"] for x in s["questions"]): continue
        no = q.pop("_no", None)
        if no: q = {"id": f"{sid}-r{no.lower()}", **q}
        else:
            used = [int(x["id"].rsplit("-t", 1)[1]) for x in s["questions"] if "-t" in x["id"]]
            q = {"id": f"{sid}-t{max(used, default=0) + 1}", **q}
        assert q["answer"] is not None and q.get("ref") and q.get("why"), q
        s["questions"].append(q); n += 1
        rev = [x for x in s["questions"] if x["src"] == "review"]
        rev.sort(key=lambda x: (int(re.search(r"-r(\d+)", x["id"])[1]), x["id"]))
        s["questions"] = rev + [x for x in s["questions"] if x["src"] != "review"]
    for f, d in files.items(): f.write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(n, "questions added to", len(files), "chapters")
main()
