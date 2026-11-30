# SSH MCP

一个基于 OpenSSH 的本地 MCP 工程，让 Agent 通过你已配置的 SSH 别名检查连通性、读取服务器系统和架构，并提供可扩展的工具注册示例。

## 交给 Agent 部署

```text
请在本机部署 https://github.com/chenchuw886/ssh-mcp，复用我已配置的 SSH 跳板和认证。
用我明确指定的 SSH Host 别名填写本地主机清单，在 Agent 客户端注册这个 MCP，
然后检查该别名能否连接。实际主机清单和认证信息保存在本机。
```

## 手动安装

需要 Node.js 20+、npm 和 OpenSSH 客户端。请先在 `~/.ssh/config` 配好目标的 `Host` 别名、跳板及认证方式，并按团队流程验证目标 SSH 主机密钥。

```bash
git clone https://github.com/chenchuw886/ssh-mcp.git
cd ssh-mcp
npm ci
cp hosts.example.json hosts.json
```

编辑 `hosts.json`，把示例别名 `demo-npu` 换成你要查询的、已授权访问的 `Host` 别名。也可以将 `SSH_MCP_CONFIG_FILE` 设为仓库外主机清单的绝对路径。

对采用 `mcpServers` 配置的客户端，可使用下面的注册示例。把两个路径替换为本机的实际绝对路径，由客户端启动 MCP 进程。

```json
{
  "mcpServers": {
    "ssh-mcp": {
      "command": "/path/to/node",
      "args": ["/path/to/ssh-mcp/src/server.mjs"]
    }
  }
}
```

重新加载客户端后，先调用 `list_hosts` 核对清单，再对目标别名调用 `check_connection`。若返回 `ssh_failed`，在本机终端验证同一个别名能否通过非交互 SSH 登录，并检查跳板、认证和 `known_hosts`。

## 内置工具

| 工具 | 用途 |
| --- | --- |
| `list_hosts` | 列出本地主机清单中的别名和说明。 |
| `check_connection` | 验证指定别名的 SSH 连接。 |
| `get_host_info` | 返回指定主机的系统名称和 CPU 架构。 |

三项工具采用只读探测。连接由本机 OpenSSH 处理，工具结果仅返回状态和解析后的字段。仓库自带示例清单，真实主机清单和 SSH 凭据请存放在本机。

## 扩展与测试

- [`src/server.mjs`](src/server.mjs) 注册 MCP 工具与参数。
- [`src/hosts.mjs`](src/hosts.mjs) 加载本地别名清单。
- [`src/ssh.mjs`](src/ssh.mjs) 封装固定的 SSH 探测与结果解析。

新增只读探测时，在 SSH 模块定义固定的查询与返回字段，再注册接受主机别名的 MCP 工具。`npm test` 通过真实 MCP stdio 握手和模拟 SSH 验证工具，从启动到查询都可在本机复现。 [MCP stdio 开发文档](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/stdio.md)
