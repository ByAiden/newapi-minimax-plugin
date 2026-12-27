---
locale: zh-CN
---

# MiniMax

[English](README.md) | **简体中文**

用一个 new-api 渠道、一把 MiniMax API Key 接入 MiniMax 的全部网关可用能力：

- 文本：OpenAI Chat Completions、OpenAI Responses 和 Anthropic Messages，原样透传，支持流式。
- 语音合成：OpenAI 语音接口（`/v1/audio/speech`），返回音频文件或 OpenAI 语音事件流。
- 语音识别：OpenAI 转写接口（`/v1/audio/transcriptions`）。
- 视频：`MiniMax-H3`、`MiniMax-H3-Highspeed`、`MiniMax-H3-Lite`、`MiniMax-H3-Max`，以及国际站的 `MiniMax-H3-Max-Turbo`、`MiniMax-H3-MG`、`MiniMax-H3-NC`，可走 OpenAI 视频接口、Responses 和 MiniMax 原生 `/v2` 接口；另有 H3-Context-IR（视频提示词增强）、视频重生成（768P 升 2K）以及任务取消和删除。
- 旧视频模型：MiniMax 归入「历史模型」的海螺 2.3、海螺 02、T2V-01 和 I2V-01 系列共 8 个模型，可走 OpenAI 视频接口、Responses 和 MiniMax 原生 `/v1` 视频接口。
- 图片：`MiniMax-H3-Image`、`MiniMax-H3-Image-Highspeed` 的生成和编辑，以及单独的 H3-Image-Context-IR（提示词增强）。
- 音乐：`music-3.0`、`music-2.6`、`music-cover`。

渠道也可以改为指向 OpenAI 兼容中转，承载文本、语音合成、语音识别和图片生成（见「上游类型」）。

需要 new-api v1.0.0-rc.50 或更新版本（支持带 provider 部分的插件）。插件 key 为 `byaiden_minimax`。不提供 `S2V-01`（主体参考），需要时请用 new-api 自带的 `hailuo` 插件。

## 渠道设置

1. 安装插件，只需新建一个「任务插件」类型的渠道并绑定 `byaiden_minimax`。选择插件后，渠道模型列表会自动填入下面的全部模型。
2. API 地址和密钥。地址要和 Key 所属的站点一致；把 Key 发到另一个站点会报鉴权错误。

| 站点 | API 地址 |
| --- | --- |
| 国内站（默认） | 留空，或填 `https://api.minimaxi.com` |
| 国际站 | `https://api.minimax.io` |

   末尾不要加 `/v1`。
3. 「获取模型列表」会列出 MiniMax 为该 Key 返回的文本模型，再加上本插件的全部语音合成、语音识别、视频、图片和音乐模型（MiniMax 的模型列表只有文本模型）。Key 用不了的模型会返回 MiniMax 自己的错误，从渠道里删掉即可。
4. 默认音色（渠道设置）：语音请求写的是 OpenAI 音色名（`alloy`、`nova` 等）或没写音色时使用的 MiniMax 音色 ID，默认 `English_Graceful_Lady`。其他音色见 MiniMax 系统音色列表。
5. 设置价格（见「计费」）。渠道测试按钮发送的是对话请求，测试模型请选文本模型。
6. 上游类型（渠道设置）：默认 `MiniMax 官方 API`，用于上面的全部功能；接中转时选 `OpenAI 兼容中转`（见下文）。

从 1.x 升级时，插件 key、视频和图片接口以及它们的计费字段都不变，已有渠道照常工作。要提供新模型，把它们加到渠道里（获取模型列表，或手动填写）。1.5.0 到 2.3.0 版没有旧视频模型，加到渠道前请先设好价格。

## 上游类型：OpenAI 兼容中转

渠道设置「上游类型」决定请求发往哪里：

- `MiniMax 官方 API`（默认）：发往上面 API 地址处的 MiniMax 官方接口。本文其余部分都按这种类型说明。
- `OpenAI 兼容中转`：API 地址填兼容 OpenAI 接口的中转根地址（末尾不加 `/v1`），密钥填中转的 Key，以 `Authorization: Bearer` 发送。API 地址留空或填 MiniMax 官方地址时无法保存渠道。

中转渠道上：

| 请求 | 发往中转的 | 计费依据 |
| --- | --- | --- |
| Chat Completions、Responses | `/v1/chat/completions`、`/v1/responses`，原样透传，支持流式 | 中转返回的用量 |
| Anthropic Messages | `/v1/messages`，原样透传（需中转支持该接口） | 中转返回的用量 |
| 语音合成 | `/v1/audio/speech`，客户端请求体原样发送（不套用 MiniMax 的 `metadata` 选项和默认音色）；`stream_format: "sse"` 时原样转发中转的事件 | 宿主音频用量 |
| 语音识别 | `/v1/audio/transcriptions`，客户端表单原样发送 | 中转返回的音频秒数（`usage.seconds`，或 `verbose_json` 的 `duration`）；没有时由 new-api 自行估算 |
| 图片生成（`MiniMax-H3-Image`、`MiniMax-H3-Image-Highspeed`） | `/v1/images/generations`，带上请求的字段 | 中转返回的 OpenAI 图片用量（输入文本和图片 token、输出 token），用量字段和下面的表达式不变；中转没报告的字段按成功生成的图片数乘以请求的单张估算值 |
| 获取模型列表 | `/v1/models` | 中转的列表原样返回 |

