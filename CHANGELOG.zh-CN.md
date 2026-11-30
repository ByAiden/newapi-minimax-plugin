---
changelogVersion: 1
plugin: byaiden_minimax
version: 2.2.0
locale: "zh-CN"
---

# Changelog

## [2.2.0]

### Added

- 新增 MiniMax 国际站的三个 H3 视频模型：`MiniMax-H3-Max-Turbo`（480P 或 768P，5 到 15 秒，支持 `extra.prompt_expansion_mode`）、`MiniMax-H3-MG`（768P 或 2K，输入图片免费）和 `MiniMax-H3-NC`（480P 或 768P），可走 OpenAI 视频接口、Responses 和 `/v2/video_generation`，经第二层网关时同样可用。
- `MiniMax-H3` 支持 `480P`（由国际站提供）。
- `MiniMax-H3-Max-Turbo` 和 `MiniMax-H3-MG` 新增用量字段 `video_mode`（`standard` 或 `reference`），因为它们的参考生视频与文生、图生视频价格不同。README 提供新模型以及 `MiniMax-H3` 480P 的价格表达式，模型详情页可显示为价格表。

### Changed

- 插件不再拒绝 `MiniMax-H3` 的 `480P` 请求；国内站渠道会收到 MiniMax 自己的报错，不会扣费。
