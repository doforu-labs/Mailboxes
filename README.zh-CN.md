<div align="center">
  <h1><picture><source media="(prefers-color-scheme: dark)" srcset="./logo-rounded-dark.png"><img src="./logo-rounded.png" alt="" width="42" align="absmiddle"></picture>&nbsp; Mailboxes</h1>
  <p><strong>自建域名邮箱，让 AI 帮你查信、写回复。</strong><br>
  一页管理多个域名，部署在自己的 Cloudflare 账号里。</p>
  <p>
    <a href="https://mailboxes-demo.agate.workers.dev/"><strong>免密试用 →</strong></a> ·
    <a href="#快速部署">快速部署</a> ·
    <a href="#接入自己的-ai-助手">接入 AI</a> ·
    <a href="./README.md">English</a>
  </p>
  <a href="https://mailboxes-demo.agate.workers.dev/"><picture><source media="(max-width: 600px)" srcset="./docs/images/mailboxes-zh-mobile.svg"><img src="./docs/images/mailboxes-zh.svg" width="100%" alt="使用示例：在三个域名邮箱中选中一个，让 AI 助手为 Marc 起草一封关于无障碍审查的回复"></picture></a>
  <p><sub>只读演示 · 无需注册 · <a href="./docs/images/thread-zh.png">查看全宽阅读页</a></sub></p>
</div>

## 先试试这三件事