模型名按渠道映射发送，不做改写。视频（OpenAI 视频、Responses 视频、`/v2` 和 `/v1/video_generation`）、H3-Context-IR、重生成、取消和删除、图片编辑、H3-Image-Context-IR 和音乐没有能保持计费正确的 OpenAI 接口：在中转渠道上会直接报错（错误信息写明上游类型），不会预扣。这些请求请用上游类型为 MiniMax 官方 API 的渠道。Responses 视频请求得到的是网关通用的 400「Invalid task protocol request」，而不是上述提示（网关对该协议不转发插件的错误信息），同样不计费。New API 渠道（类型 60，见下文）不受此设置影响。

## 模型与接口

| 类别 | 模型 |
| --- | --- |
| 文本 | `MiniMax-M4`、`MiniMax-M3.1-Flash`、`MiniMax-M3`、`MiniMax-M2.7`、`MiniMax-M2.7-highspeed`、`MiniMax-M2.5`、`MiniMax-M2.5-highspeed`、`MiniMax-M2.1`、`MiniMax-M2.1-highspeed`、`MiniMax-M2`，以及按名称加到渠道里的其他文本模型 |
| 语音合成 | `speech-2.8-hd`、`speech-2.8-turbo`、`speech-2.6-hd`、`speech-2.6-turbo`、`speech-02-hd`、`speech-01-hd`、`speech-02-turbo`、`speech-01-turbo` |
| 语音识别 | `asr-1.0` |
| 视频 | `MiniMax-H3`、`MiniMax-H3-Highspeed`、`MiniMax-H3-Lite`、`MiniMax-H3-Max`；仅国际站：`MiniMax-H3-Max-Turbo`、`MiniMax-H3-MG`、`MiniMax-H3-NC` |
| 旧视频模型 | `MiniMax-Hailuo-2.3`、`MiniMax-Hailuo-2.3-Fast`、`MiniMax-Hailuo-02`、`T2V-01`、`T2V-01-Director`、`I2V-01`、`I2V-01-Director`、`I2V-01-live` |
| 视频提示词 | `MiniMax-H3-Context-IR`（在 MiniMax-H3 上运行） |
| 视频重生成 | `MiniMax-H3-Regeneration`（在 MiniMax-H3 上运行） |
| 图片 | `MiniMax-H3-Image`、`MiniMax-H3-Image-Highspeed` |
| 音乐 | `music-3.0`、`music-2.6`、`music-cover` |

| 接口 | 模型 |
| --- | --- |
| `POST /v1/chat/completions`、`POST /v1/responses`、`POST /v1/messages` | 文本 |
| `POST /v1/audio/speech` | 语音合成 |
| `POST /v1/t2a_v2` | 同步合成，返回 hex |
| `POST /v1/t2a_async_v2` | 异步长文本合成 |
| `GET /v1/query/t2a_async_query_v2?task_id={id}` | 按网关任务 ID 查询 |
| `POST /v1/audio/transcriptions` | 语音识别 |
| `POST /v1/videos`、`GET /v1/videos/{id}`、`GET /v1/videos/{id}/content` | 视频和旧视频模型 |
| `POST /v1/responses` | 视频和旧视频模型（作为视频任务，见下文） |
| `POST /v2/video_generation` | 视频，MiniMax 原生请求体 |
| `POST /v1/video_generation` | 旧视频模型，MiniMax 原生请求体 |
| `GET /v1/query/video_generation?task_id={id}` | 旧视频模型的任务 |
| `GET /v1/files/retrieve?file_id={id}` | 已完成任务的旧版视频或语音 ZIP 下载地址 |
| `GET /v2/query/video_generation/{id}` | 所有视频（旧视频模型除外）、Context-IR 和重生成任务 |
| `DELETE /v2/video_generation/{id}` | 取消或删除视频、Context-IR、重生成任务 |
| `POST /v2/h3_context_ir` | `MiniMax-H3-Context-IR`（或 `MiniMax-H3`） |
| `POST /v2/video_regeneration` | `MiniMax-H3-Regeneration`（或 `MiniMax-H3`） |
| `POST /v1/images/generations`、`POST /v1/images/edits` | 图片 |
| `POST /v1/h3_image_context_ir` | `MiniMax-H3-Image` |
| `POST /v1/music_generation` | 音乐 |

所有 MiniMax 路径也可以加 `/byaiden_minimax` 前缀调用（MiniMax 原生的图片请求体和返回只走带前缀的路径，因为不带前缀的图片路径是 OpenAI 格式）。原生路径只接受 `Authorization: Bearer` 形式的网关令牌。`{id}` 一律是网关的任务 ID。

