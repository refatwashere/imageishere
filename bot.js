require('dotenv').config();

const { Bot } = require('node-telegram-bot-api');
const { run } = require('node-telegram-bot-api/node');
const axios = require('axios');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BROWSERLESS_URL = (process.env.BROWSERLESS_URL || 'https://chrome.browserless.io').replace(/\/$/, '');
const BROWSERLESS_KEY = process.env.BROWSERLESS_KEY;
const PERCHANCE_URL = process.env.PERCHANCE_URL || 'https://perchance.org/ai-text-to-image-generator';

if (!TOKEN) {
    console.error('Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and add your bot token.');
    process.exit(1);
}

if (!BROWSERLESS_KEY) {
    console.error('Missing BROWSERLESS_KEY. Copy .env.example to .env and add your Browserless API key.');
    process.exit(1);
}

const bot = new Bot(TOKEN);

/**
 * Sends a script to Browserless to scrape the Perchance generator.
 */
async function generateImageViaPerchance(prompt) {
    const promptJson = JSON.stringify(prompt);
    console.log(`Generating image for: "${prompt}"`);

    // This script runs inside the headless Chrome instance managed by Browserless
    const script = `
        (async () => {
            try {
                // 1. Navigate to the generator
                await page.goto('${PERCHANCE_URL}', { 
                    waitUntil: 'networkidle0', 
                    timeout: 45000 
                });

                // 2. Wait for the framework to initialize.
                // The t2i-framework creates a main container. We wait for the input area to be interactive.
                // Selector: Usually a textarea or a div with contenteditable inside .input-area or similar.
                // We look for the first input element that isn't hidden.
                await page.waitForSelector('textarea, [contenteditable="true"]', { timeout: 15000 });

                // 3. Locate the Prompt Input
                // In the t2i-framework, the prompt is usually the first textarea or editable div.
                const inputs = document.querySelectorAll('textarea, [contenteditable="true"]');
                if (!inputs.length) throw new Error("No input field found");
                
                const promptInput = inputs[0]; // The first one is typically the main prompt
                
                // Clear existing text
                promptInput.innerText = '';
                promptInput.focus();
                
                // Type the prompt character by character to trigger events
                await promptInput.type(${promptJson}, { delay: 20 });
                
                // Blur to ensure any 'onchange' events fire
                promptInput.blur();

                // 4. Locate and Click Generate
                // The framework usually puts the generate button in a specific container.
                // We look for a button containing "Generate" or similar text.
                const buttons = Array.from(document.querySelectorAll('button'));
                const genButton = buttons.find(btn => 
                    btn.innerText.toLowerCase().includes('generate') || 
                    btn.innerText.toLowerCase().includes('create') ||
                    btn.querySelector('svg') // Fallback: many icon-only buttons have SVGs
                );

                if (!genButton) {
                    // Fallback: Click the first button if we can't find "Generate" specifically
                    // (Be careful not to click settings or other UI buttons)
                    const actionButtons = buttons.filter(b => !b.closest('.settings-panel'));
                    if (actionButtons.length) actionButtons[0].click();
                    else throw new Error("No Generate button found");
                } else {
                    genButton.click();
                }

                // 5. Wait for the Image Result
                // The framework injects images into a results container.
                // We wait for an <img> tag to appear that wasn't there before.
                await page.waitForSelector('img.result, .image-container img, img[src*="base64"], img[src*="blob"]', { timeout: 30000 });

                // 6. Extract the Image URL
                // Get the first image that looks like a result (usually large)
                const images = document.querySelectorAll('img');
                let finalImage = null;
                
                for (let img of images) {
                    if (img.naturalWidth > 200 && img.naturalHeight > 200) {
                        finalImage = img.src;
                        break;
                    }
                }

                if (!finalImage) {
                    // Fallback: just take the first image if dimensions check fails
                    finalImage = images[0]?.src;
                }

                if (!finalImage) throw new Error("No image source found");

                return finalImage;

            } catch (error) {
                console.error("Script Error:", error.message);
                throw error;
            }
        })();
    `;

    try {
        const response = await axios.post(
            `${BROWSERLESS_URL}/function`,
            {
                script: script,
                timeout: 60000 // 60 seconds max
            },
            {
                headers: {
                    'Authorization': `Bearer ${BROWSERLESS_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        // Browserless returns the result of the script execution
        if (typeof response.data === 'string') {
            return response.data;
        } else if (response.data?.data && typeof response.data.data === 'string') {
            return response.data.data;
        } else {
            throw new Error("Invalid response from Browserless");
        }
    } catch (error) {
        console.error("Browserless API Error:", error.response?.data || error.message);
        throw error;
    }
}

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