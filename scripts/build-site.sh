#!/usr/bin/env bash
# Build the GitHub Pages site into an output folder (default: _site).
# The site is static: this copies site/ and the worked examples the viewer loads,
# so the page always shows the briefs of this commit, and checks that every
# local file index.html references and every example viewer.js names exists.
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
repo_dir="$(cd -- "$script_dir/.." && pwd -P)"
out="${1:-$repo_dir/_site}"

case "$out" in
  ''|/|"$repo_dir"|"$repo_dir/") printf 'Refusing to build into %s\n' "$out" >&2; exit 2 ;;
esac

rm -rf -- "$out"
mkdir -p -- "$out"
cp -R "$repo_dir/site/." "$out/"
# GitHub Pages: serve files as they are, without Jekyll.
touch "$out/.nojekyll"

missing=0
while IFS= read -r ref; do
  case "$ref" in
    ''|http://*|https://*|mailto:*|data:*|//*|\#*) continue ;;
  esac
  ref="${ref%%#*}"
  if [[ ! -e "$out/$ref" ]]; then
    printf 'Missing site file %s referenced from index.html\n' "$ref" >&2
    missing=1
  fi
done < <(grep -oE '(href|src)="[^"]*"' "$out/index.html" | sed -E 's/^(href|src)="//; s/"$//')

# The examples the viewer names: const EXAMPLES = ['a', 'b'];
slugs="$(sed -n "s/^ *const EXAMPLES = \[\(.*\)\];.*/\1/p" "$out/viewer.js" | tr -d "' " | tr ',' '\n')"
if [[ -z "$slugs" ]]; then
  printf 'No EXAMPLES list found in viewer.js\n' >&2
  missing=1
fi
for slug in $slugs; do
  src="$repo_dir/examples/$slug"
  for file in input.md brief.md; do
    if [[ ! -f "$src/$file" ]]; then
      printf 'Missing example file examples/%s/%s named in viewer.js\n' "$slug" "$file" >&2
      missing=1
    fi
  done
  mkdir -p -- "$out/examples/$slug"
  for file in input.md brief.md handover.md; do
    [[ -f "$src/$file" ]] && cp "$src/$file" "$out/examples/$slug/"
  done
done
[[ "$missing" -eq 0 ]] || exit 1

printf 'Built site into %s\n' "$out"
