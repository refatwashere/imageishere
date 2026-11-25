require('dotenv').config();

const axios = require('axios');
const { generateImageViaPerchance } = require('../lib/image-generator');

async function sendTelegramMessage(chatId, text) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, {
        chat_id: chatId,
        text
    }, { timeout: 10000 });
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

module.exports = async function handler(req, res) {
    if (req.method === 'GET') {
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

    const update = req.body;
    console.log('Telegram update received:', JSON.stringify({
        update_id: update?.update_id,
        chat_id: update?.message?.chat?.id,
        text: update?.message?.text
    }));

    const message = update?.message;
    const chatId = message?.chat?.id;
    const text = typeof message?.text === 'string' ? message.text.trim() : '';

    if (!chatId) {
        return res.status(200).json({ status: 'ignored' });
    }

    if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.BROWSERLESS_KEY) {
        console.error('Missing required environment variables');
        await sendTelegramMessage(chatId, 'Bot configuration is incomplete. Please try again later.').catch(() => {});
        return res.status(500).json({ error: 'Server configuration error' });
    }

    if (/^\/start(?:@[^\s]+)?$/i.test(text)) {
        try {
            await sendTelegramMessage(chatId, 'Welcome to Image is Here!\n\nSend a text prompt and I’ll generate an image with Perchance AI.\n\nUse /help for commands.');
        } catch (error) {
            console.error('Failed to send /start response:', error.response?.data || error.message);
            return res.status(500).json({ error: 'Telegram response failed' });
        }
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/help(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'How to use:\n• Send a clear image prompt\n• Wait while the image is generated\n• Use /about for project information').catch(() => {});
        return res.status(200).json({ status: 'ok' });
    }

    if (/^\/about(?:@[^\s]+)?$/i.test(text)) {
        await sendTelegramMessage(chatId, 'Image is Here\nDeveloper: Robiul Islam Refat\nOrganization: refatseducare\nWebsite: https://www.refatishere.free.nf\nGitHub: https://github.com/refatwashere/imageishere').catch(() => {});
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
        const loading = await axios.post(
            `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
            { chat_id: chatId, text: '⏳ Generating image... This may take up to 60 seconds.' },
            { timeout: 10000 }
        );
        loadingMessageId = loading.data?.result?.message_id;

        const imageUrl = await generateImageViaPerchance(text);

        await sendTelegramPhoto(
            chatId,
            imageUrl,
            `✨ Generated Image\n\nPrompt: ${text}`
        );

        return res.status(200).json({ status: 'ok' });
    } catch (error) {
        console.error('Webhook image generation failed:', error.response?.data || error.message);
        await sendTelegramMessage(chatId, '💥 Error generating image. Please try again later.').catch(() => {});
        return res.status(200).json({ status: 'error' });
    } finally {
        if (loadingMessageId) {
            await deleteTelegramMessage(chatId, loadingMessageId);
        }
    }
};
