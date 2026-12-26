// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import {
  INSTRUCTIONS,
  PROTOCOL_VERSIONS,
  SERVER_INFO,
  assertCleanMcpMetadata,
  createHandlers,
  handleRpcMessage,
  handleRpcRaw,
  negotiateProtocolVersion,
  toolDefinitions,
  validateMcpCopy,
} from "../dist/mcp/core.js";
import {
  BASELINE,
  ENTITY_FORMS,
  ENTITY_MATRIX,
  PRODUCT_NOTICES,
  TEMPLATES,
  TEMPLATE_PART_TOKENS,
  TEMPLATE_TEXT,
  tokensOf,
} from "../dist/packages/index.js";

const ROOT = resolve(import.meta.dirname, "..");
const STDIO_SERVER = join(ROOT, "dist", "mcp", "stdio-server.js");
const EXPECTED_TOOLS = [
  "calculate_83b_deadline",
  "compare_entities",
  "evaluate_checklist",
  "get_template",
  "search_templates",
];

function callRpc(message, handlers = createHandlers(), ctx = undefined) {
  const raw = handleRpcMessage(message, handlers, ctx);
  return raw === null ? null : JSON.parse(raw);
}

function callTool(name, args = {}, handlers = createHandlers(), ctx = undefined) {
  const reply = callRpc(
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    },
    handlers,
    ctx,
  );
  assert.ok(reply && reply.result, `expected result for ${name}: ${JSON.stringify(reply)}`);
  return reply.result;
}

function runStdioSession(lines) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [STDIO_SERVER], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      const parsed = stdout
        .split("\n")
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));
      resolvePromise({ code, stderr, replies: parsed });
    });
    for (const line of lines) {
      child.stdin.write(typeof line === "string" ? `${line}\n` : `${JSON.stringify(line)}\n`);
    }
    child.stdin.end();
  });
}

