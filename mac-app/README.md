# petStore for Mac

A home and a playground for your pet, on the desktop, behind all windows. Native Swift (AppKit) with a see-through web view that draws the 3D home. Works offline. macOS 13 or newer, Apple silicon and Intel.

**Build:** `./build.sh` makes `dist/petStore.app` and `dist/petStore.dmg`. It needs only Apple's Command Line Tools.

**Install:** open the DMG, drag petStore onto Applications, open it from there.

- `Sources/main.swift`: windows, saved position, opening at login
- `Web/welcome.html`: the three slides
- `Web/desktop.html`: the desktop itself, the base line, arranging and sizing
- `Web/world.js`: the row on the line, what is solid, and how the balls move
- `Web/things.js`: the 3D models: bowls, home, steps, balls, goal
- `Icon/`: the icon, and the script that cuts it from a portrait
