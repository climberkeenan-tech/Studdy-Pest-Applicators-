#!/usr/bin/env python3
"""Turns a chapter typed in a short markup into manuals/household/chapters/chNN.json.

usage: python3 tools/mk_household.py <typed file>
This was only the way to type the household chapters quickly. The JSON is the source of truth afterwards: fixes go
into the JSON, and the typed files are not kept.

One sentence per line. A blank line starts a new paragraph.
  @chapter 14 | Rodent Management | 145-171       first line
  @card c14-s01 | Title | 145-146                 starts a card
  # Heading          @box Title   (until @end)
  - bullet           + numbered item
  @fig name | p. 146 | caption | explain ; explain       photo images/name.jpg, or figures/name when it ends in .svg
  @gal ...           the same, but pictures that follow each other share one row
Questions, after the text of the card:
  ? question         ?s scenario question        ?n which is NOT question
  ?r 2A question     the manual's own exercise question 2A: choices in the manual's order
  = right choice     - wrong choice (lines after a question)      ?t true/false question, then: = true
  @ p. 146, 'Heading'       ! why
"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
def span(s): a = [int(x) for x in s.split('-')]; return [a[0], a[-1]]
def main():
    ch = None; card = None; target = None; q = None; cards = []
    def add(kind, line):
        nonlocal target
        blk = target if target is not None else card['body']
        if target is not None:                                   # inside a box: one block with p, list, ol
            target.setdefault(kind, []).append(line); return
        if blk and kind in blk[-1] and len(blk[-1]) == 1 and not gap[0]: blk[-1][kind].append(line)
        elif blk and kind != 'p' and kind in blk[-1] and len(blk[-1]) == 1: blk[-1][kind].append(line)
        else: blk.append({kind: [line]})
        gap[0] = False
    gap = [False]
    for n, raw in enumerate(pathlib.Path(sys.argv[1]).read_text(encoding='utf8').splitlines(), 1):
        l = raw.strip()
        if not l: gap[0] = True; continue
        if l.startswith('@chapter '):
            no, title, pages = [x.strip() for x in l[9:].split('|')]; ch = {'chapter': int(no), 'pages': span(pages), 'sections': cards}; name = f'Chapter {no} · {title}'; continue
        if l.startswith('@card '):
            i, title, pages = [x.strip() for x in l[6:].split('|')]
            card = {'id': i, 'chapter': name, 'title': title, 'pages': span(pages), 'body': [], 'figures': [], 'questions': []}; cards.append(card); target = q = None; gap[0] = True; continue
        if l.startswith('@box '): target = {'box': l[5:].strip()}; card['body'].append(target); continue
        if l == '@end': target = None; gap[0] = True; continue
        if l.startswith(('@fig ', '@gal ')):
            f = [x.strip() for x in l[5:].split('|')]; fid = f[0].replace('.svg', '')
            fig = {'id': fid, 'title': f[2], 'page': f[1], ('svgFile' if f[0].endswith('.svg') else 'imgFile'): f[0] if f[0].endswith('.svg') else f[0] + '.jpg'}
            if len(f) > 3 and f[3]: fig['explain'] = [x.strip() for x in f[3].split(' ; ')]
            card['figures'].append(fig)
            if l.startswith('@gal '):
                if card['body'] and 'gallery' in card['body'][-1]: card['body'][-1]['gallery'].append(fid)
                else: card['body'].append({'gallery': [fid]})
            else: card['body'].append({'fig': fid})
            gap[0] = True; continue
        m = re.match(r'\?r (\w+) (.+)', l)
        if m:
            q = {'id': f"{card['id']}-r{m[1].lower()}", 'src': 'review', 'kind': 'mc', 'q': m[2], 'choices': []}; card['questions'].append(q); continue
        m = re.match(r'\?([snt]?) (.+)', l)
        if m:
            q = {'id': f"{card['id']}-t{sum(x['src'] == 'test' for x in card['questions']) + 1}", 'src': 'test', 'kind': 'tf' if m[1] == 't' else 'mc'}
            if m[1] in ('s', 'n') and m[1]: q['style'] = {'s': 'scenario', 'n': 'not'}[m[1]]
            q['q'] = m[2]; card['questions'].append(q)
            if m[1] != 't': q['choices'] = []
            continue
        if q is not None:
            if l.startswith('= '):
                if q['kind'] == 'tf': q['answer'] = l[2:].strip() == 'true'
                else: q['answer'] = len(q['choices']); q['choices'].append(l[2:].strip())
            elif l.startswith('- '): q['choices'].append(l[2:].strip())
            elif l.startswith('@ '): q['ref'] = l[2:].strip()
            elif l.startswith('! '): q['why'] = l[2:].strip()
            else: sys.exit(f'line {n}: {l}')
            continue
        if l.startswith('# '): card['body'].append({'h': l[2:].strip()}); gap[0] = True
        elif l.startswith('- '): add('list', l[2:].strip())
        elif l.startswith('+ '): add('ol', l[2:].strip())
        else: add('p', l)
    for c in cards:
        if not c['figures']: del c['figures']
        for x in c['questions']:
            if 'answer' not in x or 'ref' not in x or 'why' not in x: sys.exit('incomplete question ' + x['id'])
        c['questions'].sort(key=lambda x: x['src'] != 'review')          # the manual's own questions first
    out = ROOT / 'manuals' / 'household' / 'chapters' / f"ch{ch['chapter']:02d}.json"
    out.write_text(json.dumps(ch, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    words = lambda c: sum(len(str(s).split()) for b in c['body'] for k in ('p', 'list', 'ol') for s in b.get(k, []))
    print(out.name, len(cards), 'cards,', sum(len(c['questions']) for c in cards), 'questions, words per card:', [words(c) for c in cards])
main()
