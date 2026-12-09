# Droid Express: Night Shift

A Guildmas community entry, built with Next.js, React, TypeScript, and Three.js. The departure board links directly to Midnight Dispatch (`/stops/d`), Radio Car (`/stops/r`), Gingerbread Junction (`/stops/o`), and Last Parcel (`/stops/i`).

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

For parallel development, give each instance its own port and build directory, for example `NEXT_DIST_DIR=.next-radio npm run dev -- --hostname 127.0.0.1 --port 3032`.

## Checks

```sh
npm run build
npm run typecheck
```

The site does not submit Guildmas completions. Keep official replay answers, private source material, and credentials out of the repository and any deployment.
