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
- `npm run check` - validate bot JavaScript syntax

## Project Structure

- `bot.js` - Telegram bot and image-generation logic
- `package.json` - package metadata and scripts
- `.env.example` - public environment variable template
- `.gitignore` - secrets and generated files excluded from Git

## Repository

https://github.com/refatwashere/imageishere.git