test("mcp/core.ts and dist/mcp/core.d.ts stay pure and Worker-portable (zero node:* imports)", () => {
  const coreSrc = readFileSync(join(ROOT, "mcp", "core.ts"), "utf8");
  assert.equal(/from\s+["']node:/.test(coreSrc), false, "mcp/core.ts imports node:*");
  assert.equal(/import\s+["']node:/.test(coreSrc), false, "mcp/core.ts imports node:*");
  assert.equal(
    /\bprocess\.(?:env|exit|cwd|argv|platform|nextTick|stdout|stderr|stdin)\b/.test(coreSrc),
    false,
    "mcp/core.ts references process.*",
  );
  assert.equal(
    /\bBuffer\.(?:from|alloc|isBuffer)\b/.test(coreSrc),
    false,
    "mcp/core.ts references Buffer.*",
  );

  const coreDts = readFileSync(join(ROOT, "dist", "mcp", "core.d.ts"), "utf8");
  assert.equal(/node:/.test(coreDts), false, "dist/mcp/core.d.ts references node:");
});

test("protocol negotiation, initialize, server/discover, ping, tools/list, and JSON-RPC error semantics", () => {
  assert.equal(negotiateProtocolVersion("2024-11-05"), "2024-11-05");
  assert.equal(negotiateProtocolVersion("2026-07-28"), "2026-07-28");
  assert.equal(negotiateProtocolVersion("1999-01-01"), "2026-07-28");
  assert.equal(negotiateProtocolVersion(undefined), "2026-07-28");

  const ctx = { protocolVersion: PROTOCOL_VERSIONS[0] };
  for (const version of PROTOCOL_VERSIONS) {
    const init = callRpc(
      {
        jsonrpc: "2.0",
        id: version,
        method: "initialize",
        params: { protocolVersion: version, capabilities: {}, clientInfo: { name: "test", version: "1" } },
      },
      undefined,
      ctx,
    );
    assert.equal(init.result.protocolVersion, version);
    assert.equal(ctx.protocolVersion, version);
    assert.equal(init.result.serverInfo.name, "startup-legal-templates");
    assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } });
    assert.ok(init.result.instructions.includes(PRODUCT_NOTICES.shortLine));
    assert.ok(init.result.instructions.includes(PRODUCT_NOTICES.connectorInstructions[0]));
    assert.ok(init.result.instructions.includes(PRODUCT_NOTICES.connectorInstructions[1]));
    assert.ok(INSTRUCTIONS.length < 2000);
  }

  const initFallback = callRpc(
    { jsonrpc: "2.0", id: "fallback", method: "initialize", params: { protocolVersion: "2020-01-01" } },
    undefined,
    ctx,
  );
  assert.equal(initFallback.result.protocolVersion, "2026-07-28");
  assert.equal(ctx.protocolVersion, "2026-07-28");

  const discover = callRpc({ jsonrpc: "2.0", id: "disc", method: "server/discover" });
  assert.equal(discover.result.resultType, "complete");
  assert.equal(discover.result.cacheScope, "public");
  assert.equal(discover.result.ttlMs, 300_000);
  assert.deepEqual(discover.result.supportedVersions, [...PROTOCOL_VERSIONS]);
  assert.deepEqual(discover.result._meta["io.modelcontextprotocol/serverInfo"], SERVER_INFO);

  // 2026-07-28 shapes vs legacy <= 2025-11-25 shapes
  const ping2026 = callRpc({ jsonrpc: "2.0", id: 1, method: "ping" }, undefined, "2026-07-28");
  const list2026 = callRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, undefined, "2026-07-28");
  assert.equal(ping2026.result.resultType, "complete");
  assert.equal(list2026.result.resultType, "complete");
  assert.equal(list2026.result.ttlMs, 300_000);
  assert.equal(list2026.result.cacheScope, "public");

  const ping2025 = callRpc({ jsonrpc: "2.0", id: 1, method: "ping" }, undefined, "2025-11-25");
  const list2025 = callRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, undefined, "2025-11-25");
  assert.deepEqual(ping2025.result, {});
  assert.equal(list2025.result.resultType, undefined);

  // Notifications
  assert.equal(callRpc({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.equal(callRpc({ jsonrpc: "2.0", method: "initialized" }), null);
  assert.equal(callRpc({ jsonrpc: "2.0", method: "notifications/cancelled" }), null);
  assert.equal(callRpc({ jsonrpc: "2.0", method: "ping" }), null);

  // Errors
  assert.equal(JSON.parse(handleRpcRaw("{not-json")).error.code, -32700);
  assert.equal(JSON.parse(handleRpcRaw("123")).error.code, -32600);
  assert.equal(callRpc({ jsonrpc: "1.0", id: 1, method: "ping" }).error.code, -32600);
  assert.equal(callRpc({ jsonrpc: "2.0", id: {}, method: "ping" }).error.code, -32600);
  assert.equal(callRpc({ jsonrpc: "2.0", id: 1, method: "ping", params: [] }).error.code, -32602);
  assert.equal(callRpc({ jsonrpc: "2.0", id: 1, method: "does/not/exist" }).error.code, -32601);

  for (const badName of ["", "unknown_tool", "__proto__", "constructor", "toString"]) {
    const res = callRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: badName } });
    assert.equal(res.error.code, -32602, `expected -32602 for tool name ${JSON.stringify(badName)}`);
  }
  const badArgs = callRpc({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "search_templates", arguments: ["not-an-object"] },
  });
  assert.equal(badArgs.error.code, -32602);

  // Batches
  const mixedBatch = JSON.parse(
    handleRpcRaw(
      JSON.stringify([
        { jsonrpc: "2.0", id: 1, method: "ping" },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        1,
        { jsonrpc: "2.0", id: 2, method: "tools/list" },
      ]),
    ),
  );
  assert.equal(mixedBatch.length, 3);
  assert.equal(mixedBatch[0].id, 1);
  assert.equal(mixedBatch[1].error.code, -32600);
  assert.equal(mixedBatch[2].id, 2);

  const notifOnlyBatch = handleRpcRaw(
    JSON.stringify([{ jsonrpc: "2.0", method: "notifications/initialized" }]),
  );
  assert.equal(notifOnlyBatch, null);
  assert.equal(JSON.parse(handleRpcRaw("[]")).error.code, -32600);
});

