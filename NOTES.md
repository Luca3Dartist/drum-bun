# Drivellion — project notes

The code has no comments by request. Everything worth explaining lives here.

## The brief, in English

Original request (translated from Romanian):

> Take all the traffic rules that can appear in the theory test (like the official DGPCI practice exam).
> For each question make 4 answers to choose from, with only 1 correct.
> Build a site inspired by Krillion: there is a car and a question; when I answer correctly it feels satisfying
> and I drive forward; when I am wrong it tells me why the right answer is right. It is not based on rarity
> like Krillion, but the idea is the same: get as far as possible. A run has 7 questions (as many as Krillion),
> with checkpoints such as average score and passing score. I want a personal best, a perfect-game streak and
> a streak best. Style: vector, Kurzgesagt-like, but simple with thick outlines.
> Build the site in English; only the questions are in Romanian, because I take the test in Romanian.
> No comments in the code; keep a separate note.

Later requests, also built in:

- The car must drive forward, the scene fills the window width, and the question sits on the grass under the road.
- Every Romanian road sign is included, with common signs drawn more often than rare ones.
- Signs are real images (not drawings) shown in a rounded frame with a thick outline.
- A "Mistakes run" that serves only questions answered wrong; a correct answer there removes the question.
- Flat buttons (no thicker lower edge).
- A "Cartoon text" toggle, on by default.
- Stat cards without the coloured side strip: the whole card is a pastel tint of its colour.
- Question bank reviewed against research on the real exam (see "Sources and accuracy").
- Topics from four official practice tests added as new questions (see "Official practice exam pass").
- Topics from fifteen more official practice tests added (see "Second official practice exam pass").
- The site is called Drivellion (it was Drum Bun). Only the visible title changed: the storage keys,
  the cookie, the Gist file name and the repository keep the old name so no progress is lost.
- An "Unseen only" switch in the Topic card, off by default (see "Question selection").

## How to open it

Open `index.html` in a browser. There is no build step and no server is required.
Two things come from the network: the Nunito font (Google Fonts; offline it falls back to a system font)
and the road sign images (Wikimedia Commons, see "Road sign images"). Without a connection, sign
questions show an empty frame.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page structure: full-width road scene (title, HUD and toggles sit on the sky), then the home / game / results screens on the grass below. |
| `styles.css` | All styling. Design tokens are the CSS variables at the top. |
| `js/gate.js` | The name box shown before the site opens, and the cookie that remembers it. |
| `js/sync.js` | `Sync`: optional progress sync through a secret Gist on the player's GitHub account. |
| `js/signs.js` | `SignArt`: builds the image address for a sign code, preloads images, and draws the top-down intersection diagrams. |
| `js/catalog.js` | Turns `data/signs-catalog.js` into sign questions when the page loads. |
| `js/scene.js` | `Scene`: the side-scrolling road, car, flags, particles and the drive animation. |
| `js/game.js` | Game rules, timer, scoring, saved stats, sounds, rendering of the three screens. |
| `data/questions-signs.js` | Hand-written sign questions (`sg`, `sr`), markings and signals (`mk`), intersection diagrams (`pr`). |
| `data/signs-catalog.js` | One line per road sign: image code, how common it is, family, official name, explanation. |
| `data/questions-road.js` | Priority (text), speed, manoeuvres, stopping and parking, lights. |
| `data/questions-driver.js` | Rules and documents, penalties, safety and first aid, car and eco-driving. |

## Game rules

- A run is 7 questions (`RUN_LENGTH`).
- A correct answer is worth 850 m (`BASE`) plus up to 150 m speed bonus (`BONUS`), which drains
  linearly over the 30 s timer (`TIME_LIMIT`). A wrong answer or a timeout is worth 0 m.
- The maximum run is therefore 7,000 m ("Full tank").
- The pass line is 6 of 7 correct (`PASS_CORRECT`), placed at 6 × 850 = 5,100 m. Six of seven (85.7%)
  mirrors the real exam's 22 of 26 (84.6%). The bonus is deliberately small enough that 5 perfect-speed
  answers (5,000 m) can never reach the line, so crossing it always means 6 correct.
- With the timer switched off there is no speed bonus; a correct answer is a flat 850 m.
- The answer streak counts consecutive correct answers and carries across runs.
- The perfect-run streak counts consecutive runs with 7 of 7.

### Mistakes run

