# Droid Express: Night Shift

An unofficial Guildmas community entry built with Next.js, React, TypeScript and Three.js. Choose a brass letter on the railway line to visit a stop. The locomotive crest takes you Home.

On Home, **Board the train** starts at Midnight Dispatch. Tap the train to whistle and kick up snow. **Follow train** rides ahead of the locomotive through two tunnels on a continuous loop. Drag to orbit, or focus the scene and use the arrow keys and `+`/`-`. Select a view to resume tracking. Choose **Ornaments**, then tap a hanging ornament to read its personal thank-you tag. The train and ornaments also work with Tab and Enter. Reduced motion keeps the train still and switches views immediately.

| Stop | Guildmas theme | Experience |
| --- | --- | --- |
| D | ’Twas the Night · Automation | [Midnight Dispatch](app/stops/d) · `/stops/d` · Verified run ledger |
| R | Livestream | [Radio Car](app/stops/r) · `/stops/r` · Decorative tuner and official replay link |
| O | Gingerbread Village | [Gingerbread Junction](app/stops/o) · `/stops/o` · Shake the globe and deliver three parcels |
| I | Backlog | [Last Parcel](app/stops/i) · `/stops/i` · Local patch preview, not an upstream merge |
| D | Crew reveal | [Gingerbread Hearth](app/stops/finale) · `/stops/finale` · A cottage of keepsakes |

Tap the engine or lever at Midnight Dispatch, inspect the radio cabinet, enter the snow globe, dispatch the parcel and open the cottage door. The last D is the [Crew reveal](https://factory.com/guildmas/stops/d2), not the official December 12 event finale. Visiting this community site does not earn a stamp.

## Run locally

Use Node.js 22 or later and npm:

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3030
```

On the original development machine, which has Node but no system npm, the local bootstrap is at `.tooling/npm/bin/npm-cli.js`. Run it with `node` in place of `npm`. With dependencies installed, the preview can also run directly:

```sh
node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3030
```

Use one shared development server for parallel work. `NEXT_DIST_DIR` selects an alternate output directory, but Next.js still updates root type files. Use separate working copies and ports for independent servers.

## Scene previews

[ScenePreview](app/components/ScenePreview.tsx) uses a responsive `<picture>` so the browser requests **one preview WebP per scene load** from [public/previews](public/previews). The rail preloads only the destination you hover, focus or touch, using the same viewport rules. Titles and links stay live above the preview until the first complete frame. Reduced motion skips the fade.

Only local scene objects marked `data-scene-tap` can replay a tap received before hydration. Keep the marker off links, forms, audio and navigation controls. Home uses React’s built-in form replay for its local whistle and camera controls.

When changing an opening camera, refresh that scene’s previews. All scenes use portrait (390×844), phone (375×667), tablet (820×1180), wide (1440×900), HD (1536×864) and landscape (844×390). The square and compact views match each camera’s framing near its portrait breakpoint:

| Scene | Square | Compact |
| --- | --- | --- |
| Home | 945×1000 | 1180×1000 |
| Midnight Dispatch | 870×1000 | 920×1000 |
| Radio Car | 1080×1000 | 1082×1000 |
| Gingerbread Junction | 1160×1000 | 1170×1000 |
| Last Parcel | 1038×1000 | 1120×1000 |
| Gingerbread Hearth | Uses tablet | 1050×1000 |

Use these viewport sizes in CSS pixels. In local development, use `?capture=1` and reduced motion, wait for `data-scene-ready="true"` and hide live UI before capture. At other aspect ratios the image crops to cover the screen, so the live camera can shift slightly on handoff.

## Checks

```sh
npm run build
npm run typecheck
```

The site does not submit Guildmas completions. Keep official replay answers, private source material, and credentials out of the repository and any deployment.
