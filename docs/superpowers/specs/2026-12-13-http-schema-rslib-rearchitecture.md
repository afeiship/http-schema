# http-schema 重构方案：迁移到 typescript-tsup-library 架构

- 日期：2026-12-13
- 目标仓库：`afeiship/http-schema`
- 参考架构：`aric-tpls/typescript-tsup-library`（已更名为 rslib 构建，模板目录名保留 tsup）
- 脚手架工具：`gtpl` v1.0.2（本地路径模板）

## 1. 目标

把 `http-schema` 从「pnpm workspace monorepo + tsup 构建」重构为「单包 + rslib 构建 + Bun 测试 + Rspress v2 文档站（含 PWA）+ GitHub Pages 部署」的标准库形态，与 `aric-tpls` 下所有 `@jswork/*` 库保持一致。

对外 API **行为不变**：DSL 结构、`httpSchema(schema, options)` 签名、`api.typed(key)`、`api[item.id]`、路径占位符、`resources` 展开、interceptor 全部保持。这是一次构建/工程结构迁移，不是重写。

### 非目标

- 不改 DSL 语义、不改导出符号、不新增功能
- 不改版本号（保持 `3.0.8`），发版由用户自己执行
- 不 push、不开 PR（只本地分支 + commit）

## 2. 现状 vs 目标

| | 现状 | 目标 |
|---|---|---|
| 结构 | `packages/core` + `apps/example` workspace | 仓库根即库本体，单 `package.json` |
| 构建 | tsup（cjs/esm/umd + `@jswork/tsup-banner`） | rslib（esm/cjs + dts，banner 在 `rslib.config.ts` 内生成） |
| TS 目标 | `target: es5`、`module: Node16`、`types: [jest, node]` | `target: ES2018`、`module: ESNext`、`moduleResolution: Bundler`、`types: [node]` |
| 测试 | Bun test（目录在 `packages/core/__tests__`） | Bun test（根 `__tests__/`） |
| 文档 | 手写 `README.md` + `docs/features/*.md` | Rspress v2 文档站（`__site__/`）+ `README.md` + `llms.txt` |
| 发版 | release-it（yarn + t2k + cnpm sync） | release-it（pnpm + t2k + pnpm build + cnpm sync） |
| CI | 无 | `.github/workflows/deploy-docs.yml` 部署文档站到 GitHub Pages |

## 3. 迁移映射

### 3.1 由 gtpl 生成（以本地模板渲染到临时目录，再拷入仓库根）

```bash
gtpl /Users/afei/github/aric-tpls/typescript-tsup-library -d /tmp/gtpl-http-schema \
  -s project_name=http-schema \
  -s description="A parser for HTTP schema DSL, supporting RESTful APIs and path parsing."
```

生成后拷入仓库根的文件：

- `package.json`（再按 3.2 改）
- `tsconfig.json`
- `rslib.config.ts`
- `.editorconfig`、`.ncurc.json`、`.release-it.json`、`.gitignore`
- `.github/workflows/deploy-docs.yml`（`DOC_BASE=/http-schema/`）
- `scripts/stamp.mjs`
- `__site__/`（`_meta.json`、`rspress.config.ts`、`tsconfig.json`、`_pwa-update.tsx`、`public/*`、`index.mdx`、`api.mdx`）
- `.claude/commands/*`（与现有同名命令合并，模板版为准）
- `CLAUDE.md`（保留模板的架构说明，补 http-schema 特有约束）
- `README.md`、`llms.txt`（按真实 API 重写，占位符/示例函数换成真实内容）

不拷入：`pnpm-lock.yaml`（模板锁文件只含模板依赖，改为 `pnpm install` 重新生成）、`.gtpl.yaml`（那是模板仓库的清单，库项目不需要）。

### 3.2 `package.json` 关键改动

```jsonc
{
  "name": "@jswork/http-schema",
  "version": "3.0.8",                 // 保持，不 bump
  "description": "A parser for HTTP schema DSL, supporting RESTful APIs and path parsing.",
  "exports": {                        // 采用模板的 exports 形态
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.esm.js", "require": "./dist/index.cjs.js" }
  },
  "files": ["dist"],                  // 原为 ["src", "dist"]，对齐模板只发 dist
  "sideEffects": false,
  "scripts": { /* 模板默认：build/dev/typecheck/test/docs:*/release/prepublishOnly */ },
  "dependencies": {
    "@jswork/path-dual-parser": "^1.0.3",
    "@jswork/universal-request-core": "^1.0.11"
  },
  "devDependencies": {
    // 模板全套（@rslib/core、@rspress/core、@jswork/build-stamp、
    // @jswork/react-pwa-promotion、@jswork/style-guide、react、typescript 5 等）
    "@jswork/universal-request-adapter-fetch": "^1.0.11"   // 仅测试需要，从 packages/core 迁入
  }
}
```

移除：`@jswork/tsup-banner`、`tsup`、`@swc/core`、`esbuild-plugin-*`、`@types/jest`、`typescript@4`。
保留 `homepage: https://js.work` 与 `publishConfig`。

### 3.3 构建配置的关键差异（必须处理）

1. **CJS 不能开 `export: 'default'`**。`src/index.ts` 同时有 `export default httpSchema` 和 `export * from './types'`（命名导出）。模板的 `rslib.config.ts` 为「只有 default 导出」的库写了：

   ```ts
   config.output.library = { type: 'commonjs2', export: 'default' };
   ```

   这行会让 CJS 产物丢掉所有命名导出（`DataType`、`RequestConfig` 等类型虽只在 d.ts，但 `ApiItem` 等运行期不导出——目前运行期命名导出为空，可是 `export *` 之后一旦有人加值导出就静默丢失）。处理：**删除该覆写**，CJS 走默认 `commonjs2`，`require('@jswork/http-schema')` 得到 `{ default, __esModule: true }`。

   代价：原来 tsup `cjsInterop: true` 时 `require()` 直接拿到函数，现在是 `require(...).default`。这属于 CJS 使用方可见的行为变化，需在 README/CHANGELOG 里说明；ESM 使用方无感。

   > 备选：保留 `export: 'default'` 并加一个 `export = httpSchema` 的 CJS 专用入口。**已确认不采用**——两套入口会让 d.ts 分叉。

