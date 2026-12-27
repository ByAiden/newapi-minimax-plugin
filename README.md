---
locale: en
translations:
  zh-CN: README.zh-CN.md
---

# MiniMax

**English** | [简体中文](README.zh-CN.md)

Serves the MiniMax API from ONE new-api channel with one MiniMax API key:

- Text: OpenAI Chat Completions, OpenAI Responses and Anthropic Messages, passed through unchanged, streaming included.
- Speech: OpenAI speech (`/v1/audio/speech`), answered with the audio file or OpenAI speech events.
- Transcription: OpenAI transcriptions (`/v1/audio/transcriptions`).
- Video: `MiniMax-H3`, `MiniMax-H3-Highspeed`, `MiniMax-H3-Lite`, `MiniMax-H3-Max` and, on the international site, `MiniMax-H3-Max-Turbo`, `MiniMax-H3-MG` and `MiniMax-H3-NC` through OpenAI videos, Responses and MiniMax's own `/v2` endpoints, plus H3-Context-IR (an enhanced video prompt), video regeneration (768P to 2K) and task cancel or delete.
- Legacy video: the eight Hailuo 2.3, Hailuo 02, T2V-01 and I2V-01 models MiniMax lists under legacy models, through OpenAI videos, Responses and MiniMax's own `/v1` video endpoints.
- Images: `MiniMax-H3-Image` and `MiniMax-H3-Image-Highspeed` generation and editing, and H3-Image-Context-IR (prompt enhancement on its own).
- Music: `music-3.0`, `music-2.6` and `music-cover`.

A channel can instead point at an OpenAI-compatible relay for text, speech, transcription and image generation (see Upstream type).

Requires new-api v1.0.0-rc.50 or later (plugins with a provider part). The plugin key is `byaiden_minimax`. `S2V-01` (subject reference) is not served; new-api's own `hailuo` plugin has it.

## Channel setup

1. Install the plugin and add ONE channel of type Task Plugin bound to `byaiden_minimax`. Selecting the plugin fills the channel model list with every model below.
2. Base URL and key. Use the address of the site your key belongs to; a key sent to the other site fails with an authentication error.

| Site | Base URL |
| --- | --- |
| China (default) | leave empty, or `https://api.minimaxi.com` |
| International | `https://api.minimax.io` |

   Leave `/v1` off the end.
3. Fetch models lists the text models MiniMax returns for the key plus every speech, transcription, video, image and music model of this plugin (MiniMax's list has text models only). A model your key cannot use answers with MiniMax's own error; remove it from the channel.
4. Default voice (channel setting): the MiniMax voice ID used when a speech request names an OpenAI voice (`alloy`, `nova` and the others) or none. Default `English_Graceful_Lady`. MiniMax's system voice list has the others.
5. Set prices (see Billing). The channel test button sends a chat request; pick a text model as the test model.
6. Upstream type (channel setting): `MiniMax API`, the default, for everything above; `OpenAI-compatible relay` for a relay (see below).

Upgrading from 1.x keeps the key, the video and image endpoints and their billing facts; existing channels keep working. Add the new models to a channel (Fetch models, or type them) to offer them. Plugins 1.5.0 to 2.3.0 did not have the legacy video models; price them before adding them to a channel.

## Upstream type: OpenAI-compatible relay

The channel setting **Upstream type** picks where the channel's requests go:

- `MiniMax API` (default): MiniMax's own API at the Base URL above. Everything else in this README describes this type.
- `OpenAI-compatible relay`: the Base URL is the root of a relay that speaks OpenAI's API (leave `/v1` off), and the key is the relay's key, sent as `Authorization: Bearer`. Saving the channel fails while its Base URL is empty or one of MiniMax's.

On a relay channel:

| Request | Sent to the relay's | Billed from |
| --- | --- | --- |
| Chat Completions, Responses | `/v1/chat/completions`, `/v1/responses`, unchanged, streaming included | the usage the relay reports |
| Anthropic Messages | `/v1/messages`, unchanged (the relay must serve it) | the usage the relay reports |
| Speech | `/v1/audio/speech` with the client's body as sent (MiniMax's `metadata` options and the default voice are not applied); `stream_format: "sse"` passes the relay's events on | Host audio usage |
| Transcription | `/v1/audio/transcriptions` with the client's form as sent | the audio seconds the relay reports (`usage.seconds`, or `duration` in `verbose_json`); without them new-api's own estimate |
| Image generation (`MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed`) | `/v1/images/generations` with the request's fields | the relay's OpenAI image usage (input text and image tokens, output tokens) on the same facts and expressions as below; a fact the relay does not report counts each delivered image at the request's estimate |
| Fetch models | `/v1/models` | the relay's list as it is |

