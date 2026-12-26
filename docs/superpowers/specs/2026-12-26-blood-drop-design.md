# Blood Drop: design

Working name, chosen by Claude. Date: 2026-12-26. Status: approved by the user on 2026-12-26. Same day, the user added: use Blood's UI and libraries for all UI.

## Intent

Send books from a Bindery library to an e-reader without downloading them to a phone or computer first. Pick the books in a web page, create a session, open the same address on the e-reader, and download.

It takes its idea from [book-drop](https://github.com/eitan12345om/book-drop) and is written in [Blood](https://blood-lang.org).

## What was decided with the user

- Books are picked straight from Bindery. No download followed by an upload.
- There are two parts: a page that creates a session, and a page that joins a session and downloads, opened on the e-reader.
- The page that creates sessions needs a login. The e-reader page does not.
- Readers are not paired or remembered.
- An e-reader opening the main address lands on the join page by itself, detected from its user agent as book-drop does.
- The library page is built with Blood's UI library and compiled to WebAssembly (approach 2 below).
- All UI comes from Blood's libraries: `ui`, `ui.kit` and `ui.web` for the library page, and `html` for the e-reader pages and the small page that loads the WebAssembly. No hand-written HTML files and no other UI framework.

Everything else here is Claude's proposal and can be changed. The main ones are marked **(call)**.

## Goals

- From "I want this book" to "it is on my reader" with no file on the phone and no cable.
- Nothing to type on the e-reader after its address is bookmarked.
- The full library and the Bindery API key are never reachable without a login.
- Installable on the user's Umbrel, next to Bindery.

## Not in this version

- User accounts or a login system of our own.
- Audiobooks.
- Pairing codes, QR codes, sending web links, PDF margin cropping, Google Books metadata, translations. These are book-drop features.
- Use on the public internet. Blood is pre-alpha and its TLS is unaudited.

## What would make it a failure

- The e-reader page needs JavaScript that an old reader browser can't run.
- A faked user agent gives access to the library.
- Any change to Bindery's own files or database.

## Approaches considered

1. **Blood server, plain HTML pages.** Least risk and least code. Claude's recommendation.
2. **Blood server, library page in Blood's UI library.** More Blood, more work, and more exposure to a pre-alpha UI library. The e-reader page stays plain HTML. **Picked by the user.**
3. **Faithful port of book-drop, then Bindery.** Keeps every feature, but starts by rebuilding a pairing flow the user doesn't want.

## How it works

```
 phone / computer                 Blood Drop server                Bindery
 /new (Umbrel login) ──────────►  library, sessions  ───────────►  /api/v1/book
 Blood UI in WebAssembly          files on disk      X-Api-Key     /api/v1/book/{id}/file
                                        ▲
 e-reader                               │
 /  or /join (no login) ────────────────┘
 plain HTML
```

### Addresses

| Address | Login | What it does |
|---|---|---|
| `GET /` | no | Shows the join page to an e-reader. Redirects anything else to `/new`. |
| `GET /join` | no | Always the join page, for readers that aren't recognised. |
| `GET /join/{session}` | no | The books in one session, with download links. |
| `GET /join/{session}/{file}/{name}` | no | Downloads one file. The name is last in the address because Kobo names files from it. |
| `GET /new` and its assets | yes | The library page. |
| `/new/api/...` | yes | Library list and search, create, list and delete sessions, upload a file. |
| `GET /health` | no | For Docker. Returns no private data. |

Everything private lives under `/new`, so one path rule protects it. The user agent only chooses which page to show. It never grants access.

E-readers are matched as in book-drop: `kobo`, `kindle` or `tolino` in any letter case, or `eReader`.

### Login

**(call)** Umbrel's own login protects the app. Its proxy exempts `/`, `/join`, `/join/*` and `/health` through `PROXY_AUTH_WHITELIST`, the setting the Bindery package already uses for `/opds`. Early in the build, check that exempting `/` exempts only that exact address and not everything below it. If it exempts everything, the package must be changed before release.

The server itself has no login, so outside Umbrel it must sit behind a proxy that protects `/new`. The README says so.

Requests that change something under `/new/api` must carry a custom header, so another website can't trigger them through the user's browser.

### Library page

Written with `ui` and `ui.web`.

```
┌────────────────────────────────────────────┐
│ Search your library                        │
├────────────────────────────────────────────┤
│ [x] ▒▒  Book A                             │
│     ▒▒  Author name              EPUB      │
│ [ ] ▒▒  Book B                             │
│     ▒▒  Author name              EPUB      │
│ [x] ▒▒  Book C                             │
│     ▒▒  Author name              PDF       │
├────────────────────────────────────────────┤
│ Add a file            [Create session (2)] │
├────────────────────────────────────────────┤
│ Open sessions                              │
│ Today 18:42   2 books             [Delete] │
└────────────────────────────────────────────┘
```

- It lists only books that have an ebook file, using Bindery's `status=imported` filter and its `ebookFilePath` field. A book Bindery lists as imported but that has only an audiobook is left out.
- Search and paging are done by Bindery (`search`, `limit`, `offset`). More books load on scroll.
- Ticked books stay ticked when the search changes.
- After a session is created, the page shows it under Open sessions with the address to open on the reader.
- It must work on a phone-width screen by touch.
- **Covers are shown**, at the user's request, with `v.image`. Blood's UI library supports images and sends each one's position to the browser, but `ui.web`'s `render.js` doesn't paint them yet (checked at commit d431a07, 2026-12-26). We add that painting to our copy of the file. A book without a cover, or whose cover fails to load, shows a plain placeholder. E-reader pages stay text only **(call)**.

Blood's browser build has no network access of its own. A small JavaScript file makes the requests, opens the file picker and passes results to the Blood code as messages. It holds no application logic. Blood's stock host script may need a small extension to deliver those messages.

On plain `http://umbrel.local`, browsers don't offer WebGPU, so the page uses the library's 2D canvas renderer. We use it everywhere, so there is one way of drawing to test and to add covers to.

### E-reader pages

- HTML made by the server with Blood's `html` library, one small stylesheet, no JavaScript needed. Blood's `ui` library can't be used here: it needs WebAssembly, and book-drop documents Kobo browsers as old as WebKit 538.1, which only run ES5.
- High contrast, large tap targets, no animation, for e-ink.
- The join page lists every open session, newest first, with its creation time and number of books. Tapping one opens it. If there are none, it says so and gives the address to create one.
- A "Refresh" link replaces live updates **(call)**.
- Everything open is visible to anyone on the network who opens the page. That is accepted for a home network.

### Sessions

- A session has a random, unguessable id, a creation time and a list of files.
- Creating one copies each chosen book from Bindery to the server's own folder. If one book fails, no session is created and the page names the book and the reason. Nothing half-made is left behind.
- Sessions disappear 24 hours after creation, or when deleted **(call)**. Downloading a book doesn't remove it.
- Sessions survive a restart: each is a folder with its files and a small JSON description, written last so an unfinished one is recognisable and cleaned up at start.
- Limits **(call)**: 20 books per session, 200 MB per file, 2 GB in total. Going over gives a clear message.

### Conversion

The server learns the reader's type when it downloads, not when the session is created.

| Reader | EPUB becomes | Tool |
|---|---|---|
| Kobo | `.kepub.epub` | kepubify |
| Kindle | `.mobi` | kindling |
| Tolino or other | unchanged | none |

- Files that aren't EPUB are sent as they are. The session page marks formats that reader is unlikely to open.
- The converted file is kept with the session, so a second download is immediate. Two requests for the same file share one conversion.
- If a conversion fails or runs out of time, the page says so and offers the original file.
- The tools stay as separate programs, started by the server with a time limit. Book-drop's limits are the starting point: 55 seconds and 512 MB unpacked for kepubify; 256 MB unpacked, 10,000 files inside and 384 MB of memory for kindling. A book over these limits is offered as the original file.
- For Kindle, file names are reduced to plain ASCII, as book-drop does.

### Adding a file by hand

For books Bindery doesn't have. One file per request, sent as the raw request body with its name in a header, so no multipart parser is needed **(call)**. Accepted: EPUB, MOBI, AZW3, PDF, CBZ, CBR, TXT. The type is checked from the content where the format allows it, not just the name. The file waits in a holding area until its session is created, and is cleaned up after an hour if it isn't.

### Settings

`BINDERY_URL`, `BINDERY_API_KEY`, `PORT`, `DATA_DIR`, and the limits above. With a missing or refused API key, the library page says exactly that and how to fix it. The key is never logged or sent to a browser.

On Umbrel, the key has to be entered by the user once. **(call)** The library page asks for it when it is missing and stores it in the app's data folder. The environment variable wins if set.

## Constraints

- Blood is early pre-alpha and changes without compatibility. Pin one compiler version.
- A runtime trap stops the whole server. Handlers must use the recoverable forms for anything that comes from a request or from Bindery, and Docker restarts the server if it stops.
- Blood's HTTP server holds request bodies in memory and defaults to 1 MiB. The upload route needs a higher limit. Its HTTP client refuses plain `http://` and private addresses by default caps replies at 8 MiB and ends a request after 60 seconds, so all four must be set for Bindery.
- Blood's ready-made file sending stops at 16 MiB by default. Larger downloads need a higher limit or streaming, which uses chunked encoding. Check that reader browsers accept whichever is used.
- A slow Bindery copy or conversion must not block other requests.
- The image must cover amd64 and arm64. Use a Debian-style image for both build and runtime: the Blood compiler needs glibc 2.27 or newer. Kindling has no Linux arm64 download, so the image build compiles it from its Rust source, as book-drop does. Build with `BLOOD_CPU=generic` unless the Umbrel's processor is known to be supported.
- Book-drop is MIT licensed. Keep its notice if any code or styles are copied.

## Order of work

1. **Prove the risky parts first:** Blood's UI in a phone browser over plain HTTP, with search text, a scrolling list with cover images and a request to the server; a 100 MB file from Bindery into the server and out to a browser; a conversion started from the server. If the UI part fails, stop and return to the user with approach 1 as the fallback.
2. Server: Bindery client, sessions, downloads, reader detection.
3. E-reader pages.
4. Library page.
5. Conversion.
6. Adding a file by hand.
7. Docker image and Umbrel package in the existing `papershelf` store. Publishing either is a separate step that needs the user's go-ahead.

## Testing

- Blood tests with a stub Bindery, an in-memory file system and a fixed clock: search, creation, partial failure, expiry, limits, restart, reader detection, and that no `/join` or `/` response contains library data.
- Library page logic with the UI library's windowless test tools.
- A real browser at phone size for the library page, and a Kobo and a Kindle user agent for the reader pages.
- A last check on the user's own reader, which only they can do.

## Left to the builder

Code layout, exact JSON shapes, visual details, wording, and how background work is scheduled.

## Look

Asked for by the user on 2026-12-26: take the style from blood-lang.org. Reference: `docs/look.png`. This replaces following the device's light or dark setting: the library page is always dark, like the site.

- **Colours:** ground `#0a0a0a`, panel `#151412`, rule `#262626`, text `#f2f2f2`, quieter text `#a2a2a2`, one accent `#dc1f3a` (pressed `#f4475f`). Text on red is `#0a0a0a`.
- **Type:** OpenMono for everything, bold only on red. Anton for the wordmark only. Both are under the SIL Open Font License and live in `web/fonts`.
- **Shape:** square corners, no shadows. The drop from the site beside the wordmark.
- **A picked book** has its title stamped: bold capitals on a rough red block. This replaces the checkbox, whose check mark isn't drawn in browsers. For screen readers the row is still a switch, named by title and author.
- **Words:** short and lower case, except the button ("DROP 2 BOOKS") and stamps.
- **Reader pages** stay black on white for e-ink, with the same words and square shapes, and no web fonts or red.
- Blood measures text slightly too narrow, so give text boxes a `Fill` or fixed width, never `Hug`. Plain text has no background of its own.

## Motion and sound

Also asked for by the user on 2026-12-26: "motion, sound effects, like the og website". Library page only; reader pages have neither.

| When | Motion | Sound |
| --- | --- | --- |
| Pick a book | The stamp comes down at 1.3 times its size and springs to rest (`duration: 0.2, bounce: 0.45`); wine-red ink blooms under the finger | `copy` |
| Unpick | The stamp goes; a small push in the ink | `tick` |
| Press the logo's drop | It dips and springs back; ink bloom | `drop` |
| Create a session | Ink bloom | `drop`, then `check` when it exists |
| Something failed | None | `reject` |
| Always | The ink drifts slowly and follows the finger | None |

- `web/js/ink.js` and `web/js/sound.js` are adapted from Blood's site (MIT). Its programs `blood_motion.wasm` and `blood_sfx.wasm` are in `web/wasm`, as binaries: their source isn't in the Blood repository. Both have no imports.
- Blood asks for effects through the bridge: a call with method `CUE` and the cue's name as its path (`copy`, `tick`, `drop`, `check`, `reject`, `mute`, `unmute`). It gets no reply.
- "sound on" / "sound off" sits top right. Sound starts on, as on the site, and the choice is remembered.
- With the system's reduced motion setting, the ink is a still picture. Sound follows only its own switch.
- When nobody touches the page the ink draws at most 20 frames a second, and none while the page is hidden. Without WebGL2 the ground stays plain.

## A small instrument

Asked for by the user on 2026-12-26: "a bit more personality, teenage engineering style mix". Library page only. Where this differs from "Look" and "Motion and sound" above, this section wins. Reference: `docs/look.png`.

- **Screen** under the wordmark: black glass, 124 pt high. The logo's drop lives there as a line drawing with moods, instead of beside the wordmark. It blinks and looks around, gulps when fed a book, sings each note, hops when poked, falls through the floor when a session is being made, and comes back smiling when the session exists. When something fails it comes back with crosses for eyes.
- **Screen text** is the page's one status line: "feed me a book", "5 books, 5 notes", "dropping", then the result or the error.
- **Notes:** every title has its own note, worked out from its letters, always the same, in D minor pentatonic so any mix sounds right. Picking a book plays it. Picked books are steps on the screen (the last 16), in the order picked, taller for higher notes.
- **Pads:** each row ends in a square with the book's note. Picked, it takes the colour of its step: red, bone `#d8d2c4`, ochre `#e5a823`, blue `#4c8fe0`, in turn.
- **Keys:** "play" (or "stop") and the red drop key have a visible side and sink while held. Dropping plays the tune too, one note every 150 ms.
- **Knob** top right, replacing "sound on / off": loud, off, quiet, one stop per tap. The choice is remembered.
- **Cues** are now `copy`, `tick`, `drop`, `check`, `reject`, `note0` to `note15`, and `volume0` to `volume2`. At start the bridge delivers `volume0`, `volume1` or `volume2`.
- With reduced motion the drop changes face but doesn't move; notes and steps still play.
- A press in Blood repaints only the pressed button and its direct neighbours, so a key's parts must not be nested.
