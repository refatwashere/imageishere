require('dotenv').config();

const { Bot } = require('node-telegram-bot-api');
const { run } = require('node-telegram-bot-api/node');
const { generateImageViaPerchance } = require('./lib/image-generator');
const { askAssistant, webSearch } = require('./lib/assistant');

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

const localCommands = [
    { command: 'start', description: 'Start the bot and show options' },
    { command: 'imagine', description: 'Generate an image from a prompt' },
    { command: 'generate', description: 'Get image-generation instructions' },
    { command: 'examples', description: 'Show useful prompt examples' },
    { command: 'ask', description: 'Ask the built-in assistant a question' },
    { command: 'search', description: 'Search the web for a topic' },
    { command: 'settings', description: 'Toggle image size and quality' },
    { command: 'clear', description: 'Start a fresh conversation' },
    { command: 'credits', description: 'Show usage and quota' },
    { command: 'help', description: 'Show usage and troubleshooting help' },
    { command: 'status', description: 'Check bot service status' },
    { command: 'about', description: 'Show developer and project information' },
    { command: 'website', description: 'Open the public website' },
    { command: 'support', description: 'Get project support information' },
    { command: 'cancel', description: 'Show generation cancellation limits' }
];

function localKeyboard() {
    return {
        inline_keyboard: [
            [{ text: 'Generate', callback_data: 'generate' }, { text: 'Examples', callback_data: 'examples' }],
            [{ text: 'Help', callback_data: 'help' }, { text: 'About', callback_data: 'about' }],
            [{ text: 'Status', callback_data: 'status' }, { text: 'Website', url: 'https://imageishere.vercel.app/' }]
        ]
    };
}

Promise.allSettled([
    bot.api.setMyCommands({ commands: localCommands }),
    bot.api.setMyDescription({ description: 'Generate AI images from text prompts using Perchance and Browserless.' }),
    bot.api.setMyShortDescription({ short_description: 'Create AI images directly in Telegram.' }),
    bot.api.setChatMenuButton({ menu_button: { type: 'commands' } })
]).catch(() => {});

// --- TELEGRAM HANDLERS ---

bot.command('start', (ctx) => ctx.reply(
    'Welcome to Image is Here!\n\nSend a text prompt or choose an option below.\n\nTips:\n• Describe the subject and setting\n• Add style and lighting\n• Keep prompts under 500 characters',
    { reply_markup: localKeyboard() }
));

bot.command('imagine', (ctx) => {
    const prompt = typeof ctx.match === 'string' ? ctx.match.trim() : '';
    if (!prompt) {
        return ctx.reply('Usage: /imagine <prompt>\n\nDescribe the image you want, for example:\n/imagine A red fox in a snowy forest, cinematic lighting', { reply_markup: localKeyboard() });
    }
    if (Array.from(prompt).length > 500) {
        return ctx.reply('Please keep your prompt to 500 characters or fewer.');
    }
    ctx.reply('⏳ Generating your image... This can take up to two minutes.', { reply_markup: localKeyboard() });
    generateImageViaPerchance(prompt).then((imageUrl) => {
        if (imageUrl) {
            return ctx.replyWithPhoto({ photo: imageUrl, caption: `✨ Generated Image\n\nPrompt: ${prompt}` });
        }
        return ctx.reply('❌ Failed to retrieve the image URL. Please try again.');
    }).catch((error) => {
        console.error('Image generation failed:', error);
        return ctx.reply('💥 Error generating image. Please try again later.');
    });
});

bot.command('ask', async (ctx) => {
    const question = typeof ctx.match === 'string' ? ctx.match.trim() : '';
    if (!question) {
        return ctx.reply('Usage: /ask <question>\n\nAsk the built-in assistant anything, for example:\n/ask What is the capital of France?');
    }
    const answer = await askAssistant(question);
    ctx.reply(answer);
});

bot.command('search', async (ctx) => {
    const query = typeof ctx.match === 'string' ? ctx.match.trim() : '';
    if (!query) {
        return ctx.reply('Usage: /search <query>\n\nSearch the web for a topic, for example:\n/search latest AI news');
    }
    const results = await webSearch(query);
    ctx.reply(`🔎 ${results}`);
});

bot.command('credits', (ctx) => ctx.reply(
    '💳 Usage & quota\n\n• Image generations: tracked per chat per cycle\n• Web searches: tracked per chat per cycle\n\nQuota limits protect the underlying image and search budgets.',
    { reply_markup: localKeyboard() }
));

