# Pest Applicator Study: session playbook

Live study page (artifact): https://claude.ai/artifact/1uWpmvZdD47qMje9MtvAE6
Republish to that URL every session. Never create a second artifact.

## Second manual (started 2026-12-27): Household and Health-Related Pests
The user **passed the Core exam on 2026-12-27** (they reported 74%). They then asked for "the exact same thing" for
"A Study Manual for Household and Health-Related Pests" (Penn State, Category 11). They said the exam will
"probably" be on **2027-01-03**, the day they leave for college (a Sunday). The next chance after that is summer.
**The user confirmed the date on 2027-01-01: Sunday, 2027-01-03. Do not ask about it again.**

- **Page (its own artifact, its own saved progress): https://claude.ai/artifact/RNs4X3BobbawiWU8Wnd5fa**,
  slug `c568cc48-a556-4603-adc9-71e55916581d`. Always update this one. The Core page and Core progress are never
  touched by it ("never create a second artifact" at the top is about the Core page).
- **All 14 chapters are in** (2026-12-27): 179 cards, 907 questions, 79 of them the manual's own exercise questions
  (the book test), 10 official sample questions from the state's exam guide, and 106 flashcards from the glossary.
- Everything is under `manuals/household/`, laid out like `content/`. `manuals/household/README.md` says how a
  chapter is typed. Every rule below applies unchanged: only from the user's photos, typed text, `ref` on everything.
- `MANUAL=household` switches `tools/build.py` (page: `dist/household-study.html`), `tools/narrate.py` (audio:
  `dist/audio-household/`), `tools/check_narration.js`, `tools/browser/book.js` and `tools/browser/flash.js`.
  Without it everything means the Core manual. Browser tests want the page in their site folder as `pest-study.html`.
- Card ids (`c01-s01` ...) repeat those of Core. That is fine: the two pages do not share storage.

| Ch | Pages | Cards | Ch | Pages | Cards |
|---|---|---|---|---|---|
| 1 Integrated Pest Management | 1–15 | 21 | 8 Overwintering Pests, Nuisance Pests, and Spider Management | 71–79 | 12 |
| 2 Health Risks Associated with Structural and Vertebrate Pests | 17–22 | 6 | 9 Stored Product (Pantry) and Fabric Pest Management | 81–89 | 10 |
| 3 Insects and Their Relatives | 25–31 | 7 | 10 Stinging Insect Management | 91–98 | 9 |
| 4 Ant Management | 33–41 | 13 | 11 Application Equipment | 101–110 | 9 |
| 5 Blood-Feeding Pest Management | 43–51 | 13 | 12 Insecticides and Application Methods | 113–128 | 16 |
| 6 Cockroach Management | 53–60 | 12 | 13 Pesticide Application in Sensitive Sites | 129–142 | 14 |
| 7 Fly Management | 63–68 | 8 | 14 Rodent Management | 145–170 | 28 |
(`ch00.json` is one starter card: what the manual and Category 11 cover.)

**What the exam is** (state guide PPM-059, photographed by the user): closed book, 50 multiple-choice questions on
this category only, 35 right (70%) to pass. About half comes from the pest chapters, with the emphasis on rodents.
Ants, cockroaches, rodents: 4 to 5 questions each. Blood-feeding pests, flies, overwintering pests and spiders,
stored product and fabric pests, stinging insects: 2 to 3 each. IPM and the insecticides chapter: 5 to 6. Health
risks, insects and relatives, sensitive sites, application equipment: 3 to 4 each. Dates and places:
www.paplants.pa.gov (Pesticide Programs, Certification Exam Locations) or pennsylvania.metrosignup.com.

**Where the manual disagrees with itself** (tell the user when it comes up, never "fix" it silently):
1. **Chapter 6, question 3**: the printed key (p. 184) has German and Oriental cockroach the wrong way round against
   pp. 58 and 59. The cards teach the chapter text. Items 3B and 3C are ordinary test questions, not in the book test.
2. *Beauveria* against bed bugs: 4 to 7 days (p. 49) or 4 to 10 days (p. 118).
3. Figure 12.16: the attic height is 10 ft in the drawing, 20 ft in the calculation.
4. Flour in tracking patches: p. 154 against p. 156.
5. Bromethalin and cholecalciferol: the table against the text (Chapter 14).
6. Cellar spider "9/23 inch" (p. 77): typed as printed, with a note on `c08-s10`.

**What differs from Core in the files**
- `answer-key.json`: per chapter a map of question number to letter (`"2": "C", "6A": "B"`; a matching question is
  asked item by item). Checked against photos of pp. 184 to 186. The build fails if a question and the key disagree,
  or if a key entry has no question. Review questions have ids `-r2`, `-r6a` and the ref "Review question 6A".
- `study.json`: `planStart`, `deadline` and `cardsPlanned` draw the **day lines** on the progress bar (the user asked
  for a line per day with its percentage). `tools/browser/dayplan.js` tests them. `flashExamples` is the text of the
  flashcard panel. If the exam date moves, change `deadline` and update the page.
- **Card map** (the user asked to see each card on the progress bar): the bar has one slice for each card, and under it
  `cardMap` draws one square for each card, grouped by the day it is planned for (passed, listened, quiz not passed,
  not started, next). A tap names the card and offers to open it. Only drawn with a day plan, so Core is unchanged.
  The bar and the day lines count passed cards, the squares show which ones. `dayplan.js` tests this too.
