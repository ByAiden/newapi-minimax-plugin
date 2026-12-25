// The older video models on MiniMax's /v1 video API: checks, requests, polling,
// downloads, presenters and the README's prices.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fetched = [];
let fetchReply = null;
globalThis.utils = {
  fetch: (request) => {
    fetched.push(request);
    if (!fetchReply) throw new Error("utils.fetch is not available");
    return fetchReply(request);
  },
};

const plugin = await import("../plugin.js");
const { meta, native, protocols } = plugin;

const BASE = "https://api.minimaxi.com";
const FRAME = "https://img.example/first.png";
const LAST = "https://img.example/last.png";
const T2V = ["T2V-01", "T2V-01-Director"];
const I2V = ["I2V-01", "I2V-01-Director", "I2V-01-live"];
const HAILUO = ["MiniMax-Hailuo-2.3", "MiniMax-Hailuo-2.3-Fast", "MiniMax-Hailuo-02"];
const ALL = HAILUO.concat(T2V, I2V);

function deepFreeze(value) {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}
const jsonCtx = (value, extra) => deepFreeze(Object.assign({ method: "POST", path: "/", params: {}, query: {}, requestHeaders: {}, body: { kind: "json", value } }, extra || {}));
const driver = (intent, extra) =>
  Object.assign({ requestBody: intent.requestBody, action: intent.action, model: intent.model, upstreamModel: intent.model, baseUrl: BASE, apiKey: "test-key", authHeader: "test-key", upstream: { kind: "vendor" }, config: {}, files: [], publicTaskId: "task_pub" }, extra || {});
const video = (model, value, extra) => protocols.openai_video.decodeRequest(jsonCtx(value, Object.assign({ model }, extra || {})));
const own = (model, value) => native.createLegacyTask(jsonCtx(Object.assign({ model }, value)));
const poll = (model, extra) => Object.assign({ taskId: "mm1", publicTaskId: "task_pub", action: "text_to_video", model, upstreamModel: model, baseUrl: BASE, apiKey: "test-key", upstream: { kind: "vendor" }, config: {}, state: { api: "v1" } }, extra || {});
const minimal = (model) => (T2V.includes(model) || model === "MiniMax-Hailuo-2.3" || model === "MiniMax-Hailuo-02" ? { prompt: "A fox" } : { input_reference: FRAME });

// Every combination MiniMax documents, with its list prices per video.
const PRICES = [
  ["MiniMax-Hailuo-2.3", "768P", 6, 2.0, 0.28],
  ["MiniMax-Hailuo-2.3", "768P", 10, 4.0, 0.56],
  ["MiniMax-Hailuo-2.3", "1080P", 6, 3.5, 0.49],
  ["MiniMax-Hailuo-2.3-Fast", "768P", 6, 1.35, 0.19],
  ["MiniMax-Hailuo-2.3-Fast", "768P", 10, 2.25, 0.32],
  ["MiniMax-Hailuo-2.3-Fast", "1080P", 6, 2.31, 0.33],
  ["MiniMax-Hailuo-02", "768P", 6, 2.0, 0.28],
  ["MiniMax-Hailuo-02", "768P", 10, 4.0, 0.56],
  ["MiniMax-Hailuo-02", "1080P", 6, 3.5, 0.49],
  ["MiniMax-Hailuo-02", "512P", 6, 0.6, 0.1],
  ["MiniMax-Hailuo-02", "512P", 10, 1.0, 0.15],
].concat(T2V.concat(I2V).map((model) => [model, "720P", 6, 3.0, 0.43]));

test("the eight models are on the channel's list, the protocols and MiniMax's /v1 routes", () => {
  assert.deepEqual(plugin.LEGACY_VIDEO_MODELS, ALL);
  for (const model of ALL) assert.ok(meta.models.includes(model) && plugin.MEDIA_MODELS.includes(model), model);
  assert.deepEqual(
    meta.routes.filter((route) => route.path.startsWith("/v1/") && /video|files/.test(route.path)),
    [
      { method: "POST", path: "/v1/video_generation", type: "submit", decode: "createLegacyTask", render: "taskCreated", models: ALL },
      { method: "GET", path: "/v1/query/video_generation", type: "query", taskIdParam: "task_id", render: "legacyTaskStatus" },
      { method: "GET", path: "/v1/files/retrieve", type: "query", taskIdParam: "file_id", render: "legacyFile" },
    ],
  );
  assert.ok(!meta.routes.find((route) => route.path === "/v2/video_generation" && route.method === "POST").models.some((model) => ALL.includes(model)));
});

