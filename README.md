<div align="center">
  <h1><picture><source media="(prefers-color-scheme: dark)" srcset="./logo-rounded-dark.png"><img src="./logo-rounded.png" alt="" width="42" align="absmiddle"></picture>&nbsp; Mailboxes</h1>
  <p><strong>Self-hosted email for you and your AI agents.</strong><br>
  Run multiple inboxes on Cloudflare. Search threads and draft replies with AI.</p>
  <p>
    <a href="https://mailboxes-demo.agate.workers.dev/"><strong>Live demo →</strong></a> ·
    <a href="#quick-start">Deploy</a> ·
    <a href="#connect-an-agent">MCP</a> ·
    <a href="./README.zh-CN.md">简体中文</a>
  </p>
  <a href="https://mailboxes-demo.agate.workers.dev/"><picture><source media="(max-width: 600px)" srcset="./docs/images/mailboxes-mobile.svg"><img src="./docs/images/mailboxes.svg" width="100%" alt="Example workflow showing three custom-domain mailboxes alongside a draft reply to Marc about an accessibility audit"></picture></a>
  <p><sub>Read-only demo · No sign-up · <a href="./docs/images/thread-en.jpg">Preview the full-width reader</a></sub></p>
</div>

## Take a look inside

Open the [live demo](https://mailboxes-demo.agate.workers.dev/), choose **Enter as a guest**, then open **`hello@fernhill.studio`**.

1. **Catch up on a project.** Open *Website refresh — phase two kickoff* to read the seven-message conversation.
2. **Find the file.** Open *Q3 numbers for the Northgate deck* to find the attached CSV file.
3. **See how the assistant works.** Click the sparkle icon to read the sample draft for Marc and see which part of the Klee Architects deal is still open.

The public demo lets you browse and search sample mail. Sending, saving drafts and deleting messages are disabled. To send email from your own deployment, [configure Resend and verify your domain](#quick-start).

The demo uses an earlier inbox layout and a recorded AI conversation.

<details>
<summary>See the current inbox and full-width reader</summary>

**Inbox** · Scan senders, subjects and unread conversations across the full list.

![The current inbox with folders on the left and conversations on the right](./docs/images/inbox-en.jpg)

**Read a message** · Open the second email in the inbox to read Marc’s note on the quarterly figures and see the attached `q3-metrics.csv`.

![An open email from Marc with sender details, the full message and a CSV attachment](./docs/images/thread-en.jpg)

</details>

## What you can do

| If you need to… | Mailboxes lets you… |
| --- | --- |
| Run several projects | See the latest sender, subject and unread count for each address. Filter by domain or show only mailboxes with unread mail. |
| Keep support and billing separate | Create named addresses like `support@` and `billing@`. Use a catch-all for mail sent to other addresses on the domain. |
| Work through a busy inbox | Search with `from:`, `is:unread` or `has:attachment`. Move between conversations and return to the same spot in the list. |
| Give an agent a specific job | Limit its key to one mailbox. Ask it to find outstanding requests, summarize a thread or, with write access, save a reply in Drafts. |

Mailboxes runs in your Cloudflare account. [Email Routing](https://developers.cloudflare.com/email-routing/) receives mail, [D1](https://developers.cloudflare.com/d1/) stores messages and [R2](https://developers.cloudflare.com/r2/) stores attachments and mailbox settings. You can read and write mail without using AI.

## Quick start

Use **Node.js 24** (the version in [`.nvmrc`](./.nvmrc)), a Cloudflare account with R2 enabled and a domain whose DNS you manage on Cloudflare.

```sh
git clone https://github.com/doforu-labs/Mailboxes.git
cd Mailboxes
npm ci
npm run setup
```

The [setup script](./scripts/setup.mjs) prompts for Cloudflare login when needed, creates missing storage, initializes a new database, builds the app and prints the deployed URL. To preview the steps first, run `npm run setup -- --dry-run`.

1. **Claim the deployment.** Open the URL promptly and create the first administrator account. There is no default password.
2. **Receive mail.** Add your domain and create an address such as `hello@yourdomain.com`. In Cloudflare Email Routing, point the address or a catch-all rule at your Mailboxes Worker. You can also configure routing from Settings with a Cloudflare API token.
3. **Send a test message** from another account to the new address. Open the inbox and check that it arrived.
4. **Enable outbound mail** if needed. Add a [Resend](https://resend.com) API key in the domain settings and verify the sending domain.

Already receiving mail elsewhere? Try a separate domain first so your existing delivery rules stay intact.

## Connect an agent

The built-in assistant uses [Workers AI](https://developers.cloudflare.com/workers-ai/) by default. You can configure an OpenAI-compatible endpoint per mailbox, or connect your own client.

In **Settings → Agent API Keys**, create a **Read-only** key, restrict it to one mailbox and copy it when shown. Start with a question like *“Which customers are waiting for a reply? List their last question and the subject of each thread.”*

| Client | Connection |
| --- | --- |
| MCP | Use `https://your-app.workers.dev/mcp` with HTTP transport. |
| HTTP | Discover the available tools with `GET /tools` and invoke one with `POST /tools/call`. |
| Both | Set the header `Authorization: Bearer <your-key>`. |

To verify access, set `MAILBOXES_URL` to your deployment URL without a trailing slash and `MAILBOXES_KEY` to your key in the environment. This request lists only the mailboxes the key can access.

```sh
curl -fsS "$MAILBOXES_URL/tools/call" \
  -H "Authorization: Bearer $MAILBOXES_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"list_mailboxes","arguments":{}}'
```

**Choose access deliberately.** Read-only keys can list, search and read mail. Full access also allows drafting, sending, moving and deleting messages. A full-access client can send real mail without a separate confirmation in the web app. For human review, use a read-only key and copy the suggested reply into the composer yourself.

## Practical questions

<details>
<summary><strong>What does it cost?</strong></summary>

Mailboxes charges no per-mailbox fee. Light use can fit within provider free tiers. Budget for your domain and check your Cloudflare, outbound email and AI usage. See [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Resend plans](https://resend.com/pricing).

</details>

<details>
<summary><strong>What if Resend says the domain belongs to another team?</strong></summary>

Check which Resend team owns the existing domain and follow its domain verification or transfer flow. You can test inbound delivery through Cloudflare Email Routing separately.

</details>

<details>
<summary><strong>How do I run locally or update an existing deployment?</strong></summary>

### Local development

After `npm ci`, run `npm run db:migrate:local` and then `npm run dev`. This uses local D1 and R2 data. Use test addresses and credentials while developing.

For a routine redeploy, use **`npm run deploy`**. It builds the application, applies pending remote migrations and deploys the Worker. Running `wrangler deploy` directly can ship stale assets and skip migrations.

If first-time setup detects pending migrations on an existing database, review them and rerun `npm run setup -- --migrate` when ready. Keep the generated database ID in your local configuration.

</details>

## Help shape Mailboxes

If Mailboxes fits a project you’re building, **[star the repository](https://github.com/doforu-labs/Mailboxes)** so you can find it again.

Which would help you most next — shared inboxes, automatic replies, more sending providers or contacts? [Share a use case](https://github.com/doforu-labs/Mailboxes/discussions/categories/ideas) or [contribute a change](./CONTRIBUTING.md).

[Deployment help](./SUPPORT.md) · [Security](./SECURITY.md) · [Changelog](./CHANGELOG.md) · [CI](https://github.com/doforu-labs/Mailboxes/actions/workflows/ci.yml)

## License

Mailboxes builds on Cloudflare’s [agentic-inbox](https://github.com/cloudflare/agentic-inbox). New and modified code is licensed under [AGPL-3.0](./LICENSE). The original Apache-2.0 code retains its license. See [LICENSE-APACHE](./LICENSE-APACHE) and [NOTICE](./NOTICE).