Model names go out as the channel maps them; nothing is rewritten. Video (OpenAI videos, Responses video, `/v2` and `/v1/video_generation`), H3-Context-IR, regeneration, cancel and delete, image editing, H3-Image-Context-IR and music have no OpenAI endpoint that keeps their billing: on a relay channel they fail with an error that names the upstream type, before anything is reserved. Serve them from a channel with upstream type MiniMax API. A Responses video request gets the gateway's generic 400 "Invalid task protocol request" instead of that message (the gateway does not pass hook messages on for that protocol); it is not billed either. A New API channel (type 60, see below) ignores this setting.

## Models and endpoints

| Kind | Models |
| --- | --- |
| Text | `MiniMax-M4`, `MiniMax-M3.1-Flash`, `MiniMax-M3`, `MiniMax-M2.7`, `MiniMax-M2.7-highspeed`, `MiniMax-M2.5`, `MiniMax-M2.5-highspeed`, `MiniMax-M2.1`, `MiniMax-M2.1-highspeed`, `MiniMax-M2`, and any other text model added to the channel by name |
| Speech | `speech-2.8-hd`, `speech-2.8-turbo`, `speech-2.6-hd`, `speech-2.6-turbo`, `speech-02-hd`, `speech-01-hd`, `speech-02-turbo`, `speech-01-turbo` |
| Transcription | `asr-1.0` |
| Video | `MiniMax-H3`, `MiniMax-H3-Highspeed`, `MiniMax-H3-Lite`, `MiniMax-H3-Max`; international site only: `MiniMax-H3-Max-Turbo`, `MiniMax-H3-MG`, `MiniMax-H3-NC` |
| Legacy video | `MiniMax-Hailuo-2.3`, `MiniMax-Hailuo-2.3-Fast`, `MiniMax-Hailuo-02`, `T2V-01`, `T2V-01-Director`, `I2V-01`, `I2V-01-Director`, `I2V-01-live` |
| Video prompt | `MiniMax-H3-Context-IR` (runs on MiniMax-H3) |
| Video regeneration | `MiniMax-H3-Regeneration` (runs on MiniMax-H3) |
| Images | `MiniMax-H3-Image`, `MiniMax-H3-Image-Highspeed` |
| Music | `music-3.0`, `music-2.6`, `music-cover` |

| Endpoint | Models |
| --- | --- |
| `POST /v1/chat/completions`, `POST /v1/responses`, `POST /v1/messages` | text |
| `POST /v1/audio/speech` | speech |
| `POST /v1/t2a_v2` | Synchronous hex audio |
| `POST /v1/t2a_async_v2` | Long text submission |
| `GET /v1/query/t2a_async_query_v2?task_id={id}` | Poll by gateway task ID |
| `POST /v1/audio/transcriptions` | transcription |
| `POST /v1/videos`, `GET /v1/videos/{id}`, `GET /v1/videos/{id}/content` | video and legacy video |
| `POST /v1/responses` | video and legacy video (as a video task, see below) |
| `POST /v2/video_generation` | video, MiniMax's own body |
| `POST /v1/video_generation` | legacy video, MiniMax's own body |
| `GET /v1/query/video_generation?task_id={id}` | legacy video tasks |
| `GET /v1/files/retrieve?file_id={id}` | Gateway download link for a completed legacy video or speech ZIP |
| `GET /v2/query/video_generation/{id}` | every video (not legacy), Context-IR and regeneration task |
| `DELETE /v2/video_generation/{id}` | cancel or delete a video, Context-IR or regeneration task |
| `POST /v2/h3_context_ir` | `MiniMax-H3-Context-IR` (or `MiniMax-H3`) |
| `POST /v2/video_regeneration` | `MiniMax-H3-Regeneration` (or `MiniMax-H3`) |
| `POST /v1/images/generations`, `POST /v1/images/edits` | images |
| `POST /v1/h3_image_context_ir` | `MiniMax-H3-Image` |
| `POST /v1/music_generation` | music |

