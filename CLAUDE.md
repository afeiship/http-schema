# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目定位

`@jswork/http-schema` 是一个已发布的 NPM 库：把声明式 HTTP schema DSL 编译成一组扁平可调用函数。仓库结构由 `aric-tpls/typescript-tsup-library` 模板生成（模板目录名保留 tsup，构建实际用 rslib），仓库根即库本体，没有 workspace 子包。

## 常用命令

- `pnpm typecheck` — TypeScript 类型检查（只覆盖 `src/`）
- `pnpm build` — rslib 构建（CJS + ESM + dts）
- `pnpm dev` — rslib watch 模式（增量构建）
- `pnpm test` — Bun 测试（不是 Jest/Vitest）
- `pnpm docs:dev` — 启动 Rspress v2 文档站
- `pnpm docs:build` — 构建文档站到 `doc_build/`，再由 `scripts/stamp.mjs` 写入 SW 构建指纹
- `pnpm release` — release-it 发布（版本号 → 构建 → GitHub Release；hooks 配置在 `.release-it.json`）

## 架构

源码四文件，职责分离：

- `src/index.ts` — `httpSchema(schema, options)` 入口：解析 DSL、校验 `adapter`、创建 `universal-request` 实例、把 `ApiItem` 挂成扁平函数，另建 `api.typed(key)` 走 `resolveType` 动态路由
- `src/parser.ts` — 递归解析 items 树，负责 `request` 前缀拼接、`type`/`prefix`/`suffix`/`config` 继承、`resources` 展开合并
- `src/rest.ts` — `resources` → 5 个 CRUD 叶子，`only`/`except` 校验
- `src/types.ts` — 全部公开类型，并从 `@jswork/universal-request-core` 重导出 `DataType`/`Adapter`/`RequestConfig`/`InterceptorLike`

请求执行在 `src/index.ts` 的 `splitData`/`executeRequest`：路径占位符值从 data 中剥离，剩余字段作为 body，`FormData`/非对象整体作 body。

构建配置（`rslib.config.ts`）：
- `lib` 拆成 esm / cjs 两项：`index.esm.js`、`index.cjs.js` 和 `index.d.ts`，含 sourcemap 和 banner（配置里由 package.json 生成，替代 `@jswork/tsup-banner`）
- `dts` 只开在 esm 项：两种格式共用同一批声明文件，两边都开就是并发写同一批文件
- **不覆写** `output.library.export: 'default'`：入口除 default 外还有 `export * from './types'`，覆写会让命名导出静默丢失。代价是 `require('pkg')` 需取 `.default`
- 无 UMD 构建（原 tsup 的 umd 分支已删除）

文档站与 PWA：
- `rspress.config.ts` 在**仓库根**（Rspress CLI 默认发现），文档源（mdx / 静态资源 / PWA 组件）仍在 `__sites__/`，配置里用 `root: __sites__` 指过去
- 配置文件已不在文档根目录内，因此不需要 `route.exclude` 之类的排除项
- 页面顺序由 `__sites__/_meta.json` 控制
- `__sites__/public/sw.js`、manifest、图标和 `__sites__/_pwa-update.tsx` 用于文档站 PWA
- SW 不调用 `skipWaiting()`；等待用户确认后由 `@jswork/react-pwa-promotion/native` 发送 `SKIP_WAITING`
- GitHub Actions 使用官方 Pages artifact 方案部署，`DOC_BASE=/http-schema/`，不创建 `gh-pages` 分支

发布链路：`prepublishOnly` 先跑类型检查、构建和测试；release-it hooks 使用 **pnpm**，其中包含个人机器依赖（`t2k`、`cnpm sync`、GitHub proxy）——除非明确要求，否则保留它们。

## 约定

- 包管理器：**pnpm**，锁文件需要提交，CI 使用 `--frozen-lockfile`
- 测试：Bun test（隐式使用 `bun:test` 的 `expect`）
- `devDependencies` 里的 `@jswork/universal-request-adapter-fetch` 只供测试和示例使用，不是运行期依赖
- 源码更新后：`README.md`、`llms.txt` 与 `__sites__/*.mdx` 必须同步更新（保持文档与实际导出/用法一致）
- `docs/superpowers/**` 是内部设计与历史记录，不进文档站