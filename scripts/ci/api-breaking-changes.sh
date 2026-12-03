#!/usr/bin/env bash
# Fails if REVISION removes or narrows anything clients of BASE rely on.
# Usage: scripts/ci/api-breaking-changes.sh BASE.json REVISION.json
# Runs oasdiff in Docker, pinned by digest; bump the tag comment with the digest.
set -euo pipefail

OASDIFF_IMAGE="tufin/oasdiff@sha256:004bef22058ace818b61f0eb2f05efb89fc6a3882f68bf4db0b6a86f40723fe0" # v1.39.0

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 BASE.json REVISION.json" >&2
  exit 2
fi

workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT
cp "$1" "$workdir/base.json"
cp "$2" "$workdir/revision.json"

# On Git Bash for Windows, hand Docker a Windows path and stop MSYS rewriting
# the container paths; elsewhere both are no-ops.
mount="$workdir"
if command -v cygpath >/dev/null 2>&1; then mount="$(cygpath -m "$workdir")"; fi
MSYS_NO_PATHCONV=1 docker run --rm --network none -v "$mount:/specs:ro" "$OASDIFF_IMAGE" \
  breaking /specs/base.json /specs/revision.json --fail-on ERR --format text
