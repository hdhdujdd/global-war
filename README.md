# Global War
Art-of-War-2-style base-building RTS. Static scrolling painted map, sprites rendered in Blender, plain Canvas2D game (no 3D engine).

## Run
    npx wrangler dev          # or: python3 -m http.server -d public
    npx wrangler deploy

## Game
- Confederation (blue, you) vs Resistance (red, AI). Destroy every enemy building.
- Build tab: Generator, Infantry Centre, Light Factory (jeep, light tank), Heavy Factory (Zeus MBT), Artillery Works (artillery, rocket launcher), Tech Centre (4 research lines x 3 levels), Command Post (+income), MG / AT bunkers.
- Each factory has its own queue and rally point. Power shortage slows production. Unit cap 50.
- Armour classes vs weapon types (bullet / shell / rocket / artillery).
- HQ fires a ballistic missile on a timer at the densest enemy cluster — the enemy does the same to you (warning reticle + countdown).
- Enemy Colossus super-unit appears later (earlier on Hard).
- Controls: tap/click select, double-tap = all of that type on screen, tap ground = move, tap enemy = attack, A-Move button, Box button (touch drag-select), groups 1-3 (hold to assign), drag to scroll, pinch to zoom, minimap. Mouse: left-drag box, right-click orders, WASD/edge scroll, wheel zoom, Ctrl+1-3 assign.

## Rebuilding the art (needs Blender as a Python module)
    uv venv --python 3.11 bl && source bl/bin/activate && uv pip install bpy numpy pillow
    tools/run_batch.sh rifleman rocketeer jeep ltank mbt arty mlrs colossus mg_turret at_turret hq cpost barracks lfac hfac afac tech gen bunker pine pine2 oak oak2 bush rock1 rock2 rock3 rubble3 rubble2 wreck
    python tools/render_terrain.py grass,jungle,dirt,rock,sand
    python tools/build_map.py && python tools/pack_atlas.py
(paths assume the working folder layout `out/raw`, `out/terrain_*.png`, `pub/assets`.)

## Not included yet
Fog of war, sound, online co-op (the old 3D version's lobby), air units, repair/sell, saved games.