- Every wrong answer (or timeout), in any run, puts that question on the mistakes list (`store.mistakes`).
- "Mistakes run" serves up to 7 questions from that list, in random order; with fewer than 7 the run is
  as long as the list. The button is disabled while the list is empty.
- A correct answer in a mistakes run removes the question from the list. A correct answer in a normal run
  does not: the list only shrinks in mistakes runs.
- Mistakes runs still move the car and count for the answer streak and question history, but they do not
  touch the run statistics (personal best, average, pass rate, perfect-run streak) and show no checkpoint
  flags, because their length varies.
- Saved data from before this feature is migrated once: questions whose last answer was wrong start on the list.

## Checkpoint flags on the road

| Flag | Position |
| --- | --- |
| Pass line (green) | Fixed at 5,100 m. |
| Your average (blue) | Mean distance of all finished runs, frozen at the start of the run. |
| Personal best (yellow) | Best distance so far, frozen at the start of the run. |
| Full tank (red) | 7,000 m. |

Flags sit at three different heights so they stay readable when two of them are close together.

## Question data format

```js
{ id: "sp01", c: "speed", q: "question", a: ["correct", "wrong", "wrong", "wrong"], e: "why the correct answer is right" }
```

- **The first entry of `a` is always the correct answer.** Options are shuffled every time a question is shown.
- `c` is the topic key; the labels are in `TOPICS` in `js/game.js`.
- `sign: "B02"` shows the image of that sign. Codes are the file codes of the
  Wikimedia Commons set ("RO road sign B02.svg"): A = warning, B = priority, C = prohibition, D = mandatory, F = direction,
  G = information, P = additional panels, T = tourist, K = kilometre marker.
- `f: 1 | 2 | 3` is how common the subject is (3 = core, 1 = rare). Missing means 3.
- `scene: { cars: [...], signs: {...} }` shows an intersection diagram. Each car has `arm` (`N`, `E`, `S`, `W`
  = where it comes from), `color` (`red`, `blue`, `yellow`, `tram`), `turn` (`straight`, `left`, `right`) and
  optionally `me: true` for the player's car. `signs` maps an arm to a sign id.
- Avoid answers like "all of the above": the order is random.

To add questions, append objects to any file in `data/` (or add a new file and a `<script>` tag before
`js/catalog.js`). Ids must be unique because saved progress is keyed by id.

### Sign catalogue

`data/signs-catalog.js` lists every sign as `[code, f, family, name, note, mode]`.
`js/catalog.js` turns each line into a question:

- default mode: "Ce semnificație are indicatorul din imagine?" with the official name as the correct
  answer. The three wrong answers are names of other signs, taken first from look-alikes (`NEAR` in
  `js/catalog.js`, for example left/right mirror pairs), then from the same family, then from the same
  category. They are picked again on every page load.
- mode `"c"`: for signs whose own text gives the name away (SPITAL, TAXI, tourist signs). The question
  asks which category of signs it belongs to instead.
- mode `"x"`: no generated question, because a hand-written one already covers the sign. The line stays
  so the name can serve as a wrong answer elsewhere.

Left out on purpose: variants that differ only by a number or by mirroring (the other speed limits,
A39, the left-hand versions of the mandatory arrows), street-name and house-number plates, and a few
direction signs whose only content is a town name.

## Question selection

Each run draws 7 questions by weighted random sampling without replacement. Three factors multiply:

- history: never seen = 3, last answered wrong = 5, last answered right = 1, so mistakes come back
  sooner and new material is preferred over known material;
- how common the subject is (`FREQ_WEIGHT`): `f: 3` = 1, `f: 2` = 0.4, `f: 1` = 0.1, so core signs
  such as "Oprire" or "Depășirea interzisă" are not drowned out by the many rare ones;
- topic balance, only with "All topics" selected (`TOPIC_SHARE`): each topic gets a fixed share of the
  draw no matter how many questions it holds: signs and signals 27%, priority 13%, manoeuvres 11%,
  safety and first aid 11%, rules 8%, speed 7%, car and eco-driving 7%, parking 6%, penalties 6%,
  lights 4%. Without it the roughly 320 sign questions would crowd out everything else. The shares
  follow a rough estimate of the real exam's mix; no official per-chapter split is published.

The frequency ratings are my own judgement of how often a sign is met on the road and in the exam.

### Unseen only

The "Unseen only" switch in the Topic card (`settings.unseen`, off by default) limits normal runs to
questions that have never been answered, within the chosen topic. The draw is the same weighted one
as above; the never-seen questions are then simply put first. While it is on, the numbers on the
topic buttons count the unseen questions left instead of all questions.

