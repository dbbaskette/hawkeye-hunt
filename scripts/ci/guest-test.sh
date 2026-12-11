#!/bin/bash
set -euo pipefail
export PATH="/opt/homebrew/opt/node@22/bin:/opt/homebrew/bin:$PATH"
source_root='/Volumes/My Shared Files/source'
results='/Volumes/My Shared Files/results'
work=$(mktemp -d)
exec > >(tee "$results/checks.log") 2>&1
trap 'echo "exit code $?"' EXIT
sw_vers
node --version
npm --version
cd "$work"
for item in package.json package-lock.json vite.config.js index.html standalone.js src public tests scripts; do
  cp -RX "$source_root/$item" .
done
find . -type f -print0 | xargs -0 shasum -a 256 | LC_ALL=C sort > "$results/source.sha256"
shasum -a 256 "$results/source.sha256"
# Use the project's locked local macOS dependencies in disposable guest storage.
cp -RX "$source_root/node_modules" .
npm test
npm run build
test -s dist/Hawkeye-Hunt.html
echo PASS > "$results/result.txt"