- **Name the pest** (2026-12-30, the user asked for a test with photos of the pests to identify, and one that
  describes a pest so that they can say which it is). A panel on the home page: photos, descriptions or both mixed.
  - Content: `manuals/household/pestid.json`, 46 pests, 54 photos, 88 descriptions. Edit the JSON directly. Rule 1
    holds: a description comes with the card's own sentences (`src`), and `tools/build.py` fails if they are not in the
    card word for word, if it holds a number they do not have, or if it names the pest. `tell` (one line: what gives the
    pest away) is shown after the pick and is not checked by the build: keep it to what the cards say.
  - `fig` is a figure of a card (caption, page, card come from it). `imgFile` replaces the picture where the figure shows
    two pests or part of a caption (`id-*.jpg`, boxes in `crops/pestid.json`, cut with
    `python3 tools/crop_household.py <photos> pestid`). `like` are the pests offered as wrong answers. Leave out a pest
    the manual gives no way to tell apart (bed bug and bat bug in a description of the bed bug; the American
    cockroach next to a photo of the wood cockroach; deer mouse next to house mouse droppings).
  - Up to 20 questions a test (`PEST_LEN`): missed the last time first (half the test at most), then never asked. A miss
    comes back four questions later, the score counts first tries. Kept as `P.attempts['@pi-...']` in the flashcards'
    shape: no XP, no study day, no rule for saving or joining changed.
  - `node tools/browser/pestid.js <site>` puts every question on the screen once and checks the rest (18 checks).
- `tools/mk_household.py` turns a short typed form into chapter JSON, `tools/add_questions.py` adds questions to cards
  that exist. Both were for the first typing. **Now edit the JSON directly.**
- `tools/crop_household.py` cuts the pictures (`manuals/household/crops/chNN.json` holds the boxes).
- Not needed, by the user's decision: the other packet papers (laws booklet, hypersensitivity and transport sheets).
- **Recordings**: all 180 (179 cards and the practice card, 4.2 hours for the last 103) are on the page since
  2026-12-27. `MANUAL=household <venv python> tools/listen.py` heard all 3,964 sentences: 0.29% of sounds differ, and
  every flagged word was found in the audio (loudness and length). Nothing had to be recorded again.
- Updating the page: `mcp__claude-artifacts__list_files`, then `publish_files` with `index.html` and the new
  `audio/<card>.<p>.mp3` files (64 MiB per call). Files not named stay.

## Mission
The user is studying for a pesticide applicator license. Deadline: about **January 11, 2027**.
The license is required for a summer internship. Be blunt. If they fail, say so.

Manual: **Pennsylvania Pesticide Applicator Certification Core Manual**, Second Edition, 2014
(Penn State Extension, Pesticide Education Program). Exam: Core. 11 chapters, pp. 1–169; Appendix A from p. 171.

