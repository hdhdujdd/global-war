# Global War 3D — Three Kingdoms
Real-time 3D base-building RTS for Android/desktop browsers. Three.js renderer, models authored in Blender (exported GLB), plain-JS simulation.

## Run / deploy
    npx wrangler dev        # or: python3 -m http.server -d public
    npx wrangler deploy
Open on a phone in landscape; tap ⛶ for fullscreen (also lets you "Add to Home screen" — it is a fullscreen landscape web app).

## Game
- 3 factions on one map split by a Y-shaped river: **Confederation (you, blue)**, **Resistance (red)**, **Dominion (yellow)**. Free-for-all; AIs fight you and each other. Last base standing wins.
- Buildings: Generator (powers + **heals all your buildings**: 0.22%/s of max HP × n^0.85 gens, scaled by power), Command Post (income), Infantry Centre, Light / Heavy Factory, Artillery Works, Tech Centre (research), **Laboratory** (medics, repair trucks, advanced tanks, **boosters**), MG / AT Bunker, **Rocket Battery**.
- Units: Rifleman, Rocketeer, Field Medic, Recon Jeep, Light Tank, Zeus MBT, **Tempest Railgun**, **Titan Assault**, Artillery, Rocket Launcher, **Hornet ATGM**, **Ballistic Launcher** (range 24), Repair Truck, enemy-only **Colossus**.
- Boosters (Lab): Overdrive (+40% fire rate), Nano-Repair (heal 40% of everything), Adrenaline (+35% speed).
- Each HQ fires a ballistic missile on a timer at the densest enemy cluster (warning beacon + countdown).
- Destructive world: explosions leave craters, topple trees (opening new paths), buildings collapse, vehicles leave burning wrecks.
- Controls: tap select / double-tap = all of type / tap ground = move / tap enemy = attack / long-press = attack-move / drag = scroll / pinch = zoom / twist = rotate / ▭ Box for drag-select / groups 1-3 (hold to save). Mouse: left-drag box, right-click orders, WASD, Q/E rotate, wheel zoom.

## Rebuilding assets (Blender as Python module)
    uv venv --python 3.11 bl && source bl/bin/activate && uv pip install bpy numpy pillow
    python tools/models3d.py all out/glb          # all GLB models
    python tools/render_terrain.py grass,jungle,dirt,rock,sand
    python tools/build_map3d.py                    # heights, colour map, props, collision
    node tools/simtest3.js normal 900 god          # headless AI simulation test

## Not included yet
Fog of war, air units, online co-op, saved games.
