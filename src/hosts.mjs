import { readFileSync } from "node:fs";
import { z } from "zod/v4";

export const hostAlias = z.string().max(253).regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/);

const hostConfig = z.strictObject({
  hosts: z.array(z.strictObject({
    alias: hostAlias,
    description: z.string().max(120).optional(),
  })),
});

export function loadHosts(file) {
  let contents;
  try {
    contents = readFileSync(file, "utf8");
  } catch {
    throw new Error("无法读取主机清单。请创建 hosts.json 或设置 SSH_MCP_CONFIG_FILE。");
  }

  let value;
  try {
    value = JSON.parse(contents);
  } catch {
    throw new Error("主机清单需要使用有效的 JSON。");
  }

  const parsed = hostConfig.safeParse(value);
  if (!parsed.success) {
    throw new Error("主机清单格式无效。请参考 hosts.example.json，并使用 SSH Host 别名。");
  }
  const result = new Map(parsed.data.hosts.map((host) => [host.alias, host]));
  if (result.size !== parsed.data.hosts.length) {
    throw new Error("主机清单包含重复别名。");
  }
  return result;
}
