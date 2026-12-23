# petStore for Mac

A home for your pet, on the desktop, behind all windows. Native Swift (AppKit) with a see-through web view that draws the 3D home. Works offline. macOS 13 or newer, Apple silicon and Intel.

**Build:** `./build.sh` makes `dist/petStore.app` and `dist/petStore.dmg`. It needs only Apple's Command Line Tools.

**Install:** open the DMG, drag petStore onto Applications, open it from there.

- `Sources/main.swift`: windows, saved position, opening at login
- `Web/welcome.html`: the three slides
- `Web/desktop.html`: the home, the base line, moving and resizing
- `Web/house.js`: the 3D home
- `Icon/`: the icon, and the script that cuts it from a portrait
