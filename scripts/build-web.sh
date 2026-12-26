#!/bin/sh
# Builds the library page into dist/web. Needs a clang and an lld that know WebAssembly; on a Mac,
# Homebrew's llvm and lld.
set -eu
cd "$(dirname "$0")/.."
if [ -z "${BLOOD_CC:-}" ] && [ -x /opt/homebrew/opt/llvm/bin/clang ]; then
    export BLOOD_CC=/opt/homebrew/opt/llvm/bin/clang
fi
mkdir -p dist/web
blood build web --cdylib --target wasm32-unknown-unknown -o dist/web/surface.wasm
rm -f dist/web/*.js
cp web/js/*.js dist/web/
# The constants of web/look.blood, for the scripts and as colours for the page.
sed -nE 's/^const ([A-Z_]+): [uf]32 = ([0-9a-fA-Fx_.]+)$/export const \1 = \2/p' web/look.blood > dist/web/look.js
sed -nE 's/^const ([A-Z_]+): u32 = 0x([0-9a-f]{6})$/s:@\1@:#\2:g/p' web/look.blood > dist/colours.sed
sed -f dist/colours.sed web/page.html > dist/web/page.html
rm dist/colours.sed
for name in $(grep -ho '@[A-Z_]*@' dist/web/page.html || true) $(sed -n "s/^import {\(.*\)} from '.\/look.js'.*/\1/p" dist/web/*.js | tr ',' '\n' | awk '{print $1}' | sort -u); do
    grep -q "^export const $name = " dist/web/look.js || { echo "web/look.blood gives no $name" >&2; exit 1; }
done
