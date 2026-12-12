# Droid Express: Night Shift

An unofficial Guildmas community entry built with Next.js, React, TypeScript and Three.js. Choose a brass letter on the railway line to visit a stop. The locomotive crest takes you Home.

On Home, **Board the train** starts at Midnight Dispatch. **Follow** rides ahead of the locomotive through two tunnels on a continuous loop. Drag to orbit, or focus the scene and use the arrow keys and `+`/`-`. Select a view to resume tracking. **Ornaments** opens the personal thank-you tags. Reduced motion keeps the train still and switches views immediately.

| Stop | Guildmas theme | Experience |
| --- | --- | --- |
| D | ’Twas the Night · Automation | [Midnight Dispatch](app/stops/d) · `/stops/d` · Verified run ledger |
| R | Livestream | [Radio Car](app/stops/r) · `/stops/r` · Decorative tuner and official replay link |
| O | Gingerbread Village | [Gingerbread Junction](app/stops/o) · `/stops/o` · Shake the globe and deliver three parcels |
| I | Backlog | [Last Parcel](app/stops/i) · `/stops/i` · Local patch preview, not an upstream merge |
| D | Crew reveal | [Gingerbread Hearth](app/stops/finale) · `/stops/finale` · A cottage of keepsakes |

The last D is the [Crew reveal](https://factory.com/guildmas/stops/d2), not the official December 12 event finale. Visiting this community site does not earn a stamp.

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

## Checks

```sh
npm run build
npm run typecheck
```

The site does not submit Guildmas completions. Keep official replay answers, private source material, and credentials out of the repository and any deployment.
