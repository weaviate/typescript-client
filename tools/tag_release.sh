#!/bin/bash

set -euo pipefail

VERSION=${1-}

if test -z "$VERSION"; then
  echo "Missing version parameter. Usage: $0 VERSION"
  exit 1
fi

if case $VERSION in v*) false;; esac; then
  VERSION="v$VERSION"
fi

git fetch origin --tags

MAIN_VERSION=$(git show origin/main:package.json | node -p "JSON.parse(require('fs').readFileSync(0, 'utf8')).version")
if test "$MAIN_VERSION" != "${VERSION#v}"; then
  echo "Cannot tag $VERSION, origin/main is at version '$MAIN_VERSION'. Merge the release PR first."
  exit 1
fi

if git rev-parse -q --verify "refs/tags/$VERSION" >/dev/null \
  || test -n "$(git ls-remote --tags origin "refs/tags/$VERSION")"; then
  echo "Cannot tag release, a release for $VERSION already exists"
  exit 1
fi

git tag -a "$VERSION" -m "$VERSION" origin/main

echo "Tagged $VERSION at $(git rev-parse --short origin/main). Push it to start the release:"
echo "  git push origin $VERSION"
