#!/bin/sh
# Rebuild only when updating the Pico controller or the local adapter.
set -eu
cd "$(dirname "$0")"
src=../../mcu-firmware/src
zig cc -target wasm32-wasi -mexec-model=reactor -O3 -ffp-contract=off -Wl,--strip-all \
  -Wl,--export=reset -Wl,--export=inputs -Wl,--export=axes -Wl,--export=motors \
  -Wl,--export=attitude -Wl,--export=target -Wl,--export=target_depth -Wl,--export=set_depth \
  -Wl,--export=parameters -Wl,--export=configure -Wl,--export=command -Wl,--export=sample \
  -I"$src" bridge.c "$src/control/controller.c" -o ../src/controller.wasm
chmod 644 ../src/controller.wasm