Every MiniMax path is also served under `/byaiden_minimax/...` (MiniMax's own image bodies and replies only there, since the plain image paths are the OpenAI ones). Native paths accept the gateway token as `Authorization: Bearer` only. `{id}` is always the gateway's task id.

### Text

Text requests go to `/v1/chat/completions`, `/v1/responses` and `/anthropic/v1/messages` on the channel host, unchanged: MiniMax options such as `reasoning_effort`, `output_config` or tools reach MiniMax as sent, and new-api bills the usage MiniMax reports. `POST /v1/responses` with a video model makes a video (as in 1.x); any other model is a text request.

### Speech and transcription

Use a MiniMax channel for native speech. Client and upstream both use the official name, for example `{"model":"speech-2.8-hd","text":"Hello A","voice_setting":{"voice_id":"female-chengshu"}}`. Sync accepts fewer than 10,000 Unicode code points and returns non-streaming hex in `data.audio`. Async requires `voice_setting` and inline `text` up to 100,000 billable characters. File inputs, callbacks and synchronous subtitle links are rejected.

Poll with the gateway `task_id` until `Success`. Send the returned `file_id` (the same gateway task ID) to the file route. Only the task owner can obtain the signed gateway URL. Keep it private and download promptly. MiniMax specifies a nine-hour upstream URL lifetime. Gateway signatures can expire sooner. Alternatively use Bearer authentication on `GET /v1/tasks/{id}/artifacts/archive/content`. `Failed` includes expiry. Upstreams must encode identifiers beyond the JavaScript safe integer range as decimal strings. Potentially rounded numbers are rejected.

Speech: `input` (under 10,000 characters), `voice` (a MiniMax voice ID; OpenAI voice names use the default voice), `response_format` (`mp3` default, `wav`, `pcm`, `flac`, `opus`), `speed` (0.5 to 2.0), and in `metadata` the MiniMax options `vol`, `pitch`, `emotion`, `text_normalization`, `latex_read`, `sample_rate`, `bitrate`, `channel`, `force_cbr`, `language_boost`, `pronunciation_dict`, `voice_modify`, `timbre_weights`, `text_normalization_mode`. The plugin asks MiniMax for its audio stream and returns the audio bytes; `stream_format: "sse"` returns OpenAI `speech.audio.delta` events instead. `instructions` is refused (MiniMax has no such field; use `metadata.emotion`).

Transcription: multipart `file` (wav, mp3, flac, m4a, aac, opus, ogg; up to 500 seconds and 50 MB), optional `language` (sent to MiniMax as its language hint), `response_format` `json` (default) or `verbose_json` (segments and speakers), and `timestamp_granularities[]=word` with `verbose_json` for word timestamps.

### Video

OpenAI fields for `/v1/videos`: `prompt`, `seconds`, `size` or `resolution` (`480P`, `768P`, `1080P`, `2K` as the model renders), `ratio`, `input_reference` (URL, data URL or multipart upload, the first frame), and `metadata` with `first_frame_image`, `last_frame_image`, `reference_video`, `reference_audio`, `content` (MiniMax's whole content array), `aigc_watermark` and, on `MiniMax-H3-Max` and `MiniMax-H3-Max-Turbo`, `extra.prompt_expansion_mode` (`disabled`, `balanced` or `quality`). `/v2/video_generation` takes MiniMax's own body.

H3-Context-IR (`POST /v2/h3_context_ir`): MiniMax's body (`content`, `duration` 4 to 15, `ratio`); `model` is `MiniMax-H3-Context-IR` or MiniMax's `MiniMax-H3`. It returns a task id; the query reply holds the enhanced prompt in `task.content.prompt`. A text-only request without `ratio` gets `16:9`.

Regeneration (`POST /v2/video_regeneration`): either `source_task_id` (the gateway id of a finished 768P `MiniMax-H3` task on the same channel; MiniMax enables this form per account) or `content` with exactly one `video_url` of role `base_video` plus the original inputs; `resolution` is `2K`; `generate_audio` and `aigc_watermark` are optional. Poll and download like any video task.

Cancel or delete (`DELETE /v2/video_generation/{id}` with a JSON body, `{}` is enough): MiniMax cancels a queued task (the task then fails and is refunded) or deletes the record of a finished one; a running task cannot be cancelled. Set `"model"` in the body to the task's model when the channel does not offer `MiniMax-H3`. The reply is MiniMax's `{task_id, action, status}` with the gateway's task id.

Clients poll `GET /v1/videos/{id}` or `GET /v2/query/video_generation/{id}` and download from `GET /v1/videos/{id}/content`; the plugin asks MiniMax for a fresh link on each download. The native query reply keeps MiniMax's `{task: {...}}` shape (status, usage, resolution, `content.prompt` of Context-IR tasks) with the gateway's task id in `task.id` and, once the video is done, the gateway's own artifact address in `task.content.url` (a signed link on the gateway's server address; left out when the gateway has no server address set). MiniMax's own task, file and trace ids and its CDN links are not passed on, also not through a second gateway.

### Legacy video

MiniMax lists these models under legacy models in its price list; H3 is its current family. They run on MiniMax's `/v1` video API, on both sites:

| Model | Input | Resolution and duration |
| --- | --- | --- |
| `MiniMax-Hailuo-2.3` | text, or a first frame | `768P` 6 or 10 seconds, `1080P` 6 seconds |
| `MiniMax-Hailuo-2.3-Fast` | a first frame (required) | `768P` 6 or 10 seconds, `1080P` 6 seconds |
| `MiniMax-Hailuo-02` | text, a first frame, or first and last frame | `768P` 6 or 10 seconds, `1080P` 6 seconds; with a first frame alone also `512P` 6 or 10 seconds |
| `T2V-01`, `T2V-01-Director` | text only | `720P` 6 seconds |
| `I2V-01`, `I2V-01-Director`, `I2V-01-live` | a first frame (required) | `720P` 6 seconds |

Without a duration or resolution the plugin sends 6 seconds and the first resolution of the row. Any other combination, an image on a text model, a missing first frame, a last frame on any model but `MiniMax-Hailuo-02`, and a `prompt` over 2,000 characters are refused before anything is reserved or sent.

On `/v1/videos`: `prompt`, `seconds`, `size` or `resolution` (`768P` or `1366x768`; the shorter side counts), `input_reference` (URL, data URL or multipart upload) or `images` (first, then last frame), and at the top level or in `metadata` MiniMax's `first_frame_image`, `last_frame_image`, `prompt_optimizer`, `fast_pretreatment` (Hailuo models, without a last frame) and `aigc_watermark` (China site). `ratio`, `subject_reference`, reference media and `content` are refused, since these models have no such field; the first frame sets the shape of the video. `POST /v1/video_generation` takes MiniMax's own body with the same checks.

Replies of the `/v1` video endpoints keep MiniMax's fields with the gateway's task id as `task_id` and `file_id`: query with `task_id`, then read `GET /v1/files/retrieve?file_id=` with the reported `file_id` for a `download_url` on the gateway (left out when the gateway has no server address set; `GET /v1/videos/{id}/content` always works). Errors come in `base_resp` with the gateway's HTTP status, where MiniMax itself answers 200. The plugin retrieves the file from MiniMax again for every download, since its links last one hour. MiniMax has no cancel for these tasks.

The gateway also serves these paths when new-api's `hailuo` plugin declares them: the channel a request is sent to decides which plugin runs it, and a query goes to the plugin that owns the task. `/byaiden_minimax/v1/...` always reaches this plugin. A request this plugin refuses may pass the looser checks of `hailuo`; without a channel of that plugin the gateway then answers that no channel is available (or a general failure) instead of this plugin's message. Nothing is sent or charged either way.

### Images

OpenAI fields: `prompt`, `n` (1 to 10), `size` (`WIDTHxHEIGHT` or `auto`), `response_format`, plus MiniMax's `aspect_ratio`, `area` (`1K`, `2K`, `4K`), `output_format`, `output_compression` and, on text to image, `disable_prompt_enhanced`. Edits take 1 to 16 reference images as JSON (`image` URLs or `images[].image_url`) or OpenAI SDK multipart uploads (`image` / `image[]`). The image endpoints wait for every image; a failed image is left out, and the request fails only when no image is made. The gateway keeps no copy of these synchronous replies, so with `response_format` `url` the image links are MiniMax's own short-lived ones; `b64_json` keeps the images inside the reply. MiniMax's trace id is left out of the native reply.

Prompt enhancement (`POST /v1/h3_image_context_ir`, `MiniMax-H3-Image` only): `prompt`, optional `images` (1 to 16, enhanced as an edit), `size`, `aspect_ratio`, `area`. It answers at once with MiniMax's `revised_prompt` and usage.

### Music

`POST /v1/music_generation` takes MiniMax's body: `model`, `prompt`, `lyrics`, `output_format` (`hex` default, or `url`), `audio_setting`, `lyrics_optimizer`, `is_instrumental`, and for `music-cover` one of `audio_url`, `audio_base64` or `cover_feature_id`. It answers with MiniMax's reply without its trace id (hex audio, or with `output_format` `url` MiniMax's own link, valid for 24 hours). MiniMax stopped offering its music APIs to new accounts on 2026-08-20; only accounts that used them before can call these models.

## Billing

The expressions below use MiniMax's China site list prices as plain CNY numbers, for sites that sell 1 USD of quota for 1 CNY. If your site bills in real USD, divide each expression by your rate (for example `/ 7`). Multiply by your margin as needed. Check MiniMax's current prices first.

Text, OpenAI speech and transcription are billed by new-api as ordinary requests; their expressions give the price per million units:

| Model | Expression | Units |
| --- | --- | --- |
| `MiniMax-M4` | `tier("base", p * 5 + c * 20 + cr * 0.3)` | tokens |
| `MiniMax-M3.1-Flash` | `tier("base", p * 1 + c * 4 + cr * 0.1)` | tokens |
| `MiniMax-M3` | `tier("base", p * 2.1 + c * 8.4 + cr * 0.42)` | tokens (MiniMax doubles the price above 512K input tokens) |
| `speech-2.8-hd`, `speech-2.6-hd`, `speech-02-hd`, `speech-01-hd` | `tier("base", p * 700)` | OpenAI speech `p` |
| `speech-2.8-turbo`, `speech-2.6-turbo`, `speech-02-turbo`, `speech-01-turbo` | `tier("base", p * 400)` | OpenAI speech `p` |
| `asr-1.0` | `tier("base", p * 694.44)` | seconds of audio, rounded up |

For ordinary OpenAI audio the host estimates `p` from input code points and cannot settle MiniMax character usage. SSE uses reported `usage_characters` when present in the final event. The existing `p * 700` and `p * 400` approximate all-Han binary audio. Mixed text varies and SSE with actual usage costs twice the China list price at those rates. For SSE-only traffic with reported usage use `p * 350` and `p * 200` in China. Transcription costs CNY 2.5 per hour and reports seconds.

Sync and async native speech share separate `-native` task prices. Add these names and set model-level expressions on both gateways. No model mapping is needed. Prices can sync via `/api/pricing`. Bind the plugin to type 60 outside and type 61 in the middle. Keep existing OpenAI prices. Reserve two units per Han character and one per other code point including punctuation, spaces and line breaks. Final `usage_characters` takes precedence over creation usage, falling back to the reservation. China HD / Turbo costs CNY 3.50 / 2 per 10,000 characters. International HD / Turbo costs USD 100 / 60 per million. Additional charges such as first voice use are excluded.

Video, Context-IR, regeneration, images and music are billed as tasks from these usage facts. The submission reserves the requested amount and settles on the usage MiniMax reports. Use the expression billing mode:

| Model | Expression (CNY list price numbers) |
| --- | --- |
| `speech-2.8-hd-native`, `speech-2.6-hd-native`, `speech-02-hd-native`, `speech-01-hd-native` | `tier("base", u("characters") * 0.00035)` |
| `speech-2.8-turbo-native`, `speech-2.6-turbo-native`, `speech-02-turbo-native`, `speech-01-turbo-native` | `tier("base", u("characters") * 0.0002)` |
| `MiniMax-H3` | `u("resolution") == "2K" ? tier("2K", u("seconds") * 0.8 + u("input_video_seconds") * 0.8 + u("billable_input_images") * 0.2) : tier("768P", u("seconds") * 0.5 + u("input_video_seconds") * 0.5 + u("billable_input_images") * 0.2)` |
| `MiniMax-H3-Highspeed` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.4 + u("input_video_seconds") * 0.4 + u("billable_input_images") * 0.2) : tier("480P", u("seconds") * 0.26 + u("input_video_seconds") * 0.26 + u("billable_input_images") * 0.2)` |
| `MiniMax-H3-Lite` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.26 + u("input_video_seconds") * 0.26 + u("billable_input_images") * 0.13) : tier("480P", u("seconds") * 0.16 + u("input_video_seconds") * 0.16 + u("billable_input_images") * 0.13)` |
| `MiniMax-H3-Max` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.5 + u("input_video_seconds") * 0.97 + u("billable_input_images") * 0.5) : tier("480P", u("seconds") * 0.33 + u("input_video_seconds") * 0.37 + u("billable_input_images") * 0.5)` |
| `MiniMax-H3-Context-IR` | `tier("base", u("context_ir_input_tokens") * 5.8 / 1000000 + u("context_ir_output_tokens") * 23 / 1000000)` |
| `MiniMax-H3-Regeneration` | `tier("base", u("seconds") * 0.3 + u("input_video_seconds") * 0.3 + u("billable_input_images") * 0.15)` |
| `MiniMax-H3-Image` | `tier("base", u("image_input_text_tokens") * 15 / 1000000 + u("image_input_image_tokens") * 10 / 1000000 + u("image_output_tokens") * 25 / 1000000)` |
| `MiniMax-H3-Image-Highspeed` | `tier("base", u("image_input_text_tokens") * 15 / 1000000 + u("image_input_image_tokens") * 20 / 1000000 + u("image_output_tokens") * 50 / 1000000)` |
| `music-3.0`, `music-2.6`, `music-cover` | `tier("base", u("music_tracks") * 1)` |
| `MiniMax-Hailuo-2.3` | `u("resolution") == "1080P" ? tier("1080P 6s", 3.5) : u("seconds") == 10 ? tier("768P 10s", 4) : tier("768P 6s", 2)` |
| `MiniMax-Hailuo-2.3-Fast` | `u("resolution") == "1080P" ? tier("1080P", u("seconds") * 0.385) : tier("768P", u("seconds") * 0.225)` |
| `MiniMax-Hailuo-02` | `u("resolution") == "1080P" ? tier("1080P 6s", 3.5) : u("resolution") == "512P" ? tier("512P", u("seconds") * 0.1) : u("seconds") == 10 ? tier("768P 10s", 4) : tier("768P 6s", 2)` |
| `T2V-01`, `T2V-01-Director`, `I2V-01`, `I2V-01-Director`, `I2V-01-live` | `tier("720P", u("seconds") * 0.5)` |

The following USD prices apply to `https://api.minimax.io`. Upgrade both gateways and replace both Max expressions before enabling 1080P. Older expressions fall back to 480P prices. Keep the CNY expression above for Max on the China site.

