#!/bin/bash
# usage: run_batch.sh name1 name2 ... ; skips finished assets, stops before the 300s tool limit
cd /home/claude/aow; source ../bl/bin/activate; T0=$(date +%s)
for n in "$@"; do
  [ -f out/raw/$n.json ] && [ -z "$FORCE" ] && continue
  [ $(( $(date +%s)-T0 )) -gt 215 ] && { echo "STOP before $n"; exit 0; }
  python tools/render_sprites.py $n out/raw 20 2>&1 | grep -E "done|Traceback|Error:"
done