test("each model has its own price profile with the fields new-api's hailuo plugin declares", () => {
  const seconds = { type: "number", unit: "second", description: { en: "Video generation unit price", zh: "视频生成单价" } };
  const resolution = (values) => ({ enum: values, description: { en: "Output video resolution", zh: "输出视频分辨率" } });
  for (const model of ALL) {
    const profiles = meta.usageProfiles.filter((profile) => profile.models.includes(model));
    assert.equal(profiles.length, 1);
    assert.deepEqual(profiles[0].models, [model]);
    const expected = { seconds };
    if (HAILUO.includes(model)) expected.resolution = resolution(model === "MiniMax-Hailuo-02" ? ["512P", "768P", "1080P"] : ["768P", "1080P"]);
    assert.deepEqual(profiles[0].schema, expected, model);
  }
});

test("every documented combination is sent as asked and reported as usage", () => {
  for (const [model, resolution, seconds] of PRICES) {
    const frame = resolution === "512P" ? { input_reference: FRAME } : {};
    for (const intent of [video(model, Object.assign({ seconds: String(seconds), size: resolution }, minimal(model), frame)), own(model, Object.assign({ duration: seconds, resolution }, T2V.includes(model) ? { prompt: "x" } : { first_frame_image: FRAME }))]) {
      const ctx = deepFreeze(driver(intent));
      const request = plugin.buildSubmitRequest(ctx);
      assert.equal(request.url, BASE + "/v1/video_generation");
      assert.equal(request.headers.Authorization, "Bearer test-key");
      assert.equal(request.body.model, model);
      assert.equal(request.body.duration, seconds);
      assert.equal(request.body.resolution, resolution);
      assert.deepEqual(plugin.extractUsage(ctx), HAILUO.includes(model) ? { seconds, resolution } : { seconds });
      assert.equal(plugin.extractUsage(Object.assign({}, ctx, { usagePurpose: "billing_ratios" })), null);
    }
  }
});

test("every other combination is refused by the decoder and before the reservation", () => {
  const resolutions = ["480P", "512P", "720P", "768P", "1080P", "2K", "auto"];
  let refused = 0;
  for (const model of ALL) {
    for (const withFrame of T2V.includes(model) ? [false] : [false, true]) {
      for (const size of resolutions) {
        for (const seconds of [0, 4, 5, 6, 7, 10, 15, 6.5]) {
          const needsFrame = I2V.includes(model) || model === "MiniMax-Hailuo-2.3-Fast";
          const valid = PRICES.some((p) => p[0] === model && p[1] === size && p[2] === seconds) && (withFrame || (!needsFrame && size !== "512P"));
          const value = Object.assign({ prompt: "x", seconds, size }, withFrame ? { input_reference: FRAME } : {});
          const raw = { requestBody: Object.assign({}, value, { model, duration: seconds, metadata: withFrame ? { first_frame_image: FRAME } : {} }), action: "text_to_video", model };
          const label = [model, withFrame, size, seconds].join(" ");
          if (valid) {
            assert.doesNotThrow(() => video(model, value), label);
            assert.doesNotThrow(() => plugin.extractUsage(driver(raw)), label);
            continue;
          }
          refused += 1;
          assert.throws(() => video(model, value), Error, label);
          assert.throws(() => plugin.extractUsage(driver(raw)), Error, label);
          assert.throws(() => plugin.buildSubmitRequest(driver(raw)), Error, label);
        }
      }
    }
  }
  assert.ok(refused > 600);
});

