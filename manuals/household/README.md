# Household and Health-Related Pests: how a chapter is typed

The manual: "A Study Manual for Household and Health-Related Pests" (Penn State Pesticide Education Program,
Category 11). 14 chapters, pp. 1 to 172. The Appendix (pp. 173 to 181) is not tested. Answers to the chapter
exercises ("Putting It Together") start on p. 183, the glossary on p. 187.

The rules are the ones in `CLAUDE.md` ("Rules for every session", "Section schema"). What is specific here:

1. **Only what the photographed pages say.** Read every photo of the chapter. Where text is small, crop and
   enlarge it (PIL, no EXIF rotation) before trusting a number, a name or a scientific name. If something cannot
   be read, do not guess: leave it out and report the page and the place.
2. **File**: `manuals/household/chapters/chNN.json` = `{"chapter": N, "pages": [first, last], "sections": [...]}`.
   `ch00.json` shows the shape. Card ids `cNN-sMM` (two digits each), `"chapter": "Chapter N · <chapter title>"`,
   `"pages": [first, last]` as integers.
3. **Cards**: 300 to 420 words of spoken text each (a week is all the student has: fewer, fuller cards). Type the
   manual's sentences. A long sentence may be split in two, but every fact, number and term stays exactly as
   printed. Lists stay lists (`list`, `ol`), boxes become `box` blocks with the manual's box title. Mark the
   chapter's Key Terms and other defined terms with `**double asterisks**` where they are defined. Write "for
   example" and "versus", never "e.g." or "vs.". Scientific names are typed plain.
   The first card of a chapter opens with the Key Terms (a `box` titled "Key Terms" with a `list`) and the
   Learning Objectives (a `box` titled "Learning Objectives" with an `ol`), then the first text.
4. **Figures**: every photograph and every diagram is cut out of the page photo. List the cuts in
   `manuals/household/crops/chNN.json`: `[{"name": "p27-mouthparts", "photo": "<upload file name>",
   "box": [x0, y0, x1, y1]}]` (fractions of the photo's width and height, the picture only, without its caption).
   Then `SHEET=<a scratch folder> python3 tools/crop_household.py <uploads folder> N` and look at the contact
   sheet it writes (`crops-N.jpg`): fix boxes that cut into the picture or include caption text.
   In the card: `"figures": [{"id": "p27-mouthparts", "title": "<the caption, word for word, with its figure
   number, without the photo credit>", "page": "p. 27", "imgFile": "p27-mouthparts.jpg"}]` and a
   `{"fig": "p27-mouthparts"}` block (or `{"gallery": [...]}` for several) where the text refers to it.
   A diagram with labels (a life cycle, a labelled drawing, a pyramid) also gets `"explain": [...]`: every label
   and every box of text in it typed out as sentences, in reading order.
5. **Questions**: four per card, `"src": "test"`, ids `cNN-sMM-t1` to `-t4`. Kinds `mc` (three or four choices)
   and `tf` only. Where the content allows, one `"style": "scenario"` and one `"style": "not"`. Every answer must
   be provable from the card's own text. Every question has `ref` ("p. 27, 'Insect Mouthparts'") and `why` (one or
   two short sentences that restate the fact and never name a choice by letter or position). Do not put the
   right answer in the same position every time.
6. **The exercise page** ("Putting It Together: Chapter N Exercise"): type it word for word into
   `manuals/household/exercises/chNN.json` as a list of `{"n": 1, "type": "mc" | "list" | "match" | "fill",
   "q": "...", "choices": [...], "items": [...], "options": [...], "blanks": 3, "page": 32}` (only the keys the
   question has). **Ignore any handwriting on the page**: it is the student's own answers, not the key. These
   questions go into the cards later, once the answer pages (p. 183 on) have been photographed.
7. Check: `python3 -c "import json;json.load(open('manuals/household/chapters/chNN.json'))"`, then
   `MANUAL=household python3 tools/build.py` (an error that names another chapter's file is someone else's work
   in progress: leave it). Do not record, publish or commit: the main session does that.
