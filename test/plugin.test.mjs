// Runs the plugin's hooks the way the gateway calls them: node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.utils = {
  fetch: () => {
    throw new Error("utils.fetch is not available");
  },
};

const plugin = await import("../plugin.js");
const { meta, native, protocols } = plugin;

const BASE = "https://api.minimax.io";
const VIDEO = ["MiniMax-H3", "MiniMax-H3-Highspeed", "MiniMax-H3-Lite", "MiniMax-H3-Max", "MiniMax-H3-Max-Turbo", "MiniMax-H3-MG", "MiniMax-H3-NC"];
// The models that render 480P or 768P.
const FAST = VIDEO.filter((model) => model !== "MiniMax-H3" && model !== "MiniMax-H3-MG");

function driver(intent, extra) {
  return Object.assign(
    { requestBody: intent.requestBody, action: intent.action, model: intent.model, upstreamModel: intent.model, baseUrl: BASE, apiKey: "sk-test", upstream: { kind: "vendor" }, config: {}, files: [], publicTaskId: "task_pub" },
    extra || {},
  );
}

function jsonCtx(value, extra) {
  return Object.assign({ body: { kind: "json", value: value } }, extra || {});
}

function imageProtocol(operation, value, model) {
  return protocols.openai_image.decodeRequest(jsonCtx(value, { operation: operation, model: model || "MiniMax-H3-Image" }));
}

const SUCCESS_BODY = {
  created: 1792308678,
  data: [
    { url: "https://cdn.example.com/0.jpg", size: "2720x1536", revised_prompt: "a cat, warm light" },
    { error: { code: "1027", message: "output image failed content safety check" } },
  ],
  output_format: "jpeg",
  usage: {
    generated_images: 1,
    total_tokens: 7254,
    input_tokens: 3174,
    output_tokens: 4080,
    input_tokens_details: { text_tokens: 3174, image_tokens: 0 },
    output_tokens_details: { image_tokens: 4080 },
  },
  request_id: "req",
};

