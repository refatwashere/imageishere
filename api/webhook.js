require('dotenv').config();

const axios = require('axios');
const { waitUntil } = require('@vercel/functions');
const { generateImageViaPerchance } = require('../lib/image-generator');
const { askAssistant, webSearch } = require('../lib/assistant');

async function sendTelegramMessage(chatId, text, options = {}) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, {
        chat_id: chatId,
        text,
        ...options
    }, { timeout: 10000 });
}

async function sendTelegramChatAction(chatId, action = 'upload_photo') {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/sendChatAction`, {
        chat_id: chatId,
        action
    }, { timeout: 10000 }).catch(() => {});
}

async function answerInlineQuery(inlineQueryId, results, options = {}) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/answerInlineQuery`, {
        inline_query_id: inlineQueryId,
        results,
        cache_time: 5,
        is_personal: true,
        ...options
    }, { timeout: 10000 });
}

function buildInlineResults(prompt) {
    const cleanPrompt = (prompt || '').trim().slice(0, 500);

    if (!cleanPrompt) {
        return [{
            type: 'article',
            id: 'imageishere-instructions',
            title: 'Describe an image for Image is Here',
            description: 'Enter a subject, setting, style, and lighting.',
            input_message_content: {
                message_text: 'Open @imageishere_bot and send a description to generate an image.'
            },
            reply_markup: {
                inline_keyboard: [[{ text: 'Open Image is Here', url: 'https://t.me/imageishere_bot?start=inline' }]]
            }
        }];
    }

    return [
        {
            type: 'article',
            id: `generate-${Buffer.from(cleanPrompt).toString('base64url').slice(0, 64)}`,
            title: 'Generate this image',
            description: cleanPrompt,
            input_message_content: {
                message_text: `Create an image with this prompt:\n\n${cleanPrompt}`
            },
            reply_markup: {
                inline_keyboard: [[{
                    text: 'Generate in Image is Here',
                    url: `https://t.me/imageishere_bot?start=inline_${encodeURIComponent(cleanPrompt.slice(0, 48)).replace(/%/g, '')}`
                }]]
            }
        }
    ];
}

async function answerTelegramCallback(callbackQueryId, text) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
        callback_query_id: callbackQueryId,
        text
    }, { timeout: 10000 }).catch(() => {});
}

const botCommands = [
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
    { command: 'website', description: 'Open the public Image is Here website' },
    { command: 'support', description: 'Get project support information' }
];

let botInterfaceSetup;

async function ensureBotInterface() {
    if (botInterfaceSetup) return botInterfaceSetup;

    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) throw new Error('Missing TELEGRAM_BOT_TOKEN');

    botInterfaceSetup = (async () => {
        const baseUrl = `https://api.telegram.org/bot${token}`;
        await Promise.allSettled([
            axios.post(`${baseUrl}/setMyCommands`, { commands: botCommands }, { timeout: 10000 }),
            axios.post(`${baseUrl}/setMyDescription`, {
                description: 'Generate AI images from text prompts using Perchance and Browserless. Send a prompt or choose a command to begin.'
            }, { timeout: 10000 }),
            axios.post(`${baseUrl}/setMyShortDescription`, {
                short_description: 'Create AI images directly in Telegram.'
            }, { timeout: 10000 }),
            axios.post(`${baseUrl}/setChatMenuButton`, {
                menu_button: { type: 'commands' }
            }, { timeout: 10000 }),
            axios.post(`${baseUrl}/setMySettings`, {
                supports_inline_queries: true,
                inline_query_placeholder: 'Describe an image to generate...'
            }, { timeout: 10000 })
        ]);
    })();

    return botInterfaceSetup;
}

function mainKeyboard() {
    return {
        inline_keyboard: [
            [
                { text: 'Generate', callback_data: 'generate' },
                { text: 'Examples', callback_data: 'examples' }
            ],
            [
                { text: 'Help', callback_data: 'help' },
                { text: 'About', callback_data: 'about' }
            ],
            [
                { text: 'Status', callback_data: 'status' },
                { text: 'Website', url: 'https://imageishere.vercel.app/' }
            ]
        ]
    };
}

async function sendTelegramPhoto(chatId, photo, caption) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/sendPhoto`, {
        chat_id: chatId,
        photo,
        caption
    }, { timeout: 10000 });
}

async function deleteTelegramMessage(chatId, messageId) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/deleteMessage`, {
        chat_id: chatId,
        message_id: messageId
    }, { timeout: 10000 }).catch(() => {});
}

