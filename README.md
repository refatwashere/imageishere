# Image is Here

A public Telegram bot that turns text prompts into images using Perchance AI and Browserless.

## Developer

- Developer: Robiul Islam Refat
- Organization: refatseducare
- GitHub: https://github.com/refatwashere
- Website: https://www.refatishere.free.nf
- Email: refatseducare@gmail.com
- Telegram: https://t.me/imageishere_bot
- Deployment: public

## Prerequisites

- Node.js 18 or newer
- A Telegram bot token from [BotFather](https://t.me/BotFather)
- A Browserless API key

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the local environment file:

   ```bash
   Copy-Item .env.example .env
   ```

3. Add the required values in `.env`:

   ```env
   TELEGRAM_BOT_TOKEN=your_telegram_bot_token
   WEBHOOK_SECRET=choose_a_long_random_secret
   BROWSERLESS_KEY=your_browserless_api_key
   BROWSERLESS_URL=https://chrome.browserless.io
   PERCHANCE_URL=https://perchance.org/ai-text-to-image-generator
   ```

4. Start the bot:

   ```bash
   npm start
   ```

## Commands

- `/start` - welcome message and usage introduction
- `/help` - usage instructions
- `/about` - project and developer information
- Send any normal text message to generate an image

## Scripts

- `npm start` - start the bot
- `npm run dev` - start with Nodemon
- `npm run check` - validate JavaScript syntax
- `npm test` - run webhook tests
- `npm run vercel:dev` - run the Vercel project locally

## Project Structure

- `api/webhook.js` - Vercel Telegram webhook handler
- `lib/image-generator.js` - shared Browserless/Perchance generator
- `bot.js` - optional local long-polling mode
- `test/webhook.test.js` - webhook behavior tests
- `package.json` - package metadata and scripts
- `vercel.json` - Vercel function configuration
- `.env.example` - public environment variable template
- `.gitignore` - secrets and generated files excluded from Git

## Repository

https://github.com/refatwashere/imageishere.git


## Vercel Webhook Deployment

Telegram does not expose a separate webhook-secret field in BotFather. Use Telegram's `secret_token` parameter when registering the webhook instead. Telegram then adds `X-Telegram-Bot-API-Secret-Token` to each update request.

Deploy this repository to Vercel, then add these environment variables in **Project Settings > Environment Variables**:

- `TELEGRAM_BOT_TOKEN`
- `WEBHOOK_SECRET` (recommended Telegram `secret_token` value)
- `BROWSERLESS_KEY`
- `BROWSERLESS_URL` (optional, defaults to `https://chrome.browserless.io`)
- `PERCHANCE_URL` (optional)

The webhook route is [`api/webhook.js`](api/webhook.js). It is available at:

```text
https://<your-vercel-domain>/api/webhook
```

After deployment, register the webhook:

```powershell
$token = "YOUR_TELEGRAM_BOT_TOKEN"
$url = "https://<your-vercel-domain>/api/webhook"
$secret = "YOUR_WEBHOOK_SECRET"

$body = @{ url = $url; secret_token = $secret } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$token/setWebhook" -ContentType "application/json" -Body $body
```

Verify the webhook status:

```powershell
Invoke-RestMethod "https://api.telegram.org/bot$token/getWebhookInfo"
```

## Testing

Run syntax, behavior, and dependency checks:

```bash
npm run check
npm test
npm audit --omit=dev
```