test("defaults are 6 seconds at the model's default resolution, and are sent", () => {
  for (const model of ALL) {
    const body = plugin.buildSubmitRequest(driver(video(model, minimal(model)))).body;
    assert.equal(body.duration, 6);
    assert.equal(body.resolution, HAILUO.includes(model) ? "768P" : "720P", model);
  }
  const size = (value) => plugin.buildSubmitRequest(driver(video("MiniMax-Hailuo-2.3", { prompt: "x", size: value }))).body.resolution;
  assert.equal(size("1920x1080"), "1080P");
  assert.equal(size("1080x1920"), "1080P");
  assert.equal(size("1366x768"), "768P");
  assert.equal(size("768p"), "768P");
  assert.throws(() => size("1280x720"), /resolution must be 768P or 1080P/);
});

test("images: refused on T2V, required on I2V and 2.3-Fast, a last frame on Hailuo-02 only", () => {
  for (const model of T2V) {
    for (const value of [{ input_reference: FRAME }, { image: FRAME }, { images: [FRAME] }, { metadata: { first_frame_image: FRAME } }, { first_frame_image: FRAME }, { last_frame_image: LAST }]) assert.throws(() => video(model, Object.assign({ prompt: "x" }, value)), /text only and takes no image/);
    assert.throws(() => own(model, { prompt: "x", first_frame_image: FRAME }), /takes no image/);
    assert.throws(() => video(model, {}), /prompt is required/);
  }
  for (const model of I2V.concat("MiniMax-Hailuo-2.3-Fast")) {
    assert.throws(() => video(model, { prompt: "x" }), /requires a first frame image/);
    assert.throws(() => own(model, { prompt: "x" }), /requires a first frame image/);
    assert.equal(video(model, { image: FRAME }).action, "image_to_video");
  }
  for (const model of ALL.filter((name) => name !== "MiniMax-Hailuo-02" && !T2V.includes(name))) assert.throws(() => video(model, { prompt: "x", images: [FRAME, LAST] }), /does not support a last frame image/);
  const both = plugin.buildSubmitRequest(driver(video("MiniMax-Hailuo-02", { images: [FRAME, LAST], seconds: 10 }))).body;
  assert.deepEqual(both, { model: "MiniMax-Hailuo-02", first_frame_image: FRAME, last_frame_image: LAST, duration: 10, resolution: "768P" });
  assert.doesNotThrow(() => own("MiniMax-Hailuo-02", { last_frame_image: LAST }));
  assert.throws(() => video("MiniMax-Hailuo-02", { images: [FRAME, LAST], size: "512P" }), /512P needs a first frame image and no last frame image/);
  assert.throws(() => video("MiniMax-Hailuo-02", { images: [FRAME, LAST, FRAME] }), /at most 2/);
  assert.throws(() => video("MiniMax-Hailuo-02", { input_reference: FRAME, images: [LAST] }), /either in images or/);
  for (const bad of ["ftp://x/a.png", "AAAA", "data:image/gif;base64,AAAA", { image_url: FRAME }]) assert.throws(() => video("I2V-01", { input_reference: bad }), /first_frame_image must be an HTTP/);
});

test("an uploaded input_reference becomes the first frame", () => {
  const intent = protocols.openai_video.decodeRequest({ model: "I2V-01-live", body: { kind: "multipart", fields: { prompt: ["Wave"], seconds: ["6"] }, files: [{ field: "input_reference" }] } });
  assert.equal(intent.action, "image_to_video");
  assert.deepEqual(plugin.buildSubmitRequest(driver(intent)).body.first_frame_image, { __fileRef: "request_file:input_reference", encoding: "dataUrl", maxBytes: 20971520 });
});