test("manifest declares one channel's models: text, speech, transcription, video, image and music", () => {
  assert.equal(meta.apiVersion, 1);
  assert.ok(meta.key.length <= 30);
  assert.equal(meta.key, plugin.PLUGIN_KEY);
  assert.equal(meta.baseUrl, "https://api.minimaxi.com");
  assert.equal(meta.channelTypes, undefined);
  assert.deepEqual(meta.upstreams, ["vendor", "new_api"]);
  assert.match(meta.version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(meta.models, plugin.MODEL_IDS);
  for (const model of VIDEO.concat(["MiniMax-H3-Context-IR", "MiniMax-H3-Regeneration", "MiniMax-H3-Image", "MiniMax-H3-Image-Highspeed", "MiniMax-M3.1-Flash", "speech-2.8-hd", "asr-1.0", "music-3.0"]))
    assert.ok(meta.models.includes(model), model);
  for (const name of ["MiniMax-Hailuo-2.3", "MiniMax-Hailuo-02", "T2V-01", "I2V-01", "music-3.0-free"]) assert.ok(!JSON.stringify(meta).includes(name));
  const keys = Object.keys(meta.usageSchema).sort();
  for (const example of meta.usageExamples) assert.deepEqual(Object.keys(example.facts).sort(), keys);
  for (const profile of meta.usageProfiles) {
    assert.ok(profile.examples.length);
    for (const model of profile.models) assert.ok(meta.models.includes(model));
    for (const example of profile.examples) assert.deepEqual(Object.keys(example.facts).sort(), Object.keys(profile.schema).sort());
    for (const key of Object.keys(profile.schema)) assert.deepEqual(Object.keys(meta.usageSchema[key]).sort(), Object.keys(profile.schema[key]).sort());
  }
  // Every task model has exactly one price profile; relay models have none.
  const covered = meta.usageProfiles.flatMap((profile) => profile.models).sort();
  assert.deepEqual(covered, plugin.TASK_MODELS.slice().sort());
  assert.ok(!JSON.stringify(meta.description).includes("$"));
  assert.deepEqual(
    meta.protocols.map((p) => [p.name, p.models]),
    [
      ["openai_responses", VIDEO],
      ["openai_video", VIDEO],
      ["openai_image", ["MiniMax-H3-Image", "MiniMax-H3-Image-Highspeed"]],
    ],
  );
  assert.ok(!meta.routes.some((route) => route.path.startsWith("/v1/video") || route.path.includes("/files/") || route.path.includes("/v1/query")));
});

test("text to image sends MiniMax's body and reserves the requested output", () => {
  const intent = imageProtocol("generate", { model: "MiniMax-H3-Image", prompt: "A cat", size: "2720x1536", n: 2, response_format: "b64_json", user: "u1" });
  assert.equal(intent.action, "text_to_image");
  const request = plugin.buildSubmitRequest(driver(intent));
  assert.equal(request.url, BASE + "/v1/images/generations");
  assert.equal(request.headers.Authorization, "Bearer sk-test");
  // The host answers b64_json itself, so MiniMax always returns URLs.
  assert.deepEqual(request.body, { model: "MiniMax-H3-Image", prompt: "A cat", n: 2, size: "2720x1536" });
  const facts = plugin.extractUsage(driver(intent));
  assert.deepEqual(facts, { image_input_text_tokens: 2 * (5 + 8192), image_input_image_tokens: 0, image_output_tokens: 2 * 4096, image_count: 2 });
  assert.deepEqual(plugin.extractUsage(Object.assign(driver(intent), { usagePurpose: "billing_ratios" })), { image_count: 2 });
});

test("auto size reserves the area level, 4K by default", () => {
  const facts = (value) => plugin.extractUsage(driver(imageProtocol("generate", Object.assign({ model: "MiniMax-H3-Image", prompt: "x" }, value))));
  assert.equal(facts({}).image_output_tokens, 16384);
  assert.equal(facts({ area: "2K", aspect_ratio: "16:9" }).image_output_tokens, 4096);
  // MiniMax billed a live 1024x1024 image 4096 output tokens.
  assert.equal(facts({ size: "auto", area: "1K" }).image_output_tokens, 4096);
});

test("image requests MiniMax would reject fail before billing", () => {
  const bad = [
    [{ prompt: " " }, /prompt is required/],
    [{ prompt: "x", n: 11 }, /n must be an integer between 1 and 10/],
    [{ prompt: "x", size: "100x100" }, /pixels/],
    [{ prompt: "x", size: "4000x1000" }, /aspect ratio/],
    [{ prompt: "x", size: "2048x2048", area: "2K" }, /cannot be set/],
    [{ prompt: "x", aspect_ratio: "4:1" }, /aspect_ratio/],
    [{ prompt: "x", area: "8K" }, /area/],
    [{ prompt: "x", output_format: "gif" }, /output_format/],
    [{ prompt: "x", disable_prompt_enhanced: true }, /requires a WIDTHxHEIGHT size/],
    [{ prompt: "x", stream: true }, /stream is not supported/],
    [{ prompt: "x", image: "https://a/b.png" }, /only valid on \/v1\/images\/edits/],
    [{ prompt: "x", mask: "m" }, /mask/],
    [{ prompt: "x", background: "transparent" }, /background/],
    [{ prompt: "x", seed: 3 }, /seed is not supported/],
  ];
  for (const [value, pattern] of bad) assert.throws(() => imageProtocol("generate", Object.assign({ model: "MiniMax-H3-Image" }, value)), pattern);
  assert.doesNotThrow(() => imageProtocol("generate", { model: "MiniMax-H3-Image", prompt: "x", disable_prompt_enhanced: true, aspect_ratio: "3:4" }));
});

test("JSON edits send references as images[].image_url", () => {
  const intent = imageProtocol("edit", {
    model: "MiniMax-H3-Image-Highspeed",
    prompt: "Swap the cat for the dog",
    image: ["https://example.com/cat.jpg", "mm_file://123"],
    images: [{ image_url: "data:image/png;base64,AAAA" }],
    size: "auto",
  }, "MiniMax-H3-Image-Highspeed");
  assert.equal(intent.action, "image_to_image");
  const request = plugin.buildSubmitRequest(driver(intent));
  assert.equal(request.url, BASE + "/v1/images/edits");
  assert.deepEqual(request.body.images, [{ image_url: "https://example.com/cat.jpg" }, { image_url: "mm_file://123" }, { image_url: "data:image/png;base64,AAAA" }]);
  assert.equal(request.body.model, "MiniMax-H3-Image-Highspeed");
  const facts = plugin.extractUsage(driver(intent));
  assert.equal(facts.image_input_image_tokens, 3 * 6144);
  assert.equal(facts.image_input_text_tokens, 24 + 3 * 6144);
  assert.throws(() => imageProtocol("edit", { model: "MiniMax-H3-Image", prompt: "x" }), /images must hold 1 to 16/);
  assert.throws(() => imageProtocol("edit", { model: "MiniMax-H3-Image", prompt: "x", image: "ftp://a" }), /HTTP\(S\) URL/);
  assert.throws(() => imageProtocol("edit", { model: "MiniMax-H3-Image", prompt: "x", image: "https://a/b.png", disable_prompt_enhanced: true }), /not supported on image edits/);
  const many = Array.from({ length: 17 }, (_, i) => "https://a/" + i + ".png");
  assert.throws(() => imageProtocol("edit", { model: "MiniMax-H3-Image", prompt: "x", image: many }), /1 to 16/);
});

test("multipart edits turn uploads into data URL placeholders", () => {
  const intent = protocols.openai_image.decodeRequest({
    operation: "edit",
    model: "MiniMax-H3-Image",
    body: {
      kind: "multipart",
      fields: { prompt: ["Make it night"], n: ["2"], output_compression: ["80"], "image[]": ["https://example.com/ref.png"] },
      files: [
        { field: "image[]", ref: "request_file:image[]", mimeType: "image/JPEG" },
        { field: "image[]", ref: "request_file:image[]#1", mimeType: "" },
      ],
    },
  });
  const body = plugin.buildSubmitRequest(driver(intent)).body;
  assert.equal(body.n, 2);
  assert.equal(body.output_compression, 80);
  assert.deepEqual(body.images, [
    { image_url: "https://example.com/ref.png" },
    { image_url: { __fileRef: "request_file:image[]", encoding: "dataUrl", mimeType: "image/jpeg", maxBytes: 67108864 } },
    { image_url: { __fileRef: "request_file:image[]#1", encoding: "dataUrl", mimeType: "image/png", maxBytes: 67108864 } },
  ]);
});

test("a synchronous reply completes at once and settles on MiniMax's usage", () => {
  const intent = imageProtocol("generate", { model: "MiniMax-H3-Image", prompt: "A cat", n: 2 });
  const ctx = driver(intent);
  const parsed = plugin.parseSubmitResponse(ctx, { statusCode: 200, headers: {}, body: SUCCESS_BODY });
  assert.equal(parsed.taskId, "task_pub");
  assert.deepEqual(parsed.immediate, { status: "SUCCESS", progress: "100%", url: "https://cdn.example.com/0.jpg" });
  const query = { taskId: "task_pub", publicTaskId: "task_pub", model: "MiniMax-H3-Image", upstreamModel: "MiniMax-H3-Image", data: SUCCESS_BODY };
  assert.deepEqual(plugin.extractUsageOnComplete(query, parsed.immediate, SUCCESS_BODY), {
    image_input_text_tokens: 3174,
    image_input_image_tokens: 0,
    image_output_tokens: 4080,
    image_count: 1,
  });
  assert.deepEqual(plugin.extractUsageOnSubmit(ctx, SUCCESS_BODY), { image_count: 1 });
  const rendered = protocols.openai_image.render({}, { task_id: "task_pub", status: "SUCCESS", data: SUCCESS_BODY });
  assert.deepEqual(rendered, { data: [{ url: "https://cdn.example.com/0.jpg", revised_prompt: "a cat, warm light" }], created: 1792308678, output_format: "jpeg" });
  // The native reply carries every image and failure as MiniMax sent it,
  // without MiniMax's trace id.
  const { request_id: _trace, ...untraced } = SUCCESS_BODY;
  assert.deepEqual(native.imageCreated({}, { data: SUCCESS_BODY }), untraced);
});

test("a reply without images fails with MiniMax's reason", () => {
  const intent = imageProtocol("generate", { model: "MiniMax-H3-Image", prompt: "A cat" });
  const body = { data: [{ error: { code: "1027", message: "output image failed content safety check" } }], usage: { generated_images: 0 } };
  assert.throws(() => plugin.parseSubmitResponse(driver(intent), { statusCode: 200, headers: {}, body: body }), /content safety check \(1027\)/);
});

test("usage without details counts the delivered images", () => {
  const body = { data: [{ url: "https://a/0.jpg" }, { url: "https://a/1.jpg" }] };
  assert.deepEqual(plugin.extractUsageOnComplete({ model: "MiniMax-H3-Image", upstreamModel: "MiniMax-H3-Image" }, {}, body), { image_count: 2 });
});

test("native image routes pass MiniMax's body through", () => {
  const value = { model: "MiniMax-H3-Image", prompt: "A cat", response_format: "b64_json", output_format: "png", n: 1, size: "2048x2048" };
  const intent = native.createImage(jsonCtx(value));
  const request = plugin.buildSubmitRequest(driver(intent));
  assert.deepEqual(request.body, value);
  const edit = native.editImage(jsonCtx({ model: "MiniMax-H3-Image", prompt: "x", images: [{ image_url: "https://a/b.png" }] }));
  assert.equal(plugin.buildSubmitRequest(driver(edit)).url, BASE + "/v1/images/edits");
  assert.throws(() => native.createImage(jsonCtx({ model: "MiniMax-H3-Image", prompt: "x", stream: true })), /stream/);
  assert.throws(() => native.createImage({ body: { kind: "multipart", fields: {}, files: [] } }), /JSON body required/);
});

test("a mapped image model sends the upstream name", () => {
  const intent = imageProtocol("generate", { model: "my-image", prompt: "x" }, "my-image");
  const request = plugin.buildSubmitRequest(driver(intent, { model: "my-image", upstreamModel: "MiniMax-H3-Image-Highspeed" }));
  assert.equal(request.body.model, "MiniMax-H3-Image-Highspeed");
  assert.equal(request.url, BASE + "/v1/images/generations");
});

test("a New API upstream is called under the plugin key", () => {
  const image = imageProtocol("generate", { model: "MiniMax-H3-Image", prompt: "x" });
  assert.equal(plugin.buildSubmitRequest(driver(image, { upstream: { kind: "new_api" } })).url, BASE + "/" + meta.key + "/v1/images/generations");
  const video = protocols.openai_video.decodeRequest(jsonCtx({ prompt: "A fox" }, { model: "MiniMax-H3" }));
  assert.equal(plugin.buildSubmitRequest(driver(video, { upstream: { kind: "new_api" } })).url, BASE + "/" + meta.key + "/v2/video_generation");
  assert.equal(plugin.buildQueryRequest({ taskId: "abc", baseUrl: BASE, apiKey: "k", upstream: { kind: "new_api" } }).url, BASE + "/" + meta.key + "/v2/query/video_generation/abc");
});

test("H3 text to video builds the /v2 body and reserves the request", () => {
  const intent = protocols.openai_video.decodeRequest(jsonCtx({ prompt: "A fox in snow", seconds: 8, size: "2K" }, { model: "MiniMax-H3" }));
  assert.equal(intent.action, "text_to_video");
  const request = plugin.buildSubmitRequest(driver(intent));
  assert.equal(request.url, BASE + "/v2/video_generation");
  assert.deepEqual(request.body, { model: "MiniMax-H3", content: [{ type: "text", text: "A fox in snow" }], resolution: "2K", duration: 8, ratio: "16:9" });
  assert.deepEqual(plugin.extractUsage(driver(intent)), { seconds: 8, resolution: "2K", input_images: 0, billable_input_images: 0, input_video_seconds: 0 });
  assert.equal(plugin.extractUsage(Object.assign(driver(intent), { usagePurpose: "billing_ratios" })), null);
  assert.throws(() => protocols.openai_video.decodeRequest(jsonCtx({ prompt: "x", seconds: 20 }, { model: "MiniMax-H3" })), /between 4 and 15/);
  assert.throws(() => protocols.openai_video.decodeRequest(jsonCtx({ prompt: "x", size: "1080P" }, { model: "MiniMax-H3" })), /768P or 2K/);
});

test("a prompt that is not a string is refused, not sent as [object Object]", () => {
  for (const prompt of [[{ prompt: "x" }], { text: "x" }, 5]) {
    assert.throws(() => protocols.openai_video.decodeRequest(jsonCtx({ prompt: prompt }, { model: "MiniMax-H3" })), /prompt must be a string/);
    assert.throws(() => protocols.openai_responses.decodeRequest(jsonCtx({ model: "MiniMax-H3", prompt: prompt })), /prompt must be a string/);
  }
});

test("a top-level ratio sets the video ratio; metadata.ratio wins", () => {
  const ratio = (value) => plugin.buildSubmitRequest(driver(protocols.openai_video.decodeRequest(jsonCtx(value, { model: "MiniMax-H3" })))).body.ratio;
  assert.equal(ratio({ prompt: "x", ratio: "9:16" }), "9:16");
  assert.equal(ratio({ prompt: "x", ratio: "9:16", metadata: { ratio: "1:1" } }), "1:1");
  const responses = protocols.openai_responses.decodeRequest(jsonCtx({ model: "MiniMax-H3", input: "x", ratio: "9:16" }));
  assert.equal(plugin.buildSubmitRequest(driver(responses)).body.ratio, "9:16");
  assert.throws(() => protocols.openai_video.decodeRequest(jsonCtx({ prompt: "x", ratio: 1.5 }, { model: "MiniMax-H3" })), /ratio must be a string/);
  assert.throws(() => protocols.openai_responses.decodeRequest(jsonCtx({ model: "MiniMax-H3", input: "x", ratio: 1.5 })), /ratio must be a string/);
});

test("H3 image to video uses an uploaded input_reference as the first frame", () => {
  const intent = protocols.openai_video.decodeRequest({ model: "MiniMax-H3", body: { kind: "multipart", fields: { prompt: ["Wave"], seconds: ["6"] }, files: [{ field: "input_reference" }] } });
  assert.equal(intent.action, "image_to_video");
  const body = plugin.buildSubmitRequest(driver(intent)).body;
  assert.equal(body.ratio, "adaptive");
  assert.deepEqual(body.content[1], { type: "image_url", role: "first_frame", image_url: { url: { __fileRef: "request_file:input_reference", encoding: "dataUrl", maxBytes: 20971520 } } });
});

test("Responses requests make H3 videos", () => {
  const intent = protocols.openai_responses.decodeRequest(jsonCtx({ model: "MiniMax-H3", input: [{ role: "user", content: [{ type: "input_text", text: "A fox" }, { type: "input_image", image_url: "https://a/f.png" }] }] }));
  assert.equal(intent.action, "image_to_video");
  assert.equal(plugin.buildSubmitRequest(driver(intent)).body.content[1].role, "first_frame");
});

test("native H3 tasks submit, poll and download as before", () => {
  const value = { model: "MiniMax-H3", content: [{ type: "text", text: "A fox" }], duration: 6, resolution: "768P" };
  const intent = native.createH3Task(jsonCtx(value));
  assert.deepEqual(plugin.buildSubmitRequest(driver(intent)).body, value);
  assert.deepEqual(plugin.extractUsage(driver(intent)), { seconds: 6, resolution: "768P", input_images: 0, billable_input_images: 0, input_video_seconds: 0 });
  assert.throws(() => native.createH3Task(jsonCtx(Object.assign({ callback_url: "https://x" }, value))), /callback_url/);
  const created = plugin.parseSubmitResponse(driver(intent), { statusCode: 200, headers: {}, body: { task_id: "mm1" } });
  assert.deepEqual(created, { taskId: "mm1", taskData: { task_id: "mm1" } });
  assert.equal(plugin.buildQueryRequest({ taskId: "mm1", baseUrl: BASE, apiKey: "k", upstream: { kind: "vendor" } }).url, BASE + "/v2/query/video_generation/mm1");
  const done = { task: { status: "succeeded", resolution: "768P", content: { url: "https://cdn/v.mp4" }, usage: { output_seconds: 6, input_image_count: 0, input_seconds: 0 } } };
  assert.deepEqual(plugin.parseTaskResult({}, done), { code: 0, status: "SUCCESS", progress: "100%", url: "https://cdn/v.mp4" });
  assert.deepEqual(plugin.parseTaskResult({}, { task: { status: "running" } }).status, "IN_PROGRESS");
  assert.equal(plugin.parseTaskResult({}, { task: { status: "failed", error: { message: "bad" } } }).reason, "bad");
  assert.throws(() => plugin.parseTaskResult({}, { error: { message: "busy", http_code: "429" } }), /busy/);
  assert.equal(plugin.parseTaskResult({}, { status: "Success" }).status, "UNKNOWN");
  assert.deepEqual(plugin.extractUsageOnComplete({ model: "MiniMax-H3", upstreamModel: "MiniMax-H3" }, {}, done), { resolution: "768P", seconds: 6, input_images: 0, input_video_seconds: 0, billable_input_images: 0 });
  const task = { status: "SUCCESS", data: done };
  assert.deepEqual(plugin.listArtifacts(task), [{ key: "video", type: "video", mimeType: "video/mp4" }]);
  assert.deepEqual(plugin.buildContentRequest({ artifactKey: "video", data: done, clientRequest: { method: "GET" } }), { url: "https://cdn/v.mp4", method: "GET", credentialless: true });
  assert.deepEqual(native.h3TaskStatus({}, { task_id: "task_x", status: "IN_PROGRESS", data: { task_id: "mm1" } }), { task: { id: "task_x", status: "running" } });
});

test("errors come back in MiniMax's typed format", () => {
  assert.deepEqual(native.error({ path: "/v1/images/generations" }, { httpStatus: 400, message: "bad", requestId: "r" }), {
    type: "error",
    error: { type: "bad_request_error", message: "bad", http_code: "400" },
    request_id: "r",
  });
  assert.equal(native.error({}, { httpStatus: 402, message: "m" }).error.type, "insufficient_balance_error");
  assert.equal(native.error({}, { httpStatus: 503, message: "m" }).error.type, "server_error");
});

function video(model, value) {
  return protocols.openai_video.decodeRequest(jsonCtx(value, { model: model }));
}

test("each H3 video model has its own resolutions and price profile", () => {
  const profile = (model) => meta.usageProfiles.find((p) => p.models.includes(model));
  assert.deepEqual(profile("MiniMax-H3").schema.resolution.enum, ["480P", "768P", "2K"]);
  assert.deepEqual(profile("MiniMax-H3-MG").schema.resolution.enum, ["768P", "2K"]);
  for (const model of FAST) assert.deepEqual(profile(model).schema.resolution.enum, model.startsWith("MiniMax-H3-Max") ? ["480P", "768P", "1080P"] : ["480P", "768P"]);
  assert.deepEqual(meta.usageSchema.resolution.enum, ["480P", "768P", "1080P", "2K"]);
  for (const model of FAST) {
    const intent = video(model, { prompt: "A fox", seconds: 6, size: "480P" });
    const request = plugin.buildSubmitRequest(driver(intent));
    assert.equal(request.url, BASE + "/v2/video_generation");
    assert.deepEqual(request.body, { model: model, content: [{ type: "text", text: "A fox" }], resolution: "480P", duration: 6, ratio: "16:9" });
    const reserved = { seconds: 6, resolution: "480P", input_images: 0, billable_input_images: 0, input_video_seconds: 0 };
    if (model === "MiniMax-H3-Max-Turbo") reserved.video_mode = "standard";
    assert.deepEqual(plugin.extractUsage(driver(intent)), reserved);
    assert.equal(plugin.buildSubmitRequest(driver(video(model, { prompt: "x" }))).body.resolution, "768P");
    assert.throws(() => video(model, { prompt: "x", size: "2K" }), /resolution must be 480P or 768P/);
  }
  assert.throws(() => video("MiniMax-H3", { prompt: "x", size: "1080P" }), /resolution must be 480P or 768P or 2K/);
});

test("MiniMax-H3 takes 480P; H3-MG renders 768P or 2K", () => {
  const intent = video("MiniMax-H3", { prompt: "A fox", seconds: 6, size: "480P" });
  assert.equal(plugin.buildSubmitRequest(driver(intent)).body.resolution, "480P");
  assert.deepEqual(plugin.extractUsage(driver(intent)), { seconds: 6, resolution: "480P", input_images: 0, billable_input_images: 0, input_video_seconds: 0 });
  assert.throws(() => video("MiniMax-H3-MG", { prompt: "x", size: "480P" }), /MiniMax-H3-MG resolution must be 768P or 2K/);
  const mg = video("MiniMax-H3-MG", { prompt: "A fox", seconds: 4, size: "2K" });
  assert.deepEqual(plugin.buildSubmitRequest(driver(mg)).body, { model: "MiniMax-H3-MG", content: [{ type: "text", text: "A fox" }], resolution: "2K", duration: 4, ratio: "16:9" });
  assert.deepEqual(plugin.extractUsage(driver(mg)), { seconds: 4, resolution: "2K", input_images: 0, billable_input_images: 0, input_video_seconds: 0, video_mode: "standard" });
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-MG", { prompt: "x" }))).body.resolution, "768P");
});

test("H3-Max-Turbo and H3-MG report the task type their price depends on", () => {
  const refs = (count) => [{ type: "text", text: "x" }].concat(Array.from({ length: count }, (_, i) => ({ type: "image_url", image_url: { url: "https://img.example/" + i + ".png" }, role: "reference_image" })));
  const usage = (model, content) => plugin.extractUsage(driver(native.createH3Task(jsonCtx({ model: model, content: content, duration: 5, resolution: "768P" }))));
  const frame = [{ type: "text", text: "x" }, { type: "image_url", image_url: { url: "https://img.example/f.png" }, role: "first_frame" }];
  const withVideo = [{ type: "text", text: "x" }, { type: "video_url", video_url: { url: "https://v.example/a.mp4" }, role: "reference_video" }];
  const withAudio = [{ type: "text", text: "x" }, { type: "audio_url", audio_url: { url: "https://v.example/a.mp3" }, role: "reference_audio" }];
  // Text and frame images are the standard task; the first 2 images are free on Max-Turbo.
  assert.deepEqual(usage("MiniMax-H3-Max-Turbo", frame), { seconds: 5, resolution: "768P", input_images: 1, billable_input_images: 0, input_video_seconds: 0, video_mode: "standard" });
  assert.deepEqual(usage("MiniMax-H3-Max-Turbo", refs(9)), { seconds: 5, resolution: "768P", input_images: 9, billable_input_images: 7, input_video_seconds: 0, video_mode: "reference" });
  assert.deepEqual(usage("MiniMax-H3-Max-Turbo", withVideo), { seconds: 5, resolution: "768P", input_images: 0, billable_input_images: 0, input_video_seconds: 15, video_mode: "reference" });
  assert.equal(usage("MiniMax-H3-Max-Turbo", withAudio).video_mode, "reference");
  // H3-MG charges no input image.
  assert.deepEqual(usage("MiniMax-H3-MG", refs(9)), { seconds: 5, resolution: "768P", input_images: 9, billable_input_images: 0, input_video_seconds: 0, video_mode: "reference" });
  assert.equal(usage("MiniMax-H3-MG", frame).video_mode, "standard");
  // The other models have one price per resolution and report no task type.
  for (const model of ["MiniMax-H3", "MiniMax-H3-Highspeed", "MiniMax-H3-Lite", "MiniMax-H3-Max", "MiniMax-H3-NC"]) assert.equal(usage(model, withVideo).video_mode, undefined, model);
  // Settlement leaves the reserved task type in place and recounts the charged images.
  const done = { task: { status: "succeeded", resolution: "768P", usage: { output_seconds: 5, input_image_count: 9, input_seconds: 0 } } };
  assert.deepEqual(plugin.extractUsageOnComplete({ model: "MiniMax-H3-Max-Turbo", upstreamModel: "MiniMax-H3-Max-Turbo" }, {}, done), { resolution: "768P", seconds: 5, input_images: 9, input_video_seconds: 0, billable_input_images: 7 });
  assert.equal(plugin.extractUsageOnComplete({ model: "MiniMax-H3-MG", upstreamModel: "MiniMax-H3-MG" }, {}, done).billable_input_images, 0);
  // The profiles declare the field with both values in their examples.
  for (const model of ["MiniMax-H3-Max-Turbo", "MiniMax-H3-MG"]) {
    const profile = meta.usageProfiles.find((p) => p.models.includes(model));
    assert.deepEqual(profile.models, [model]);
    assert.deepEqual(profile.schema.video_mode.enum, ["standard", "reference"]);
    assert.deepEqual([...new Set(profile.examples.map((e) => e.facts.video_mode))].sort(), ["reference", "standard"]);
  }
  // A listed client model decides, so an alias follows the upstream model.
  const alias = protocols.openai_video.decodeRequest(jsonCtx({ prompt: "x" }, { model: "fast-video", upstreamModel: "MiniMax-H3-Max-Turbo" }));
  assert.equal(plugin.extractUsage(driver(alias, { model: "fast-video", upstreamModel: "MiniMax-H3-Max-Turbo" })).video_mode, "standard");
  const mapped = video("MiniMax-H3-Lite", { prompt: "x" });
  assert.equal(plugin.extractUsage(driver(mapped, { model: "MiniMax-H3-Lite", upstreamModel: "MiniMax-H3-MG" })).video_mode, undefined);
});

test("H3-Max-Turbo follows H3-Max's rules; H3-NC follows H3-Lite's", () => {
  assert.throws(() => video("MiniMax-H3-Max-Turbo", { prompt: "x", seconds: 4 }), /MiniMax-H3-Max-Turbo duration must be an integer between 5 and 15/);
  const intent = video("MiniMax-H3-Max-Turbo", { prompt: "x", seconds: 5, metadata: { extra: { prompt_expansion_mode: "disabled" } } });
  assert.deepEqual(plugin.buildSubmitRequest(driver(intent)).body.extra, { prompt_expansion_mode: "disabled" });
  assert.throws(() => video("MiniMax-H3-NC", { prompt: "x", metadata: { extra: { prompt_expansion_mode: "quality" } } }), /MiniMax-H3-Max and MiniMax-H3-Max-Turbo only/);
  assert.doesNotThrow(() => video("MiniMax-H3-NC", { prompt: "x", seconds: 4 }));
  assert.doesNotThrow(() => video("MiniMax-H3-MG", { prompt: "x", seconds: 4 }));
  const refs = { prompt: "x", metadata: { reference_audio: "https://a/a.mp3" } };
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-NC", refs))).body.ratio, "16:9");
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-MG", refs))).body.ratio, "adaptive");
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-Max-Turbo", refs))).body.ratio, "adaptive");
});

test("1080P is reserved and settled only for Max and Max-Turbo", () => {
  for (const model of VIDEO) {
    if (!model.startsWith("MiniMax-H3-Max")) {
      assert.throws(() => video(model, { prompt: "x", resolution: "1080P" }), /resolution/);
      continue;
    }
    const response = protocols.openai_responses.decodeRequest(jsonCtx({ model, input: "x", resolution: "1080P", seconds: 5 }));
    assert.equal(plugin.buildSubmitRequest(driver(response)).body.resolution, "1080P");
    assert.throws(() => plugin.buildSubmitRequest(driver(response, { baseUrl: "https://api.minimaxi.com" })), /international/);
    for (const kind of ["vendor", "new_api"]) {
      for (const intent of [video(model, { prompt: "x", seconds: 5, size: "1920x1080" }),
        video(model, { prompt: "x", seconds: 5, resolution: "1080p", metadata: { reference_video: "https://example.com/a.mp4" } }),
        native.createH3Task(jsonCtx({ model, duration: 5, resolution: "1080P", content: [{ type: "text", text: "x" }] }))]) {
        const ctx = driver(intent, { baseUrl: "https://api.minimax.io", upstream: { kind } });
        const facts = plugin.extractUsage(ctx);
        assert.equal(facts.resolution, "1080P");
        assert.equal(plugin.buildSubmitRequest(ctx).body.resolution, "1080P");
        if (model.endsWith("Turbo")) assert.equal(facts.video_mode, facts.input_video_seconds ? "reference" : "standard");
        const final = plugin.extractUsageOnComplete(ctx, {}, { task: { resolution: "1080p", usage: { output_seconds: 5, input_image_count: 3, input_seconds: 2 } } });
        assert.equal(final.resolution, "1080P");
        assert.equal(final.billable_input_images, 1);
        assert.equal(final.input_video_seconds, 2);
      }
    }
  }
});

test("H3-Max starts at 5 seconds and takes extra options", () => {
  assert.throws(() => video("MiniMax-H3-Max", { prompt: "x", seconds: 4 }), /MiniMax-H3-Max duration must be an integer between 5 and 15/);
  assert.doesNotThrow(() => video("MiniMax-H3-Lite", { prompt: "x", seconds: 4 }));
  const intent = video("MiniMax-H3-Max", { prompt: "x", seconds: 5, metadata: { extra: { prompt_expansion_mode: "quality" } } });
  assert.deepEqual(plugin.buildSubmitRequest(driver(intent)).body.extra, { prompt_expansion_mode: "quality" });
  assert.throws(() => video("MiniMax-H3-Max", { prompt: "x", metadata: { extra: { prompt_expansion_mode: "balance" } } }), /prompt_expansion_mode/);
  assert.throws(() => video("MiniMax-H3-Max", { prompt: "x", metadata: { extra: { seed: 1 } } }), /extra.seed/);
  assert.throws(() => video("MiniMax-H3", { prompt: "x", metadata: { extra: { prompt_expansion_mode: "quality" } } }), /MiniMax-H3-Max and MiniMax-H3-Max-Turbo only/);
  assert.throws(() => native.createH3Task(jsonCtx({ model: "MiniMax-H3-Max", content: [{ type: "text", text: "x" }], duration: 4 })), /between 5 and 15/);
});

test("H3-Lite reference videos get a concrete ratio; frames stay adaptive", () => {
  const refs = { prompt: "x", metadata: { reference_audio: "https://a/a.mp3" } };
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-Lite", refs))).body.ratio, "16:9");
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-Highspeed", refs))).body.ratio, "adaptive");
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-Lite", { prompt: "x", image: "https://a/f.png" }))).body.ratio, "adaptive");
  assert.equal(plugin.buildSubmitRequest(driver(video("MiniMax-H3-Lite", { prompt: "x", metadata: Object.assign({ ratio: "9:16" }, refs.metadata) }))).body.ratio, "9:16");
});

test("native requests without a resolution reserve each model's dearest", () => {
  const usage = (model) => plugin.extractUsage(driver(native.createH3Task(jsonCtx({ model: model, content: [{ type: "text", text: "x" }] }))));
  assert.deepEqual(usage("MiniMax-H3"), { seconds: 15, resolution: "2K", input_images: 0, billable_input_images: 0, input_video_seconds: 0 });
  assert.deepEqual(usage("MiniMax-H3-Lite"), { seconds: 15, resolution: "768P", input_images: 0, billable_input_images: 0, input_video_seconds: 0 });
});

test("completion settles on resolutions the model renders", () => {
  const done = (resolution, seconds) => ({ task: { status: "succeeded", resolution: resolution, usage: { output_seconds: seconds } } });
  const settle = (model, body) => plugin.extractUsageOnComplete({ model: model, upstreamModel: model }, {}, body);
  assert.deepEqual(settle("MiniMax-H3-Highspeed", done("480P", 6)), { resolution: "480P", seconds: 6 });
  assert.deepEqual(settle("MiniMax-H3", done("480P", 6)), { resolution: "480P", seconds: 6 });
  assert.deepEqual(settle("MiniMax-H3-MG", done("480P", 6)), { seconds: 6 });
  assert.deepEqual(settle("MiniMax-H3-Max", done("768P", 4)), { resolution: "768P" });
});

test("a mapped video alias follows the upstream model's rules", () => {
  const intent = protocols.openai_video.decodeRequest(jsonCtx({ prompt: "x", size: "480P" }, { model: "cheap-video", upstreamModel: "MiniMax-H3-Lite" }));
  const request = plugin.buildSubmitRequest(driver(intent, { model: "cheap-video", upstreamModel: "MiniMax-H3-Lite" }));
  assert.equal(request.body.model, "MiniMax-H3-Lite");
  assert.equal(request.body.resolution, "480P");
});

test("meta is a JSON object literal the marketplace can read without running the plugin", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
  const start = source.indexOf("export const meta = ") + "export const meta = ".length;
  const literal = source.slice(start, source.indexOf(";\n", start));
  assert.deepEqual(JSON.parse(literal), JSON.parse(JSON.stringify(meta)));
});

test("code never references meta, so the gateway can read it statically", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
  const rest = src.slice(src.indexOf("\n};\n", src.indexOf("export const meta = {")));
  const before = src.slice(0, src.indexOf("export const meta = {"));
  for (const part of [before, rest]) assert.doesNotMatch(part, /(^|[^A-Za-z0-9_$.])meta([^A-Za-z0-9_$]|$)/m);
  assert.ok(before.includes("export const PLUGIN_KEY = " + JSON.stringify(meta.key) + ";"));
});

test("CHANGELOG files describe exactly this version and key", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const name of ["CHANGELOG.md", "CHANGELOG.zh-CN.md"]) {
    const text = await readFile(new URL("../" + name, import.meta.url), "utf8");
    assert.match(text, new RegExp("\\nversion: " + meta.version.replace(/\./g, "\\.") + "\\n"), name);
    assert.match(text, new RegExp("\\nplugin: " + meta.key + "\\n"), name);
    const sections = text.match(/^## \[[^\]]+\]/gm);
    assert.deepEqual(sections, ["## [" + meta.version + "]"], name);
  }
});
