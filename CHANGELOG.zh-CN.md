---
changelogVersion: 1
plugin: byaiden_minimax
version: 2.4.0
locale: "zh-CN"
---

# Changelog

## [2.4.0]

### Added

- OpenAI 视频接口和 Responses 新增旧视频模型 `MiniMax-Hailuo-2.3`、`MiniMax-Hailuo-2.3-Fast`、`MiniMax-Hailuo-02`、`T2V-01`、`T2V-01-Director`、`I2V-01`、`I2V-01-Director` 和 `I2V-01-live`。加到渠道前请先按 README 设置价格。
- 这些模型可用 MiniMax 原生的 `POST /v1/video_generation`、`GET /v1/query/video_generation` 和 `GET /v1/files/retrieve`，返回网关的任务 ID 和下载地址。
