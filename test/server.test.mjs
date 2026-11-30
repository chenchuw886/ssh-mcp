import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

test("registers read-only tools and probes only configured aliases", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "ssh-mcp-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const config = join(directory, "hosts.json");
  await writeFile(config, JSON.stringify({
    hosts: [{ alias: "demo-npu" }, { alias: "demo-offline" }],
  }));
  await writeFile(join(directory, "ssh"), `#!/bin/sh
while [ "$1" != "--" ]; do
  [ "$#" -gt 0 ] || exit 40
  shift
done
shift
[ "$#" -eq 2 ] || exit 41
case "$1" in
  demo-npu) ;;
  demo-offline) printf '%s\\n' 'simulated private SSH diagnostics' >&2; exit 255 ;;
  *) exit 42 ;;
esac
case "$2" in
  true) exit 0 ;;
  'uname -sm') printf 'Linux aarch64\\n' ;;
  *) exit 43 ;;
esac
`, { mode: 0o700 });

  const client = new Client({ name: "ssh-mcp-test", version: "0.1.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../src/server.mjs", import.meta.url))],
    env: {
      PATH: [directory, process.env.PATH ?? ""].join(delimiter),
      SSH_MCP_CONFIG_FILE: config,
    },
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(({ name }) => name).sort(), ["check_connection", "get_host_info", "list_hosts"]);
    assert.ok(tools.every(({ annotations }) => annotations.readOnlyHint));

    const call = (name, args = {}) => client.callTool({ name, arguments: args });
    const payload = (result) => JSON.parse(result.content[0].text);
    assert.deepEqual(payload(await call("list_hosts")), { hosts: [{ alias: "demo-npu" }, { alias: "demo-offline" }] });
    assert.deepEqual(payload(await call("check_connection", { alias: "demo-npu" })), {
      alias: "demo-npu", ok: true, connected: true,
    });
    assert.deepEqual(payload(await call("get_host_info", { alias: "demo-npu" })), {
      alias: "demo-npu", ok: true, os: "Linux", architecture: "aarch64",
    });

    const unknown = await call("check_connection", { alias: "unlisted-host" });
    assert.equal(unknown.isError, true);
    assert.equal(payload(unknown).reason, "unknown_alias");
    assert.equal((await call("check_connection", { alias: "-V" })).isError, true);
    const offline = await call("check_connection", { alias: "demo-offline" });
    assert.equal(payload(offline).reason, "ssh_failed");
    assert.doesNotMatch(JSON.stringify(offline), /simulated private SSH diagnostics/);
  } finally {
    await client.close();
  }
});
