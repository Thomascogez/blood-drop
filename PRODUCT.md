# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One household: the owner of a home server who keeps books in Bindery and reads on an e-reader (Kobo or Kindle). They read French as well as English, so accented titles are ordinary. They pick books on a phone and on a computer equally often.

## Product Purpose

Send books from the Bindery library to an e-reader's own web browser. The usual visit is to find a book and send it with one press. Success is the books being on the reader with no cable, and without downloading a file and uploading it again.

## Positioning

Books go straight from the Bindery library to the reader. The reader needs no login, no pairing and no app.

## Operating Context

- Library page at `/new`, behind Umbrel's login. Reader pages at `/` and `/join`, open on the home network.
- A sent book appears by itself on the reader's one page and stays 24 hours. There are no codes or sessions to know about at home.
- Books can be shared with someone outside through a temporary Cloudflare tunnel: a link, a six-character code and a QR code, for up to 20 books and 24 hours.
- Kindles can't open `.local` addresses, so the page shows one that works.
- Kobo gets KEPUB and Kindle gets MOBI, converted when the reader asks.

## Capabilities and Constraints

- The library page is drawn with Blood's UI library in WebAssembly, at the user's request. Reader pages are plain HTML, because Kobo browsers can't run WebAssembly.
- Bindery gives title, author, format and usually a cover. Some books have none. Libraries hold hundreds of books, loaded 50 at a time.
- States: no key yet, key refused, Bindery unreachable, loading, empty library, no match, nothing sent, sending, sent, failed, files added by hand; picking for a link, making it, waiting for the tunnel, link ready, asked to stop.

## Brand Commitments

- Name: Blood Drop. The mark is one plain red drop.
- Chosen by the user on 2026-12-26: dark, like blood-lang.org, with the dots of old newspaper printing on pictures, and plain square shapes in the spirit of Teenage Engineering products. No pixel art, no LED screen, no sound and nothing musical.

## Product Principles

- Dead simple: one press to send, one press to download.
- Never make the user download and re-upload a book.
- Say what went wrong and what to do about it.

## Accessibility & Inclusion

Usable by keyboard and screen reader, and calm with reduced motion.
