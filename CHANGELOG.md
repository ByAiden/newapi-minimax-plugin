---
changelogVersion: 1
plugin: byaiden_minimax
version: 2.2.0
locale: "en"
translations:
  zh-CN: CHANGELOG.zh-CN.md
---

# Changelog

## [2.2.0]

### Added

- Three H3 video models of MiniMax's international site: `MiniMax-H3-Max-Turbo` (480P or 768P, 5 to 15 seconds, takes `extra.prompt_expansion_mode`), `MiniMax-H3-MG` (768P or 2K, input images free) and `MiniMax-H3-NC` (480P or 768P), on OpenAI videos, Responses and `/v2/video_generation`, also through a second gateway.
- `MiniMax-H3` accepts `480P`, which the international site renders.
- Usage fact `video_mode` (`standard` or `reference`) on `MiniMax-H3-Max-Turbo` and `MiniMax-H3-MG`, whose reference to video price differs from text or image to video. The README has price expressions for the new models and for `MiniMax-H3` at `480P` that show as price tables.

### Changed

- A `480P` request for `MiniMax-H3` is no longer refused by the plugin; a channel on the China site now gets MiniMax's own error for it, and nothing is billed.
