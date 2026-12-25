---
changelogVersion: 1
plugin: byaiden_minimax
version: 2.4.0
locale: "en"
translations:
  zh-CN: CHANGELOG.zh-CN.md
---

# Changelog

## [2.4.0]

### Added

- Added the legacy video models `MiniMax-Hailuo-2.3`, `MiniMax-Hailuo-2.3-Fast`, `MiniMax-Hailuo-02`, `T2V-01`, `T2V-01-Director`, `I2V-01`, `I2V-01-Director` and `I2V-01-live` on OpenAI videos and Responses. Set their prices from the README before adding them to a channel.
- Added MiniMax's own `POST /v1/video_generation`, `GET /v1/query/video_generation` and `GET /v1/files/retrieve` for these models, answered with the gateway's task id and download address.