A run always has 7 questions, so when fewer than 7 unseen ones are left in the topic the rest are
filled with seen questions and a message says how many unseen ones were left. With none left the
run is a normal one. It is off by default because it stops mistakes from coming back in normal
runs; the Mistakes run is not affected. The setting stays on the device and is not synced.

## Saved data

Everything is stored in `localStorage` under the key `drumbun.v1`: run counts, total and best distance,
streaks, pass count, per-question history (`seen[id] = [times seen, times wrong, last answer right 0/1]`)
the mistakes list and the settings (timer, sound, cartoon text, topic). "Reset my stats" clears everything except the settings.
Quitting a run mid-way does not count as a run, but answers already given still affect the answer streak
and question history.

## Sources and accuracy

The questions are original, written from the Romanian traffic code (OUG 195/2002) and its
implementing regulation (HG 1391/2006). They are **not** the official DGPCI exam database and no
official question is copied. The bank has 685 questions: 442 hand-written and 243 generated from the
sign catalogue.

How the real exam differs: 26 questions in 30 minutes, at least 22 correct, and it stops at the fifth
wrong answer. Each question has three options of which one, two or all three can be correct, and
all correct ones must be ticked. This site uses four options with exactly one correct, as requested,
so it trains the rules, not the multiple-answer format.

### Research pass (December 2026)

Texts read: OUG 195/2002 consolidated 27.03.2026, Legea 207/2026 (in force 6.11.2026), HG 1391/2006
consolidated 19.07.2024, Codul penal art. 336 and 338, plus press summaries of commonly failed
questions. The official DGPCI site could not be read automatically.

Corrections made:

- `pn10` not giving way to pedestrians on a crossing: 60 days' suspension (was 30).
- `pn11` passing lowered or lowering railway barriers: 120 days (was 90).
- `rl21` reflective clothing is required by law only for drivers of vehicles over 3.5 t; the
  question now asks what is recommended for a car driver.

Added: 82 questions on themes that come up repeatedly or are often answered wrong (police and
priority-vehicle signals, the 30/50 km/h list incl. wet cobblestones, novice and trailer limits,
tram overtaking, reversing and towing rules, stopping versus parking, the penalty-point ladder and
suspension lengths, novice-driver rules, basic mechanics, first aid), plus 17 rule questions tied to
signs (`sr`).

Not verified against a legal text, so treat with care:

- `rl02` 48 hours to declare a lost licence (confirmed only for the registration certificate).
- `rl14` minimum tread depth 1.6 mm (technical norm, from secondary sources).
- `pn04` refusing biological samples is a crime (Codul penal art. 337 was not retrieved).
- First-aid and mechanics answers: standard teaching and press answer keys, not statute.
- Sign names: taken from driving-school sites that reproduce the standard; the official annex is
  image-only. The split of signs into common / less common / rare is my judgement.
- The fine-point value in lei and its percentage of the minimum wage are deliberately not asked;
  sources disagree.
- Legea 207/2026 changed rules for motorcycles and mopeds (bus lanes, filtering past queues at up
  to 20 km/h). The regulation may be updated to match; no question depends on those changes yet.

Sanction details change more often than driving rules. If a number here disagrees with the current
official text, the official text wins — fix the question in `data/`.

### Official practice exam pass (22 December 2026)

Four practice tests on https://dgpci.mai.gov.ro/dlexam (category B, 104 questions, some repeated)
were read in the app's browser. The user did the robot check and started each test; every question
was then skipped without answering, so the site never showed which answers it counts as correct.
The questions were used only as a list of topics. Nothing was copied: the 51 new questions are
written in my own words from the traffic code, with four options and one correct answer.

Added (ids `mk24`–`mk31`, `sr18`–`sr20`, `sp26`–`sp32`, `mv43`–`mv48`, `pk22`–`pk24`, `rl35`–`rl40`,
`pn36`–`pn38`, `sf32`–`sf40`, `cr27`–`cr32`):

- Level crossings: waiting for the red lights to go out after a train, the single-stripe panel.
- Who may stop you: border police, army traffic marshals; official convoys; red versus blue lights.
- Policeman facing you with an arm out; signs placed on the left; green light plus a mandatory
  direction sign; a side street closed in both directions.
- The rest of the 30/50 km/h list: wet cobblestones outside towns, bumps, fog in town, animals,
  very dangerous bends, the "Accident" sign, and a "where does it NOT apply" question.