The user is in Pennsylvania and is studying for the **Core** exam only, for now.
Pennsylvania Core exam (per a search summary of the PA Dept. of Agriculture page, which this
session's network could not open directly): 50 multiple-choice questions, 35 correct (70%) to pass.

## Status: all 11 chapters are in
The manual has 11 chapters; Appendix A (the answer key) starts at p. 171. Everything is built:
220 cards, 1,197 questions (93 of them the manual's own review questions). `content/study.json` has
`"complete": true`, so the home page groups cards by chapter and shows a cards-per-day pace.
The default branch `claude/zen-feynman-sp8nec` holds everything. The older per-chapter session
branches (`claude/*`) are fully merged into it and can be ignored.

- **Source of truth: `content/chapters/chNN.json`. Edit the JSON directly.** The one-time generators that
  first typed Chapters 3, 4, 6, 8 and 10 are retired in `tools/retired/` (they exit at once; rerunning them
  would undo later fixes).
- **Appendix A answer key** is in `content/answer-key.json`. `tools/build.py` fails if any review question's
  answer disagrees with it. Review choices must stay in the manual's A, B, C order (index 0 = A). The question
  number comes from "Review question N" in the `ref`, or else from the id's `-rN` suffix. All 93 match.
  Never change a review question's key, stem, or choices.
- **Typed-answer grading tests:** `node tools/check_grader.js` runs `tools/grader_cases.json` (right answers
  that must pass, wrong answers that must fail) against the grader in `app/template.html`. Run it after
  changing any short-answer question or the grader. Add cases when adding short-answer questions.
- Uploaded page photos live only in the session that received them. Only Chapter 1's photos were
  available when the content audit ran, so only Chapter 1 has been re-checked against its photos.

| Ch | Title | Pages (review) | Cards | Notes |
|---|---|---|---|---|
| 1 | Pest Management | 1–15 (17–18) | 25 | Figures 1.1–1.4 redrawn; `tools/fig_1_4.py` |
| 2 | Federal Pesticide Laws and Regulations | 19–28 (29) | 15 | p. 28 holds only the last 5 lines of the summary |
| 3 | Pesticide Labeling | 31–45 (47) | 25 | Cards 18–21 type out Figure 3.1 (sample label, p. 42). p. 46 not sent (likely blank) |
| 4 | Pesticide Formulations | 49–66 (67) | 26 | p. 49 prints "an organic solvent of mineral clay" (typed as printed). p. 66 number inferred |
| 5 | Pesticide Hazards and First Aid | 69–85 (87–88) | 31 | Figure 5.1 as a bar chart, Table 5.1 as `tab-5-1.svg`. p. 86 not sent |
| 6 | Personal Protective Equipment | 89–102 (103) | 21 | Figure 6.1 bar heights read off the chart. "Rinse and slash used gloves" (p. 95) typed as printed. p. 102 number inferred |
| 7 | Pesticides in the Environment | 105–120 (121) | 23 | Table 7.1 prints "Extra Course"; the card says Extra Coarse and notes it. p. 120 number inferred |
| 8 | Transportation, Storage, and Security | 123–131 | 13 | The user called these pages "Chapter 7"; the photos say Chapter 8. p. 131 number inferred |
| 9 | Emergency or Incident Response | 135–140 (141) | 8 | `tools/fig_9_1.py`. NFPA diamond: the drawing says "reactivity", the box text says "instability" |
| 10 | Planning the Pesticide Application | 143–154 (155–156) | 17 | Diagrams `fig-10-jar.svg`, `fig-10-sump.svg` |
| 11 | Pesticide Application Procedures | 157–168 (169) | 16 | Figure 11.1 (nozzle patterns) is a photo crop with every label typed into `explain` |

Photo crops: `tools/crop_photos_chNN.py` (Chapters 7 to 11 are grayscale because those photos had a purple cast).

## Content audit (2026-11-13) and what is still open
A full audit ran over all 11 chapters (kit and method: `tools/audit/README.md`): every question was
re-answered without the key, wording and explanations were reviewed, the typed-answer grader was probed,
every figure was looked at, and Chapter 1 was compared with its page photos.
- **No wrong answer key was found** in 1,197 questions. Chapter 1 matches its photos (no wrong fact).
- Fixed: 16 questions reworded or given a new wrong choice, 24 explanations, 13 references, a few card
  sentences, 7 diagrams, and the typed-answer rules of 47 questions. A second pass over the 38 changed
  cards found no new answer problems.
- `tools/build.py` now fails if an explanation names a choice by letter or position ("so C is wrong",
  "that last one"): choices are shuffled on screen. Restate the fact instead.
- Short questions that ask for an order use `"ordered": true` (key groups must appear in order).
- Explanations may be two short sentences. Do not merge them into one long sentence.

**Open checks. These need the manual pages, which only the user has. Ask for these photos, then settle each:**
1. **Appendix A: settled on 2026-12-01.** The user sent photos of p. 171 and the page after it. All 93
   letters match `content/answer-key.json`, Chapter 8 question 4 included (C, as printed). Still open for that
   one question: the card text supports choice A better than C ("Store metal pesticide containers on the higher
   shelves to prevent rusting"), so it needs the Chapter 8 review page and pp. 126–128 (any sentence about
   metal containers, shelves, rust).
2. **Chapter 10, pp. 148–149**, "Cleaning and Disposing of Pesticide Containers": any sentence about
   puncturing rinsed containers, or disposing of containers under current regulations (`c10-s08-r1`
   cannot rule out choice A from the card text).
3. **Chapter 9, pp. 135–137 and p. 140**: a sentence about a detailed report of what took place before,
   during, and after the incident (`c09-s06-r1` is only loosely supported).
4. **Chapter 8, p. 124**, "Transport Vehicle": a sentence about enclosed or lockable cargo boxes giving
   the greatest protection (`c08-s02-r1`).
5. Chapter 6, p. 93: apron coverage, body text ("middle of the chest to the knees") against the photo
   caption ("from your neck to at least your knees").
6. Chapter 6, p. 100: does "PAPRs do not need a fit test" carry a qualifier such as "loose-fitting"?
7. Chapter 4, p. 49: "an organic solvent of mineral clay" or "or mineral clay" (the card keeps "of" and notes it).
8. Chapter 4, p. 54, "Liquid Baits": "Most liquid insecticides" or "Most liquid insecticide baits".
9. Chapter 3, p. 33: "and a number of required applications" or "and number of required applications".
10. Chapter 3, p. 42 (Figure 3.1): the Spanish sentence ("para que se la explique"?) and the product
    names "VIP No Pest Gel", "VIP Pest-No", "VIP No Pest".
11. Chapter 2, p. 23: "Cosmetic" or "Cosmetics" in the act's name, and the FQPA sentence.
12. Chapter 8, pp. 130–131: which page holds the box "Steps to Prevent Security Problems"
    (`c08-s12-t1` says p. 131, `c08-s12-t4` says p. 130).
13. Chapter 2, p. 20 (restricted-use label photo): the sentence "For retail sale and use only by certified
    applicators or persons under the direct supervision of and only for those uses..." reads as if words
    were dropped. Retype it word for word.
14. Chapter 4, p. 64, "Types of Adjuvants": "Spreader" or "Spreaders", "allow" or "allows".
Photo crops that would be better re-cropped from fresh photos (all minor): `p22-24c-label`, `p20-epa-seal`,
`p57-dust`, `p98-halfface`, `p100-sealcheck`, `p100-wash`, `p125-spillkit`, `p126-shed`, `p124-passenger`,
`p148-triplerinse`.

## Recorded narration (the natural voice)
The user heard a robotic voice and had to tap to start each sentence: the Claude voice (`tts`) is not offered
in Safari, Firefox, the Claude phone apps, desktop pop-out windows or the Code tab's artifact pane, so the page
fell back to the device voice. Since 2026-11-14 every card has narration recorded ahead of time, and the page
plays that everywhere. A card starts reading when it opens. Do not remove this.

- **Voices in the page** (`app/template.html`, the "reader" block): `rec` (the recording), `claude` (live `tts`),
  `device` (speechSynthesis). "Best available" uses the Claude voice where it is offered, else the recording,
  else the device voice. With "Keep going to the next card" on, it prefers the recording (no hourly limit,
  keeps playing with the screen off). The recording plays from one shared audio element; if that fails it
  tries a fetched copy, then Web Audio, then the next voice, and says why in the voice note. Every wait has a
  15-second limit (no data from the file, no data from the fetched copy), so a dead connection ends in a note
  and another voice, never in silence.
  If the viewer turned reading aloud off (`not_granted`), nothing speaks unless they pick the recording themselves.
- **A browser that wants a tap for every start of sound** (WebKit: Safari, DuckDuckGo, every iPhone browser).
  On 2026-11-25 the user, on DuckDuckGo for Mac (the field log's `ua`), had "Keep going to the next card" on.
  Card 1, started by a click, was read to the end. The page opened card 2 one millisecond later (the saved
  times show it) and the card stayed silent: "it wasnt reading". Chromium never refuses a start once the page
  was clicked, so no test had seen this. What the page does now (`recLoad`, `audioUp`, `needTap`):
  - Every tap starts or wakes one Web Audio context (`audioUp`). A context started inside a tap may play at any
    time afterwards, which the audio element may not. It rests half a minute after the voice stops (`acRest`).
  - When the audio element will not start without a tap, the recording is fetched, decoded and played through
    Web Audio instead (`Rec.mode === 'buf'`). Four refusals are recognised: `play()` rejected with
    `NotAllowedError`, three seconds of silence with the file loaded (`rec_el_silent`), `AbortError` on a start
    nobody paused (`rec_el_cut_short`), and a start the browser pauses within four seconds (`rec_el_taken_back`).
  - After the first refusal (`Rec.strict`) the page does not ask the element again when it moves on by itself,
    and it decodes the next card ahead of time (`recAhead`), so the voice goes on without a gap.
  - In Web Audio the page keeps its own record of what was played (`Rec.spans`) and a timer moves the highlight
    where no animation frame runs, so "Listened" works there too. Speed changes the pitch in that mode.
  - If not even Web Audio may play, the card says so and a tap anywhere on it starts the voice (`Reader.blocked`).
  `tools/browser/gesture.js` puts these rules on Chromium (eleven scenarios, 42 checks). `tools/browser/webkit.sh`
  runs the page in a real WebKit engine (WebKitGTK 2.52 through its WebDriver, real clicks, the sound recorded
  from a PulseAudio null sink; it is not part of `run.sh`, its top says what to install). **Not run in the
  student's browser (DuckDuckGo for Mac): it is stricter than stock WebKit, and how exactly is not known.**
  The field log counts `rec_ok`, `rec_ok_webaudio`, `rec_el_refused`, `rec_el_silent`, `rec_el_cut_short`,
  `rec_el_taken_back`, `rec_el_stuck`, `rec_by_itself`, `rec_quiet_start`, `alone_hidden`, `alone_ac_<state>`
  (the Web Audio context at a start nobody tapped for), `rec_needs_tap`, `tap_resume`, `rec_ahead`, `ac_made`:
  read them after the user's next session to see which of these their browser does.
- **The page in the background** (second report, same day, Version 34). The student looked at another tab while
  the second card was read (the log was stored 15 seconds into that card, the moment the page was hidden). The
  third card was opened by the page two minutes later, in the background, and stayed silent. The log shows
  `rec_by_itself` and nothing else: the browser gave **no answer** to that start of the audio element, neither
  sound nor a refusal, and a page in the background gets its timers late or never, so no time limit helped.
  WebKit's source has a rule for exactly this (starting audible playback while the document is hidden wants a
  gesture). WebKitGTK 2.52 still starts the next card there, the student's browser does not. Since Version 35:
  - In a WebKit browser (`WEBKIT`, told from the user agent: there is no way to ask a browser for its rules) a
    start nobody tapped for does not ask the audio element at all when the page is hidden or the speed is 1. It
    goes to Web Audio, which is already running, with the card decoded ahead of time (`recAhead` runs in WebKit
    whenever "Keep going" is on). Nothing on that path needs a timer or passes a gate of the browser.
    At another speed and on screen the element is tried first (Web Audio changes the pitch with the speed).
  - A start of the element that was begun in the background and has no answer is dropped when the page comes
    back on screen, and the card starts again (`rec_el_stuck`). No dead card that says "Pause" and is silent.
  - Each start of the shared audio element has a number (`Rec.elGen`): an old one that never got its answer
    cannot pause or fail a newer one.
  `gesture.js` has the case as `background-tab` (the audio element gives no answer in a hidden page, and the
  page's timers stand still there: Version 34 fails it exactly as in the field) and `background-tab-stuck`.
  `webkit.js` has `keep-going-hidden` and `keep-going-hidden-long` (window minimised for more than four minutes).
- **After changing the reader or the storage code** in `app/template.html`:
  `python3 tools/build.py && node tools/check_join.js && node tools/check_sync.js && tools/browser/run.sh`
  (the rules for joining two copies of the progress against random histories; the tries, pauses and looks of
  the saving code on a simulated clock, half a minute; then seven suites in real Chromium, about 20 minutes: the
  recorded voice and its fallbacks, a stand-in for the live Claude voice, stalled and dead connections, progress
  saved across devices and tabs, the day streak over a moved calendar, a browser that wants a tap for every
  start of sound). It needs the Chapter 1 recordings in `dist/audio`. This container's machine restarts now and then and kills whatever is running: run long tests
  in the background with their output in a file, and commit what is tested.
  Browser tests load the page over http (`tools/browser/serve.js`), never from a `file://` address: Chromium
  sometimes hands a reloaded `file://` page an empty localStorage, and a saving test then fails at random.
- **Recording** (`tools/narrate.py`): Kokoro TTS, voice `af_heart`, on the CPU. All 221 cards are 8.2 hours
  of audio and 148 MB; about 90 minutes on 4 cores.
  - Once per container: `python3 tools/narrate.py --setup` (Python 3.12 venv, model and word lists, about 700 MB;
    needs `ffmpeg`). It prints the venv's python. `$NARRATE_HOME` moves the cache (default `~/.cache/pest-study-tts`).
  - `<venv python> tools/narrate.py` records every card that is missing or whose text or pronunciation changed.
    `--list` shows what is out of date. `--cards c01-s03 --force` records chosen cards again.
  - Output: `dist/audio/<card>.mp3` (not in git) and `content/narration.json` (in git). Per card: `h` hash of the
    card's sentences, `r` hash of what was asked of the voice (text after the pronunciation rules, voice,
    settings: a change means record again), `p` names the published file (it also covers the timings that came
    out, so a card recorded again gets a new name), `d` length in ms, `t` start and end of each sentence,
    `w` start of each word in each sentence. One recording run at a time (it takes a lock).
  - Pronunciation: `say()`, `PHONEMES` (acronyms), `TERMS` (words the engine gets wrong), `CONTEXT` (a word with
    two pronunciations, fixed for one sentence), `SPANISH`. `--say "text"` shows how a sentence will be read.
    `--words` lists every word the engine had to guess. Check both after adding cards with new terms.
    `python3 tools/narrate.py --check` runs `tools/say_cases.json` (sentences and how the rules must respell
    them; needs no model). Run it after touching the rules, and add a case for each new rule.
- **Build**: `tools/build.py` puts the timing of every recording that still matches its card into the page
  (`C.narration`) and warns about cards with no current recording. Those cards still work: the page reads them
  with a live voice until they are recorded.
- **Publishing audio**: the MP3s are supporting files of the artifact, named `audio/<card>.<p>.mp3`.
  `<venv python> tools/narrate.py --files 55` prints the Artifact `files` maps in batches under 55 MB (a publish
  takes at most 64 MB and 255 files). Publish the page once per batch with that map as `files`. Files already
  published stay. A card recorded again gets a new name: remove the old one with `"audio/<old name>": null`
  (Artifact `action: "list"`, `scope: "files"` shows what is published).
- **After changing a card's text**: build, record, build again, `node tools/check_narration.js`, publish the page
  with the new audio file, remove the old file.
- **Listening check** (`tools/listen.py`): nobody can proof-listen 8 hours of audio, and Claude cannot hear at
  all. A speech recogniser hears every recorded sentence and the result is compared with the card by sound.
  `<venv python> tools/listen.py --setup` once (about 700 MB), then `<venv python> tools/listen.py`
  (`--cards c08-s04` for a few cards; for everything, four `--shard K/4 --threads 1` runs side by side take
  about 25 minutes, then `--report`). Run it after recording new cards. The report has three parts:
  - Sentences that differ from the card. A sentence that differs is heard a second time on a wider cut first,
    because the recogniser now and then drops a word that is in the audio (an acronym in brackets, the first or
    last word, once a whole sentence).
  - Near matches where a whole word was not heard, or a word was heard that the card does not have.
  - Numbers: the digits heard against the digits on the card ("fifteen" for "fifty" is one sound, so the first
    part would miss it).
  A flag is a lead, not proof: the recogniser mishears rare words (ovicides, galactothion) and writes numbers
  its own way ("Class I", "Chapter X").
  **Result on 2026-11-14, all 221 recordings, 4,718 sentences:** 0.18% of sounds differ. 6 sentences flagged
  (phone and registration numbers, the sample label's chemical name), 16 near matches (a bracketed acronym or
  the first or last word), no extra words, 5 of 584 numbered sentences with different digits (all the
  recogniser's spelling). Every one of these was then checked word by word (loudness and length of the word in
  the audio, narrow cuts around it, and a second recogniser, Whisper small): each word is there. No dropped,
  garbled, repeated or wrong word was found. What this cannot judge is how natural the voice sounds.
- **The recordings exist only on the artifact** (and in this container until it is reclaimed). If they are lost,
  `narrate.py` makes them again from the content.

## Rules for every session (the user's own rules)
1. The user sends photos of manual pages. Work **only** from those pages.
   If a photo is blurry, cut off, or has glare, name the photo and ask for a retake.
   Never fill gaps from memory. If the pages do not say it, say so.
2. Break the pages into short sections: about 2 to 3 minutes of reading each
   (roughly 250 to 420 words, max 95 spoken lines).
3. Each section becomes a study card:
   - **Type the actual text in.** The user explicitly does not want "look at your photo" or screenshots
     of text. Short, plain sentences. Keep every fact, number, and term exactly as the manual has it.
   - Mark key terms with `**double asterisks**`. Avoid "e.g." and "vs." in sentences (they are read aloud);
     write "for example" and "versus".
   - Manual boxes (green boxes with lists) become `box` blocks. Numbered boxes use `ol`.
   - Diagrams: redraw as SVG with real text labels in `content/figures/`. Explain what each shows.
   - Photographs (insects, weeds, equipment): crop them from the user's photo into `content/images/`
     and use the manual's caption text as the title.
4. Quiz after each card, one question at a time:
   - First, the manual's own review questions that belong to this card (`"src": "review"`), in the manual's order.
   - Then 3 to 5 new test-style questions (`"src": "test"`), including at least one scenario question
     (`"style": "scenario"`) and one "which of these is NOT" question (`"style": "not"`) when the content allows.
5. Every question needs `ref`: where in the pages the answer is (page and heading).
6. Pass = 100%. Misses come back later in the session and next session until right twice in a row.
   The page enforces this. Do not change that logic without the user asking.
7. Keep written explanations (`why`) short: one or two short sentences. Never name a choice by its letter.

## Files
- `content/study.json`: manual metadata and the practice card.
- `content/answer-key.json`: Appendix A answers to the review questions, by chapter.
- `content/chapters/chNN.json`: `{"chapter", "pages", "sections": [...]}` for each chapter, merged in file-name order.
- `content/figures/*.svg`: diagrams. Referenced from a figure as `"svgFile": "fig-1-1.svg"`.
- `content/images/*.jpg`: photo crops. Referenced as `"imgFile": "p4-thistle.jpg"`.
- `app/template.html`: the app (reader, quiz engine, grader, progress). Content gets injected at `__CONTENT__`.
- `tools/build.py`: validates content, inlines figures and images, writes `dist/pest-study.html`. Fails on bad content.
- `tools/check_grader.js` + `tools/grader_cases.json`: regression test for typed-answer grading.
- `content/narration.json`: timing of the recorded narration (written by `tools/narrate.py`, read by the build).
- `tools/narrate.py`: records the narration and holds the pronunciation rules. `dist/audio/*.mp3` is its output (not in git).
- `tools/check_narration.js`: the page and `narrate.py` must split every card into the same sentences and words.
- `content/flashcards.json`: the basic terms for the flashcards (see "Flashcards").
- `tools/browser/`: browser tests of the reader and of saved progress (`run.sh` runs all nine on the Core page; `dayplan.js` and `pestid.js` are for the household page; each file says
  what it covers). `progress.js` is the one for saving and the day streak, `gesture.js` the one for browsers
  that refuse sound without a tap, `book.js` the one for the book test, `flash.js` the one for the flashcards. `webkit.sh` + `webkit.js`: the same question in a real WebKit engine (optional).
- `tools/check_join.js`: the rules for joining two copies of the saved progress (`joinProfiles` in the page).
- `tools/check_sync.js`: the saving code on a simulated clock (outages, lost answers, late writes, a clock set
  back, the pace of the looks, the field log). `SYNC_SRC=<file>` tests another copy of the page.
- `tools/say_cases.json`: regression cases for the pronunciation rules (`python3 tools/narrate.py --check`).
- `tools/listen.py`: listening check for the recordings (speech recogniser; optional, large download).
- `tools/crop_photos_chNN.py`, `tools/fig_1_4.py`, `tools/fig_9_1.py`: how the photo crops and two figures were made.
- `tools/retired/`: retired one-time chapter generators. Do not run.
- `tools/audit/`: the content audit kit as it ran (see its README).
- Uploaded photos arrive under `/root/.claude/uploads/<session>/`. Crop them WITHOUT applying EXIF rotation:
  the raw pixel orientation matches what is shown in the conversation. Do not commit the full photos.

## Adding a batch of pages
1. Read every photo. Report any retakes needed before writing cards. Zoom (crop + enlarge) on any small
   or angled text before trusting a number.
2. Write or extend `content/chapters/chNN.json` in manual order. Fill in `manual.totalPages` once known
   (the progress bar and daily pace depend on it).
3. `python3 tools/build.py`, then `node tools/check_grader.js`
4. Record the new cards (see "Recorded narration"), build again, then `node tools/check_narration.js`.
5. Publish: Artifact tool, `file_path: dist/pest-study.html` (same path keeps the URL; from a new
   conversation pass `url: https://claude.ai/artifact/1uWpmvZdD47qMje9MtvAE6`), with the new audio as `files`.
   Omit `capabilities` and `icon` on redeploys (keeps tts, sample, db, user).
6. Commit and push to the working branch.

## Section schema
```json
{
  "id": "c01-s01",                       // stable forever; question stats are keyed on ids
  "chapter": "Chapter 1 · Pest Management",
  "title": "Short card title",
  "pages": [3, 4],                       // first and last manual page numbers
  "body": [
    {"h": "Heading"},
    {"p": ["Sentence one.", "Sentence two with a **key term**."]},
    {"list": ["Bullet one.", "Bullet two."]},
    {"ol": ["Step one.", "Step two."]},
    {"box": "Box title from the manual", "p": ["..."], "list": ["..."], "ol": ["..."]},
    {"fig": "fig-1-1"},
    {"gallery": ["p4-thistle", "p4-wasp"]}
  ],
  "figures": [
    {"id": "fig-1-1", "title": "Figure 1.1: Biomagnification in the food chain", "page": "p. 3",
     "svgFile": "fig-1-1.svg", "explain": ["What it shows, in one or two sentences."]},
    {"id": "p4-thistle", "title": "Weed pest: Canada thistle flowers.", "page": "p. 4", "imgFile": "p4-thistle.jpg"}
  ],
  "questions": [
    {"id": "c01-s01-r1", "src": "review", "kind": "mc", "q": "...", "choices": ["...", "..."], "answer": 0,
     "ref": "p. 16, Review question 1", "why": "..."},
    {"id": "c01-s01-t1", "src": "test", "kind": "mc", "style": "not", "q": "Which of these is NOT ...?",
     "choices": ["...", "...", "...", "..."], "answer": 2, "ref": "p. 3, 'Heading'", "why": "..."},
    {"id": "c01-s01-t2", "src": "test", "kind": "tf", "q": "...", "answer": false, "ref": "...", "why": "..."},
    {"id": "c01-s01-t3", "src": "test", "kind": "short", "q": "...", "answer": "canonical answer",
     "accept": ["other correct wordings"], "keys": [["required point", "or synonym"], ["second required point"]],
     "ref": "...", "why": "..."}
  ]
}
```
- `kind`: `mc` (answer = choice index), `tf` (answer = true/false), `short` (typed, graded by meaning,
  spelling ignored). Short answers: the page first checks locally (with `keys`, every key group must
  appear; typos allowed, but "vertebrates" never matches "invertebrates"), and asks Claude when the
  local check fails. Test new short questions with realistic right and wrong answers.
- Choices that mention other choices ("All of the above", "Both A and B") need `"fixed": true`.
- Every spoken sentence is a line for the voice; figure titles and `explain` lines are read too.
- SVG figures: use theme classes so they work in light and dark mode:
  `f-ink f-muted f-card f-field f-hi f-line f-ok f-bad f-on` (fills) and `s-ink s-field s-muted f-arrow` (strokes).
  Use `font-family="var(--f-display)"` or `var(--f-body)` for labels. Give `<marker>` ids a unique suffix.

## How the page works (for reference)
- Voices: see "Recorded narration". The Claude voice (`tts`) works in Chrome or Edge on a computer and in the
  Claude desktop app's main window. Everywhere else the page plays the recording.
- Yellow highlight: the current sentence is shaded, the current word is solid yellow. With the recording both
  are exact (the model reports when each sound is spoken). With the live voices the word is estimated.
- A card starts reading when it is opened ("Read to me when a card opens"). "Keep going to the next card" opens
  the next card and reads it when one ends. Both are settings in the voice bar, saved with the profile.
- **Saved progress.** One document per user in the artifact database (`data/users/<id>/profile`), mirrored in
  localStorage. Every answered real question is saved at once on the device and about a second later in the account.
  - Copies are **joined, never replaced** (`joinProfiles` in `app/template.html`). The store is "last write
    wins", and until 2026-11-16 a page left open on one device wrote its older copy over the account and wiped
    what another device had saved. Now every save is read, join, write (`flush`), and a page that comes back
    into view reads again (`refresh`). Nothing is written before the account copy has been read (`loaded`):
    keep that guard. A call that gets no answer counts as failed after 15 seconds (`timed`) and is retried.
  - Join rules: counts only grow. A card passed anywhere stays passed. Per question the later answer decides
    the run, and a miss on either copy keeps the question on the weak list. A copy joined with an older version
    of itself comes back unchanged. Ties are settled by content only, so the order of joining does not matter.
    `node tools/check_join.js` tests these, including against the true order of every answer.
  - Each question record keeps `miss`, the time of its last wrong answer. With it a join never forgives a miss
    made on a device that could not save, and a question cleared after the newest miss stays cleared when a page
    left open answers it again. Where the join cannot tell, the question stays on the weak list (one more right
    answer clears it). Stamps only move forward (`st.last`, `settingsAt`), so a device clock set back undoes nothing.
  - Two tabs on one device join through the `storage` event.
  - **Tries and pauses** (`flush`, `refresh`, the 30-second tick). `node tools/check_sync.js` runs the page's own
    storage block on a simulated clock against a store that is slow, silent, failing or cached, and checks all
    of this to the second. Change these rules only together with that test.
    - A call that gets no answer in 15 seconds counts as failed (`timed`). A failed save is tried again after
      20 s, 40 s ... 5 min (`pauseFor(fails)`). Only tries the page makes by itself lengthen the pause
      (`flush(true)`): six answers given during a short outage are six failed saves, not a five-minute wait.
    - A page in view does not wait out a long pause: one try a minute (the tick), also for a first read that
      failed (`initDb`). A page that comes back into view, a connection that comes back, and a mouse that
      moves again after a minute without one, try at once (`wake`).
    - A write that got no answer may still land. The next write waits for it (`held`), 20 seconds at most.
      An answer that comes later makes the page read and save again, because that write may sit on top of a
      newer one. A refusal that comes later, or no answer at all, leaves the retry to the pause. While writes
      get no answer at all (`silent`) the page in view makes no extra tries: each would be one more write on
      its way. For three minutes after such a write the page looks at the account now and then, hidden or not:
      the write may land late and without a word.
    - Only an answered write proves a save. After a write without an answer (`unproven`), or on a reply the
      store has not confirmed (`unsure`: from a cache, or holding the page's own unanswered write), the next
      save writes even when the reply says nothing is missing ("forced_write" in the field log).
  - The store keeps whichever write lands last, so a slow save on one device can land on top of a save from
    another. The page therefore looks at the account again 6 and 35 seconds after each of its writes (`lookT`)
    and by itself while it stays in view with nothing waiting: half a minute after the last try, then twice
    as long each time, up to 2 minutes (`pollWait`). News from another device brings the half minute back.
    Looks that fail are paced the same way (about 30 an hour, not 120), and a look refused for good
    (`revoked`, `not_granted`) turns the looks off. It saves again if the account lacks something it holds.
    A constant half minute would be 120 reads an hour of a document that grows to about 140 KB.
    What is left: if the page whose save was overtaken is closed or asleep within those seconds, the account
    lacks that save until that device opens the page again (its own copy still has it).
  - News from another device is taken in at once, but the home page is redrawn only when the pointer has
    rested for half a second, 5 seconds at most (`remoteNews`): a redraw under a moving hand moved the rows
    or swallowed the click. A click made meanwhile acts on the new numbers.
  - All of this uses `get()` and `set()` only. Three other calls the store offers (`db.d.ts`) have never been
    run against the real store from here, so do not switch to them without a way to test them in the real
    viewer: `onSnapshot` (live news), `update()` (merges nested objects, so a save could send only the changed
    question records: a few hundred bytes instead of the whole document, and two devices would collide only
    on the same question) and `acquire()` (a short lease that would let one page at a time read, join and
    write). A way to test them: a self-test in the page on a scratch document, reported through the field log.
  - Not decided, for want of facts about the real store: a reply that comes from a cache is still used as the
    base of a write, as it always was. If that cache is older than the account, the write puts an old copy on
    top (another device repairs it at its next look). The field log counts such replies (`get_cache`,
    `get_pending`). If it shows that the real store never answers from a cache in normal use, make `flush`
    refuse to write on an unconfirmed reply and retry instead.
  - Known limits: when two copies both record answers on the same day, that day's counts and XP take the larger
    of the two, not the sum. Settings are joined as a whole (the copy that changed a setting last wins all of
    them). Two devices whose clocks disagree by minutes can order two answers to one question wrongly.
  - The footer and the result screens say when progress was last saved (`syncText`), and say so plainly when the
    account cannot be reached or the browser refuses to store anything.
- **Field log** (since 2026-11-17). Until then nothing since the first versions had been seen running in the
  real viewer: every test uses a stand-in for the store. So the page keeps a small log of what the real store
  did, one document per device at `data/users/<id>/fieldlog-<device>` (private to the user, like the progress),
  mirrored in localStorage (`pas-fieldlog-v1`). It holds counts only: reads and writes (`get`, `set`, `*_ok`),
  the milliseconds they took (`*_ms` is a sum, `*_max` the slowest), error codes (`err_get_*`, `err_set_*`),
  replies from a cache (`get_cache`, `get_pending`), writes without an answer in 15 s (`err_set_no_answer`,
  `set_late_ok`, `set_late_no`, `set_late_max`), `forced_write`, `rescue` (the tick saving what had failed),
  the size of the progress document (`doc_chars`), which voice read the cards (`voice_rec`, `voice_claude`,
  `voice_device`, `voice_rec_failed`), the number of page loads, the browser's user agent and the page build
  (`build`: `tools/build.py` puts the hash of the page into `__BUILD__`). No answers and no progress. It is
  written half a minute after the page opens, when the page is hidden, and otherwise every five minutes at
  most, and only if something other than a plain read was counted since. Like the progress it is never
  written before the account has been read (`loaded`), and never while a write of the progress is on its way.
  Never into the progress document, and
  not at all when the store hands out the same reference for every path (the simple stand-ins of the tests).
  If the progress document ever comes back holding a field log (a store that keeps one document whatever the
  path: one test stand-in did), the page takes nothing from it, puts the progress back and stops logging on
  that device for good (`flog.off`).
  **Read it at the start of a session**, once the user has opened the page again: ArtifactData `list` on
  collection `data/users/me` (with `out_dir`). It answers what could not be tested from here: do writes get
  through (`set_ok` against `set`), how slow is the store, does it answer from a cache, does the recorded voice
  play on their device (`voice_rec` against `voice_device`), which browser or app they use (`ua`).
- **What counts.** Only answered questions on real cards. `P.days[date].a` is that day's answers, and the day
  streak counts back over days with `a > 0` (the device's calendar days; one missed day ends it).
  A card listened to the end (80% of its sentences started) is remembered (`P.read`, `days[date].r`) and shown
  as "Listened", but it is not a pass and not a study day. The sentences are counted from the audio's own clock
  (`timeupdate`) and from what really played (`el.played` in `recEnded`), not only from animation frames: a
  browser runs none while the phone is locked or the tab is in the background, which is how cards get listened to.
  The practice card records nothing, says so, and does not feed the answer streak.
  A page left open notices a new calendar day by itself (`newDay`) and redraws the streak, Today and days left.
  On 2026-11-16 the user's saved copy held two visits and zero answers, and they asked whether saving and the
  streak "really work". They were asked whether listening should count for the streak: do not change that
  rule until they answer.
- Session: 5-question rapid round from studied cards (open misses first), next card, quiz, summary.
- **Book test** (since 2026-12-01, the user asked for it: "most of the questions in the book are actually on
  the test"). A panel on the home page. Only the manual's 93 review questions, in the manual's order (chapter,
  then question number), each asked once (a miss does not come back inside the test), with the choices in the
  manual's A, B, C order, so the letters match Appendix A. One score at the end, a line per chapter, the misses
  listed, and the score set against the state exam's 70%. Quiz mode `'book'` in `app/template.html`
  (`BOOK`, `startBook`, `bookKeep`). Every answer is saved like any other answer (question records, weak list,
  the day's count, XP). The place in the test is kept on the device (`pas-booktest-v1`), so it survives a
  reload or "Leave the test". The scores are `P.attempts['@book']` (`n`, `best`, `last`, `at`): the join of two
  copies treats that like a card's attempts, so no join rule changed. It is not a card: nothing that walks the
  cards looks at that key. `tools/browser/book.js` tests it, including that earlier progress is untouched.
- **Flashcards** (since 2026-12-06, the user asked for basic terms "like wettable powders, active ingredient,
  granules", with "a button that turns them into 4 choice questions", told when right or wrong and corrected).
  A panel on the home page opens the view `'flash'` (`flashOpen`, `viewFlash` in `app/template.html`).
  - Content: `content/flashcards.json`, 159 terms. Each has `term`, `def` (a short meaning that never names the
    term: it is shown as a choice), `sid` (the study card it comes from) and `quote` (that card's own sentences).
    **Rule 1 holds here too: a flashcard may only say what a study card says.** `tools/build.py` fails if a
    quoted sentence is not in the card word for word, if a `def` names its term, or if two `def`s are the same.
    Edit the JSON directly. Ids (`fc-c04-wettable-powder`) are stable forever: the progress is keyed on them.
  - Flashcard side: the term, a tap turns it over (meaning, the manual's words, page and card, a button to read
    that card). A chapter can be picked. The button "Turn into 4-choice questions" asks the term on screen with
    four meanings: the right one and three of other terms from the same chapter where it has enough.
  - A wrong pick shows the right meaning, which term the picked meaning belongs to, and the manual's sentences.
    The term comes back four cards later (three times at most). Two right answers in a row mark it learned.
    The end of a set shows the first-try score and the missed terms, and offers only those again.
  - Kept as `P.attempts['@' + id]` = `{ n: answers, best: right answers, last: right in a row now }`: the shape of
    a card's attempts, so **no rule for saving or joining changed** (the same device as `'@book'`). The chapter
    and mode last used are kept on the device (`pas-flash-v1`).
  - Flashcards give no XP, are not answers of the day and not a study day ("What counts" is unchanged). They are
    not read aloud: there is no recording for them.
  `tools/browser/flash.js` tests all of this, including that earlier progress is untouched.