打开[在线演示](https://mailboxes-demo.agate.workers.dev/)，点击「**以访客身份进入**」，选择 **`hello@fernhill.studio`**。如果页面是英文，点击右上角的「中文」即可切换。

1. **接手一个项目。** 打开 *Website refresh — phase two kickoff*，一次读完 7 封往来邮件，看看客户最后补了什么要求。
2. **找回那份表格。** 打开 *Q3 numbers for the Northgate deck*，在正文下方找到 Marc 发来的 CSV 附件。
3. **看看 AI 怎么帮忙。** 点击星光图标，看看助手为 Marc 写的回复草稿，以及它从邮件里找出的 Klee Architects 合同进展。

演示站使用虚构数据，保留了较早的收件箱布局。AI 面板展示预先录制的示例对话。自己部署后就能使用新版全宽阅读页和实时 AI 助手。

<details>
<summary>查看新版收件箱和全宽阅读页</summary>

**收件箱** · 按会话浏览邮件，直接查看发件人、主题和未读状态。

![新版收件箱，左侧是邮箱与文件夹，右侧按会话排列邮件](./docs/images/inbox-zh.png)

**打开邮件** · 点击收件箱里的第二封邮件，查看 Marc 发来的季度数据说明和附件 `q3-metrics.csv`。

![单封邮件阅读页，显示 Marc 的发件信息、完整正文和 CSV 附件](./docs/images/thread-zh.png)

</details>

## 适合哪些场景

| 你的日常 | 可以怎么用 |
| --- | --- |
| 同时维护几个产品 | 在首页查看每个邮箱的最新来信、发件人和未读数，按域名筛选，或者只看有未读的邮箱。 |
| 客服和账单分开处理 | 建立 `support@` 和 `billing@`，再用兜底地址（catch-all）接收寄给其他地址的来信。 |
| 每天要翻很多邮件 | 用 `from:`、`is:unread`、`has:attachment` 组合搜索。读完一封可以直接切换到下一封，返回时保留列表位置。 |
| 想给 AI 分配一项任务 | 将密钥限制到指定邮箱，让助手整理待回复的客户问题。授予写入权限后，还能把回复保存到草稿箱。 |

[Email Routing](https://developers.cloudflare.com/email-routing/) 负责收信，[D1](https://developers.cloudflare.com/d1/) 存储邮件，[R2](https://developers.cloudflare.com/r2/) 存储附件和邮箱配置。这些资源都在你的 Cloudflare 账号里。不开 AI 也可以正常收发邮件。

## 快速部署

准备好 **Node.js 24**（与 [`.nvmrc`](./.nvmrc) 一致）、已开通 R2 的 Cloudflare 账号，以及一个由 Cloudflare 托管 DNS 的域名。

```sh
git clone https://github.com/doforu-labs/Mailboxes.git
cd Mailboxes
npm ci
npm run setup
```

[部署脚本](./scripts/setup.mjs)会按需引导你登录 Cloudflare，创建缺少的存储资源、初始化新数据库、构建并部署应用，最后打印访问地址。想先预览操作，可以在执行部署前运行 `npm run setup -- --dry-run`。

1. **创建管理员。** 部署完成后尽快打开访问地址，按向导创建首个管理员账号。系统没有默认密码。
2. **配置收信。** 添加域名，创建 `hello@yourdomain.com` 这样的邮箱。在 Cloudflare Email Routing 里把该地址或 catch-all 规则指向 Mailboxes Worker。也可以在应用设置里填入 Cloudflare API 令牌，由应用配置路由。
3. **检查第一封邮件。** 从另一个邮箱给新地址发一封测试邮件，打开收件箱确认收到。
4. **按需开通发信。** 在域名设置里填写 [Resend](https://resend.com) API 密钥，完成发信域名验证。

如果主域名已经用其他服务收信，建议先用单独的域名试用，避免影响现有投递规则。

## 接入自己的 AI 助手

内置助手默认使用 [Workers AI](https://developers.cloudflare.com/workers-ai/)。你也可以为每个邮箱单独配置兼容 OpenAI 的接口，或通过 MCP 和 HTTP 接入常用的 AI 客户端。

进入 **设置 → Agent API Key**，新建一把**只读**密钥，限制到一个邮箱，并在创建时复制密钥。连接后可以问它「找出还在等我回复的客户，列出每位客户最后问的问题和对应邮件主题。」

| 接入方式 | 配置 |
| --- | --- |
| MCP | 使用 HTTP 传输，地址填 `https://your-app.workers.dev/mcp`。 |
| HTTP | 用 `GET /tools` 查看可用工具，`POST /tools/call` 调用工具。 |
| 身份验证 | 两种方式都使用请求头 `Authorization: Bearer <your-key>`。 |

把部署地址（末尾不带斜杠）和密钥分别放入环境变量 `MAILBOXES_URL` 和 `MAILBOXES_KEY`。下面的请求只列出这把密钥能访问的邮箱。

```sh
curl -fsS "$MAILBOXES_URL/tools/call" \
  -H "Authorization: Bearer $MAILBOXES_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"list_mailboxes","arguments":{}}'
```

**注意权限范围。** 只读密钥可以列出邮箱、搜索和阅读邮件。完整权限还允许保存草稿、发信、移动和删除邮件。持有完整权限密钥的客户端可以直接发信，无需在网页上再次确认。如果每封邮件都要亲自审核，可以只开放读取权限，让助手生成建议，再由你把内容复制到写信窗口。

## 常见问题

<details>
<summary><strong>搭一个邮箱要多少钱？</strong></summary>

Mailboxes 不按邮箱数量收费。轻量使用可能在服务商的免费额度内。域名、Cloudflare 资源、发信和 AI 调用的费用取决于你选择的服务和实际用量。可查看 [Workers 计费说明](https://developers.cloudflare.com/workers/platform/pricing/)和 [Resend 套餐](https://resend.com/pricing)。

</details>

<details>
<summary><strong>Resend 提示域名已注册到其他团队，怎么办？</strong></summary>

检查这个域名原来绑定的 Resend 团队，按服务商的流程完成验证或迁移。收信可以单独通过 Cloudflare Email Routing 测试。

</details>

<details>
<summary><strong>怎样在本地运行或更新已有部署？</strong></summary>

### 本地开发

执行 `npm ci` 后，依次运行 `npm run db:migrate:local` 和 `npm run dev`，使用本地 D1 和 R2 数据。开发时请使用测试地址和凭据。

日常更新使用 **`npm run deploy`**，它会先构建应用，再应用待执行的远程迁移，最后部署 Worker。直接执行 `wrangler deploy` 可能会发布旧资源并跳过数据库迁移。

如果首次安装时检测到已有数据库存在待执行的迁移，请先检查迁移内容，确认后再运行 `npm run setup -- --migrate`。脚本写入的数据库 ID 请保留在本地配置中。

</details>

## 一起改进 Mailboxes

如果你也想给自己的项目搭一套邮箱，欢迎[在 GitHub 上点个 Star](https://github.com/doforu-labs/Mailboxes)，方便以后回来部署。

共享邮箱、自动回复、更多发信服务和联系人管理，你最需要哪一个？欢迎[聊聊使用场景](https://github.com/doforu-labs/Mailboxes/discussions/categories/ideas)或[提交改进](./CONTRIBUTING.md)。

[部署帮助](./SUPPORT.md) · [安全说明](./SECURITY.md) · [更新日志](./CHANGELOG.md) · [持续集成](https://github.com/doforu-labs/Mailboxes/actions/workflows/ci.yml)

## 许可证

Mailboxes 基于 Cloudflare 的 [agentic-inbox](https://github.com/cloudflare/agentic-inbox) 构建。新增和修改的代码采用 [AGPL-3.0](./LICENSE)，原有的 Apache-2.0 代码沿用其原始许可。详见 [LICENSE-APACHE](./LICENSE-APACHE) 和 [NOTICE](./NOTICE)。
