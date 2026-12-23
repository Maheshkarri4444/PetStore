# petStore for Mac

A home and a playground for your pet, on the desktop, behind all windows. Native Swift (AppKit) with a see-through web view that draws the 3D home. Works offline. macOS 13 or newer, Apple silicon and Intel.

**The pet:** click the home and it goes in to sleep, or comes out, stretches and says hi. Click the pet to pet it. Throw a ball and it plays. Left alone it finds things to do: play, stroll, drink, nap anywhere, or ask to be petted. After about an hour awake it asks for food: click the packet.

**Build:** `./build.sh` makes `dist/petStore.app` and `dist/petStore.dmg`. It needs only Apple's Command Line Tools.

**Install:** open the DMG, drag petStore onto Applications, open it from there.

- `Sources/main.swift`: windows, saved position, opening at login
- `Web/welcome.html`: choosing a pet, naming it, and the setup slides
- `Web/desktop.html`: the desktop itself, arranging, clicks, the speech bubble, and Settings (a Pet page and a Home page)
- `Web/puppy.js`: the Shih Tzu: its body, fur and everything it does
- `Web/world.js`: the row on the line, what is solid, and how the balls move
- `Web/things.js`: the 3D models: bowls, home, steps, balls, goal
- `Web/pets/`: the pictures of the pets to choose from
- `tools/portraits.html`: draws those pictures
- `Icon/`: the icon, and the script that cuts it from a portrait