2. **dts 只开在 esm 项**（模板已如此），避免两种格式并发写同一批 `.d.ts`。
3. **banner** 由 `rslib.config.ts` 读 `package.json` 生成（替换 `@jswork/tsup-banner`），js 与 dts 各一份。
4. **UMD 构建直接去掉**：原 tsup 配置里的 umd 分支使用了 `libraryName: 'urlLiteral'`（明显是从 `url-literal` 复制的残留），且模板明确「无 UMD 构建」。若确有 CDN 需求，另开独立项目。

### 3.4 源码与测试

- `packages/core/src/{index,parser,rest,types}.ts` → `src/`（内容不改）
- `packages/core/__tests__/{index,parser,rest,types}.spec.ts` → `__tests__/`（内容不改；Bun test 的 `describe/test/expect` 全局沿用）
- `packages/core/{.envrc,.ncurc.json,.editorconfig,.release-it.json,.gitignore,tsup.config.ts}` → 删除（配置已在根）

### 3.5 文档

- `docs/features/01..08-*.md` → 迁到 `__site__/` 成为 Rspress 多页（`basic-usage.mdx`、`restful-resources.mdx`、`typed-api.mdx`、`path-params.mdx`、`prefix-suffix.mdx`、`interceptors.mdx`、`schema-config.mdx`、`dsl-rules.mdx`），`__site__/_meta.json` 同步；`index.mdx` 写概览与安装，`api.mdx` 写真实 API 签名。
- `docs/01-requirements.md`、`docs/02-old-xx-principle.md`、`docs/superpowers/**` 保留原位置（内部设计与历史文档，不进文档站；模板 `.gtpl.yaml` 的 `docs/**` ignore 也说明 docs 是内部资料）。
- `rspress.config.ts` 里 `alias['@jswork/http-schema'] → ../src`，让 mdx 里的示例代码可按真实包名引用。
- README 保留 npm 徽章 + Quick Start，链接指向文档站。

### 3.6 example 应用

`apps/example`（Vite + json-server + React 演示页）依赖 `workspace:*`，单包结构下无处安放。推荐**删除**，把演示用的 `schema.ts` 与三个 interceptor 作为代码片段放进文档站对应章节（`interceptors.mdx`、`typed-api.mdx`），保留可读价值、去掉维护成本。

（备选：挪成根下 `example/` 独立小项目，自带 `package.json` 与 lock；缺点是多一份依赖要装、CI 不跑就必然腐烂。**已确认删除**。）

## 4. 执行步骤

1. `gfl start refactor/rslib-architecture`（基于 main 拉分支）
2. gtpl 渲染到 `/tmp/gtpl-http-schema`，把 3.1 列出的文件拷入仓库根（已存在文件逐个确认后覆盖）
3. 搬迁 `src/`、`__tests__/`、`docs/features/*` → `__site__/*.mdx`
4. 按 3.2 改 `package.json`；按 3.3 修 `rslib.config.ts`
5. 删除 `packages/`、`apps/`、`pnpm-workspace.yaml`、`pnpm-lock.yaml`（旧 workspace 锁）
6. `pnpm install` → `pnpm typecheck` → `pnpm build` → `pnpm test` → `pnpm docs:build`
7. 校验产物：`dist/index.esm.js`、`dist/index.cjs.js`、`dist/index.d.ts`（含 banner），并实测 `node -e "console.log(Object.keys(require('./dist/index.cjs.js')))"`、`node --input-type=module -e "import x from './dist/index.esm.js'; console.log(typeof x)"`
8. 更新 `README.md`、`llms.txt`、`CLAUDE.md`
9. 本地 commit（英文 message，如 `refactor: migrate to rslib single-package architecture`），**不 push**

## 5. 验收标准

- [ ] `pnpm typecheck` 通过（`src/` 在 TS 5 + `moduleResolution: Bundler` 下无错）
- [ ] `pnpm build` 产出 esm/cjs/d.ts，均带 banner，无 UMD
- [ ] `bun test` 全绿（4 个 spec，与迁移前用例数一致）
- [ ] `require('@jswork/http-schema')` 与 `import` 均可加载，DSL 行为与 3.0.8 一致
- [ ] `pnpm docs:build` 成功，`doc_build/` 含 sw.js（已 stamp 构建指纹）
- [ ] 仓库根不再有 workspace 文件、tsup 配置与 example 残留

## 6. 风险

| 风险 | 影响 | 处理 |
|---|---|---|
| CJS 互操作变化（`require()` 需 `.default`） | CJS 使用方升级后报错 | 文档写明；如用户坚持直出函数，改用双入口方案 |
| `target: ES2018` 替换 `es5` | 极老构建链路不兼容 | 库本身只依赖 `fetch/FormData` 分支判断，ES2018 足够；不生成 polyfill |
| 模板锁文件版本漂移（`@rslib/core@1.1.x`、`@rspress/core@2.2.x`） | 首次构建可能有新告警 | 重新 install 后以实际构建结果为准，不手改 lock |
| 文档站部署路径 `/http-schema/` | 本地 `docs:dev` 与线上路径不一致 | `DOC_BASE` 仅 CI 设置，本地走 `/` |