### 文本

文本请求原样转发到渠道地址的 `/v1/chat/completions`、`/v1/responses` 和 `/anthropic/v1/messages`：`reasoning_effort`、`output_config`、工具调用等 MiniMax 参数照原样送达，new-api 按 MiniMax 返回的用量计费。`POST /v1/responses` 用视频模型时生成视频（与 1.x 相同），用其他模型时是文本请求。

### 语音合成和语音识别

原生接口使用 MiniMax 渠道。请求体和上游都使用官方模型名，例如 `{"model":"speech-2.8-hd","text":"你好 A","voice_setting":{"voice_id":"female-chengshu"}}`。同步请求少于 10,000 个 Unicode 码点，仅支持非流式 `hex`，从 `data.audio` 解码。异步请求必须有 `voice_setting`，最多 100,000 个计费字符，只接受 `text`。拒绝文件输入、回调和同步字幕链接。

异步提交返回网关 `task_id`。轮询至 `Success`，用返回的 `file_id`（同一网关任务 ID）调用文件接口。仅任务所有者可获取网关签名地址，请保密并及时下载。MiniMax 标明上游下载地址有效期为 9 小时，网关签名可能更早过期。也可带 Bearer 令牌请求 `GET /v1/tasks/{id}/artifacts/archive/content`。`Failed` 表示失败或过期。上游应将超出 JavaScript 安全整数范围的 ID 编码为十进制字符串，插件拒绝可能已舍入的数值。

语音合成：`input`（少于 10,000 字符）、`voice`（MiniMax 音色 ID；OpenAI 音色名使用默认音色）、`response_format`（默认 `mp3`，另有 `wav`、`pcm`、`flac`、`opus`）、`speed`（0.5 到 2.0），以及放在 `metadata` 里的 MiniMax 参数 `vol`、`pitch`、`emotion`、`text_normalization`、`latex_read`、`sample_rate`、`bitrate`、`channel`、`force_cbr`、`language_boost`、`pronunciation_dict`、`voice_modify`、`timbre_weights`、`text_normalization_mode`。插件向 MiniMax 请求流式音频，返回音频字节；设 `stream_format: "sse"` 时改为返回 OpenAI 的 `speech.audio.delta` 事件。`instructions` 会被拒绝（MiniMax 没有这个字段，请用 `metadata.emotion`）。

语音识别：multipart 的 `file`（wav、mp3、flac、m4a、aac、opus、ogg，最长 500 秒、50 MB），可选 `language`（作为语言提示发给 MiniMax），`response_format` 为 `json`（默认）或 `verbose_json`（含分段和说话人），`verbose_json` 加 `timestamp_granularities[]=word` 返回逐词时间戳。

### 视频

`/v1/videos` 的 OpenAI 字段：`prompt`、`seconds`、`size` 或 `resolution`（按模型支持 `480P`、`768P`、`1080P`、`2K`）、`ratio`、`input_reference`（URL、data URL 或 multipart 上传，作首帧），以及 `metadata` 里的 `first_frame_image`、`last_frame_image`、`reference_video`、`reference_audio`、`content`（MiniMax 完整的 content 数组）、`aigc_watermark`，`MiniMax-H3-Max` 和 `MiniMax-H3-Max-Turbo` 还可用 `extra.prompt_expansion_mode`（`disabled`、`balanced` 或 `quality`）。`/v2/video_generation` 使用 MiniMax 原生请求体。

H3-Context-IR（`POST /v2/h3_context_ir`）：MiniMax 原生请求体（`content`、`duration` 4 到 15、`ratio`）；`model` 填 `MiniMax-H3-Context-IR` 或 MiniMax 的 `MiniMax-H3`。返回任务 ID，查询结果的 `task.content.prompt` 是增强后的提示词。纯文字请求没写 `ratio` 时使用 `16:9`。

视频重生成（`POST /v2/video_regeneration`）：二选一，`source_task_id`（同一渠道上已完成的 768P `MiniMax-H3` 任务的网关 ID；这种写法需要 MiniMax 为账号开通），或者 `content` 里放恰好一个角色为 `base_video` 的 `video_url` 以及原始输入；`resolution` 为 `2K`；`generate_audio` 和 `aigc_watermark` 可选。查询和下载方式与普通视频任务相同。

取消或删除（`DELETE /v2/video_generation/{id}`，带 JSON 请求体，`{}` 即可）：排队中的任务会被 MiniMax 取消（任务随后失败并退款），已完成的任务会删除记录；生成中的任务不能取消。渠道没有提供 `MiniMax-H3` 时，请在请求体里写 `"model"` 为该任务的模型。返回 MiniMax 的 `{task_id, action, status}`，其中是网关的任务 ID。

