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
cp web/js/*.js dist/web/