test("callback_url and fields these models lack are refused, options are checked", () => {
  assert.throws(() => own("T2V-01", { prompt: "x", callback_url: "https://x" }), /callback_url is not supported/);
  for (const value of [{ callback_url: "https://x" }, { metadata: { callback_url: "https://x" } }]) assert.throws(() => video("T2V-01", Object.assign({ prompt: "x" }, value)), /callback_url is not supported/);
  for (const key of ["ratio", "subject_reference", "reference_video", "content", "extra"]) assert.throws(() => video("MiniMax-Hailuo-2.3", { prompt: "x", metadata: { [key]: "9:16" } }), new RegExp(key + " is not supported"));
  assert.throws(() => own("MiniMax-Hailuo-2.3", { prompt: "x", subject_reference: [] }), /subject_reference is not supported/);
  assert.throws(() => own("MiniMax-Hailuo-2.3", { prompt: "x", duration: "6" }), /duration must be/);
  assert.throws(() => own("MiniMax-Hailuo-2.3", { prompt: "x".repeat(2001) }), /2000 characters/);
  assert.throws(() => own("MiniMax-Hailuo-2.3", { prompt: ["x"] }), /prompt must be a string/);
  assert.throws(() => own("MiniMax-Hailuo-02", { first_frame_image: { __fileRef: "request_file:x" } }), /must be a string/);
  const body = plugin.buildSubmitRequest(driver(video("MiniMax-Hailuo-2.3", { prompt: "x", prompt_optimizer: false, metadata: { fast_pretreatment: true, aigc_watermark: true } }))).body;
  assert.deepEqual([body.prompt_optimizer, body.fast_pretreatment, body.aigc_watermark], [false, true, true]);
  assert.throws(() => video("MiniMax-Hailuo-2.3", { prompt: "x", metadata: { prompt_optimizer: "maybe" } }), /prompt_optimizer must be true or false/);
  assert.throws(() => video("T2V-01", { prompt: "x", metadata: { fast_pretreatment: true } }), /fast_pretreatment is supported by/);
});

test("Responses requests make these videos too", () => {
  const intent = protocols.openai_responses.decodeRequest(jsonCtx({ model: "I2V-01", input: [{ role: "user", content: [{ type: "input_text", text: "Wave" }, { type: "input_image", image_url: FRAME }] }] }));
  assert.equal(intent.action, "image_to_video");
  assert.deepEqual(plugin.buildSubmitRequest(driver(intent)).body, { model: "I2V-01", prompt: "Wave", first_frame_image: FRAME, duration: 6, resolution: "720P" });
  assert.throws(() => protocols.openai_responses.decodeRequest(jsonCtx({ model: "T2V-01", input: "x", callback_url: "https://x" })), /callback_url/);
  assert.throws(() => protocols.openai_responses.decodeRequest(jsonCtx({ model: "MiniMax-Hailuo-2.3", input: "x", seconds: 10, size: "1080P" })), /duration must be 6/);
});

test("mapped names follow the upstream model; the facts fit the priced model", () => {
  const alias = video("cheap-video", { prompt: "x", seconds: 6 }, { upstreamModel: "T2V-01" });
  assert.equal(plugin.buildSubmitRequest(driver(alias, { model: "cheap-video", upstreamModel: "T2V-01" })).body.resolution, "720P");
  const native01 = own("my-t2v", { prompt: "x" });
  assert.throws(() => plugin.extractUsage(driver(own("my-t2v", { prompt: "x", resolution: "1080P" }), { upstreamModel: "T2V-01" })), /T2V-01 resolution must be 720P/);
  assert.equal(plugin.buildSubmitRequest(driver(native01, { upstreamModel: "T2V-01" })).body.model, "T2V-01");
  assert.throws(() => plugin.extractUsage(driver(native01, { upstreamModel: "MiniMax-H3" })), /use \/v2\/video_generation/);
  const swapped = video("T2V-01", { prompt: "x" }, { upstreamModel: "MiniMax-Hailuo-2.3" });
  assert.deepEqual(plugin.extractUsage(driver(swapped, { upstreamModel: "MiniMax-Hailuo-2.3" })), { seconds: 6 });
  // An H3 name served by an older model polls and reports like one, with H3's facts.
  const h3 = driver(video("MiniMax-H3", { prompt: "x" }, { upstreamModel: "MiniMax-Hailuo-2.3" }), { upstreamModel: "MiniMax-Hailuo-2.3" });
  assert.deepEqual(plugin.extractUsage(h3), { seconds: 6, resolution: "768P", input_images: 0, billable_input_images: 0, input_video_seconds: 0 });
  // An unlisted upstream name still polls /v1, by the state the submission left.
  assert.match(plugin.buildQueryRequest(poll("somewhere-else")).url, /\/v1\/query\/video_generation\?task_id=mm1$/);
  assert.match(plugin.buildQueryRequest(poll("MiniMax-H3", { state: undefined })).url, /\/v2\/query\/video_generation\/mm1$/);
  // A client cannot steer an H3 request to /v1 with the plugin's own marker.
  assert.equal(video("MiniMax-H3", { prompt: "x", kind: "v1_video", vendorBody: { prompt: "y" } }).requestBody.kind, undefined);
});

