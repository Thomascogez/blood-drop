# Blood Drop

Send books from [Bindery](https://github.com/vavallee/bindery) to an e-reader's web browser. Pick them on your phone or computer, press Drop, then open the same address on the reader and download.

An e-reader is recognised by its browser and lands on the list of open sessions. Everything else lands on the library.

- Kobo gets EPUBs as `.kepub.epub`, and Kindle as `.mobi`. If a book can't be converted, the reader is offered the original.
- You can also add a file by hand: EPUB, MOBI, AZW3, PDF, CBZ, CBR or TXT.
- A session disappears after 24 hours, or when you delete it.

It is written in [Blood](https://blood-lang.org/), and began as a rebuild of [book-drop](https://github.com/eitan12345om/book-drop).

## Put a login in front of it

Blood Drop has no accounts. Put a login in front of `/new` and everything below it: whoever opens it can see your library and make sessions. E-readers need these without a login: `/`, `/join` and everything below it, and `/health`.

Anyone on your network can open `/join` and download what is in the open sessions. Don't put Blood Drop on the public internet.

## Run it

```sh
docker build -t blood-drop .
docker run -d -p 3002:3002 -v blood-drop:/data -e BINDERY_URL=http://bindery:8787 blood-drop
```

Open `http://<your server>:3002`. The page asks once for Bindery's key, which is in Bindery under Settings > General > Security.

| Setting | Usual value | |
|---|---|---|
| `BINDERY_URL` | `http://localhost:8787` | Where the server reaches Bindery |
| `BINDERY_API_KEY` | | Used instead of the key saved from the page |
| `PORT` | `3002` | |
| `DATA_DIR` | `/data` | Sessions, added files and the saved key |
| `SESSION_HOURS` | `24` | How long a session lasts |
| `MAX_BOOKS` | `20` | Books in one session |
| `MAX_FILE_MB` | `200` | One file |
| `MAX_TOTAL_MB` | `2048` | Every session together |
| `KEPUBIFY`, `KINDLING` | `kepubify`, `kindling-cli` | The converters, as names or paths |
| `WEB_DIR` | `dist/web` | The built library page |

An added file is held in memory while it arrives, and so is a book while its size is checked. Allow about three times `MAX_FILE_MB`.

## Work on it

You need Blood 0.0.23, and a clang and lld that can build WebAssembly (on a Mac: `brew install llvm lld`).

```sh
blood check && blood lint && blood test server web shared
scripts/build-web.sh
blood build server -o dist/blood-drop
DATA_DIR=data BINDERY_URL=http://localhost:8787 dist/blood-drop
```

`scripts/smoke.sh IMAGE` tries a built image from end to end, with a stand-in for Bindery.

The Intel image was built and tried on an ARM Mac only. There, Docker's emulator takes more memory than the Kindle converter is allowed, so that step was skipped; the converter alone, without the limit, gave a valid file.