- Turning round where left turns are banned, overtaking in controlled intersections, checking
  front and back, trailers and tractors on the motorway.
- Stopping where it hides a sign or light, where overtaking is banned, in roundabouts.
- When the registration certificate is kept (brakes, emissions, RCA, plates), where the inspection
  date is written, the seat-belt exception for reversing.
- Fracture signs, pulse returning during resuscitation, ankle sprain, defensive-driving items,
  moving and fixed engine parts, Euro norms, diesel smoke, flat battery, steering faults.

Deliberately left out because the official answer could not be confirmed and the law is open to
more than one reading: which defects ban a vehicle from the road besides emissions (cracked
windscreen, one headlamp out), radar detectors versus jammers, whether an intersection with
priority signs counts as "nedirijată" for overtaking, and the conditions under which a vehicle
with a kept registration certificate may still be driven. Photo questions were not reproduced
either; their topics (sign meanings, police signals, order of passage) are already covered by the
sign catalogue and the intersection diagrams.

To see the official answers one would have to submit answers in a test, which was not done.

### Second official practice exam pass (22 December 2026)

Fifteen more practice tests were read the same way: nine, then six (the robot check became too slow
to do more). That is 390 questions, 323 of them distinct: 201 text questions and 122 with a photo.
As before, every question was skipped without answering and nothing was copied. A small logger
kept the question texts in the page while the tests were stepped through; its data was deleted
from the exam site afterwards.

Most topics were already in the bank. The 50 new questions (ids `mk32`–`mk34`, `pt22`–`pt23`,
`mv49`–`mv57`, `pk25`–`pk26`, `rl41`–`rl47`, `pn39`–`pn44`, `sf41`–`sf55`, `cr33`–`cr38`) cover:

- Police signals: brisk rotation of the arm, the body position after the arms are lowered;
  rumble-strip markings.
- Lane ending, cyclists and carts having normal priority, a cyclist's arm signal.
- Leaving a row of parked cars, keeping the indicator on for the whole manoeuvre, ending an
  overtake, checking all round before reversing, the bus lane, the slow-vehicle lane on a ramp,
  intersections with trams and room for one row, the tram lane next to the axis.
- Parking beside a continuous line, trailers left on the carriageway at night.
- Window foils, insults and gestures, category B with a 750 kg trailer, a new inspection after
  serious brake or steering damage, staying in the car when stopped by police, entering a
  pedestrian zone, moving the vehicle after a damage-only accident.
- Confiscation, illegal races, driving on drugs, a damaged licence, immobilising a vehicle,
  complementary sanctions.
- Skidding in a curve, the order of first aid, mouth-to-nose breathing, nosebleeds, judging a
  haemorrhage, driving position, seat belt at low speed, eyesight problems, objects on the floor,
  bus at a stop, long vehicle swinging left, blind intersection, oncoming overtaker, a ball on the
  road, a tractor that cannot signal.
- Oil viscosity and the role of oil, thermostat, cooling belt, octane number, tyre wear.

Left out because the answer could not be confirmed from the law: a Stop sign and a Give way sign
reached at the same moment, the baton signal from the escort of an official convoy, how to signal
an overtake at night in town, which wound disinfectant the exam expects, the full list of cases
where the licence is kept or withdrawn, and radar detectors. Photo questions were again not
reproduced.

`rl45` (stay in the vehicle with hands on the wheel) and the first-aid answers follow the wording
of the exam topics and standard teaching; they were not checked against a legal text.

## Road sign images

Sign pictures are not drawn in code and are not stored in the project. They are the "RO road sign …"
set on Wikimedia Commons, requested from there every time (`SignArt.url` in `js/signs.js`) and shown
inside a rounded frame with a thick outline. 283 different images are used. In the intersection
diagrams the same images are used at small size.

- This is a deliberate choice: local copies were tried and dropped on request. Sign questions
  therefore need an internet connection.
- The address asks Commons for a 330 px wide rendering (120 px in diagrams). Commons only serves its
  standard widths (20, 40, 60, 120, 250, 330, 500, 960 … px), so keep to those if you change it.
- Commons refuses bulk downloads of the original files by scripts, which is one more reason to
  load them one at a time in the browser.
- Licence: most files are CC BY-SA 4.0 or 3.0, some public domain. The credit line with a link sits
  in the footer of the home screen and must stay.

## Design