test("submission: base_resp errors fail it, success keeps MiniMax's id", () => {
  const ctx = driver(video("T2V-01", { prompt: "x" }));
  const reply = (body) => ({ statusCode: 200, headers: {}, body });
  assert.deepEqual(plugin.parseSubmitResponse(ctx, reply({ task_id: "1", base_resp: { status_code: 0 } })).taskId, "1");
  assert.throws(() => plugin.parseSubmitResponse(ctx, reply({ task_id: "", base_resp: { status_code: 1026, status_msg: "sensitive" } })), /sensitive \(1026\)/);
  assert.throws(() => plugin.parseSubmitResponse(ctx, reply({ base_resp: { status_code: 0 } })), /missing task_id/);
});

test("polling: unknown states are UNKNOWN, task errors fail, other query errors are tried again", () => {
  const parse = (body) => plugin.parseTaskResult(poll("I2V-01"), body, { status: 200, headers: {} });
  const ok = { status_code: 0, status_msg: "success" };
  assert.equal(parse({ status: "Preparing", base_resp: ok }).status, "QUEUED");
  assert.equal(parse({ status: "Queueing", base_resp: ok }).status, "QUEUED");
  assert.equal(parse({ status: "Processing", base_resp: ok }).status, "IN_PROGRESS");
  assert.equal(parse({ status: "Success", file_id: "9", base_resp: ok }).status, "SUCCESS");
  assert.equal(parse({ status: "Fail", base_resp: ok }).status, "FAILURE");
  for (const body of [{ status: "processing" }, { status: "toString" }, { status: "" }, {}, null, "x", { status: "Success", base_resp: ok }]) assert.equal(parse(body).status, "UNKNOWN", JSON.stringify(body));
  for (const code of [1026, 1027, 2013]) assert.equal(parse({ base_resp: { status_code: code, status_msg: "m" } }).status, "FAILURE");
  for (const code of [1000, 1001, 1002, 1004, 1013, 1033, 1039, 2049, 9999]) assert.throws(() => parse({ base_resp: { status_code: code, status_msg: "m" } }), /m \(/);
  assert.equal(plugin.extractUsageOnComplete(poll("MiniMax-Hailuo-2.3"), { status: "SUCCESS" }, { status: "Success", file_id: "9", video_width: 1080, video_height: 1080 }), null);
});

const FILE_ID = "vendor-file-176844028768320";
const VENDOR_ID = "vendor-task-106916112212032";
const CDN = "vendor-cdn.example";
const DONE = deepFreeze({ task_id: VENDOR_ID, status: "Success", file_id: FILE_ID, video_width: 1366, video_height: 768, trace_id: "trace-" + VENDOR_ID, base_resp: { status_code: 0, status_msg: "success" } });
const content = (extra) => Object.assign({ artifactKey: "video", baseUrl: BASE, apiKey: "test-key", upstream: { kind: "vendor" }, upstreamTaskId: VENDOR_ID, data: DONE, clientRequest: { method: "GET" } }, extra || {});

test("each download retrieves the file again for a fresh link", () => {
  let n = 0;
  fetched.length = 0;
  fetchReply = () => ({ status: 200, headers: {}, body: { file: { file_id: 1, download_url: "https://" + CDN + "/v.mp4?sig=" + ++n }, base_resp: { status_code: 0, status_msg: "success" } } });
  assert.deepEqual(plugin.buildContentRequest(content()), { url: "https://" + CDN + "/v.mp4?sig=1", method: "GET", credentialless: true });
  assert.equal(plugin.buildContentRequest(content({ clientRequest: { method: "HEAD" } })).url, "https://" + CDN + "/v.mp4?sig=2");
  assert.equal(fetched.length, 2);
  assert.equal(fetched[0].url, BASE + "/v1/files/retrieve?file_id=" + FILE_ID);
  assert.equal(fetched[0].headers.Authorization, "Bearer test-key");
  fetchReply = () => ({ status: 200, headers: {}, body: { base_resp: { status_code: 2013, status_msg: "bad file " + FILE_ID } } });
  assert.throws(() => plugin.buildContentRequest(content()), (e) => /\(2013\)/.test(e.message) && !e.message.includes(FILE_ID));
  fetchReply = () => ({ status: 200, headers: {}, body: { file: { download_url: "" } } });
  assert.throws(() => plugin.buildContentRequest(content()), /artifact_not_found/);
  fetchReply = null;
  const middle = plugin.buildContentRequest(content({ baseUrl: "https://mid.example", authHeader: "Bearer sk-mid", upstreamTaskId: "task_mid", upstream: { kind: "new_api" } }));
  assert.equal(middle.url, "https://mid.example/v1/tasks/task_mid/artifacts/video/content");
});

test("MiniMax's /v1 replies carry the gateway's ids and address only, through two gateways too", () => {
  // The gateway's TaskView for native presenters: it names no model.
  const view = (id, status, data, extra) => deepFreeze(Object.assign({ task_id: id, platform: "p", status, progress: "0%", fail_reason: "", data, created_at: 1700000000, finished_at: 1700000060 }, extra || {}));
  const clean = (value) => assert.doesNotMatch(JSON.stringify(value), /vendor-|mid\.example|task_mid/);
  assert.deepEqual(native.taskCreated({}, view("task_pub", "SUBMITTED", { task_id: VENDOR_ID, base_resp: { status_code: 0, status_msg: "success" } })), { task_id: "task_pub", base_resp: { status_code: 0, status_msg: "success" } });
  const middle = native.legacyTaskStatus({}, view("task_mid", "SUCCESS", DONE));
  assert.deepEqual(middle, { task_id: "task_mid", status: "Success", file_id: "task_mid", video_width: 1366, video_height: 768, base_resp: { status_code: 0, status_msg: "success" } });
  assert.equal(plugin.parseTaskResult(poll("MiniMax-Hailuo-2.3", { upstream: { kind: "new_api" } }), middle).status, "SUCCESS");
  assert.equal(plugin.listArtifacts({ status: "SUCCESS", data: middle }).length, 1);
  const outer = native.legacyTaskStatus({}, view("task_out", "SUCCESS", middle));
  assert.equal(outer.file_id, "task_out");
  clean(outer);
  const file = native.legacyFile({ artifacts: { video: { url: "https://gw.example/v1/tasks/task_out/artifacts/video/content?access=s" } } }, view("task_out", "SUCCESS", middle));
  assert.equal(file.file.download_url, "https://gw.example/v1/tasks/task_out/artifacts/video/content?access=s");
  assert.equal(file.file.file_id, "task_out");
  clean(file);
  assert.equal(native.legacyFile({ artifacts: {} }, view("task_out", "SUCCESS", middle)).file.download_url, undefined);
  assert.throws(() => native.legacyFile({}, view("task_out", "IN_PROGRESS", { status: "Processing" })), /artifact_not_found/);
  // Before the first poll the task holds the create reply; a gateway in front
  // that polls then must get a running state, not a 404.
  const fresh = { task_id: VENDOR_ID, base_resp: { status_code: 0, status_msg: "success" } };
  assert.deepEqual(native.legacyTaskStatus({}, view("task_pub", "SUBMITTED", fresh)), { task_id: "task_pub", status: "Queueing", base_resp: { status_code: 0, status_msg: "success" } });
  for (const status of ["NOT_START", "SUBMITTED", "QUEUED", "IN_PROGRESS"]) {
    for (const data of [fresh, { task_id: VENDOR_ID }, undefined]) {
      const reply = native.legacyTaskStatus({}, view("task_mid", status, data));
      assert.ok(["QUEUED", "IN_PROGRESS"].includes(plugin.parseTaskResult(poll("T2V-01"), reply).status), status);
    }
  }
  assert.equal(native.legacyFile({ artifacts: {} }, view("task_pub", "SUCCESS", DONE)).file.created_at, 1700000060);
  const failed = native.legacyTaskStatus({}, view("task_pub", "FAILURE", fresh, { fail_reason: "timed out" }));
  assert.deepEqual(failed, { task_id: "task_pub", status: "Fail", base_resp: { status_code: 1000, status_msg: "timed out" } });
  assert.deepEqual(plugin.parseTaskResult(poll("T2V-01"), failed), { code: 0, status: "FAILURE", progress: "100%", reason: "timed out (1000)" });
  // Each query route answers for its own API's tasks.
  assert.throws(() => native.h3TaskStatus({}, view("task_pub", "SUCCESS", DONE)), /artifact_not_found/);
  assert.throws(() => native.legacyTaskStatus({}, view("t", "SUCCESS", { task: { status: "succeeded" } })), /artifact_not_found/);
});

test("the /v1 video endpoints name their errors in base_resp, other paths as before", () => {
  for (const path of ["/v1/video_generation", "/" + meta.key + "/v1/query/video_generation", "/v1/files/retrieve"]) assert.deepEqual(native.error({ path }, { httpStatus: 400, message: "bad" }), { base_resp: { status_code: 2013, status_msg: "bad" } });
  assert.equal(native.error({ path: "/v1/video_generation" }, { httpStatus: 502, message: "m" }).base_resp.status_code, 1013);
  assert.equal(native.error({ path: "/v2/video_generation" }, { httpStatus: 400, message: "bad", requestId: "r" }).error.type, "bad_request_error");
});

test("a relay channel refuses these models; they have no cancel", () => {
  for (const intent of [video("T2V-01", { prompt: "x" }), own("T2V-01", { prompt: "x" })]) {
    const ctx = driver(intent, { baseUrl: "https://relay.example", config: { upstreamType: "openai" } });
    assert.throws(() => plugin.extractUsage(ctx), /Video generation is not available on this channel/);
    assert.throws(() => plugin.buildSubmitRequest(ctx), /Video generation is not available on this channel/);
  }
  const cancel = native.cancelTask({ params: { task_id: "task_v" }, body: { kind: "json", value: {} } });
  assert.throws(() => plugin.buildSubmitRequest(driver(cancel, { originTasks: [{ taskId: "task_v", upstreamTaskId: VENDOR_ID, data: DONE }] })), /no cancel or delete/);
  assert.throws(() => native.cancelTask({ params: { task_id: "task_v" }, body: { kind: "json", value: { model: "T2V-01" } } }), /has no task to cancel/);
});

// The README's expressions, evaluated on the usage the plugin reports.
function price(expression, facts) {
  const u = (key) => {
    assert.ok(Object.hasOwn(facts, key), key + " is not reported");
    return facts[key];
  };
  return new Function("u", "tier", "return " + expression)(u, (_label, amount) => amount);
}

test("the README prices give MiniMax's list price for every combination, in CNY and USD", () => {
  for (const name of ["README.md", "README.zh-CN.md"]) {
    const rows = readFileSync(new URL("../" + name, import.meta.url), "utf8").split("\n").filter((line) => line.startsWith("|") && line.includes("tier("));
    for (const [model, resolution, seconds, cny, usd] of PRICES) {
      const expressions = rows.filter((line) => line.split("|")[1].includes("`" + model + "`")).map((line) => line.match(/`([^`]*tier\([^`]*)`/)[1]);
      assert.equal(expressions.length, 2, name + " " + model);
      const intent = video(model, Object.assign({ seconds, size: resolution }, minimal(model), resolution === "512P" ? { input_reference: FRAME } : {}));
      const facts = plugin.extractUsage(driver(intent));
      expressions.forEach((expression, i) => {
        const amount = price(expression, facts);
        assert.ok(Math.abs(amount - [cny, usd][i]) < 1e-9, [name, model, resolution, seconds, amount].join(" "));
        assert.doesNotMatch(expression, /max\(|param\(|\|\|/);
      });
    }
  }
});