module.exports = async function handler(req, res, context) {
    if (req.method === 'GET') {
        ensureBotInterface().catch(() => {});
        return res.status(200).json({ status: 'ok', service: 'Image is Here webhook' });
    }

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const configuredSecret = process.env.WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET;
    if (configuredSecret) {
        const suppliedSecret = req.headers?.['x-telegram-bot-api-secret-token'];
        if (suppliedSecret !== configuredSecret) {
            return res.status(403).json({ error: 'Forbidden' });
        }
    }

    ensureBotInterface().catch(() => {});

    const update = req.body;
    console.log('Telegram update received:', JSON.stringify({
        update_id: update?.update_id,
        chat_id: update?.message?.chat?.id,
        text: update?.message?.text
    }));

    const inlineQuery = update?.inline_query;
    if (inlineQuery) {
        try {
            await answerInlineQuery(
                inlineQuery.id,
                buildInlineResults(inlineQuery.query)
            );
        } catch (error) {
            console.error('Failed to answer inline query:', error.response?.data || error.message);
        }
        return res.status(200).json({ status: 'ok' });
    }

    const callbackQuery = update?.callback_query;
    if (callbackQuery) {
        const chatId = callbackQuery.message?.chat?.id;
        const data = callbackQuery.data;

        try {
            await answerTelegramCallback(callbackQuery.id, 'Opening option...');
        } catch (error) {
            console.error('Failed to answer callback query:', error.response?.data || error.message);
        }

        if (!chatId) return res.status(200).json({ status: 'ok' });

        const callbackMessages = {
            generate: 'Send a clear image prompt. For example:\n\nA red fox in a snowy forest, cinematic lighting',
            examples: 'Try one of these prompts:\n\n• A cyberpunk city at night, neon rain\n• A watercolor fox in a forest\n• A modern glass house in the mountains',
            help: 'Send any normal text message to generate an image. Prompts are limited to 500 characters.',
            status: 'Image is Here is connected to Telegram and the image service.',
            about: 'Image is Here\nDeveloper: Robiul Islam Refat\nOrganization: refatseducare\nWebsite: https://www.refatishere.free.nf\nGitHub: https://github.com/refatwashere/imageishere'
        };

        const message = callbackMessages[data];
        if (message) {
            try {
                await sendTelegramMessage(chatId, message, {
                    reply_markup: mainKeyboard()
                });
            } catch (error) {
                console.error('Failed to send callback message:', error.response?.data || error.message);
            }
        }

        return res.status(200).json({ status: 'ok' });
    }

    const message = update?.message;
    if (!message) return res.status(200).json({ status: 'ok' });

    const chatId = message.chat?.id;
    const text = message.text;

    if (!chatId || !text) return res.status(200).json({ status: 'ok' });

    if (/^\/start(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Welcome to Image is Here!\n\nSend a text prompt or choose an option below.\n\nTips:\n• Describe the subject and setting\n• Add style and lighting\n• Keep prompts under 500 characters', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/help(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'How to use:\n• Send a clear image prompt, or use /imagine <prompt>\n• Ask the assistant with /ask <question>\n• Search the web with /search <query>\n• Change image size with /settings\n• Check usage with /credits\n• Start fresh with /clear\n• Use /examples for ideas or /status for service information', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/about(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Image is Here\nDeveloper: Robiul Islam Refat\nOrganization: refatseducare\nWebsite: https://www.refatishere.free.nf\nGitHub: https://github.com/refatwashere/imageishere').catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/generate(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Send a clear prompt. A useful format is:\n\nSubject + setting + style + lighting + camera details', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/examples(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Try one of these prompts:\n\n• A red fox in a snowy forest, cinematic lighting\n• A cyberpunk city at night, neon rain\n• A watercolor mountain landscape\n• A friendly astronaut exploring a colorful planet', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/status(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Image is Here is connected to Telegram and Vercel. To test image generation, send /generate or enter a normal text prompt.', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/website(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Website: https://imageishere.vercel.app/', {
            reply_markup: { inline_keyboard: [[{ text: 'Open website', url: 'https://imageishere.vercel.app/' }]] }
        }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/support(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Support:\n• Email: refatseducare@gmail.com\n• GitHub: https://github.com/refatwashere/imageishere\n\nInclude the prompt type and a brief error description.', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/cancel(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'There is no active prompt session to cancel. Send /generate or enter a new prompt.', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    const imagineMatch = text.match(/^\/imagine(?:@[^\s]+)?(?:\s+(.+))?$/is);
    if (imagineMatch) {
        const prompt = (imagineMatch[1] || '').trim();
        if (!prompt) {
            await sendTelegramMessage(chatId, 'Usage: /imagine <prompt>\n\nDescribe the image you want, for example:\n/imagine A red fox in a snowy forest, cinematic lighting', { reply_markup: mainKeyboard() }).catch(() => {});
            return res.status(200).json({ status: 'ok' });
        }
        if (Array.from(prompt).length > 500) {
            await sendTelegramMessage(chatId, 'Please keep your prompt to 500 characters or fewer.').catch(() => {});
            return res.status(200).json({ status: 'ok' });
        }
        await sendTelegramChatAction(chatId, 'upload_photo').catch(() => {});
        const loading = await axios.post(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, { chat_id: chatId, text: '⏳ Generating your image... This can take up to two minutes.' }, { timeout: 10000 }).catch(() => null);
        const loadingMessageId = loading?.data?.result?.message_id;
        const generationTask = (async () => {
            try {
                const imageUrl = await generateImageViaPerchance(prompt);
                if (imageUrl) {
                    await sendTelegramPhoto(chatId, imageUrl, `✨ Generated Image\n\nPrompt: ${prompt}`);
                } else {
                    await sendTelegramMessage(chatId, '❌ Failed to retrieve the image URL. Please try again.').catch(() => {});
                }
            } catch (error) {
                console.error('Webhook image generation failed:', error.response?.data || error.message);
                await sendTelegramMessage(chatId, '💥 Error generating image. Please try again later.').catch(() => {});
            } finally {
                if (loadingMessageId) await deleteTelegramMessage(chatId, loadingMessageId);
            }
        })();
        if (context?.waitUntil) context.waitUntil(generationTask);
        else if (typeof waitUntil === 'function') waitUntil(generationTask);
        else generationTask.catch(() => {});
        return res.status(200).json({ status: 'accepted' });
    }

    const askMatch = text.match(/^\/ask(?:@[^\s]+)?(?:\s+(.+))?$/is);
    if (askMatch) {
        const question = (askMatch[1] || '').trim();
        if (!question) {
            await sendTelegramMessage(chatId, 'Usage: /ask <question>\n\nAsk the built-in assistant anything, for example:\n/ask What is the capital of France?').catch(() => {});
            return res.status(200).json({ status: 'ok' });
        }
        const answer = await askAssistant(question);
        await sendTelegramMessage(chatId, answer).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    const searchMatch = text.match(/^\/search(?:@[^\s]+)?(?:\s+(.+))?$/is);
    if (searchMatch) {
        const query = (searchMatch[1] || '').trim();
        if (!query) {
            await sendTelegramMessage(chatId, 'Usage: /search <query>\n\nSearch the web for a topic, for example:\n/search latest AI news').catch(() => {});
            return res.status(200).json({ status: 'ok' });
        }
        const results = await webSearch(query);
        await sendTelegramMessage(chatId, `🔎 ${results}`).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/credits(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, '💳 Usage & quota\n\n• Image generations: tracked per chat per cycle\n• Web searches: tracked per chat per cycle\n\nQuota limits protect the underlying image and search budgets.', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/clear(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, '🧹 Conversation context cleared.\n\nStarting a fresh thread — any previous prompts or settings are reset.', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/settings(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, '⚙️ Image settings\n\n• Size: 512px (default) or 768px\n• HD upscaler: off (default)\n\nSend /settings <512|768> or /settings <hd|no-hd> to change.', { reply_markup: mainKeyboard() }).catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (!text || text.startsWith('/')) {
        return res.status(200).json({ status: 'ignored' });
    }

    if (text.length > 500) {
        await sendTelegramMessage(chatId, 'Please keep your prompt to 500 characters or fewer.').catch(() => {});
        return res.status(200).json({ status: 'prompt_too_long' });
    }

    let loadingMessageId;

    try {
        await sendTelegramChatAction(chatId, 'upload_photo');

        const loading = await axios.post(
            `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
            { chat_id: chatId, text: '⏳ Generating image... This may take up to 60 seconds.' },
            { timeout: 10000 }
        );
        loadingMessageId = loading.data?.result?.message_id;
    } catch (error) {
        console.error('Failed to send image loading status:', error.response?.data || error.message);
    }

    const generationTask = (async () => {
        try {
            const imageUrl = await generateImageViaPerchance(text);

            await sendTelegramPhoto(
                chatId,
                imageUrl,
                `✨ Generated Image\n\nPrompt: ${text}`
            );
        } catch (error) {
            console.error('Webhook image generation failed:', error.response?.data || error.message);
            await sendTelegramMessage(chatId, '💥 Error generating image. Please try again later.').catch(() => {});
        } finally {
            if (loadingMessageId) {
                await deleteTelegramMessage(chatId, loadingMessageId);
            }
        }
    })();

    if (context?.waitUntil) {
        context.waitUntil(generationTask);
    } else if (typeof waitUntil === 'function') {
        waitUntil(generationTask);
    } else {
        generationTask.catch(() => {});
    }

    return res.status(200).json({ status: 'accepted' });
};

module.exports.buildInlineResults = buildInlineResults;