客户端轮询 `GET /v1/videos/{id}` 或 `GET /v2/query/video_generation/{id}`，从 `GET /v1/videos/{id}/content` 下载；每次下载插件都会向 MiniMax 取新的链接。原生查询返回保持 MiniMax 的 `{task: {...}}` 结构（状态、用量、分辨率、Context-IR 任务的 `content.prompt`），`task.id` 是网关的任务 ID，视频完成后 `task.content.url` 是网关自己的产物地址（基于网关服务器地址的签名链接；网关未设置服务器地址时省略）。MiniMax 自己的任务 ID、文件 ID、trace ID 和 CDN 链接不会返回给客户端，经过第二层网关也一样。

### 旧视频模型

MiniMax 在价格表里把这些模型归入历史模型，当前主力是 H3 系列。它们走 MiniMax 的 `/v1` 视频接口，国内站和国际站都有：

| 模型 | 输入 | 分辨率和时长 |
| --- | --- | --- |
| `MiniMax-Hailuo-2.3` | 文字，或首帧图 | `768P` 6 或 10 秒，`1080P` 6 秒 |
| `MiniMax-Hailuo-2.3-Fast` | 首帧图（必填） | `768P` 6 或 10 秒，`1080P` 6 秒 |
| `MiniMax-Hailuo-02` | 文字、首帧图，或首尾帧 | `768P` 6 或 10 秒，`1080P` 6 秒；只传首帧图时另有 `512P` 6 或 10 秒 |
| `T2V-01`、`T2V-01-Director` | 仅文字 | `720P` 6 秒 |
| `I2V-01`、`I2V-01-Director`、`I2V-01-live` | 首帧图（必填） | `720P` 6 秒 |

没写时长或分辨率时，插件按 6 秒和该行的第一个分辨率发送。其他组合、给文生模型传图、缺少首帧图、`MiniMax-Hailuo-02` 以外的模型传尾帧、`prompt` 超过 2,000 字符，都会在预扣和发送之前被拒绝。

`/v1/videos` 支持：`prompt`、`seconds`、`size` 或 `resolution`（`768P` 或 `1366x768`，按短边算）、`input_reference`（URL、data URL 或 multipart 上传）或 `images`（依次为首帧、尾帧），以及写在顶层或 `metadata` 里的 MiniMax 字段 `first_frame_image`、`last_frame_image`、`prompt_optimizer`、`fast_pretreatment`（海螺模型，且不带尾帧）和 `aigc_watermark`（国内站）。`ratio`、`subject_reference`、参考素材和 `content` 会被拒绝，因为这些模型没有对应字段；画面比例由首帧图决定。`POST /v1/video_generation` 使用 MiniMax 原生请求体，校验规则相同。

`/v1` 视频接口的返回保持 MiniMax 的字段，`task_id` 和 `file_id` 都是网关的任务 ID：先用 `task_id` 查询，再用返回的 `file_id` 请求 `GET /v1/files/retrieve?file_id=`，得到网关自己的 `download_url`（网关未设置服务器地址时省略；`GET /v1/videos/{id}/content` 始终可用）。错误写在 `base_resp` 里，HTTP 状态码用网关的，而 MiniMax 自己一律返回 200。MiniMax 的下载链接只有 1 小时有效，所以每次下载插件都会重新向 MiniMax 取文件地址。这些任务在 MiniMax 没有取消接口。

new-api 自带的 `hailuo` 插件也声明了这些路径，两者可以共存：请求分到哪个渠道就由哪个渠道的插件执行，查询由任务所属的插件回答。`/byaiden_minimax/v1/...` 始终由本插件处理。被本插件拒绝的请求可能通过 `hailuo` 较宽松的校验；这时如果没有该插件的渠道，网关会提示没有可用渠道（或笼统的请求失败），而不是本插件的提示。两种情况都不会发送请求，也不会扣费。

### 图片

OpenAI 字段：`prompt`、`n`（1 到 10）、`size`（`WIDTHxHEIGHT` 或 `auto`）、`response_format`，另支持 MiniMax 的 `aspect_ratio`、`area`（`1K`、`2K`、`4K`）、`output_format`、`output_compression`，文生图还可用 `disable_prompt_enhanced`。图片编辑接受 1 到 16 张参考图，可以用 JSON（`image` 传 URL，或 `images[].image_url`），也可以用 OpenAI SDK 的 multipart 上传（`image` / `image[]`）。图片接口等全部图片生成完才返回；单张失败的图片不放进结果，只有一张都没生成出来才算失败。网关不保存这类同步返回，所以 `response_format` 为 `url` 时图片链接是 MiniMax 自己的短期链接；用 `b64_json` 时图片直接在返回里。原生返回不带 MiniMax 的 trace ID。

提示词增强（`POST /v1/h3_image_context_ir`，仅 `MiniMax-H3-Image`）：`prompt`，可选 `images`（1 到 16 张，按图片编辑增强）、`size`、`aspect_ratio`、`area`。立即返回 MiniMax 的 `revised_prompt` 和用量。

### 音乐

