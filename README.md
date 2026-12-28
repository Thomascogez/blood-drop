# Blood Drop

Send books from [Bindery](https://github.com/vavallee/bindery) to an e-reader's web browser. Press Send under a book on your phone or computer, and it appears by itself on the reader's page with a Download button.

The address is the same everywhere: an e-reader is recognised by its browser and lands on its books, and everything else lands on the library. Bookmark it on the reader.

Kindles don't know addresses that end in `.local`. Use the name your router gives the server, such as `http://umbrel.lan:3002`, or its IP address. The library page looks for such a name and shows it.

- Kobo gets EPUBs as `.kepub.epub`, and Kindle as `.mobi`. If a book can't be converted, the reader is offered the original.
- Covers are kept, even when a book shows one without naming it as its cover.
- You can also add a file by hand: EPUB, MOBI, AZW3, PDF, CBZ, CBR or TXT.
- A book disappears from the reader's page after 24 hours, or when you take it off.
- You can share books with someone outside your network: see below.

It is written in [Blood](https://blood-lang.org/), and began as a rebuild of [book-drop](https://github.com/eitan12345om/book-drop).

## Put a login in front of it

Blood Drop has no accounts. Put a login in front of `/new` and everything below it: whoever opens it can see your library and send books. E-readers need these without a login: `/`, `/join` and everything below it, and `/health`.

Anyone on your network can open `/join` and download the books that are there. Don't put Blood Drop on the public internet.

## Share outside

Under "share outside", add books and make a link. Blood Drop then opens a [Cloudflare quick tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/), which needs no account, and shows a link, a code and a QR code to pass on. The address is random and new each time.

- Through it, only the books of a link can be reached, by whoever has its code. The library, the reader's page and Bindery can't.
- After 60 wrong codes in a minute, no code is accepted until the minute is over.
- It closes when you stop sharing the last link, or after 24 hours. After a restart, or if the tunnel drops, the address changes and the page shows the new one.
- Cloudflare limits how often one address may open such tunnels. When it refuses, Blood Drop asks again, less and less often.
- The books pass through Cloudflare, which offers this without any promise that it stays up. Until you share something, nothing connects to it.

## Run it

```sh
docker run -d -p 3002:3002 -v blood-drop:/data -e BINDERY_URL=http://bindery:8787 ghcr.io/thomascogez/blood-drop:0.2.0
```

Open `http://<your server>:3002`. The page asks once for Bindery's key, which is in Bindery under Settings > General > Security.

| Setting | Usual value | |
|---|---|---|
| `BINDERY_URL` | `http://localhost:8787` | Where the server reaches Bindery |
| `BINDERY_API_KEY` | | Used instead of the key saved from the page |
| `PORT` | `3002` | |
| `DATA_DIR` | `/data` | Sent and shared books, added files and the saved key |
| `SESSION_HOURS` | `24` | How long a sent book or a link lasts |
| `MAX_BOOKS` | `20` | Books in one link |
| `MAX_FILE_MB` | `200` | One file |
| `MAX_TOTAL_MB` | `2048` | Everything together |
| `KEPUBIFY`, `KINDLING` | `kepubify`, `kindling-cli` | The converters, as names or paths |
| `CLOUDFLARED` | `cloudflared` | Cloudflare's program for tunnels, as a name or path |
| `SHARE_PORT` | `3003` | Used inside the container while sharing, and so is the next one |
| `WEB_DIR` | `dist/web` | The built library page |

An added file is held in memory while it arrives, and so is a book while its size is checked. Allow about three times `MAX_FILE_MB`.

## Work on it

You need Blood 0.0.23, and a clang and lld that can build WebAssembly (on a Mac: `brew install llvm lld`).

```sh
blood check && blood lint && blood test server web shared
scripts/build-web.sh && node --test web/js/tests.mjs
blood build server -o dist/blood-drop
DATA_DIR=data BINDERY_URL=http://localhost:8787 dist/blood-drop
```

`scripts/smoke.sh IMAGE` tries a built image from end to end, with a stand-in for Bindery.

Pushing a tag such as `v0.2.0` makes GitHub build the image on Intel and ARM machines, try both with that script, and publish them as `ghcr.io/thomascogez/blood-drop:0.2.0`.
