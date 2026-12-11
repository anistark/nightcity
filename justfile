# Serve the site at http://localhost:8765 and rebuild on every change.
serve:
    npx @11ty/eleventy --serve --port 8765

# Record the clips the landing page shows on each card, for every scene or the ones named. Needs `just serve` running.
previews *scenes:
    node scripts/card-previews.js {{scenes}}

# Build the site into _site/.
build:
    npx @11ty/eleventy

# Build the site, then check that every internal link resolves.
check: build
    node scripts/check-links.js

# Bundle every scene for the screen savers into screensaver/build/web/.
saver:
    node scripts/saver-bundle.js
