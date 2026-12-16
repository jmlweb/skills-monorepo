---
id: TSK-110
title: Fix: release.yml picks the wrong previous tag for prerelease and older-line releases and publishes empty notes
status: pending
priority: P4
tags: [ci, release]
created: 2026-12-16
source: report/RPT-054
depends-on: []
---

# Fix: release.yml picks the wrong previous tag for prerelease and older-line releases and publishes empty notes

## Description

See RPT-054. `.github/workflows/release.yml:51` takes the second line of a descending version sort as the previous tag, which is the current tag after a prerelease and a newer-line tag for an older-line patch, so `git log` over the range is empty.

## Acceptance Criteria

- [ ] The previous tag for release notes is derived from the released commit ancestry, never the tag being released
- [ ] Releasing v2.0.0 after v2.0.0-rc.1 lists the commits since the last release
- [ ] Releasing a patch on an older line (v1.0.1 after v2.0.0) uses the previous v1 tag as the range base

## Notes

## Learnings

## Progress Log

- [2026-12-16] Created