#!/usr/bin/env bash
# Secret, dependency and workflow scanning, with self-tests proving each
# scanner still catches a synthetic finding.
#   scripts/ci/security-scan.sh secrets     gitleaks over the full git history
#   scripts/ci/security-scan.sh deps        osv-scanner over pnpm-lock.yaml
#   scripts/ci/security-scan.sh workflows   zizmor over .github/workflows
#   scripts/ci/security-scan.sh self-test   each scanner must flag a generated fixture
# Images are pinned by digest; bump the tag comment with the digest.
set -euo pipefail

GITLEAKS="zricethezav/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f" # v8.30.1
OSV_SCANNER="ghcr.io/google/osv-scanner@sha256:a70ffffc2bfd33482953e5d6b64c6fcdb30239717a07b0f0d3ab2859ce3e4cde" # v2.7.1
ZIZMOR="ghcr.io/zizmorcore/zizmor@sha256:3014cc8f68f663935f69b3c3e0e41f5ce102b268d97db13db0f62208747f860d" # v1.32.0

root="$(cd "$(dirname "$0")/../.." && pwd)"
# Docker on Git Bash for Windows needs Windows paths and no MSYS path rewriting.
host_path() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }
export MSYS_NO_PATHCONV=1

scan_secrets() { # $1: what to scan ("git" or "dir"), $2: host path
  docker run --rm --network none -v "$(host_path "$2"):/src:ro" -v "$(host_path "$root/.gitleaks.toml"):/gitleaks.toml:ro" \
    "$GITLEAKS" "$1" /src --config /gitleaks.toml --no-banner --redact --exit-code 1
}

scan_deps() { # $1: host directory holding pnpm-lock.yaml (osv.dev needs network)
  docker run --rm -v "$(host_path "$1"):/src:ro" "$OSV_SCANNER" scan source --lockfile /src/pnpm-lock.yaml
}

scan_workflows() { # $1: host repository root containing .github/workflows
  docker run --rm --network none -v "$(host_path "$1"):/src:ro" "$ZIZMOR" --offline --min-severity low /src
}

expect_finding() { # $1: label, $2: regex the finding must print, rest: scan command
  local label="$1" pattern="$2" output status=0
  shift 2
  output="$("$@" 2>&1)" || status=$?
  # A crash or network error also exits non-zero, so the finding itself must show.
  if [ "$status" -eq 0 ] || ! grep -Eq "$pattern" <<<"$output"; then
    echo "SELF-TEST FAILED: $label was not detected (exit $status)" >&2
    echo "$output" | tail -20 >&2
    return 1
  fi
  echo "self-test ok: $label detected"
}

self_test() {
  local fixtures
  fixtures="$(mktemp -d)"
  trap 'rm -rf "$fixtures"' RETURN
  mkdir -p "$fixtures/secrets" "$fixtures/deps" "$fixtures/workflows/.github/workflows"

  # Generated at run time so no secret-shaped string is ever committed.
  local token
  token="ghp_$(od -An -N18 -tx1 /dev/urandom | tr -d ' \n')"
  printf 'GITHUB_TOKEN=%s\n' "$token" >"$fixtures/secrets/config.env"
  expect_finding "a synthetic GitHub token" "RuleID:[[:space:]]+github-pat|leaks found: [1-9]" scan_secrets dir "$fixtures/secrets"

  # lodash 4.17.15 has published advisories (e.g. GHSA-p6mc-m468-83gw).
  cat >"$fixtures/deps/pnpm-lock.yaml" <<'LOCK'
lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      lodash:
        specifier: 4.17.15
        version: 4.17.15
packages:
  lodash@4.17.15:
    resolution: {integrity: sha512-8xOcRHvCjnocdS5cpwXQXVzmmh5e5+saE2QGoeQmbKmRS6J3VQppPOIt0MnmE+4xlZoumy0GPG0D0MVIQbNA1A==}
snapshots:
  lodash@4.17.15: {}
LOCK
  expect_finding "a dependency with a known advisory" "GHSA-[a-z0-9-]+" scan_deps "$fixtures/deps"

  # A workflow with default (write) permissions and an unpinned action.
  cat >"$fixtures/workflows/.github/workflows/unsafe.yml" <<'WORKFLOW'
on: pull_request_target
jobs:
  build:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
WORKFLOW
  expect_finding "an over-privileged, unpinned workflow" "excessive-permissions|unpinned-uses|dangerous-triggers" scan_workflows "$fixtures/workflows"
}

case "${1:-}" in
  secrets) scan_secrets git "$root" ;;
  deps) scan_deps "$root" ;;
  workflows) scan_workflows "$root" ;;
  self-test) self_test ;;
  *) echo "Usage: $0 secrets|deps|workflows|self-test" >&2; exit 2 ;;
esac
