#!/bin/bash

set -euo pipefail

VERSION=${1-}
REQUIRED_TOOLS="npm git"

if test -z "$VERSION"; then
  echo "Missing version parameter. Usage: $0 VERSION"
  exit 1
fi

if case $VERSION in v*) false;; esac; then
  VERSION="v$VERSION"
fi

for tool in $REQUIRED_TOOLS; do
  if ! hash "$tool" 2>/dev/null; then
    echo "This script requires '$tool', but it is not installed."
    exit 1
  fi
done

if test -n "$(git status --porcelain)"; then
  echo "Cannot prepare release, the working tree is not clean"
  exit 1
fi

git fetch origin --tags

if git rev-parse -q --verify "refs/tags/$VERSION" >/dev/null \
  || test -n "$(git ls-remote --tags origin "refs/tags/$VERSION")"; then
  echo "Cannot prepare release, a release for $VERSION already exists"
  exit 1
fi

BRANCH="chore/release-$VERSION"
git switch -c "$BRANCH" origin/main

npm version "${VERSION#v}" --no-git-tag-version --no-workspaces-update \
  --include-workspace-root --workspace @weaviate/core --workspace @weaviate/node --workspace @weaviate/web
npm run generate:version
git add package.json packages/core/package.json packages/node/package.json packages/web/package.json \
  packages/core/src/version.ts
if ! git diff --quiet || test -n "$(git ls-files --others --exclude-standard)"; then
  echo "Unexpected changes after the version bump, review them before committing:"
  git status --short
  exit 1
fi
git commit -m "chore: prepare release $VERSION"
git push -u origin "$BRANCH"

if hash gh 2>/dev/null; then
  gh pr create --base main --head "$BRANCH" --title "chore: prepare release $VERSION" \
    --body "Bumps @weaviate/core, @weaviate/node and @weaviate/web to ${VERSION#v}."
else
  REPO=$(git remote get-url origin | sed -E 's#^(git@github\.com:|https://github\.com/)##; s#\.git$##')
  echo "Open a PR to main: https://github.com/$REPO/compare/main...$BRANCH?expand=1"
fi

echo "Next: merge the release PR, then run tools/tag_release.sh $VERSION"
