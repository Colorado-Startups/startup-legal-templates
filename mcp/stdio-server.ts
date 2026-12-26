#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Local line-delimited JSON-RPC 2.0 stdio transport for the read-only Startup Legal Templates MCP server.

import process from "node:process";
import readline from "node:readline";
import { createHandlers, handleRpcRaw, PROTOCOL_VERSIONS, type RpcSessionContext } from "./core.js";

const handlers = createHandlers();
const sessionContext: RpcSessionContext = { protocolVersion: PROTOCOL_VERSIONS[0] };

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  const answer = handleRpcRaw(line, handlers, sessionContext);
  if (answer !== null) process.stdout.write(`${answer}\n`);
});
