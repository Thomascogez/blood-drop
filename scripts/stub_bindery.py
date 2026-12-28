"""A stand-in for Bindery with one small EPUB, which shows a cover without naming it, for smoke.sh. Usage: stub_bindery.py PORT KEY"""
import io, json, struct, sys, zipfile, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT, KEY = int(sys.argv[1]), sys.argv[2]


def png(width, height):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    rows = (b"\0" + b"\xc0\x40\x20" * width) * height
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")


def epub():
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        z.writestr("mimetype", "application/epub+zip", zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        z.writestr("book.opf", '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>L\'Été</dc:title><dc:language>fr</dc:language><dc:identifier id="id">smoke</dc:identifier></metadata><manifest><item id="img1" href="img1.png" media-type="image/png"/><item id="front" href="front.xhtml" media-type="application/xhtml+xml"/><item id="one" href="one.xhtml" media-type="application/xhtml+xml"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest><spine toc="ncx"><itemref idref="front"/><itemref idref="one"/></spine></package>')
        z.writestr("toc.ncx", '<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head/><docTitle><text>L\'Été</text></docTitle><navMap><navPoint id="n1" playOrder="1"><navLabel><text>Un</text></navLabel><content src="one.xhtml"/></navPoint></navMap></ncx>')
        z.writestr("img1.png", png(600, 900))
        z.writestr("front.xhtml", '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>L\'Été</title></head><body><img src="img1.png" alt=""/></body></html>')
        z.writestr("one.xhtml", '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Un</title></head><body><h1>Un</h1><p>Il fait beau. La mer est calme.</p></body></html>')
    return out.getvalue()


BOOK = {"id": 1, "title": "L'Été", "status": "imported", "author": {"authorName": "A"}, "ebookFilePath": "/books/L'Été.epub", "imageUrl": ""}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if self.headers.get("X-Api-Key") != KEY:
            return self.answer(401, b"{}")
        if path == "/api/v1/book":
            return self.answer(200, json.dumps({"items": [BOOK], "total": 1, "limit": 50, "offset": 0}).encode())
        if path == "/api/v1/book/1":
            return self.answer(200, json.dumps(BOOK).encode())
        if path == "/api/v1/book/1/file":
            return self.answer(200, epub(), "application/epub+zip", "attachment; filename*=UTF-8''L%27%C3%89t%C3%A9.epub")
        self.answer(404, b"{}")

    def answer(self, status, body, kind="application/json", disposition=None):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        if disposition:
            self.send_header("Content-Disposition", disposition)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
