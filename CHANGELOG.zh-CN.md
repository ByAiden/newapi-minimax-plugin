---
changelogVersion: 1
plugin: byaiden_minimax
version: 2.5.0
locale: "zh-CN"
---

# Changelog

## [2.5.0]

### Added

- 新增原生同步 hex 语音、异步长文本合成和按网关任务授权的下载。请单独配置 `-native` 任务价格，原 OpenAI 语音价格继续有效。
- 补充 `speech-01-hd` 和 `speech-01-turbo`。原生任务按计费字符预扣，优先按上游实际用量结算。
