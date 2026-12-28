#!/bin/sh
# Tries an image for real: smoke.sh IMAGE [PLATFORM]. Needs docker, curl and python3.
set -eu
image=$1
platform=${2:-}
here=$(cd "$(dirname "$0")" && pwd)
name=blood-drop-smoke-$$
port=$((20000 + $$ % 20000))
key=smoke-key
work=$(mktemp -d)
python3 "$here/stub_bindery.py" $((port + 1)) $key &
stub=$!
docker volume create "$name" > /dev/null
clean() { docker rm -f "$name" > /dev/null 2>&1 || true; docker volume rm "$name" > /dev/null 2>&1 || true; kill $stub 2> /dev/null; wait $stub 2> /dev/null || true; rm -rf "$work"; }
trap clean EXIT
url=http://127.0.0.1:$port
fail() { echo "FAIL $1"; docker logs "$name" 2>&1 | tail -5; exit 1; }
up() { for _ in $(seq 50); do curl -fsS "$url/health" > /dev/null 2>&1 && return; sleep 0.2; done; fail "it doesn't start"; }
code() { curl -s -o "$work/out" -w '%{http_code}' "$@"; }

docker run -d --name "$name" ${platform:+--platform "$platform"} --add-host host.docker.internal:host-gateway -v "$name:/data" -p "127.0.0.1:$port:3002" \
    -e CLOUDFLARED=true -e BINDERY_URL="http://host.docker.internal:$((port + 1))" "$image" > /dev/null
up
[ "$(code "$url/new")" = 200 ] && [ "$(code "$url/new/assets/surface.wasm")" = 200 ] || fail "the library page is missing"
[ "$(code -d '{}' "$url/new/api/sessions")" = 403 ] || fail "a request without the header was let in"
[ "$(code -H 'X-Blood-Drop: 1' -d '{"key":"wrong"}' "$url/new/api/key")" = 400 ] || fail "a wrong key was saved"
[ "$(code -H 'X-Blood-Drop: 1' -d "{\"key\":\"$key\"}" "$url/new/api/key")" = 204 ] || fail "the key wasn't saved"
[ "$(code -H 'X-Blood-Drop: 1' -d '{"book_ids":[1],"upload_ids":[]}' "$url/new/api/sessions")" = 201 ] || fail "no session: $(cat "$work/out")"
id=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$work/out")

docker restart "$name" > /dev/null
up
code -A 'Kobo Touch' "$url/" > /dev/null
grep -q "/join/$id" "$work/out" || fail "the session didn't survive a restart"

link() { code -A "$1" "$url/join" > /dev/null; sed -n 's/.*href="\(\/join\/[^"]*\/0\/[^"]*\)".*/\1/p' "$work/out"; }
kobo=$(link 'Kobo Touch')
case $kobo in *.kepub.epub) ;; *) fail "Kobo's link is $kobo" ;; esac
[ "$(code -A 'Kobo Touch' "$url$kobo")" = 200 ] || fail "no kepub: $(cat "$work/out")"
python3 -c 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert any(b"koboSpan" in z.read(n) for n in z.namelist())' "$work/out" || fail "the kepub is broken"
python3 -c 'import sys,zipfile; assert b"cover-image" in zipfile.ZipFile(sys.argv[1]).read("book.opf")' "$work/out" || fail "the kepub has no cover"
kindle=$(link Kindle)
case $kindle in *.mobi) ;; *) fail "Kindle's link is $kindle" ;; esac
skipped=
if ! docker exec "$name" prlimit --as=402653184 true > /dev/null 2>&1; then
    # An emulator like Rosetta needs more than the converter's memory limit for itself.
    skipped="Kindle conversion NOT tried: this machine emulates $platform"
else
[ "$(code -A Kindle "$url$kindle")" = 200 ] || fail "no mobi: $(cat "$work/out")"
[ "$(dd if="$work/out" bs=1 skip=60 count=8 2> /dev/null)" = BOOKMOBI ] || fail "the mobi is broken"
python3 "$here/mobi_cover.py" "$work/out" || fail "a Kindle won't show the mobi's cover"
fi

# Sharing outside, without asking Cloudflare for a tunnel: the server behind it has the shared books only.
docker exec "$name" cloudflared --version > /dev/null || fail "cloudflared doesn't run"
away() { docker exec "$name" curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:3003$1" || true; }
[ "$(away /)" = 000 ] || fail "it serves outside while nothing is shared"
[ "$(code -H 'X-Blood-Drop: 1' -d '{"book_ids":[1],"outside":true}' "$url/new/api/sessions")" = 201 ] || fail "nothing is shared: $(cat "$work/out")"
read -r share word <<EOF
$(python3 -c 'import json,sys; x=json.load(open(sys.argv[1])); print(x["id"], x["code"])' "$work/out")
EOF
for _ in $(seq 50); do [ "$(away /)" = 200 ] && break; sleep 0.2; done
[ "$(away "/$word")" = 200 ] || fail "the shared books can't be reached"
for hidden in /new /new/api/books /join "/join/$id" /AAAAAA; do [ "$(away "$hidden")" = 404 ] || fail "$hidden can be reached from outside"; done
[ "$(code -X DELETE -H 'X-Blood-Drop: 1' "$url/new/api/sessions/$share")" = 204 ] || fail "sharing doesn't stop"
for _ in $(seq 50); do [ "$(away /)" = 000 ] && break; sleep 0.2; done
[ "$(away /)" = 000 ] || fail "it still serves outside"
[ "$(docker exec "$name" id -u)" = 1000 ] || fail "it runs as root"

# Stopping while something is shared.
[ "$(code -H 'X-Blood-Drop: 1' -d '{"book_ids":[1],"outside":true}' "$url/new/api/sessions")" = 201 ] || fail "nothing is shared again"
for _ in $(seq 50); do [ "$(away /)" = 200 ] && break; sleep 0.2; done
[ "$(away /)" = 200 ] || fail "it isn't shared again"
own=$(docker exec "$name" hostname -i | awk '{print $1}')
docker exec "$name" curl -fsS "http://$own:3002/health" > /dev/null || fail "$own isn't its address"
[ "$(docker exec "$name" curl -s -o /dev/null -w '%{http_code}' "http://$own:3003/" || true)" = 000 ] || fail "other machines reach the server for outside"
docker stop -t 5 "$name" > /dev/null
[ "$(docker inspect -f '{{.State.ExitCode}}' "$name")" = 0 ] || fail "it doesn't stop cleanly"
echo "ok $image ${platform:-}${skipped:+ ($skipped)}"
