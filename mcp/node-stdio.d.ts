// SPDX-License-Identifier: Apache-2.0
// Minimal module declarations for mcp/stdio-server.ts so the repository stays dependency-free
// without declaring a global `process` variable that could mask leaks in portable modules.

declare module "node:process" {
  interface NodeStdioProcess {
    readonly stdin: unknown;
    readonly stdout: { write(chunk: string): boolean };
    readonly stderr: { write(chunk: string): boolean };
    exitCode?: number;
  }
  const nodeProcess: NodeStdioProcess;
  export default nodeProcess;
}

declare module "node:readline" {
  interface ReadlineInterface {
    on(event: "line", callback: (line: string) => void): unknown;
    on(event: "close", callback: () => void): unknown;
  }
  interface ReadlineModule {
    createInterface(options: { input: unknown; crlfDelay?: number }): ReadlineInterface;
  }
  const nodeReadline: ReadlineModule;
  export default nodeReadline;
}