`POST /v1/music_generation` 使用 MiniMax 原生请求体：`model`、`prompt`、`lyrics`、`output_format`（默认 `hex`，或 `url`）、`audio_setting`、`lyrics_optimizer`、`is_instrumental`，`music-cover` 还需要 `audio_url`、`audio_base64` 或 `cover_feature_id` 之一。返回 MiniMax 的结果，去掉其 trace ID（hex 音频；`output_format` 为 `url` 时是 MiniMax 自己的链接，24 小时内有效）。MiniMax 自 2026-08-20 起不再向新账号开放音乐接口，只有此前用过的账号还能调用这些模型。

## 计费

下面的表达式直接用 MiniMax 国内站人民币标价的数字，适用于「1 元 = 1 美元额度」的站点。如果站点按真实美元结算，请把每个表达式再除以汇率（例如 `/ 7`）。需要加价时再乘以倍率。保存前请先核对 MiniMax 当前价格。

文本、OpenAI 语音合成和语音识别由 new-api 按普通请求计费，表达式表示每百万单位的价格：

| 模型 | 表达式 | 单位 |
| --- | --- | --- |
| `MiniMax-M4` | `tier("base", p * 5 + c * 20 + cr * 0.3)` | token |
| `MiniMax-M3.1-Flash` | `tier("base", p * 1 + c * 4 + cr * 0.1)` | token |
| `MiniMax-M3` | `tier("base", p * 2.1 + c * 8.4 + cr * 0.42)` | token（输入超过 512K token 时 MiniMax 价格翻倍） |
| `speech-2.8-hd`、`speech-2.6-hd`、`speech-02-hd`、`speech-01-hd` | `tier("base", p * 700)` | OpenAI 语音 `p` |
| `speech-2.8-turbo`、`speech-2.6-turbo`、`speech-02-turbo`、`speech-01-turbo` | `tier("base", p * 400)` | OpenAI 语音 `p` |
| `asr-1.0` | `tier("base", p * 694.44)` | 音频秒数，向上取整 |

OpenAI 普通音频由宿主按 `input` 码点数估算 `p`，不能按 MiniMax 实际字符结算。SSE 在末帧有有效用量时使用实际 `usage_characters`。保留旧价格 `p * 700` / `p * 400` 适合纯汉字普通音频，混合文本存在偏差，SSE 返回实际用量时会按国内标价的两倍计。若只用有实际用量的 SSE，国内可改为 `p * 350` / `p * 200`。语音识别按每小时 2.5 元，插件上报计费秒数。

原生同步和异步共用独立的 `-native` 任务价格。两层网关都要在渠道中加入这些名称并配置下表模型级表达式，无需配置模型映射。可通过 `/api/pricing` 同步，外层用类型 60 绑定插件，中间层用类型 61。原 OpenAI 价格无需覆盖。汉字计 2，其他码点（含空白、标点和换行）计 1。按文本预扣，优先按最终 `usage_characters` 结算，其次采用创建时的实际值，缺失时保留预扣。国内 HD / Turbo 每万字符 3.50 / 2 元，国际每百万字符 100 / 60 美元。不包含音色首次使用等额外费用。

视频、Context-IR、重生成、图片和音乐按任务计费，使用下列用量字段。提交时按请求预扣，最后按 MiniMax 报告的用量结算。计费模式选表达式：

