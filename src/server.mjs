import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod/v4";
import { hostAlias, loadHosts } from "./hosts.mjs";
import { checkConnection, getHostInfo } from "./ssh.mjs";

function toolResult(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    ...(payload.ok === false ? { isError: true } : {}),
  };
}

function createServer(hosts) {
  const server = new McpServer({ name: "ssh-mcp", version: "0.1.0" });
  const inputSchema = z.strictObject({ alias: hostAlias });
  const annotations = { readOnlyHint: true };

  server.registerTool("list_hosts", {
    description: "列出本机清单中可由本 MCP 查询的 SSH 主机别名。",
    inputSchema: z.strictObject({}),
    annotations,
  }, async () => toolResult({ hosts: [...hosts.values()] }));

  for (const [name, description, handler] of [
    ["check_connection", "检查指定 SSH 别名是否能够完成认证和执行连通性探测。", checkConnection],
    ["get_host_info", "读取指定 SSH 主机的操作系统名称和 CPU 架构。", getHostInfo],
  ]) {
    server.registerTool(name, { description, inputSchema, annotations }, async ({ alias }) => {
      if (!hosts.has(alias)) return toolResult({ ok: false, reason: "unknown_alias" });
      return toolResult({ alias, ...await handler(alias) });
    });
  }
  return server;
}

try {
  const file = process.env.SSH_MCP_CONFIG_FILE ?? new URL("../hosts.json", import.meta.url);
  const hosts = loadHosts(file);
  serveStdio(() => createServer(hosts));
} catch (error) {
  process.stderr.write(`[ssh-mcp] ${error.message}\n`);
  process.exitCode = 1;
}
