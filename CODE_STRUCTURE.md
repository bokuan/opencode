# OpenCode 代码结构分析

## 项目概述

OpenCode 是一个开源的 AI 编程助手工具，采用 TypeScript 编写，使用 Bun 作为运行时和包管理器。项目采用 Monorepo 架构，包含多个子包。

## 技术栈

- **运行时**: Bun 1.3.10
- **语言**: TypeScript 5.8.2
- **UI 框架**: SolidJS
- **后端框架**: Hono
- **数据库**: Drizzle ORM (SQLite)
- **AI SDK**: Vercel AI SDK
- **Effect**: 函数式编程框架 (v4 beta)
- **UI 组件**: @opentui/core, @opentui/solid

## 目录结构

```
opencode/
├── packages/           # 主要代码包
│   ├── opencode/      # 核心 CLI 和 TUI 实现
│   ├── app/           # Web 应用
│   ├── console/       # 控制台服务
│   ├── desktop/       # 桌面应用 (Tauri)
│   ├── desktop-electron/  # Electron 桌面应用
│   ├── sdk/           # SDK 开发包
│   ├── ui/            # UI 组件库
│   ├── util/          # 工具函数库
│   ├── plugin/        # 插件系统
│   ├── script/        # 脚本工具
│   ├── docs/          # 文档
│   ├── web/           # 官网
│   ├── slack/         # Slack 集成
│   ├── function/      # 云函数
│   ├── enterprise/    # 企业版功能
│   ├── identity/      # 身份验证图标
│   ├── storybook/     # UI 组件文档
│   └── extensions/    # 编辑器扩展
│       └── zed/       # Zed 编辑器扩展
├── sdks/
│   └── vscode/        # VS Code 扩展
├── infra/             # 基础设施配置 (SST)
├── script/            # 构建脚本
├── patches/           # 依赖补丁
├── specs/             # 规范文档
└── github/            # GitHub 配置
```

## 核心包详解

### packages/opencode

核心包，包含 CLI 和 TUI (Terminal UI) 的完整实现。

#### 主要模块结构

```
src/
├── agent/           # AI 代理实现
│   ├── agent.ts     # 代理核心逻辑
│   └── prompt/      # 代理提示词
├── tool/            # 工具集 (供 AI 调用)
│   ├── bash.ts      # Shell 命令执行
│   ├── edit.ts      # 文件编辑
│   ├── read.ts      # 文件读取
│   ├── write.ts     # 文件写入
│   ├── grep.ts      # 内容搜索
│   ├── glob.ts      # 文件模式匹配
│   ├── ls.ts        # 目录列表
│   ├── webfetch.ts  # 网页抓取
│   ├── websearch.ts # 网页搜索
│   ├── task.ts      # 子任务管理
│   ├── todo.ts      # 待办事项
│   ├── question.ts  # 用户交互
│   ├── lsp.ts       # LSP 集成
│   ├── plan.ts      # 计划模式
│   └── registry.ts  # 工具注册
├── session/         # 会话管理
│   ├── index.ts     # 会话核心
│   ├── message.ts   # 消息处理
│   ├── prompt.ts    # 提示词构建
│   ├── llm.ts       # LLM 调用
│   └── processor.ts # 消息处理器
├── provider/        # AI 提供商适配
│   ├── provider.ts  # 提供商核心
│   ├── models.ts    # 模型定义
│   ├── transform.ts # 消息转换
│   └── sdk/         # SDK 适配器
├── mcp/             # Model Context Protocol
│   ├── index.ts     # MCP 客户端
│   └── auth.ts      # MCP 认证
├── lsp/             # 语言服务器协议
│   ├── client.ts    # LSP 客户端
│   ├── server.ts    # LSP 服务器管理
│   └── language.ts  # 语言支持
├── cli/             # 命令行接口
│   ├── cmd/         # 子命令
│   │   ├── run.ts   # 运行命令
│   │   ├── serve.ts # 服务命令
│   │   ├── tui/     # TUI 命令
│   │   └── ...
│   └── ui.ts        # CLI UI
├── server/          # HTTP 服务
│   ├── server.ts    # 服务核心
│   └── routes/      # API 路由
├── config/          # 配置管理
│   ├── config.ts    # 配置核心
│   └── tui.ts       # TUI 配置
├── storage/         # 数据存储
│   ├── db.ts        # 数据库连接
│   └── storage.ts   # 存储抽象
├── effect/          # Effect 服务层
│   ├── instances.ts # 实例管理
│   └── runtime.ts   # Effect 运行时
├── bus/             # 事件总线
├── auth/            # 认证系统
├── account/         # 账户管理
├── permission/      # 权限控制
├── project/         # 项目管理
├── worktree/        # Git Worktree
├── installation/    # 安装管理
├── global/          # 全局状态
├── util/            # 工具函数
└── index.ts         # 入口文件
```