| 模型 | 表达式（人民币标价数字） |
| --- | --- |
| `speech-2.8-hd-native`、`speech-2.6-hd-native`、`speech-02-hd-native`、`speech-01-hd-native` | `tier("base", u("characters") * 0.00035)` |
| `speech-2.8-turbo-native`、`speech-2.6-turbo-native`、`speech-02-turbo-native`、`speech-01-turbo-native` | `tier("base", u("characters") * 0.0002)` |
| `MiniMax-H3` | `u("resolution") == "2K" ? tier("2K", u("seconds") * 0.8 + u("input_video_seconds") * 0.8 + u("billable_input_images") * 0.2) : tier("768P", u("seconds") * 0.5 + u("input_video_seconds") * 0.5 + u("billable_input_images") * 0.2)` |
| `MiniMax-H3-Highspeed` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.4 + u("input_video_seconds") * 0.4 + u("billable_input_images") * 0.2) : tier("480P", u("seconds") * 0.26 + u("input_video_seconds") * 0.26 + u("billable_input_images") * 0.2)` |
| `MiniMax-H3-Lite` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.26 + u("input_video_seconds") * 0.26 + u("billable_input_images") * 0.13) : tier("480P", u("seconds") * 0.16 + u("input_video_seconds") * 0.16 + u("billable_input_images") * 0.13)` |
| `MiniMax-H3-Max` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.5 + u("input_video_seconds") * 0.97 + u("billable_input_images") * 0.5) : tier("480P", u("seconds") * 0.33 + u("input_video_seconds") * 0.37 + u("billable_input_images") * 0.5)` |
| `MiniMax-H3-Context-IR` | `tier("base", u("context_ir_input_tokens") * 5.8 / 1000000 + u("context_ir_output_tokens") * 23 / 1000000)` |
| `MiniMax-H3-Regeneration` | `tier("base", u("seconds") * 0.3 + u("input_video_seconds") * 0.3 + u("billable_input_images") * 0.15)` |
| `MiniMax-H3-Image` | `tier("base", u("image_input_text_tokens") * 15 / 1000000 + u("image_input_image_tokens") * 10 / 1000000 + u("image_output_tokens") * 25 / 1000000)` |
| `MiniMax-H3-Image-Highspeed` | `tier("base", u("image_input_text_tokens") * 15 / 1000000 + u("image_input_image_tokens") * 20 / 1000000 + u("image_output_tokens") * 50 / 1000000)` |
| `music-3.0`、`music-2.6`、`music-cover` | `tier("base", u("music_tracks") * 1)` |
| `MiniMax-Hailuo-2.3` | `u("resolution") == "1080P" ? tier("1080P 6s", 3.5) : u("seconds") == 10 ? tier("768P 10s", 4) : tier("768P 6s", 2)` |
| `MiniMax-Hailuo-2.3-Fast` | `u("resolution") == "1080P" ? tier("1080P", u("seconds") * 0.385) : tier("768P", u("seconds") * 0.225)` |
| `MiniMax-Hailuo-02` | `u("resolution") == "1080P" ? tier("1080P 6s", 3.5) : u("resolution") == "512P" ? tier("512P", u("seconds") * 0.1) : u("seconds") == 10 ? tier("768P 10s", 4) : tier("768P 6s", 2)` |
| `T2V-01`、`T2V-01-Director`、`I2V-01`、`I2V-01-Director`、`I2V-01-live` | `tier("720P", u("seconds") * 0.5)` |

国际站（`https://api.minimax.io`）美元标价见下表。启用 1080P 前请在两层网关升级插件并更新 Max 和 Max-Turbo 的表达式，否则旧表达式会套用 480P 价格。国内站 Max 继续使用上表的人民币价格。

