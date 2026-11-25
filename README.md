# Image is Here

Image is Here is a public Telegram image-generation bot. It sends text prompts from Telegram to Perchance through Browserless and returns the generated image.

## Project Information

- Developer: Robiul Islam Refat
- Organization: refatseducare
- GitHub: <https://github.com/refatwashere>
- Website: <https://www.refatishere.free.nf>
- Email: <refatseducare@gmail.com>
- Telegram bot: <https://t.me/imageishere_bot>
- Repository: <https://github.com/refatwashere/imageishere>
- Deployment: Public

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Create the Telegram Bot](#create-the-telegram-bot)
3. [Configure BotFather](#configure-botfather)
4. [Create the Browserless Account](#create-the-browserless-account)
5. [Local Setup](#local-development)
6. [Deploy to Vercel](#deploy-to-vercel)
7. [Register the Telegram Webhook](#register-the-telegram-webhook)
8. [Verify and Test the Bot](#verify-and-test-the-bot)
9. [Operate and Maintain the Bot](#operate-and-maintain-the-bot)
10. [Troubleshooting](#troubleshooting)

## Prerequisites

Before starting, prepare:

- A Telegram account
- A GitHub account
- A Vercel account
- A Browserless account
- Node.js 18 or newer
- PowerShell or another terminal
- Access to the Vercel project dashboard

A Telegram bot token and a Browserless API key are secrets. Never commit or publish either value.

## Create the Telegram Bot

1. Open Telegram and search for **@BotFather**.
2. Send `/start`.
3. Send `/newbot`.
4. Enter a public display name, for example `Image is Here`.
5. Enter a unique username ending in `bot`, for example `imageishere_bot`.
6. Copy the HTTP API token shown by BotFather.
7. Store the token privately as `TELEGRAM_BOT_TOKEN`.

BotFather creates the bot and provides the token using a format similar to `123456789:AA...`.

If the token is leaked:

1. Open @BotFather.
2. Send `/revoke` or `/mybots`.
3. Select the bot.
4. Revoke the existing token.
5. Update `TELEGRAM_BOT_TOKEN` everywhere the bot is deployed.

## Configure BotFather

Use these commands in BotFather:

- `/mybots` - view and manage the bot
- `/setdescription` - set the public description shown before `/start`
- `/setabouttext` - set the short About text
- `/setuserpic` - upload a bot profile image
- `/setcommands` - register Telegram command suggestions
- `/setprivacy` - control whether the bot receives group messages
- `/deletebot` - permanently delete the bot

Recommended command list:

```text
start - Start the bot and show welcome information
help - Show usage instructions
about - Show developer and project information
```

Send the command list through `/setcommands`, selecting the bot and pasting:

```text
start - Start the bot and show options
generate - Get image-generation instructions
examples - Show useful prompt examples
help - Show usage and troubleshooting help
status - Check bot service status
about - Show developer and project information
website - Open the public website
support - Get project support information
cancel - Cancel the current prompt instruction
```

Recommended bot description:

```text
Generate AI images from text prompts using Perchance and Browserless.
```

BotFather settings do not set the Vercel environment variables or register the webhook. Those are separate steps.

## Create the Browserless Account

1. Open <https://chrome.browserless.io>.
2. Create or sign in to the account.
3. Open the API or dashboard section.
4. Copy the Browserless API key.
5. Store it privately as `BROWSERLESS_KEY`.

If using a custom Browserless endpoint, set:

```env
BROWSERLESS_URL=https://your-browserless-host
```

The default endpoint is `https://chrome.browserless.io`.

## Local Development

### Install

```powershell
cd E:\Projects\imageishere
npm install
Copy-Item .env.example .env
```

### Configure `.env`

```env
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
WEBHOOK_SECRET=your_long_random_webhook_secret
BROWSERLESS_KEY=your_browserless_api_key
BROWSERLESS_URL=https://chrome.browserless.io
PERCHANCE_URL=https://perchance.org/ai-text-to-image-generator
```

Generate a strong webhook secret with PowerShell:

```powershell
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$rng.Dispose()
[BitConverter]::ToString($bytes).Replace('-', '').ToLower()
```

Telegram allows `secret_token` characters from `A-Z`, `a-z`, `0-9`, `-`, and `_`. The hexadecimal example above contains only Telegram-safe characters.

Use the same secret in Vercel and when registering the Telegram webhook.

### Run local polling

```powershell
npm start
```

Local polling uses [`bot.js`](bot.js). It does not require Vercel when testing locally.

Other local commands:

```powershell
npm run dev
npm run check
npm test
```

Stop polling with `Ctrl+C`. Do not run local polling and a Telegram webhook at the same time unless they are deliberately separated, because Telegram can deliver updates to only one active delivery method.

## Deploy to Vercel

### Import the repository

1. Open <https://vercel.com>.
2. Select **Add New Project**.
3. Import `refatwashere/imageishere` from GitHub.
4. Leave the framework preset on **Other** or no-framework when prompted.
5. Confirm Node.js is available through `package.json`.
6. Do not add credentials directly to source code.

### Add environment variables

Open **Project Settings > Environment Variables**, then add:

| Variable | Required | Purpose |
| --- | ---: | --- |
| `TELEGRAM_BOT_TOKEN` | Yes | Authenticates Telegram Bot API requests |
| `WEBHOOK_SECRET` | Recommended | Validates Telegram's `secret_token` header |
| `BROWSERLESS_KEY` | Yes | Authenticates Browserless requests |
| `BROWSERLESS_URL` | No | Browserless endpoint; defaults to `https://chrome.browserless.io` |
| `PERCHANCE_URL` | No | Perchance generator URL |

Apply the variables to **Production**. If needed for testing, also apply them to Preview.

### Deploy

1. Select **Deploy**.
2. Wait for the deployment to complete.
3. Open the assigned production domain.
4. Verify the webhook health route:

```text
https://<your-vercel-domain>/api/webhook
```

A successful GET request should return:

```json
{"status":"ok","service":"Image is Here webhook"}
```

Vercel settings are in [`vercel.json`](vercel.json). The webhook entry point is [`api/webhook.js`](api/webhook.js).

### Redeploy after variable changes

After adding or changing environment variables:

1. Open **Deployments**.
2. Open the latest deployment menu.
3. Select **Redeploy**.
4. Confirm the production redeployment.

## Register the Telegram Webhook

Telegram does not provide a separate BotFather webhook-secret field. Telegram supports a `secret_token` parameter in `setWebhook`.

When the webhook is registered with `secret_token`, Telegram sends:

```text
X-Telegram-Bot-API-Secret-Token: <your secret>
```

The handler compares that header with `WEBHOOK_SECRET` before processing updates.

### PowerShell registration

Set the variables exactly once:

```powershell
$token = "YOUR_TELEGRAM_BOT_TOKEN"
$webhookUrl = "https://<your-vercel-domain>/api/webhook"
$secret = "YOUR_WEBHOOK_SECRET"

$body = @{
    url = $webhookUrl
    secret_token = $secret
    allowed_updates = @("message", "callback_query", "inline_query")
    drop_pending_updates = $true
} | ConvertTo-Json

Invoke-RestMethod `
    -Method Post `
    -Uri "https://api.telegram.org/bot$token/setWebhook" `
    -ContentType "application/json" `
    -Body $body
```

If `drop_pending_updates` is `true`, Telegram discards updates waiting while the webhook was inactive.

### cURL registration

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url":"https://<your-vercel-domain>/api/webhook",
    "secret_token":"<YOUR_WEBHOOK_SECRET>",
    "allowed_updates":["message","callback_query","inline_query"],
    "drop_pending_updates":true
  }'
```

The webhook URL must:

- Use HTTPS
- Be publicly reachable
- Point to `/api/webhook`
- Return HTTP 200 to valid Telegram requests

## Verify and Test the Bot

### Check webhook status

```powershell
$token = "YOUR_TELEGRAM_BOT_TOKEN"
Invoke-RestMethod "https://api.telegram.org/bot$token/getWebhookInfo"
```

Confirm:

- `url` matches the Vercel route
- `has_custom_certificate` is false
- `pending_update_count` is 0 or decreasing
- `last_error_message` is empty
- `allowed_updates` contains `message`, `callback_query`, and `inline_query`

### Check recent webhook errors

Use Vercel **Logs** or **Runtime Logs** and look for:

- `403` responses
- `Missing required environment variables`
- `Browserless API Error`
- `Webhook image generation failed`
- Telegram delivery failures

### Test in Telegram

1. Open <https://t.me/imageishere_bot> or the username created in BotFather.
2. Send `/start`.
3. Send `/help`.
4. Send `/about`.
5. Send a normal prompt such as `a red fox in a snowy forest`.
6. Confirm the loading message appears.
7. Confirm a generated photo is sent.

Prompt length is limited to 500 characters.

Do not send explicit, hateful, abusive, or illegal content. The bot should remain public-safe and compliant with Telegram and Perchance usage policies.

## Operate and Maintain the Bot

### Bot commands

The bot registers these commands automatically through Telegram's `setMyCommands` API, also setting the public description and commands menu button.

| Command or message | Behavior |
| --- | --- |
| `/start` | Sends the welcome message |
| `/help` | Sends usage instructions |
| `/about` | Sends project and developer information |
| `/generate` | Explains prompt format |
| `/examples` | Shows prompt examples |
| `/status` | Checks public service status |
| `/website` | Opens the public website |
| `/support` | Shows support contact information |
| `/cancel` | Confirms that no prompt session is active |
| Normal text | Starts Browserless image generation |
| Unknown `/command` | Ignored |

### Rotate the bot token

1. Revoke or regenerate the token in @BotFather.
2. Update `TELEGRAM_BOT_TOKEN` in Vercel.
3. Redeploy the production project.
4. Register the webhook again if required.
5. Send `/start` to verify delivery.

### Rotate the webhook secret

1. Generate a new random secret.
2. Update `WEBHOOK_SECRET` in Vercel.
3. Redeploy production.
4. Register the webhook again with the same new secret.
5. Run `getWebhookInfo` and send `/start`.

### Rotate the Browserless key

1. Create or copy a new Browserless key.
2. Update `BROWSERLESS_KEY` in Vercel.
3. Redeploy production.
4. Generate one test image.
5. Revoke the old key if it is no longer required.

### Remove the webhook

This switches Telegram back to a state with no custom webhook:

```powershell
Invoke-RestMethod `
    -Method Post `
    -Uri "https://api.telegram.org/bot$token/deleteWebhook" `
    -ContentType "application/json" `
    -Body '{"drop_pending_updates":true}'
```

If the local polling process is then started, do not leave the webhook registered at the same time.

### Return to local polling

1. Delete or deactivate the Telegram webhook.
2. Put credentials in `.env`.
3. Run `npm start`.
4. Stop polling before switching back to Vercel.

## Troubleshooting

### 403 Forbidden

Causes:

- `WEBHOOK_SECRET` differs from the `secret_token` registered with Telegram
- Vercel has not redeployed after a secret change
- The Telegram request header is missing

Fix:

1. Confirm the Vercel variable exactly matches the registered secret.
2. Redeploy production.
3. Register the webhook again.
4. Send another `/start` update.

### 404 from the webhook URL

Causes:

- Incorrect Vercel domain
- Incorrect route path
- File is not named or located under `api/`

Fix:

- Use `https://<domain>/api/webhook`
- Confirm [`api/webhook.js`](api/webhook.js) exists
- Confirm Vercel deployed the latest commit

### `Missing required environment variables`

Add `TELEGRAM_BOT_TOKEN` and `BROWSERLESS_KEY` to Vercel, then redeploy.

### Browserless fails or times out

Check:

- Browserless account status and quota
- `BROWSERLESS_KEY`
- `BROWSERLESS_URL`
- Perchance availability
- Vercel function duration
- Browserless response logs

The default function timeout is 60 seconds in [`vercel.json`](vercel.json).

### Telegram sends no message

Check:

- `getWebhookInfo`
- Vercel Runtime Logs
- Bot privacy settings
- Telegram bot token
- The update is a supported `message`
- The bot was not blocked by the Telegram user

### Image URL is invalid

Browserless selectors or Perchance UI structure may have changed. Update [`lib/image-generator.js`](lib/image-generator.js) and redeploy.

### Updates repeat or remain pending

1. Check Vercel logs for repeated errors.
2. Confirm the webhook responds quickly.
3. Fix the environment or external service error.
4. Register with `drop_pending_updates=true` to clear stale updates.

## Testing and Quality

Run the project checks:

```powershell
npm run check
npm test
npm audit --omit=dev
```

Automated tests are in [`test/webhook.test.js`](test/webhook.test.js).

## Project Structure

```text
.
├── api/
│   └── webhook.js          # Vercel Telegram webhook handler
├── lib/
│   └── image-generator.js  # Shared Browserless/Perchance integration
├── test/
│   └── webhook.test.js     # Webhook behavior tests
├── bot.js                  # Optional local polling mode
├── .env.example            # Public environment variable template
├── .gitignore              # Secret and generated-file exclusions
├── package.json            # Scripts and dependencies
├── package-lock.json       # Reproducible dependency versions
├── vercel.json             # Vercel function configuration
└── README.md               # Deployment and operation guide
```