- Palette: grass-green page that continues the scene, cream cards, coral / yellow / green / blue accents, one ink colour (`#1b1640`)
  for every outline. The six stat cards are filled with a pastel tint of their accent colour
  (`color-mix` of the accent at 30% with cream).
- Every shape has a 4–6 px ink outline. Everything is flat: no shadows and no thicker lower edge on
  buttons; hover and press only change the fill.
- "Cartoon text" (on by default) uses the rounded Nunito font. Off, `body[data-font="plain"]` swaps the
  `--font` variable for the system font, including the labels drawn inside the scene.
- The scene is one SVG with parallax layers (clouds, mountains, hills, roadside). 1 m of distance is
  1.6 px of road.
- Layout: the scene spans the full window width and stays pinned to the top during a run. The page
  background is the same grass colour as the scene, so the question, the four options and the
  explanation sit directly on the grass under the road (no card around the question).
- `fit` in `js/scene.js` recomputes the SVG `viewBox` from the stage size on load and on resize: the road is
  anchored to the bottom edge, extra height becomes sky, extra width shows more road ahead. On narrow
  screens the car starts closer to the left edge.
- The car faces right (long bonnet and headlight on the right, orange tail light on the left) and the
  world scrolls left, so it always drives forward.
- Sounds are synthesised with the Web Audio API; there are no audio files.
- `prefers-reduced-motion` shortens the drive animation and switches particles off.

## Keyboard

- `1`–`4` or `A`–`D` pick an answer.
- `Enter` or `Space` activates the focused button (Start, Next, Drive again).

## Name box

On first visit the page shows only an untitled text box in the middle of the screen. Typing the
name (`WORD` in `js/gate.js`, compared without regard to capitals) opens the site at once; pressing
Enter on anything else shakes the box and clears it.

- The pass is remembered for a year in the cookie `drumbun_open`, with a copy in `localStorage`
  because browsers ignore cookies for pages opened straight from a file.
- While locked, `body[data-gate="locked"]` keeps the page laid out but invisible, so the road scene
  measures itself correctly before it is shown.
- This is a curtain, not a lock: the word is readable in the public source and the files can be
  opened directly. It keeps casual visitors out, nothing more.

## Sync

GitHub Pages only serves files, so the site cannot store anything itself. Progress lives in the
browser (`localStorage`, not cookies) and, when sync is on, also in a secret Gist on the player's
own GitHub account.

- Setting up: on the home screen, Sync → "Set up sync", paste a GitHub token that has only the
  `gist` permission, Connect. This is done once per device. The token is stored in that browser
  (`drumbun.sync`) and is sent only to `api.github.com`; it is never in the code or the repository.
- The Gist holds one file, `drum-bun-progress.json`: everything in the saved data except the
  settings (timer, sound, cartoon text, topic stay per device). On connect the site looks for an
  existing Gist with that file and creates one only at the first save.
- Saving: after every answer, after a run and after "Reset my stats", with a 1.5 s pause so quick
  answers go out as one request.
- Loading: when the page opens and when its tab becomes visible again (not during a run).
- Which copy wins: every save stamps `updatedAt`; the newer copy replaces the older one whole.
  There is no merging, so play on one device at a time. When a device that already has progress is
  connected and the Gist has different progress, a dialog asks which one to keep.
- "Turn off sync" removes the token from that browser only. The Gist stays on GitHub and can be
  deleted there.
- Limits: the token lives in the browser's storage for the `github.io` address, which is shared by
  every site published from the same GitHub account, so keep it to the `gist` permission.
- Tested against a simulated GitHub only (connect, wrong token, first save, second device,
  conflict choice, newer copy on load, turning off). The real service was not exercised, because
  that needs the owner's token.

## Hosting on GitHub Pages

The site needs no build step, so GitHub Pages can serve the repository as it is: in the repository,
Settings → Pages → "Deploy from a branch", branch `main`, folder `/ (root)`. All paths in the site
are relative, so it works under the `https://<username>.github.io/<repository>/` address.

Browsers keep the stylesheet and scripts for a while, so a visitor can get a new page with old
styles. To prevent that, every local file in `index.html` is loaded with a version mark
(`styles.css?v=3`, `js/game.js?v=3`, …). **Whenever a stylesheet, script or data file changes, raise
that number on all of them** before pushing; the browser then fetches the new files.

On a free GitHub account Pages only works for public repositories, and a published site is open to
anyone who has the address.

Saved stats live in each browser unless sync is switched on (see "Sync").
