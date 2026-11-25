const axios = require('axios');

async function generateImageViaPerchance(prompt) {
    const browserlessUrl = (process.env.BROWSERLESS_URL || 'https://chrome.browserless.io').replace(/\/$/, '');
    const browserlessKey = process.env.BROWSERLESS_KEY;
    const perchanceUrl = process.env.PERCHANCE_URL || 'https://perchance.org/ai-text-to-image-generator';

    if (!browserlessKey) {
        throw new Error('Missing BROWSERLESS_KEY');
    }

    const promptJson = JSON.stringify(prompt);
    const script = `
        (async () => {
            try {
                await page.goto('${perchanceUrl}', {
                    waitUntil: 'networkidle0',
                    timeout: 45000
                });

                await page.waitForSelector('textarea, [contenteditable="true"]', { timeout: 15000 });

                const inputs = document.querySelectorAll('textarea, [contenteditable="true"]');
                if (!inputs.length) throw new Error('No input field found');

                const promptInput = inputs[0];
                promptInput.innerText = '';
                promptInput.focus();
                await promptInput.type(${promptJson}, { delay: 20 });
                promptInput.blur();

                const buttons = Array.from(document.querySelectorAll('button'));
                const generateButton = buttons.find((button) =>
                    button.innerText.toLowerCase().includes('generate') ||
                    button.innerText.toLowerCase().includes('create')
                );

                if (generateButton) {
                    generateButton.click();
                } else {
                    const fallbackButton = buttons.find((button) => !button.closest('.settings-panel'));
                    if (!fallbackButton) throw new Error('No Generate button found');
                    fallbackButton.click();
                }

                await page.waitForSelector(
                    'img.result, .image-container img, img[src*="base64"], img[src*="blob"]',
                    { timeout: 30000 }
                );

                const images = document.querySelectorAll('img');
                for (const image of images) {
                    if (image.naturalWidth > 200 && image.naturalHeight > 200) {
                        return image.src;
                    }
                }

                return images[0]?.src || null;
            } catch (error) {
                console.error('Script Error:', error.message);
                throw error;
            }
        })();
    `;

    const response = await axios.post(
        `${browserlessUrl}/function`,
        { script, timeout: 60000 },
        {
            headers: {
                Authorization: `Bearer ${browserlessKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 65000
        }
    );

    if (typeof response.data === 'string') return response.data;
    if (typeof response.data?.data === 'string') return response.data.data;

    throw new Error('Invalid response from Browserless');
}

module.exports = { generateImageViaPerchance };