| 模型 | 表达式（国际站美元标价） |
| --- | --- |
| `speech-2.8-hd-native`、`speech-2.6-hd-native`、`speech-02-hd-native`、`speech-01-hd-native` | `tier("base", u("characters") * 0.0001)` |
| `speech-2.8-turbo-native`、`speech-2.6-turbo-native`、`speech-02-turbo-native`、`speech-01-turbo-native` | `tier("base", u("characters") * 0.00006)` |
| `MiniMax-H3`（含 `480P`） | `u("resolution") == "2K" ? tier("2K", u("seconds") * 0.13 + u("input_video_seconds") * 0.13 + u("billable_input_images") * 0.04) : u("resolution") == "768P" ? tier("768P", u("seconds") * 0.08 + u("input_video_seconds") * 0.08 + u("billable_input_images") * 0.04) : tier("480P", u("seconds") * 0.038 + u("input_video_seconds") * 0.038 + u("billable_input_images") * 0.04)` |
| `MiniMax-H3-Max` | `u("resolution") == "1080P" ? tier("1080P", u("seconds") * 0.16 + u("input_video_seconds") * 0.143 + u("billable_input_images") * 0.074) : u("resolution") == "768P" ? tier("768P", u("seconds") * 0.08 + u("input_video_seconds") * 0.143 + u("billable_input_images") * 0.074) : tier("480P", u("seconds") * 0.05 + u("input_video_seconds") * 0.0553 + u("billable_input_images") * 0.074)` |
| `MiniMax-H3-Max-Turbo` | `u("video_mode") == "reference" && u("resolution") == "1080P" ? tier("1080P reference", u("seconds") * 0.08 + u("input_video_seconds") * 0.12 + u("billable_input_images") * 0.06) : u("video_mode") == "reference" && u("resolution") == "768P" ? tier("768P reference", u("seconds") * 0.08 + u("input_video_seconds") * 0.12 + u("billable_input_images") * 0.06) : u("video_mode") == "reference" && u("resolution") == "480P" ? tier("480P reference", u("seconds") * 0.05 + u("input_video_seconds") * 0.04 + u("billable_input_images") * 0.06) : u("video_mode") == "standard" && u("resolution") == "1080P" ? tier("1080P", u("seconds") * 0.08 + u("billable_input_images") * 0.06) : u("video_mode") == "standard" && u("resolution") == "768P" ? tier("768P", u("seconds") * 0.04 + u("billable_input_images") * 0.06) : tier("480P", u("seconds") * 0.025 + u("billable_input_images") * 0.06)` |
| `MiniMax-H3-MG` | `u("video_mode") == "reference" && u("resolution") == "2K" ? tier("2K reference", u("seconds") * 0.12 + u("input_video_seconds") * 0.12) : u("video_mode") == "reference" ? tier("768P reference", u("seconds") * 0.06 + u("input_video_seconds") * 0.06) : u("resolution") == "2K" ? tier("2K", u("seconds") * 0.1) : tier("768P", u("seconds") * 0.04)` |
| `MiniMax-H3-NC` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.03 + u("input_video_seconds") * 0.03 + u("billable_input_images") * 0.015) : tier("480P", u("seconds") * 0.022 + u("input_video_seconds") * 0.022 + u("billable_input_images") * 0.011)` |
| `MiniMax-Hailuo-2.3` | `u("resolution") == "1080P" ? tier("1080P 6s", 0.49) : u("seconds") == 10 ? tier("768P 10s", 0.56) : tier("768P 6s", 0.28)` |
| `MiniMax-Hailuo-2.3-Fast` | `u("resolution") == "1080P" ? tier("1080P 6s", 0.33) : u("seconds") == 10 ? tier("768P 10s", 0.32) : tier("768P 6s", 0.19)` |
| `MiniMax-Hailuo-02` | `u("resolution") == "1080P" ? tier("1080P 6s", 0.49) : u("resolution") == "512P" ? tier("512P", 0.025 + u("seconds") * 0.0125) : u("seconds") == 10 ? tier("768P 10s", 0.56) : tier("768P 6s", 0.28)` |
| `T2V-01`、`T2V-01-Director`、`I2V-01`、`I2V-01-Director`、`I2V-01-live` | `tier("720P 6s", 0.43 + u("seconds") * 0)` |

`MiniMax-H3-Max-Turbo` 和 `MiniMax-H3-MG` 的参考生视频比文生、图生视频贵，因此会上报 `video_mode`（`standard` 或 `reference`）。`MiniMax-H3` 这一行是国际站三档分辨率的价格；国内站渠道请继续用上面的人民币表达式，因为国内站不接受 `480P`。同一个渠道不要混用两张表：模型价格跟随渠道所指向的站点。

- 视频：成片的 `seconds` 和 `resolution`，`billable_input_images`（MiniMax 收费的输入图片数：前 5 张之外，`MiniMax-H3-Max` 和 `MiniMax-H3-Max-Turbo` 为前 2 张之外，`MiniMax-H3-MG` 不收图片费；插件按上游模型的免费额度计算，提交时算一次，结算时再按 MiniMax 报告的图片数算一次），`input_video_seconds`（MiniMax 报告实际时长前按 15 秒预扣）。请求没写时长按 5 秒计算（原生路径按 15 秒）；没写分辨率按 `768P`（原生路径按该模型最贵的一档）。
- 插件仍上报 `input_images`（全部输入图片数），所以 2.0 用 `max(u("input_images") - 5, 0)` 的表达式扣费不变；这种写法在模型页显示为原始表达式，上面 `billable_input_images` 的写法显示为价格表。保存新写法需要插件 2.1.0（其用量结构声明了该字段）。new-api 内置的 `hailuo` 插件也声明了 `MiniMax-H3`（1.5.0 版起还有 `MiniMax-H3-Max`），但没有这个字段，而模型级价格必须适用于该模型的所有插件：请把 `MiniMax-H3` 的表达式保存为本插件对该模型的单独价格（模型定价设置里按插件单独设置；对应选项 `billing_setting.plugin_billing_expr`，键为 `byaiden_minimax::MiniMax-H3`），或者模型级价格继续用 2.0 的写法。`MiniMax-H3-Max` 同样处理，键为 `byaiden_minimax::MiniMax-H3-Max`。其余 H3、图片和音乐模型只有本插件声明。
- 旧视频模型：MiniMax 按条收费，价格取决于分辨率和时长。海螺系列上报 `seconds`（6 或 10）和 `resolution`；T2V-01 和 I2V-01 系列只有 720P 6 秒，只上报 `seconds`。上面的表达式对每种组合都等于 MiniMax 标价。MiniMax 按请求的规格收费，所以预扣金额就是最终金额。
- 旧视频模型与 new-api 自带的 `hailuo` 插件：该插件也声明了这 8 个模型，而模型级价格必须同时适用于两个插件。上面的表达式只用了两个插件都声明的字段，可以直接保存为模型级价格，之后两个插件的渠道都按这个价格计费。想分开定价时，保存为本插件的单独价格，键为 `byaiden_minimax::MODEL`。
- `MiniMax-Hailuo-2.3`、`MiniMax-Hailuo-02`，以及国际站的 `MiniMax-Hailuo-2.3-Fast`，10 秒和 6 秒的价格不成比例，表达式里要比较 `seconds`。模型页能展开分辨率条件，但不能展开秒数条件，所以这几个模型显示的是表达式原文，而不是价格表；扣费金额是准确的。
- Context-IR：`context_ir_input_tokens` 和 `context_ir_output_tokens`，MiniMax 报告前按 16,384 加每个素材 16,384 的输入 token、16,384 的输出 token 预扣（一个简短的文字提示词实际约 5,700 和 3,400）。
- 重生成：2K 成片的 `seconds`，加上原任务的输入图片（`billable_input_images`，前 5 张之外）和输入视频（MiniMax 会再次计费）；按原任务的数据预扣，未知时按 15 秒。
- 图片：输入文本、参考图和输出 token，按成功生成的每张图计；按张定价时用 `image_count`。提交时先预扣估算值（每 1024 像素 1 个输出 token，每张至少 4096 个；`auto` 尺寸按 `area` 算，默认 4K）。提示词增强在 `MiniMax-H3-Image` 上只计输入文本 token，上面的表达式已经覆盖；按张定价时不收费。
- 音乐：`music_tracks` 为成功生成的歌曲数，每首 1。
- 取消和删除请求的用量都是 0，上面的表达式不收费；被取消的排队任务会退款。

## 示例

```bash
curl https://your-gateway.example/v1/chat/completions \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "MiniMax-M3.1-Flash", "messages": [{"role": "user", "content": "你好"}]}'
```

```bash
curl https://your-gateway.example/v1/audio/speech \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "speech-2.8-turbo", "input": "你好，欢迎使用 MiniMax。", "voice": "Chinese (Mandarin)_Lyrical_Voice"}' \
  -o speech.mp3