### packages/app

Web 应用前端，使用 SolidJS 和 SolidStart 框架。

```
src/
├── app.tsx          # 应用入口
├── entry.tsx        # 渲染入口
├── components/      # 组件库
├── pages/           # 页面
├── context/         # 上下文
├── hooks/           # 自定义 Hooks
├── addons/          # 插件
├── i18n/            # 国际化
└── utils/           # 工具函数
```

### packages/console

控制台服务，包含云控制台和后台服务。

```
console/
├── app/             # 前端应用
│   └── src/
│       ├── routes/  # 路由页面
│       ├── component/ # 组件
│       ├── context/ # 上下文
│       └── lib/     # 库函数
├── core/            # 核心逻辑
├── function/        # 云函数
├── mail/            # 邮件服务
└── resource/        # 资源定义
```

### packages/desktop

桌面应用，使用 Tauri 构建。

```
desktop/
├── src/             # 前端代码
├── src-tauri/       # Rust 后端
└── scripts/         # 构建脚本
```

### packages/sdk

SDK 开发包。

```
sdk/
├── js/              # JavaScript SDK
└── openapi.json     # OpenAPI 规范
```

### packages/ui

共享 UI 组件库。

```
ui/src/              # SolidJS 组件
```

### packages/util

共享工具函数库。

### packages/plugin

插件系统核心。

### packages/docs

文档站点，包含用户指南和 API 文档。

### packages/web

官方网站，使用 Astro 构建。

## 架构特点

### 1. Client/Server 架构

OpenCode 采用客户端/服务器架构:

- 服务器端运行 AI 代理和工具
- 客户端可以是 TUI、Web 应用或桌面应用
- 通过 HTTP/WebSocket 通信

### 2. Agent 系统

内置两种代理:

- **build**: 完整权限的开发代理
- **plan**: 只读的分析代理

还包含 **general** 子代理用于复杂搜索任务。

### 3. Tool 系统

AI 可调用的工具集:

- 文件操作: read, write, edit, glob, grep, ls
- Shell 执行: bash
- 网络操作: webfetch, websearch
- 交互工具: question, todo
- 代码分析: lsp, codesearch
- 子任务: task

### 4. Provider 系统

支持多种 AI 提供商:

- Anthropic (Claude)
- OpenAI
- Google (Gemini)
- Azure
- AWS Bedrock
- Groq
- Mistral
- xAI
- OpenRouter
- 本地模型

### 5. MCP (Model Context Protocol)

支持 MCP 协议扩展，可以连接外部工具和数据源。

### 6. Effect 服务层

使用 Effect 框架进行函数式编程:

- Schema 验证
- 服务依赖注入
- 错误处理
- 配置管理

### 7. 数据库

使用 Drizzle ORM + SQLite:

- 会话存储
- 消息历史
- 项目配置
- 迁移管理

## 开发命令

```bash
# 开发
bun run dev              # 启动 TUI 开发模式
bun run dev:web          # 启动 Web 应用
bun run dev:desktop      # 启动桌面应用
bun run dev:console      # 启动控制台

# 构建
bun run typecheck        # 类型检查
bun run build            # 构建

# 测试
cd packages/opencode && bun test
```

## 配置文件

- `AGENTS.md`: Agent 开发指南
- `sst.config.ts`: SST 基础设施配置
- `turbo.json`: Turborepo 配置
- `tsconfig.json`: TypeScript 配置
- `drizzle.config.ts`: Drizzle 数据库配置

## 依赖管理

项目使用 Bun 的 workspace 功能管理 monorepo:

- `catalog:` 引用共享版本
- `workspace:*` 引用内部包
- `patches/` 目录存放依赖补丁

## 总结

OpenCode 是一个架构清晰、模块化程度高的 AI 编程助手项目。其核心特点包括:

1. **多端支持**: TUI、Web、桌面应用
2. **提供商无关**: 支持多种 AI 模型
3. **可扩展**: MCP 协议、插件系统
4. **函数式设计**: Effect 框架、类型安全
5. **现代技术栈**: Bun、TypeScript、SolidJS
