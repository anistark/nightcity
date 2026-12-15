# Serve the site at http://localhost:8765 and rebuild on every change.
serve:
    npx @11ty/eleventy --serve --port 8765

# The preview is a copy in .preview/, so this checkout is left as it is and `just serve` can run beside it.
# Serve a pull request (its number), commit, branch or tag at http://localhost:8766. `just preview exit` closes it.
preview target:
    #!/usr/bin/env bash
    set -euo pipefail
    dir=.preview port=8766 t="{{target}}"
    busy() { command -v lsof >/dev/null && lsof -iTCP:$port -sTCP:LISTEN -t >/dev/null 2>&1; }
    if [ "$t" = exit ]; then
      [ -e "$dir" ] || { echo "No preview is open."; exit 0; }
      if busy; then echo "The preview server is still running. Stop it with Ctrl-C first."; exit 1; fi
      git worktree remove --force "$dir" && git worktree prune
      echo "Preview closed."; exit 0
    fi
    if busy; then echo "A preview is already being served at http://localhost:$port. Stop it with Ctrl-C first."; exit 1; fi
    remote=origin; git remote | grep -qx upstream && remote=upstream
    sha="" what=""
    # A number is a pull request, unless there is none with that number.
    if [[ "$t" =~ ^#?[0-9]+$ ]] && git fetch -q "$remote" "pull/${t#\#}/head" 2>/dev/null; then
      sha=$(git rev-parse FETCH_HEAD); what="pull request ${t#\#}"
    elif sha=$(git rev-parse -q --verify "$t^{commit}"); then what="$t"
    elif git fetch -q "$remote" "$t" 2>/dev/null; then sha=$(git rev-parse FETCH_HEAD); what="$t from $remote"
    else echo "Nothing to preview: $t is not a pull request on $remote, nor a commit, branch or tag."; exit 1
    fi
    if [ -e "$dir" ]; then git -C "$dir" checkout -q --detach "$sha"; else git worktree add -q --detach "$dir" "$sha"; fi
    echo "Previewing $what: $(git log -1 --format='%h %s' "$sha")"
    # The copy uses this checkout's packages, and installs its own only when it asks for different ones.
    eleventy="$PWD/node_modules/@11ty/eleventy/cmd.cjs"
    if ! git diff --quiet HEAD "$sha" -- package-lock.json; then (cd "$dir" && npm ci); eleventy=node_modules/@11ty/eleventy/cmd.cjs; else rm -rf "$dir/node_modules"; fi
    # A build never deletes what an earlier one wrote, so the last preview's pages are cleared first.
    rm -rf "$dir/_site"
    cd "$dir" && exec node "$eleventy" --serve --port $port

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