```

```bash
curl https://your-gateway.example/v1/videos \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "MiniMax-H3", "prompt": "平静池塘上漂着一只纸船", "seconds": 4, "size": "768P"}'
```

轮询 `GET /v1/videos/TASK_ID`，`status` 变成 `completed` 后下载 `GET /v1/videos/TASK_ID/content`。取消排队中的任务：

```bash
curl -X DELETE https://your-gateway.example/v2/video_generation/TASK_ID \
  -H "Authorization: Bearer YOUR_TOKEN" -H "Content-Type: application/json" -d '{}'
```

## 经由另一台 New API 网关

一台网关（外层）转发到另一台持有 MiniMax 渠道的网关（中间层）时，两台都安装本插件，外层建一个 **New API** 渠道（类型 60）：API 地址填中间层网关地址，密钥填它的令牌，并在「上游任务插件」里选本插件。外层插件会把原生语音、视频、旧视频模型、Context-IR、重生成、取消、图片和音乐请求发到中间层的 `/byaiden_minimax/...` 路径，并从它的 `/v1/tasks/{id}/artifacts/video/content` 下载视频。中间层的返回保留 MiniMax 的用量，两层按同样的用量结算：外层用上面的表达式按自己的倍率定价即可。文本经 New API 渠道原样透传。

new-api 的 New API 渠道类型不转发 OpenAI 音频请求（报 "endpoint not supported"）。这两类请在外层另建一个普通 OpenAI 渠道，填中间层地址和令牌，加入语音合成和语音识别模型。

## 限制

- `MiniMax-H3` 生成 4 到 15 秒，分辨率 `768P` 或 `2K`（国际站另有 `480P`）；`MiniMax-H3-Highspeed`、`MiniMax-H3-Lite` 和 `MiniMax-H3-NC` 4 到 15 秒、`MiniMax-H3-Max` 和 `MiniMax-H3-Max-Turbo` 5 到 15 秒，支持 `480P` 和 `768P`，两款 Max 在国际站还支持 `1080P`；`MiniMax-H3-MG` 4 到 15 秒，分辨率 `768P` 或 `2K`。`MiniMax-H3-Max-Turbo`、`MiniMax-H3-MG`、`MiniMax-H3-NC` 以及 `MiniMax-H3` 的 `480P` 需要指向国际站的渠道，国内站会返回它自己的报错。所有 H3 视频模型最多 9 张图片、3 段参考视频、3 段参考音频；一个请求只能用首尾帧或参考素材之一。`MiniMax-H3-Lite` 和 `MiniMax-H3-NC` 用参考素材时不支持自适应比例，默认 `16:9`，纯文字请求也一样。`prompt` 和 `ratio` 必须是字符串。
- 旧视频模型只支持上面表格里的组合，不支持参考素材。
- 图片请求每次生成 1 到 10 张。`WIDTHxHEIGHT` 尺寸要在 655,360 到 20,000,000 像素之间、宽高比 1:3 到 3:1，且不能和 `aspect_ratio`、`area` 同时使用。图片编辑总会做提示词增强，所以 `disable_prompt_enhanced` 只能用于文生图，并需指定固定尺寸或 `aspect_ratio`。不支持蒙版、透明背景、随机种子和流式返回图片。
- 不提供：WebSocket 语音合成（没有对应的 WebSocket 转发）、声音复刻、音色设计和音色管理（属于账号管理而非生成）、文件管理、歌词生成和翻唱预处理、视频 Agent 模板，以及 MiniMax 的任务列表（会显示整个 MiniMax 账号的任务）。这些请直接使用 MiniMax。
- 所有接口都拒绝 `callback_url`，请改为查询任务。
- 图片和音乐生成不是幂等的：客户端重试会重新生成、重新计费。4K 多张图或一首歌可能要好几分钟；图片请求网关最多等到协议超时（默认 600 秒）。
- MiniMax 只保留 7 天 H3 视频任务，链接会过期，请及时下载。
- 被 MiniMax 拒绝的请求和失败的任务不计费。