| Model | Expression (USD list prices, international site) |
| --- | --- |
| `speech-2.8-hd-native`, `speech-2.6-hd-native`, `speech-02-hd-native`, `speech-01-hd-native` | `tier("base", u("characters") * 0.0001)` |
| `speech-2.8-turbo-native`, `speech-2.6-turbo-native`, `speech-02-turbo-native`, `speech-01-turbo-native` | `tier("base", u("characters") * 0.00006)` |
| `MiniMax-H3` with `480P` | `u("resolution") == "2K" ? tier("2K", u("seconds") * 0.13 + u("input_video_seconds") * 0.13 + u("billable_input_images") * 0.04) : u("resolution") == "768P" ? tier("768P", u("seconds") * 0.08 + u("input_video_seconds") * 0.08 + u("billable_input_images") * 0.04) : tier("480P", u("seconds") * 0.038 + u("input_video_seconds") * 0.038 + u("billable_input_images") * 0.04)` |
| `MiniMax-H3-Max` | `u("resolution") == "1080P" ? tier("1080P", u("seconds") * 0.16 + u("input_video_seconds") * 0.143 + u("billable_input_images") * 0.074) : u("resolution") == "768P" ? tier("768P", u("seconds") * 0.08 + u("input_video_seconds") * 0.143 + u("billable_input_images") * 0.074) : tier("480P", u("seconds") * 0.05 + u("input_video_seconds") * 0.0553 + u("billable_input_images") * 0.074)` |
| `MiniMax-H3-Max-Turbo` | `u("video_mode") == "reference" && u("resolution") == "1080P" ? tier("1080P reference", u("seconds") * 0.08 + u("input_video_seconds") * 0.12 + u("billable_input_images") * 0.06) : u("video_mode") == "reference" && u("resolution") == "768P" ? tier("768P reference", u("seconds") * 0.08 + u("input_video_seconds") * 0.12 + u("billable_input_images") * 0.06) : u("video_mode") == "reference" && u("resolution") == "480P" ? tier("480P reference", u("seconds") * 0.05 + u("input_video_seconds") * 0.04 + u("billable_input_images") * 0.06) : u("video_mode") == "standard" && u("resolution") == "1080P" ? tier("1080P", u("seconds") * 0.08 + u("billable_input_images") * 0.06) : u("video_mode") == "standard" && u("resolution") == "768P" ? tier("768P", u("seconds") * 0.04 + u("billable_input_images") * 0.06) : tier("480P", u("seconds") * 0.025 + u("billable_input_images") * 0.06)` |
| `MiniMax-H3-MG` | `u("video_mode") == "reference" && u("resolution") == "2K" ? tier("2K reference", u("seconds") * 0.12 + u("input_video_seconds") * 0.12) : u("video_mode") == "reference" ? tier("768P reference", u("seconds") * 0.06 + u("input_video_seconds") * 0.06) : u("resolution") == "2K" ? tier("2K", u("seconds") * 0.1) : tier("768P", u("seconds") * 0.04)` |
| `MiniMax-H3-NC` | `u("resolution") == "768P" ? tier("768P", u("seconds") * 0.03 + u("input_video_seconds") * 0.03 + u("billable_input_images") * 0.015) : tier("480P", u("seconds") * 0.022 + u("input_video_seconds") * 0.022 + u("billable_input_images") * 0.011)` |
| `MiniMax-Hailuo-2.3` | `u("resolution") == "1080P" ? tier("1080P 6s", 0.49) : u("seconds") == 10 ? tier("768P 10s", 0.56) : tier("768P 6s", 0.28)` |
| `MiniMax-Hailuo-2.3-Fast` | `u("resolution") == "1080P" ? tier("1080P 6s", 0.33) : u("seconds") == 10 ? tier("768P 10s", 0.32) : tier("768P 6s", 0.19)` |
| `MiniMax-Hailuo-02` | `u("resolution") == "1080P" ? tier("1080P 6s", 0.49) : u("resolution") == "512P" ? tier("512P", 0.025 + u("seconds") * 0.0125) : u("seconds") == 10 ? tier("768P 10s", 0.56) : tier("768P 6s", 0.28)` |
| `T2V-01`, `T2V-01-Director`, `I2V-01`, `I2V-01-Director`, `I2V-01-live` | `tier("720P 6s", 0.43 + u("seconds") * 0)` |