test("all 5 tools declare strict read-only annotations and clean A9 metadata", () => {
  assert.deepEqual(toolDefinitions.map((t) => t.name).sort(), EXPECTED_TOOLS);
  for (const tool of toolDefinitions) {
    assert.equal(tool.annotations.readOnlyHint, true, `${tool.name}: readOnlyHint`);
    assert.equal(tool.annotations.destructiveHint, false, `${tool.name}: destructiveHint`);
    assert.equal(tool.annotations.idempotentHint, true, `${tool.name}: idempotentHint`);
    assert.equal(tool.annotations.openWorldHint, false, `${tool.name}: openWorldHint`);
  }
  assert.deepEqual(assertCleanMcpMetadata(), []);
  assert.deepEqual(validateMcpCopy(SERVER_INFO.title), []);
  // Sanity-check guard catches banned terms
  assert.ok(validateMcpCopy("This form is safe and verified.").length >= 2);
});

test("search_templates filters cleanly, excludes held-back, and includes verbatim notices", () => {
  const res = callTool("search_templates", { limit: 76 });
  assert.equal(res.isError, undefined);
  assert.equal(res.resultType, "complete");
  assert.ok(res.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.equal(res.structuredContent.notice, PRODUCT_NOTICES.shortLine);
  assert.equal(res.structuredContent.templateListNotice, BASELINE.template_notice);
  assert.equal(res.structuredContent.licenceNotice, PRODUCT_NOTICES.templateLicenceLine);
  assert.equal(res.structuredContent.totalMatched, 76);
  assert.equal(res.structuredContent.returned, 76);
  assert.equal(res.structuredContent.bundledFormsPinnedCount, 10);
  for (const entry of res.structuredContent.templates) {
    assert.ok(!entry.filePath.includes("held-back"), `leaked held-back: ${entry.filePath}`);
    assert.ok(!entry.filePath.endsWith("README.md"), `leaked README: ${entry.filePath}`);
    assert.notEqual(entry.filePath, "bundled-forms.md");
  }

  const filtered = callTool("search_templates", {
    path: "startup-raises",
    entity: "delaware-corporation",
    level: "federal",
    limit: 5,
  });
  assert.ok(filtered.structuredContent.returned > 0);
  assert.ok(filtered.structuredContent.returned <= 5);
  assert.ok(filtered.structuredContent.templates.every((t) => t.path === "startup-raises"));

  const byQuery = callTool("search_templates", { query: "raise/safe" });
  assert.equal(byQuery.structuredContent.templates[0]?.id, "raise/safe");

  const badLimit = callTool("search_templates", { limit: 0 });
  assert.equal(badLimit.isError, true);
  assert.ok(badLimit.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.deepEqual(validateMcpCopy(badLimit.structuredContent.error), []);

  const badPath = callTool("search_templates", { path: "not-a-path" });
  assert.equal(badPath.isError, true);
  assert.deepEqual(validateMcpCopy(badPath.structuredContent.error), []);

  const unknownKey = callTool("search_templates", { limti: 2 });
  assert.equal(unknownKey.isError, true);
  assert.match(unknownKey.structuredContent.error, /limti/);
  assert.deepEqual(validateMcpCopy(unknownKey.structuredContent.error), []);
});

test("get_template paginates with maxTokens, attaches notices, and rejects held-back/traversal", () => {
  const byId = callTool("get_template", { id: "founders/founders-agreement" });
  const byPath = callTool("get_template", { id: "founders/founders-agreement.md" });
  assert.equal(byId.isError, undefined);
  assert.ok(byId.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.equal(byId.structuredContent.notice, PRODUCT_NOTICES.shortLine);
  assert.equal(byId.structuredContent.templateCardNotice, BASELINE.template_card_notice);
  assert.equal(byId.structuredContent.licenceNotice, PRODUCT_NOTICES.templateLicenceLine);
  assert.equal(byId.structuredContent.text, byPath.structuredContent.text);
  assert.ok(byId.structuredContent.tokens <= TEMPLATE_PART_TOKENS);

  const longest = TEMPLATES.reduce((best, cur) => (cur.tokens > best.tokens ? cur : best));
  const first = callTool("get_template", { id: longest.id, part: 1, maxTokens: 500 });
  assert.ok(first.structuredContent.parts > 1);
  const chunks = [first.structuredContent.text];
  let next = first.structuredContent.nextPart;
  while (next !== null) {
    const chunk = callTool("get_template", { id: longest.id, part: next, maxTokens: 500 });
    assert.equal(chunk.isError, undefined);
    assert.equal(chunk.structuredContent.part, next);
    assert.ok(chunk.structuredContent.tokens <= 500);
    chunks.push(chunk.structuredContent.text);
    next = chunk.structuredContent.nextPart;
  }
  assert.equal(chunks.join(""), TEMPLATE_TEXT[longest.filePath]);

  const outOfRange = callTool("get_template", {
    id: longest.id,
    part: first.structuredContent.parts + 1,
    maxTokens: 500,
  });
  assert.equal(outOfRange.isError, true);
  assert.match(outOfRange.structuredContent.error, /1\.\./);

  for (const blocked of [
    "held-back/equity-incentive-plan",
    "held-back/equity-incentive-plan.md",
    "../templates/held-back/equity-incentive-plan.md",
    "/etc/passwd",
    "templates\\held-back\\equity-incentive-plan.md",
    "equity-incentive-plan",
  ]) {
    const res = callTool("get_template", { id: blocked });
    assert.equal(res.isError, true, `expected rejection for ${blocked}`);
    assert.ok(res.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
    assert.deepEqual(validateMcpCopy(res.structuredContent.error), []);
  }

  for (const badId of ["", "does-not-exist", "__proto__", "constructor", "toString"]) {
    const res = callTool("get_template", { id: badId });
    assert.equal(res.isError, true, `expected error for ${badId}`);
  }
  assert.equal(callTool("get_template", { id: "raise/safe", part: 0 }).isError, true);
  assert.equal(callTool("get_template", { id: "raise/safe", maxTokens: 100 }).isError, true);
  const unknownGetKey = callTool("get_template", { id: "raise/safe", prt: 1 });
  assert.equal(unknownGetKey.isError, true);
  assert.match(unknownGetKey.structuredContent.error, /prt/);
  assert.deepEqual(validateMcpCopy(unknownGetKey.structuredContent.error), []);
});

test("evaluate_checklist stays compact by default, paginates items, and guards invalid today (issue #13)", () => {
  const summaryRes = callTool("evaluate_checklist", {
    entityType: "colorado-llc",
    formationDate: "2026-06-01",
    reportMonth: 6,
    today: "2026-12-26",
    notApplicableItemIds: ["founders.section-83b-election"],
    matches: [
      {
        itemId: "formation.formation-document",
        documentId: "doc-1",
        name: "Articles of Organization",
        signed: "yes",
        date: "2026-06-01",
      },
    ],
  });
  assert.equal(summaryRes.isError, undefined);
  assert.ok(summaryRes.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.equal(summaryRes.structuredContent.notice, PRODUCT_NOTICES.shortLine);
  assert.equal(summaryRes.structuredContent.deadlineWarning, PRODUCT_NOTICES.deadlineWarning);
  assert.equal(summaryRes.structuredContent.entityLabel, "Colorado LLC");
  assert.equal(summaryRes.structuredContent.counts.in_place, 1);
  assert.equal(summaryRes.structuredContent.counts.not_applicable, 1);
  assert.equal(summaryRes.structuredContent.items, undefined);
  assert.ok(tokensOf(summaryRes.content[0].text) < TEMPLATE_PART_TOKENS);

  const paged = callTool("evaluate_checklist", {
    entityType: "delaware-c-corporation",
    formationDate: "2026-01-15",
    today: "2026-12-26",
    stage: "formation",
    limit: 5,
    offset: 0,
  });
  assert.equal(paged.isError, undefined);
  assert.ok(Array.isArray(paged.structuredContent.items));
  assert.equal(paged.structuredContent.items.length, 5);
  assert.equal(paged.structuredContent.nextOffset, 5);
  assert.ok(paged.structuredContent.items.every((item) => item.stage === "formation"));

  const badToday = callTool("evaluate_checklist", {
    entityType: "colorado-llc",
    today: "not-a-date",
  });
  assert.equal(badToday.isError, true);
  assert.ok(badToday.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.deepEqual(validateMcpCopy(badToday.structuredContent.error), []);

  assert.equal(callTool("evaluate_checklist", { entityType: "invalid-entity" }).isError, true);
  assert.equal(callTool("evaluate_checklist", { formationDate: "2026-02-30" }).isError, true);
  assert.equal(callTool("evaluate_checklist", { reportMonth: 13 }).isError, true);
  assert.equal(
    callTool("evaluate_checklist", { notApplicableItemIds: ["no.such-item"] }).isError,
    true,
  );
  assert.equal(
    callTool("evaluate_checklist", { matches: [{ itemId: "no.such-item" }] }).isError,
    true,
  );
  const unknownEvalKey = callTool("evaluate_checklist", { entityTyp: "colorado-llc" });
  assert.equal(unknownEvalKey.isError, true);
  assert.match(unknownEvalKey.structuredContent.error, /entityTyp/);
  assert.deepEqual(validateMcpCopy(unknownEvalKey.structuredContent.error), []);

  const unknownMatchKey = callTool("evaluate_checklist", {
    matches: [{ itemId: "formation.formation-document", docDate: "2026-06-01" }],
  });
  assert.equal(unknownMatchKey.isError, true);
  assert.match(unknownMatchKey.structuredContent.error, /docDate/);
  assert.deepEqual(validateMcpCopy(unknownMatchKey.structuredContent.error), []);
});

test("compare_entities returns 3 forms x 12 factors with tax disclosure and supports filtering", () => {
  const full = callTool("compare_entities");
  assert.equal(full.isError, undefined);
  assert.ok(full.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.ok(full.content[0].text.includes(PRODUCT_NOTICES.taxLawDisclosure));
  assert.equal(full.structuredContent.notice, PRODUCT_NOTICES.shortLine);
  assert.equal(full.structuredContent.taxLawDisclosure, PRODUCT_NOTICES.taxLawDisclosure);
  assert.equal(full.structuredContent.forms.length, ENTITY_FORMS.length);
  assert.equal(full.structuredContent.factorCount, ENTITY_MATRIX.length);
  assert.ok(full.structuredContent.citations.length > 0);

  const subset = callTool("compare_entities", {
    forms: ["co-llc", "de-corp"],
    factors: ["income-tax", "qsbs"],
  });
  assert.equal(subset.isError, undefined);
  assert.deepEqual(
    subset.structuredContent.forms.map((f) => f.id),
    ["co-llc", "de-corp"],
  );
  assert.equal(subset.structuredContent.factorCount, 2);
  assert.deepEqual(Object.keys(subset.structuredContent.factors[0].cells), ["co-llc", "de-corp"]);

  const duplicateForms = callTool("compare_entities", { forms: ["co-llc", "de-corp", "co-llc"] });
  assert.equal(duplicateForms.isError, true);
  assert.equal(duplicateForms.structuredContent.taxLawDisclosure, PRODUCT_NOTICES.taxLawDisclosure);
  assert.deepEqual(validateMcpCopy(duplicateForms.structuredContent.error), []);

  const badForms = callTool("compare_entities", { forms: [] });
  assert.equal(badForms.isError, true);
  assert.equal(badForms.structuredContent.taxLawDisclosure, PRODUCT_NOTICES.taxLawDisclosure);
  assert.deepEqual(validateMcpCopy(badForms.structuredContent.error), []);

  const unknownCompareKey = callTool("compare_entities", { form: ["co-llc"] });
  assert.equal(unknownCompareKey.isError, true);
  assert.match(unknownCompareKey.structuredContent.error, /form/);
  assert.equal(unknownCompareKey.structuredContent.taxLawDisclosure, PRODUCT_NOTICES.taxLawDisclosure);
  assert.deepEqual(validateMcpCopy(unknownCompareKey.structuredContent.error), []);

  assert.equal(callTool("compare_entities", { factors: ["unknown-factor"] }).isError, true);
});

test("calculate_83b_deadline computes IRC 7503 shifts and attaches all verbatim disclosures", () => {
  // 2027-01-15 + 30 = 2027-02-14 (Sun); 2027-02-15 is Presidents' Day -> 2027-02-16 (Tue)
  const shifted = callTool("calculate_83b_deadline", { eventDate: "2027-01-15" });
  assert.equal(shifted.isError, undefined);
  assert.ok(shifted.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
  assert.ok(shifted.content[0].text.includes(PRODUCT_NOTICES.taxLawDisclosure));
  assert.ok(shifted.content[0].text.includes(PRODUCT_NOTICES.deadlineWarning));
  assert.equal(shifted.structuredContent.notice, PRODUCT_NOTICES.shortLine);
  assert.equal(shifted.structuredContent.taxLawDisclosure, PRODUCT_NOTICES.taxLawDisclosure);
  assert.equal(shifted.structuredContent.deadlineWarning, PRODUCT_NOTICES.deadlineWarning);
  assert.equal(shifted.structuredContent.rawDay30, "2027-02-14");
  assert.equal(shifted.structuredContent.dueDate, "2027-02-16");
  assert.equal(shifted.structuredContent.shifted, true);
  assert.equal(shifted.structuredContent.shiftDays, 2);

  const unshifted = callTool("calculate_83b_deadline", { eventDate: "2026-11-02" });
  assert.equal(unshifted.isError, undefined);
  assert.equal(unshifted.structuredContent.dueDate, "2026-12-02");
  assert.equal(unshifted.structuredContent.shifted, false);
  assert.equal(unshifted.structuredContent.shiftDays, 0);

  const withExtra = callTool("calculate_83b_deadline", {
    eventDate: "2027-01-15",
    extraHolidays: ["2027-02-16"],
  });
  assert.equal(withExtra.structuredContent.dueDate, "2027-02-17");
  assert.equal(withExtra.structuredContent.shiftDays, 3);
  assert.deepEqual(withExtra.structuredContent.extraHolidaysApplied, ["2027-02-16"]);

  for (const badArgs of [
    {},
    { eventDate: "2026-02-30" },
    { eventDate: "bad" },
    { eventDate: "2027-01-15", extraHolidays: ["2027-13-01"] },
    { eventDate: "2027-01-15", extraHoliday: ["2027-02-16"] },
  ]) {
    const res = callTool("calculate_83b_deadline", badArgs);
    assert.equal(res.isError, true, `expected error for ${JSON.stringify(badArgs)}`);
    assert.ok(res.content[0].text.startsWith(PRODUCT_NOTICES.shortLine));
    assert.ok(res.content[0].text.includes(PRODUCT_NOTICES.taxLawDisclosure));
    assert.ok(res.content[0].text.includes(PRODUCT_NOTICES.deadlineWarning));
    assert.equal(res.structuredContent.taxLawDisclosure, PRODUCT_NOTICES.taxLawDisclosure);
    assert.equal(res.structuredContent.deadlineWarning, PRODUCT_NOTICES.deadlineWarning);
    assert.deepEqual(validateMcpCopy(res.structuredContent.error), []);
  }
});

test("stdio transport completes line-delimited round-trip across all 5 tools and batches cleanly", async () => {
  const { code, stderr, replies } = await runStdioSession([
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "stdio-test", version: "1" } },
    },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search_templates", arguments: { limit: 2 } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "get_template", arguments: { id: "raise/safe" } } },
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "evaluate_checklist", arguments: { entityType: "colorado-llc", today: "2026-12-26" } },
    },
    { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "compare_entities", arguments: { factors: ["qsbs"] } } },
    {
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: { name: "calculate_83b_deadline", arguments: { eventDate: "2027-01-15" } },
    },
    [
      { jsonrpc: "2.0", id: 8, method: "ping" },
      { jsonrpc: "2.0", method: "notifications/initialized" },
    ],
    "{malformed-json",
  ]);

  assert.equal(code, 0);
  assert.equal(stderr, "");
  assert.equal(replies.length, 9);
  assert.equal(replies[0].result.protocolVersion, "2025-11-25");
  assert.equal(replies[1].result.resultType, undefined);
  assert.deepEqual(replies[1].result.tools.map((t) => t.name).sort(), EXPECTED_TOOLS);
  for (let i = 2; i <= 6; i += 1) {
    assert.ok(
      replies[i].result.content[0].text.startsWith(PRODUCT_NOTICES.shortLine),
      `stdio reply ${i} missing shortLine`,
    );
  }
  assert.equal(replies[6].result.structuredContent.dueDate, "2027-02-16");
  assert.deepEqual(replies[7], [{ jsonrpc: "2.0", id: 8, result: {} }]);
  assert.equal(replies[8].error.code, -32700);
});