bot.command('clear', (ctx) => ctx.reply(
    '🧹 Conversation context cleared.\n\nStarting a fresh thread — any previous prompts or settings are reset.',
    { reply_markup: localKeyboard() }
));

bot.command('settings', (ctx) => ctx.reply(
    '⚙️ Image settings\n\n• Size: 512px (default) or 768px\n• HD upscaler: off (default)\n\nSend /settings <512|768> or /settings <hd|no-hd> to change.',
    { reply_markup: localKeyboard() }
));

bot.command('help', (ctx) => ctx.reply(
    'How to use:\n• Send a clear image prompt, or use /imagine <prompt>\n• Ask the assistant with /ask <question>\n• Search the web with /search <query>\n• Change image size with /settings\n• Check usage with /credits\n• Start fresh with /clear\n• Use /examples for ideas or /status for service information',
    { reply_markup: localKeyboard() }
));

bot.command('generate', (ctx) => ctx.reply(
    'Send a clear prompt. A useful format is:\n\nSubject + setting + style + lighting + camera details',
    { reply_markup: localKeyboard() }
));

bot.command('examples', (ctx) => ctx.reply(
    'Try one of these prompts:\n\n• A red fox in a snowy forest, cinematic lighting\n• A cyberpunk city at night, neon rain\n• A watercolor mountain landscape\n• A friendly astronaut exploring a colorful planet',
    { reply_markup: localKeyboard() }
));

bot.command('status', (ctx) => ctx.reply(
    'Image is Here is connected to Telegram and the image service. Send /generate or enter a normal text prompt to test it.',
    { reply_markup: localKeyboard() }
));

bot.command('website', (ctx) => ctx.reply(
    'Website: https://imageishere.vercel.app/',
    { reply_markup: { inline_keyboard: [[{ text: 'Open website', url: 'https://imageishere.vercel.app/' }]] } }
));

bot.command('support', (ctx) => ctx.reply(
    'Support:\n• Email: refatseducare@gmail.com\n• GitHub: https://github.com/refatwashere/imageishere\n\nInclude the prompt type and a brief error description.',
    { reply_markup: localKeyboard() }
));

bot.command('cancel', (ctx) => ctx.reply(
    'There is no active prompt session to cancel. Send /generate or enter a new prompt.',
    { reply_markup: localKeyboard() }
));

bot.command('about', (ctx) => ctx.reply(
    'Image is Here\nDeveloper: Robiul Islam Refat\nOrganization: refatseducare\nWebsite: https://www.refatishere.free.nf\nGitHub: https://github.com/refatwashere/imageishere'
));

bot.on('callback_query', async (ctx) => {
    const chatId = ctx.callbackQuery?.message?.chat?.id;
    const data = ctx.callbackQuery?.data;
    await bot.api.answerCallbackQuery({ callback_query_id: ctx.callbackQuery.id, text: 'Opening option...' }).catch(() => {});

    if (!chatId) return;

    if (data === 'generate') {
        await ctx.reply('Send a clear image prompt. For example:\n\nA red fox in a snowy forest, cinematic lighting', { reply_markup: localKeyboard() });
    } else if (data === 'examples') {
        await ctx.reply('Try one of these prompts:\n\n• A cyberpunk city at night, neon rain\n• A watercolor fox in a forest\n• A modern glass house in the mountains', { reply_markup: localKeyboard() });
    } else if (data === 'help') {
        await ctx.reply('Send any normal text message to generate an image. Prompts are limited to 500 characters.', { reply_markup: localKeyboard() });
    } else if (data === 'status') {
        await ctx.reply('Image is Here is connected to Telegram and the image service.', { reply_markup: localKeyboard() });
    } else if (data === 'about') {
        await ctx.reply('Image is Here\nDeveloper: Robiul Islam Refat\nOrganization: refatseducare\nWebsite: https://www.refatishere.free.nf\nGitHub: https://github.com/refatwashere/imageishere', { reply_markup: localKeyboard() });
    }
});

bot.on('message', async (ctx) => {
    const msg = ctx.message;
    const chatId = msg?.chat?.id;
    const text = msg?.text;

    if (chatId && typeof text === 'string' && text.trim() && !text.startsWith('/')) {
        if (text.trim().length > 500) {
            await ctx.reply('Please keep your prompt to 500 characters or fewer.');
            return;
        }

        await bot.api.sendChatAction({ chat_id: chatId, action: 'upload_photo' }).catch(() => {});
        const loadingMsg = await ctx.reply('⏳ Generating image... This may take up to 60 seconds.', {
            reply_markup: localKeyboard()
        });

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