# Blood Drop: design

Working name, chosen by Claude. Date: 2026-12-26. Status: approved by the user on 2026-12-26. Same day, the user added: use Blood's UI and libraries for all UI.

**Changed the same day, after the user tried version 0.1.0 and found it unintuitive.** Where this section differs from the rest, it wins:

- **Home has no sessions to know about.** Each book has a Send button. One press puts it on the reader's page, which lists every sent book with its own Download button and looks for changes every 4 seconds where the browser can. It also works without JavaScript, by its Refresh link. `/join/{session}` is gone; `/join/changes` and `/join/live.js` are new.
- **The address shown is one e-readers can open.** Kindles don't know `.local` names. The library page tries the router's usual endings (`.lan`, `.home` and so on) for the same name and shows the first that answers.
- **Share outside** is its own tab: add books, make a link. While something is shared, the server starts a copy of itself that listens on the machine only and knows only `/`, `/{code}` and `/{code}/{file}/{name}`, and `cloudflared`, which opens a quick tunnel to it at a random address. Codes have 6 characters out of 29, and 60 wrong ones in a minute close the door for the rest of it. Both programs stop with the last link.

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
- Covers survive conversion. A book that doesn't name its cover properly gets it named in the copy given to the converter. A Kindle copy isn't marked as a store book (`--doc-type ebok`), because the Kindle would then replace its cover with Amazon's "No image available". The price: no cover on the lock screen.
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

Chosen by the user on 2026-12-26: dark, like blood-lang.org, with the dotted look of old newspaper pictures its demos have, and simple square shapes in the spirit of Teenage Engineering. No pixel art, no LED screen, no sound, nothing musical. It keeps the arrangement of the light version before it. Reference: `docs/look.png`. The library page is always dark.

The idea: the reader is drawn on the page, and its screen shows what the real one shows.

- **Colours:** ground `#0c0c0b`, panel `#151513`, paper `#e8e4d9`, quieter text `#9c978b`, control borders `#716c62`. On paper, ink `#121211` and quieter `#57534a`. One accent, blood red `#e8203e`, for the drop and everything done or under way.
- **Newspaper dots** are decoration only: the reader's body, the scenes, and the cards of books without a cover (`web/js/textures.js`). Covers are in their own colours, so that they can be recognised. `web/look.blood` holds the colours, proportions and picture numbers; the build hands them to the scripts and to `web/page.html`.
- **Type:** the device's monospace for the name, labels, buttons, addresses and codes. Helvetica, otherwise Arial, for titles, authors and sentences. Labels are in lower case, sentences aren't. Tabs and stamped words are in capitals, as on blood-lang.org.
- **Red ink**, taken from that site at the user's request: a worn line under the open tab, worn blocks with black words on them ("SENT", "ADDED", "COPIED", "MAKE A LINK"), a small red mark before what to do next, and red dots running over hatching while something takes time.
- **Shape:** every corner is square, borders are 1 pt, nothing has a shadow.
- **Covers:** as many columns as fit, at least two. The button is the lower edge of the cover, and the cover presses it too: "send", "sending", "sent"; for a link "add", "added".
- **Panel:** two tabs, "my reader" and "share outside". On the right on wide pages, under the covers on phones. "My reader" shows the address and the sent books; a cross takes one off with one press. "Share outside" is black, so that only the drawn reader is paper: the picked books, then the links. A link's address is one large button that copies it and says so in place, above its QR code and its code. Stopping a link takes two presses within 6 seconds, because someone may be using it.
- **Notices** stand by the panel, except a refused key, which is explained at its field.
- **Reader pages** are black on white for e-ink, with large black Download buttons and no red.
- Blood measures text slightly too narrow, so give text boxes a `Fill` or fixed width, never `Hug`.

The drop is a character with eyes, arms and legs. It lives in the empty places (`web/js/actor.js`), and acts in short scenes filmed at twelve frames a second (`web/js/tunnel.js`, `ink.js`, `film.js`).

- **Where:** on the reader's screen, waiting when nothing is there and reading once a book has come, as long as there is room. With a helmet under "share outside" while nothing is shared. With a magnifying glass where no book matches.
- **What it does by itself:** looks at the pointer, walks, checks its watch, juggles, balances a book, sneezes, waves, says two or three words. After 26 seconds without anybody it sits down and sleeps, and 14 seconds later the picture stands still.
- **What a person can do:** press it (it hops, spins, bursts into nine small ones that come back, sneezes), pick it up and throw it (it bounces off the edges and gets dizzy), wake it by moving. When the pointer is on a book, it throws up its arms. Pressing the scene of the tunnel makes it dig faster. The drop in the name opens its eyes when the pointer is near, and hops when pressed.
- It is decoration. Screen readers don't meet it, no function depends on it, and with reduced motion it stands still.


| When | What moves |
| --- | --- |
| The page opens | A drop hops. Then hatched places stand for the covers |
| Bindery is searched, a file added, a key tried, a book sent, a link made | Red dots run along the lower edge of what was pressed |
| A book is sent | Red ink runs over its button, a drop falls and splashes on its line, and the one that lives there cheers and starts to read |
| A tunnel is opened | The drop digs it, with helmet and lamp. A worm looks in. The words under it change |
| The tunnel is open | It climbs out by the moon and holds up a book |
| The link is copied | "COPIED" is stamped where "copy" was, for two seconds |
| The tab changes | The red line runs to it |

With reduced motion the scenes are still pictures and everything else changes at once. Scenes that wait for nothing stop by themselves, so that a page left open costs nothing.
