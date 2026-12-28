"""Fails unless a Kindle would show the cover of the MOBI file given, for smoke.sh."""
import struct, sys

COVER, THUMBNAIL = 201, 202
# With these, a Kindle asks Amazon's store for the cover instead.
STORE_ID, STORE_KIND = 113, 501

data = open(sys.argv[1], "rb").read()
count = struct.unpack(">H", data[76:78])[0]
starts = [struct.unpack(">I", data[78 + 8 * i:82 + 8 * i])[0] for i in range(count)] + [len(data)]
headers = 0
for a, b in zip(starts, starts[1:]):
    record = data[a:b]
    if record[16:20] != b"MOBI":
        continue
    headers += 1
    at = 16 + struct.unpack(">I", record[20:24])[0]
    assert record[at:at + 4] == b"EXTH", "no metadata"
    kinds, left = set(), struct.unpack(">I", record[at + 8:at + 12])[0]
    at += 12
    for _ in range(left):
        kind, size = struct.unpack(">II", record[at:at + 8])
        kinds.add(kind)
        at += size
    assert {COVER, THUMBNAIL} <= kinds, "no cover"
    assert not {STORE_ID, STORE_KIND} & kinds, "marked as a book from the store"
assert headers, "no book"
