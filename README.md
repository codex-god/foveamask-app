# FoveaMask

**Read course text one line at a time, with letter and line spacing set from how far you sit from the screen.**

FoveaMask is a reading tool for students with dyslexia. It breaks dense course text into short phrase lines,
keeps one line in focus with its neighbours dimmed, and sizes every gap for your viewing distance, set on a dial
or followed by the camera. It runs entirely in the browser.

**Live demo: https://codex-god.github.io/foveamask-app/**

![FoveaMask: the reader with the viewing-distance, spacing and reading instruments](docs/3-app-shell.png)

## Who it helps

Course papers are often set in tight columns with small gaps between letters and lines. In peripheral vision,
neighbouring letters crowd each other, and a reader with dyslexia easily loses the line or misreads a word. FoveaMask
is for that student: paste a reading or open the course PDF, and read it one spaced line at a time, with the keyboard
alone or with an optional head tilt.

## The question it is built on

> Visual crowding is set by **angles at the eye**, not by pixels (Bouma's law). If the gaps between letters and
> lines are held at those angles as the reader moves nearer to or farther from the screen, does dense course text
> stop crowding?

A fixed letter gap and line height suit exactly one sitting distance. FoveaMask recomputes them from the distance,
so leaning back widens the spacing on screen while the angle at the eye stays the same. It also measures each
reading (pace, backward moves, time on each line) so the question can be asked per reader. It makes no claim of a
reading benefit: that comparison across spacing conditions has not been run yet.

## Try it

**Online:** open the [live demo](https://codex-god.github.io/foveamask-app/). Press **Next line** or the ↓ key.

**Locally (static, no install):** the built page is in the repository root.

```sh
git clone https://github.com/codex-god/foveamask-app.git
cd foveamask-app
python -m http.server 8000      # or: npm start
# open http://localhost:8000
```

Serve it over http(s); a page opened straight from disk cannot load the face model. The camera needs `localhost` or
https.

**Rebuild from source** (Node.js 18 or newer):

```sh
npm install
npm run build      # writes app.bundle.js and app.bundle.css from src/
```

`build.mjs` runs esbuild over `src/main.jsx` (React, JSX, the components under `src/parts/`), then the Tailwind CSS v4
compiler over `index.html` and `src/` (`build/tailwind.css`), and joins the two CSS outputs into `app.bundle.css`.

## Features

- **One line in focus.** The passage moves under a fixed reading window; the line you are on sits in an amber band
  at full strength and its neighbours fade to 36, 23 and 15 percent (one, two, three or more lines away).
- **Spacing from distance.** A dial from 30 to 100 cm (one tick per cm, ← and → turn it) sets type size, letter gap
  and line pitch, shown as large live numbers with their angles and an eye-to-screen diagram.
- **Camera fit (optional).** Calibrate once at the dial's distance; the spacing then follows as you lean in or back.
  An optional head tilt moves between lines.
- **Keyboard first.** ↑ and ↓ move lines; nothing needs a webcam.
- **Your own text.** Paste a reading, or open a PDF with selectable text; two-column papers are split into columns
  before lines are formed.
- **Take it with you.** Download the passage as a standalone web page at your spacing, in a matching system font.
- **Typeface choice.** Sans (Geist), serif (Newsreader) or mono (JetBrains Mono) on the reading sheet.
- **Mask on and off.** The same lines side by side, full strength on one side of a divider and masked on the other.
- **Figure 1.** Your focus line magnified, with type size, letter gap and line pitch drawn on it from the live values.
- **Sessions.** Save a reading (distance, pace, backward moves) in this browser, see a pace chart, restore with an
  offline recovery code, and hold to clear.
- **Reduced motion respected.** Under `prefers-reduced-motion` all animation is off and numbers jump to their values.

## How it works

### Architecture

A static page. `index.html` holds the app shell, the method text and the credits; `app.bundle.js` (React 19) mounts
the reader and the tools into it. No server is needed for anything except the optional encrypted backup.

| File | Job |
|---|---|
| `src/engine.js` | Phrase-line breaking and the spacing model (below). Pure functions. |
| `src/main.jsx` | App state: distance, focus line, timing, pace, backward moves; wires the sections together. |
| `src/reader.jsx` | The reading sheet, the focus band, Back / Next / Restart. |
| `src/instruments.jsx`, `src/readout.jsx` | Distance, spacing and this-reading cards; eye-to-screen diagram. |
| `src/face-controls.jsx` | Camera, calibration, distance estimate, head tilt. |
| `src/pdf-text.js`, `src/pdf-import.jsx` | PDF text extraction in the browser. |
| `src/passage.jsx` | Passage editor, sheet download, mask comparison. |
| `src/anatomy.jsx` | Figure 1. |
| `src/dwell.jsx` | Time on each line. |
| `src/reading-log.jsx`, `src/recovery-copy.jsx`, `src/supabase-log.js` | Session log, recovery codes, encrypted backup client. |
| `camkit-landmarks.mjs`, `vendor/mediapipe/` | Loads MediaPipe Face Landmarker from the bundled files. |
| `relay.js` | Same-origin client for the optional backup relay. |
| `antilag.js` | One requestAnimationFrame scheduler that pauses work when the page is hidden. |

### The spacing model (`src/engine.js`)

Bouma's law: a letter is hard to identify when its neighbours sit closer than about half its distance (eccentricity)
from the point of fixation. FoveaMask assumes letters 0.4° and lines 2° from fixation, takes half of each, and
converts the angle to CSS pixels at the viewing distance *d*:

```
px(θ) = d · tan(θ) / (2.54 cm / 96 px)        # 96 CSS px to the inch

letter gap  = px(0.2°)
line pitch  = max(px(1°), 1.35 × type size)    # small type never gets a cramped pitch
type size   = max(16 px, px(0.58°))
```

Values the page computes for the bundled passage (16 phrase lines, 84 words):

| Distance | Type size | Letter gap | Line pitch |
|---:|---:|---:|---:|
| 30 cm | 16.0 px | 4.0 px | 21.6 px (1.35 × type) |
| 40 cm | 16.0 px | 5.3 px | 26.4 px |
| 55 cm (desktop start) | 21.0 px | 7.3 px | 36.3 px |
| 70 cm | 26.8 px | 9.2 px | 46.2 px |
| 100 cm | 38.3 px | 13.2 px | 66.0 px |

Phones start the dial at 35 cm, desktops at 55 cm.

**Phrase lines.** Each paragraph is split into words. A line ends after sentence punctuation (`. ! ? ; :`), after a
comma once it holds five words, or, once it holds five words, before a word that starts a new phrase (a connective,
a preposition, or a verb that does not follow another verb).

### Camera distance and head tilt (`src/face-controls.jsx`)

MediaPipe Face Landmarker (478 landmarks) runs on the device about eight times a second. The distance cue is the
separation of the two iris centres (landmarks 468 and 473), corrected for the frame's aspect ratio. Calibration
records that separation *w₀* while you sit at the dial's distance *d₀*; after that

```
distance = clamp(d₀ · w₀ / w, 30, 100) cm, smoothed with an exponential factor of 0.25
```

Head pitch is the nose tip's offset from the line between the irises, normalised by their separation. With tilt
switched on, a change of more than 0.12 from the calibrated pose, held for 260 ms, moves one line; the head must
come back within 0.045 before it can move again.

### Reading measurements (`src/main.jsx`, `src/reading-log.jsx`)

- **Pace** = words on the lines advanced since the first forward move × 60 000 / elapsed ms, shown after one
  second of reading.
- **Backward moves** are counted separately, per line.
- **Time on each line** accumulates while the line is in focus.
- A saved reading keeps three numbers: the distance it started at (cm), pace (words a minute) and backward moves.
  The log holds the 12 most recent.

### PDF import (`src/pdf-text.js`)

A small parser written for this page: it reads the PDF's objects, inflates compressed streams with the browser's
`DecompressionStream`, maps font encodings, and collects the text-showing operators with their coordinates. Spans
are grouped into rows by baseline and joined along each row, where a wide horizontal gap starts a new segment; then a
column split is tested at 46 to 54 percent of the text width so that two-column papers read column by column. Only selectable text is read; scanned pages are not
(no OCR).

### Recovery codes and the optional encrypted backup

- **FM1 (offline):** the saved rows as base64 JSON. Paste it into another browser to restore the log.
- **FM2 (encrypted backup):** the page draws a random 256-bit key, encrypts the rows with AES-GCM in the browser and
  sends only the ciphertext and a SHA-256 hash of the key to Supabase (RPC `save_reading_log` / `restore_reading_log`)
  through a same-origin relay at `/api/relay/supabase`, which holds the database key on the server. The key itself
  lives only in your FM2 code.
- **On the GitHub Pages demo there is no relay**, so *Back up* reports that the service is not reachable. Saving,
  the chart and FM1 codes work everywhere.

## Measured

- JavaScript bundle 571 kB and CSS 100 kB (minified, uncompressed); fonts 206 kB.
- The face model (3.8 MB) and the WebAssembly runtime (14.7 MB) load only when you turn the camera on.
- The app loads with no console errors and makes no request to another host until the camera is started.

## How it evolved

The history of this repository is the real sequence of versions, one commit each.

**1. First working build** (`First working build`). The core worked: phrase lines, spacing from distance, Next line
and arrow keys, camera fit, PDF import, export and the reading log. But the page was a centred column with a
five-line reading card, and every instrument sat below the fold. Our own design review found it generic and narrow:
it read as a template and left most of the screen empty.

![First working build](docs/1-first-build.png)

**2. Redesign: tool-first layout.** The page was rebuilt around the working reader: a reading sheet that moves under a
fixed reading window, beside an instrument rail with the distance dial, the camera fit and the live spacing. It added
Figure 1, the mask comparison and time on each line. Seven components that did no real job were retired. Review
rounds at 1280 × 800, 1440 × 900 and 390 × 844 caught real defects along the way, for example an empty slab above
line 1, a comparison that compared nothing, and the page's CSS tokens loading after the bundle so their media queries
never applied.

![Redesign: tool-first layout](docs/2-redesign.png)

**3. Startup app shell.** The editorial look became a product: a navy sidebar with the logo and icon navigation (a
bottom tab bar on phones), instrument cards with large computed numbers, Lucide icons on every section and control,
body text at 17 px and up, and motion tied to real changes that turns off under reduced-motion settings. It also fixed
the first-screen focus band: at 1280 × 800 the focus line had wrapped onto a second row because the sheet shared its
width with the rail, so the sheet now spans the full width.

![Startup app shell](docs/3-app-shell.png)

The spacing engine, the PDF parser and the backup client are the same code in all three versions; what changed is how
much of the screen serves the reader.

## Credits

Third-party components, each adapted to FoveaMask's data and styling (sources under `src/parts/`, each with its
`part.json`):

| Component | Author / library | Licence | Job in FoveaMask |
|---|---|---|---|
| Command Button | Kokonut UI | MIT | Back and Next line keys |
| Detent Dial | Kokonut UI | MIT | viewing-distance dial |
| Sliding Number | Motion Primitives | MIT | rolling line counter |
| Iris Shutter | Hamza Al-Bulushi, Vitrine | MIT | camera button |
| Status Island | Kokonut UI | MIT | status pill |
| Annotated Plate | Hamza Al-Bulushi, Vitrine | MIT | Figure 1 |
| Image Comparison | Motion Primitives | MIT | mask on/off comparison |
| Hold Button | Kokonut UI | MIT | hold to clear the log |
| File Upload | Manu Arora, Aceternity UI | MIT | PDF drop field |
| Status Button | harimanok_, animata | MIT | sheet download |
| Tabs Slack Cable | nikolas-sapa | MIT | session log tabs |

All were found through [21st.dev](https://21st.dev). The first build also used Glass Button by jahed, which is under
a subscription licence; its source is not in this repository (its compiled code is part of that commit's bundle).

- Face tracking: [Google MediaPipe Tasks Vision](https://developers.google.com/mediapipe) Face Landmarker, Apache 2.0,
  bundled in `vendor/mediapipe/` (licence included).
- Icons: [Lucide](https://lucide.dev), ISC.
- Fonts: Geist, Newsreader, JetBrains Mono (and Instrument Serif in the second version), SIL Open Font License 1.1;
  notices in `fonts/FONTS-LICENSE.txt`.
- Libraries: React, Motion, Tailwind CSS, tailwind-merge, clsx and esbuild (MIT); class-variance-authority
  (Apache 2.0); lucide-react (ISC).
- Passage: a paraphrase of [Whitney and Levi (2011), *Visual crowding*](https://pmc.ncbi.nlm.nih.gov/articles/PMC3070834/).

## Privacy

- **Text and PDFs** are processed in the page. They are never uploaded and never stored.
- **Camera video** is processed by MediaPipe in the browser and never leaves the device. The stream stops when you
  stop the camera or leave the page. Calibration is not stored. One caveat: when the face model loads, Google's
  MediaPipe library itself sends a small usage-log request to `odml.pa.googleapis.com`; it contains no video or
  images.
- **Saved readings** stay in this browser's `localStorage` (`foveamask-reading-log-v1`) and only when you press Save:
  up to 12 entries of distance (cm), pace (words a minute) and backward moves. No text, no video.
- **An FM1 code** contains those same numbers, base64-encoded, not encrypted.
- **The encrypted backup** is opt-in and sends only ciphertext and a hash of the key; it is unavailable on the GitHub
  Pages demo.
- No accounts, no cookies, no analytics.

## How this was built

Built with AI coding assistants, directed and tested by the author.

## License

MIT for FoveaMask's own code; see [LICENSE](LICENSE). Third-party components, fonts and MediaPipe remain under their
own licences listed above.
