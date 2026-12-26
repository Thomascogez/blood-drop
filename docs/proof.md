# Proof results, 2026-12-26

Checked with Blood 0.0.23 on an arm64 Mac. The proof itself was throwaway; this page keeps what it taught us.

## Library page in Blood UI

Checked at 390 x 844 with emulated touch, over plain `http://` on the LAN address, in Chromium and in WebKit (the engine behind Safari). Not yet checked on a real phone.

| Check | Result |
| --- | --- |
| Ready to use | 0.2 s in Chromium, 0.35 s in WebKit, from this Mac |
| WebAssembly size | about 790 KB uncompressed |
| Dragging the 200-row list, with glide | works in both |
| A tap ticks the right row, before and after scrolling | works (Chromium) |
| Accented text typed and drawn | works in both |
| Button, request, reply shown | works in both |
| Covers scroll with their row and are cut off at the list's edge | works in both |
| A missing cover | leaves its space empty |

What v0.0.23 lacks, added in `web/js` and marked `blood-drop:`

- Images reach the browser but are never painted. `render.js` now paints them.
- The page scrolls only by wheel. `bridge.js` now turns touch drags into scrolling.

Rules this sets for the page:

- Hand a reply to the UI with `ui.dispatch_with(mut s.surface.win, mut s.model, msg, draw, on)`. Changing the model directly doesn't redraw it.
- `v.field` draws no box or placeholder of its own. Style the page's `input`, or use `ui.kit.field`.
- The surface needs `touch-action: none`.

## Large files

A 100 MB file, fetched from a stub server with `http.Client.open` and then downloaded. SHA-256 matched in every completed download, including at 2 MB/s (50 s, with `write_ms: 600_000`).

| Way of serving | Server memory, one download | Two slow downloads at once | Slowest `/health` |
| --- | --- | --- | --- |
| `http.serve_file` | 531 MB | 798 MB | 89 ms |
| `http.Outcome.Pull` | 4 MB | 7 MB | 7 ms |

- `http.serve_file` on a worker also needs `WorkerConfig.max_response_bytes` raised. Its default is 16 MiB, and a bigger reply closes the connection without an error.
- `Outcome.Pull` sends no `Content-Length` and closes the connection after the file. Chunks must stay well under the 256 KiB queue: 32 KiB works, 256 KiB cuts the file short.

So: up to 8 MiB, use `serve_file`, which keeps `Content-Length`. Above that, use `Pull`.

## Slow child process

`sleep 30` with `timeout_ns` of 3 s, on a worker, was stopped with a timeout error. `/health` kept answering within 2 ms.

## Build commands

    export PATH="$HOME/.blood/bin:/opt/homebrew/bin:$PATH"
    blood pkg lock
    blood build server.main -o dist-server
    BLOOD_CC=/opt/homebrew/opt/llvm/bin/clang blood build web --cdylib --target wasm32-unknown-unknown -o site/surface.wasm

`wasm-ld` comes from Homebrew's `lld`, and `clang` with WebAssembly support from `llvm`. A direct dependency can't also have a grant in `workspace.blood`.
