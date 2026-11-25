require('dotenv').config();

const { Bot } = require('node-telegram-bot-api');
const { run } = require('node-telegram-bot-api/node');
const { generateImageViaPerchance } = require('./lib/image-generator');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BROWSERLESS_KEY = process.env.BROWSERLESS_KEY;

if (!TOKEN) {
    console.error('Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and add your bot token.');
    process.exit(1);
}

if (!BROWSERLESS_KEY) {
    console.error('Missing BROWSERLESS_KEY. Copy .env.example to .env and add your Browserless API key.');
    process.exit(1);
}

const bot = new Bot(TOKEN);

// --- TELEGRAM HANDLERS ---

bot.command('start', (ctx) => ctx.reply(
    'Welcome to Image is Here!\n\nSend a text prompt and I’ll generate an image with Perchance AI.\n\nUse /help for commands.'
));

bot.command('help', (ctx) => ctx.reply(
    'How to use:\n• Send a clear image prompt\n• Wait while the image is generated\n• Use /about for project information'
));

bot.command('about', (ctx) => ctx.reply(
    'Image is Here\nDeveloper: Robiul Islam Refat\nOrganization: refatseducare\nWebsite: https://www.refatishere.free.nf\nGitHub: https://github.com/refatwashere/imageishere'
));

bot.on('message', async (ctx) => {
    const msg = ctx.message;
    const chatId = msg?.chat?.id;
    const text = msg?.text;

    if (chatId && typeof text === 'string' && text.trim() && !text.startsWith('/')) {
        if (text.trim().length > 500) {
            await ctx.reply('Please keep your prompt to 500 characters or fewer.');
            return;
        }

        const loadingMsg = await ctx.reply('⏳ Generating image... This may take up to 60 seconds.');

        try {
            const imageUrl = await generateImageViaPerchance(text.trim());

            if (imageUrl) {
                await bot.api.sendPhoto({
                    chat_id: chatId,
                    photo: imageUrl,
                    caption: `✨ Generated Image\n\nPrompt: ${text.trim()}`
                });
            } else {
                await ctx.reply('❌ Failed to retrieve the image URL. Please try again.');
            }
        } catch (err) {
            console.error('Image generation failed:', err);
            await ctx.reply('💥 Error generating image. Please try again later.');
        } finally {
            try {
                await bot.api.deleteMessage({
                    chat_id: chatId,
                    message_id: loadingMsg.message_id
                });
            } catch (error) {
                console.warn('Could not delete loading message:', error.message);
            }
        }
    }
});

bot.catch((err, ctx) => {
    console.error('Telegram update failed:', err);
    if (ctx) {
        ctx.reply('Unexpected error. Please try again later.').catch(() => {});
    }
});

run(bot).catch((error) => {
    console.error('Bot polling failed:', error);
    process.exitCode = 1;
});

console.log('🤖 Bot is starting...');