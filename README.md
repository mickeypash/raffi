# Raffi's Construction Co.

A small birthday game for Raffi's 3rd birthday. Play it at **https://mickey.sh/raffi/**.

Raffi digs up three coloured blocks with an excavator, drives them across the countryside in a dump truck, and stacks them with a tower crane. The blocks become a birthday cake, and the game ends with a party.

No reading is needed. There are no timers, no lives and no way to fail. If Raffi stops for a few seconds, an animated hand shows the next move.

## Scenes

1. **Title**: the construction site and "Здравей, Рафи!". Tap the green play button.
2. **Excavation**: drag the bucket into the soil pile. It scoops automatically. Then drag it over the truck. It dumps automatically. Do this three times.
3. **Delivery**: hold the green arrow to drive. The yellow button is the horn. At the site, press the dump button to tip the cargo out.
4. **Crane**: drag the hook to a block. It attaches automatically. Bring the block to the dashed outline and it snaps into place. After three tiers, place the golden 3 on top.
5. **Finale**: tap the three candles to blow them out. Then come confetti, Happy Birthday and the message card. The circular arrow restarts the game.

Things to tap for fun: birds, the sun, flowers (butterflies), the excavator cab, the truck, the puddle, animals and balloons.

## Personalisation

Edit `src/config.ts` to change the name, the sender, the message or the voice recording.

To add a voice message, put an audio file in `public/` (for example `public/voice.m4a`). Then set `voiceMessageUrl: './voice.m4a'`. It plays when the birthday card opens.

## Development

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build to dist/
npm run preview    # serve the production build
```

Open a scene directly with `?scene=dig`, `?scene=drive`, `?scene=crane` or `?scene=finale`.

## Deployment

The game is a static site. There are no environment variables and no backend. All art is drawn in code and all sound is made with Web Audio, so the only assets are the bundled Nunito font files.

```sh
npm run deploy
```

This builds `dist/` and pushes it to the `gh-pages` branch. GitHub Pages serves that branch. The `mickey.sh` custom domain on the user site makes it show at `https://mickey.sh/raffi/`. There is no CI.

The build uses relative paths (`base: './'`), so `dist/` works from any static host or sub-path.

## Tech

- TypeScript and Vite. A small custom Canvas 2D engine with no runtime dependencies besides the font.
- The game draws in a fixed 1600×900 frame that scales to fit the screen. In portrait, the sky and ground extend to fill the screen.
- Pointer events handle touch, mouse and pen. Multi-touch works, so Raffi can drive and honk at the same time.
- Page scrolling, zoom and text selection are turned off.
- On iPad it can be added to the Home Screen and runs full screen.
