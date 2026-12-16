---
id: RPT-054
title: release.yml picks the wrong previous tag for prerelease and older-line releases and publishes empty notes
type: bug
severity: low
status: triaged
created: 2026-12-16
triaged: 2026-12-16
task-id: TSK-110
---

## Location

`.github/workflows/release.yml:51` (step "Parse tag"):

```bash
PREV_TAG=$(git tag --sort=-version:refname | grep "plugins/$PLUGIN/" | sed -n '2p')
```

## Problem

The step assumes the tag being released is the highest version of the plugin, so the
second line of the descending sort is the previous release. Two tag shapes that
`scripts/check-release-tag.mjs` accepts (its `TAG_PATTERN` allows `-prerelease` suffixes)
break that assumption:

1. **Final release after a prerelease.** Git's `version:refname` sort places
   `v2.0.0-rc.1` above `v2.0.0` (no `versionsort.suffix` is configured), so when
   `v2.0.0` is pushed, line 2 is `v2.0.0` itself. `RANGE` becomes `v2.0.0..v2.0.0`.
2. **Patch on an older line.** Pushing `v1.0.1` after `v2.0.0` exists picks `v2.0.0`,
   so `RANGE` becomes `v2.0.0..v1.0.1`.

In both cases `git log` returns nothing, the notes say "- No plugin changes", and the
"Full diff" compare link points at the wrong base. The GitHub Release is published with
wrong notes.

## Reproduction

```bash
cd "$(mktemp -d)" && git init -q
git commit -q --allow-empty -m a && git tag plugins/x/v1.0.0
git commit -q --allow-empty -m b && git tag plugins/x/v2.0.0-rc.1
git commit -q --allow-empty -m c && git tag plugins/x/v2.0.0
git tag --sort=-version:refname | grep "plugins/x/"
```

Observed:

```
plugins/x/v2.0.0-rc.1
plugins/x/v2.0.0
plugins/x/v1.0.0
```

`sed -n '2p'` yields `plugins/x/v2.0.0`, the tag being released. Adding
`git tag plugins/x/v1.0.1` and rerunning yields `plugins/x/v2.0.0` as the "previous" tag
for `v1.0.1`.

## Suggested fix

Derive the previous tag from ancestry instead of sort order, e.g.
`git describe --tags --abbrev=0 --match "plugins/$PLUGIN/v*" "$GITHUB_REF_NAME^"`
(falls back to no range when it fails), or skip the current tag explicitly and exclude
prerelease tags when the current tag is a final release.