`MiniMax-H3-Max-Turbo` and `MiniMax-H3-MG` cost more for reference to video than for text or image to video, so they report `video_mode` (`standard` or `reference`). The `MiniMax-H3` row is the international price list for all three resolutions; on a China site channel keep the CNY expression above, since `480P` is refused there. Do not mix the two tables on one channel: a model's price follows the site its channel points to.

- Video: `seconds` and `resolution` of the output, `billable_input_images` (the input images MiniMax charges: those beyond the first 5, beyond the first 2 on `MiniMax-H3-Max` and `MiniMax-H3-Max-Turbo`, none on `MiniMax-H3-MG`; the plugin works it out from the upstream model's allowance at submit and again from the image count MiniMax reports), `input_video_seconds` (held at 15 seconds until MiniMax reports the length). A request without a duration counts 5 seconds, or 15 on MiniMax's own path; without a resolution, `768P`, or the model's dearest on MiniMax's own path.
- `input_images` (every input image) is still reported, so 2.0 expressions with `max(u("input_images") - 5, 0)` keep billing the same amounts; model pages show those as raw expressions, the `billable_input_images` form above as a price table. Saving the new form needs plugin 2.1.0, whose usage schema declares the field. new-api's built-in `hailuo` plugin also declares `MiniMax-H3` (and from its version 1.5.0 `MiniMax-H3-Max`) without that field, and a model-level price must suit every plugin of the model: save the `MiniMax-H3` expression as this plugin's own price for the model (the per-plugin price in the model's pricing settings; option `billing_setting.plugin_billing_expr`, key `byaiden_minimax::MiniMax-H3`), or keep the 2.0 form as its model-level price. For `MiniMax-H3-Max` do the same with the key `byaiden_minimax::MiniMax-H3-Max`. The remaining H3, image and music models are declared by this plugin only.
- Legacy video: MiniMax charges per video by resolution and duration. The Hailuo models report `seconds` (6 or 10) and `resolution`; the T2V-01 and I2V-01 models, which render 720P for 6 seconds only, report `seconds`. The expressions give MiniMax's list price for every combination. MiniMax charges what was requested, so the reservation is also the final amount.
- Legacy video and new-api's `hailuo` plugin: that plugin declares the same eight models, and a model-level price must suit both plugins. The expressions above use only fields both declare, so they can be saved as model-level prices, and the same price then applies to channels of either plugin. For different prices save this plugin's own, key `byaiden_minimax::MODEL`.
- `MiniMax-Hailuo-2.3` and `MiniMax-Hailuo-02`, and on the international site also `MiniMax-Hailuo-2.3-Fast`, do not cost proportionally more for 10 seconds than for 6, so their expressions compare `seconds`. Model pages expand conditions on resolutions but not on seconds: these models show the expression itself instead of a price table. The amounts charged are exact.
- Context-IR: `context_ir_input_tokens` and `context_ir_output_tokens`, held at 16,384 plus 16,384 per media item and 16,384 output tokens until MiniMax reports them (a short text prompt used about 5,700 and 3,400).
- Regeneration: the 2K output `seconds` plus the source task's input images (`billable_input_images`, beyond the first 5) and input video, which MiniMax bills again; held at the source task's figures, or 15 seconds when they are unknown.
- Images: input text, reference image and output tokens, counted per delivered image, or `image_count` for a per-image price. The request holds an estimate (one output token per 1024 pixels and at least 4096 an image; `auto` sizes count their `area`, 4K by default). Prompt enhancement is billed on `MiniMax-H3-Image` as input text tokens only, which the expression above prices; with a per-image price it costs nothing.
- Music: `music_tracks` is 1 per delivered song.
- Cancel and delete requests carry zero facts, so these expressions charge nothing for them; a cancelled queued task is refunded.

## Example

```bash
curl https://your-gateway.example/v1/chat/completions \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "MiniMax-M3.1-Flash", "messages": [{"role": "user", "content": "Hello"}]}'
```

```bash
curl https://your-gateway.example/v1/audio/speech \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "speech-2.8-turbo", "input": "Hello from MiniMax.", "voice": "English_Graceful_Lady"}' \
  -o speech.mp3
```

```bash
curl https://your-gateway.example/v1/videos \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "MiniMax-H3", "prompt": "A paper boat on a calm pond", "seconds": 4, "size": "768P"}'
```

Poll `GET /v1/videos/TASK_ID` until `status` is `completed`, then download `GET /v1/videos/TASK_ID/content`. To cancel a queued task:

```bash
curl -X DELETE https://your-gateway.example/v2/video_generation/TASK_ID \
  -H "Authorization: Bearer YOUR_TOKEN" -H "Content-Type: application/json" -d '{}'
```

## Through another New API gateway

When one gateway (outer) forwards to another (middle) that holds the MiniMax channel, install this plugin on both and give the outer gateway a **New API** channel (type 60) with the middle gateway's address as Base URL, one of its tokens as key, and this plugin picked under upstream task plugins. The outer plugin then sends native speech, video, legacy video, Context-IR, regeneration, cancel, image and music requests to the middle gateway's `/byaiden_minimax/...` routes and downloads videos from its `/v1/tasks/{id}/artifacts/video/content`. The middle gateway's replies keep MiniMax's usage, so both gateways settle on the same facts: price the outer gateway with the expressions above at your own margin. Text passes through the New API channel unchanged.

The type 60 channel does not carry OpenAI audio requests ("endpoint not supported"). For those, add an ordinary OpenAI channel on the outer gateway with the middle gateway's address and token and the speech and transcription models.

## Limits

- `MiniMax-H3` makes 4 to 15 seconds at `768P` or `2K` (and `480P` on the international site); `MiniMax-H3-Highspeed`, `MiniMax-H3-Lite` and `MiniMax-H3-NC` 4 to 15 seconds and `MiniMax-H3-Max` and `MiniMax-H3-Max-Turbo` 5 to 15 seconds at `480P` or `768P`, with `1080P` also available for both Max models on the international site. `MiniMax-H3-MG` 4 to 15 seconds at `768P` or `2K`. `MiniMax-H3-Max-Turbo`, `MiniMax-H3-MG`, `MiniMax-H3-NC` and `MiniMax-H3` at `480P` need a channel on the international site; the China site answers them with its own error. Every H3 video model takes up to 9 images, 3 reference videos and 3 reference audio clips, and a request uses either frame images or reference media. `MiniMax-H3-Lite` and `MiniMax-H3-NC` have no adaptive ratio with reference media, so such requests default to `16:9`, as text-only requests do. `prompt` and `ratio` must be strings.
- Legacy video models take the combinations in the table above and no reference media.
- An image request makes 1 to 10 images. A `WIDTHxHEIGHT` size covers 655,360 to 20,000,000 pixels with a ratio from 1:3 to 3:1 and cannot be combined with `aspect_ratio` or `area`. Image edits always use prompt enhancement, so `disable_prompt_enhanced` works on text to image only, with a fixed size or `aspect_ratio`. Masks, transparent backgrounds, seeds and streamed image replies are not supported.
- Not served: WebSocket speech (no WebSocket relay for it), voice cloning, voice design and voice management (account management rather than generation), file management, lyrics generation and cover preprocessing, video agent templates, and MiniMax's task list (it would show every task of the MiniMax account). Use MiniMax directly for them.
- `callback_url` is refused on every endpoint; poll the task instead.
- Image and music generation are not idempotent: a client retry generates and bills again. A large 4K image batch or a song can take minutes; the gateway waits up to its protocol timeout (600 seconds by default) for images.
- MiniMax keeps H3 video tasks for 7 days and its links expire; download results promptly.
- Requests MiniMax rejects, and tasks that fail, are not billed.
