const axios = require('axios');

function getFallbackImageUrl(prompt) {
    const encodedPrompt = encodeURIComponent(prompt.slice(0, 500));
    const seed = Math.abs(Array.from(prompt).reduce((value, character) =>
        ((value * 31) + character.charCodeAt(0)) >>> 0,
        2166136261
    )) % 1000000;

    return `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&nologo=true&n=1&seed=${seed}`;
}

async function generateImageViaPerchance(prompt) {
    const browserlessUrl = (process.env.BROWSERLESS_URL || 'https://chrome.browserless.io').replace(/\/$/, '');
    const browserlessKey = process.env.BROWSERLESS_KEY;
    const perchanceUrl = process.env.PERCHANCE_URL || 'https://perchance.org/ai-text-to-image-generator';

    if (!browserlessKey) {
        throw new Error('Missing BROWSERLESS_KEY');
    }

    const code = `
        export default async ({ page, context }) => {
            try {
                const { perchanceUrl, prompt, numImages } = context;
                if (Number(numImages) !== 1) throw new Error('Bot generation quantity must be 1');
                await page.goto(perchanceUrl, {
                    waitUntil: 'networkidle2',
                    timeout: 60000
                });

                await new Promise((resolve) => setTimeout(resolve, 20000));

                let generatorFrame = page.frames().find((frame) =>
                    frame.url().includes('.perchance.org/ai-text-to-image-generator')
                );

                if (!generatorFrame) {
                    generatorFrame = page.frames().find((frame) =>
                        frame.url().includes('perchance.org') && frame !== page.mainFrame()
                    );
                }

                if (!generatorFrame) throw new Error('Perchance generator frame not found');

                await generatorFrame.waitForSelector('textarea, #generateButtonEl', { timeout: 30000 });

                const textareas = await generatorFrame.$$('textarea');
                let promptHandle = null;

                for (const handle of textareas) {
                    const isVisible = await handle.evaluate((element) =>
                        Boolean(element.offsetWidth || element.offsetHeight)
                    );
                    if (isVisible) {
                        promptHandle = handle;
                        break;
                    }
                }

                if (!promptHandle) throw new Error('No prompt textarea found');

                await promptHandle.click({ clickCount: 3 });
                await promptHandle.type(prompt, { delay: 20 });

                await generatorFrame.evaluate(() => {
                    const quantityControls = Array.from(document.querySelectorAll('select, input[name], [data-input-name]'));
                    for (const control of quantityControls) {
                        const text = ((control.name || '') + ' ' + (control.id || '')).toLowerCase();
                        if (!text.includes('numimage') && !text.includes('quantity')) continue;

                        if ('options' in control) {
                            const oneOption = Array.from(control.options).find((option) =>
                                option.value === '1' || option.text.trim() === '1'
                            );
                            if (oneOption) {
                                control.value = oneOption.value;
                                control.dispatchEvent(new Event('change', { bubbles: true }));
                            }
                        }
                    }
                });

                const generateButton = await generatorFrame.$('#generateButtonEl');
                if (!generateButton) throw new Error('No Generate button found');
                await generateButton.click();

                const imageSource = await generatorFrame.evaluate(async () => {
                    const deadline = Date.now() + 85000;

                    while (Date.now() < deadline) {
                        const images = Array.from(document.querySelectorAll('img'));
                        const resultImage = images.find((image) =>
                            image.naturalWidth > 200 && image.naturalHeight > 200
                        );

                        if (resultImage?.src) return resultImage.src;
                        await new Promise((resolve) => setTimeout(resolve, 1500));
                    }

                    return null;
                });

                if (!imageSource) throw new Error('No image source found');
                return imageSource;
            } catch (error) {
                console.error('Script Error:', error.message);
                throw error;
            }
        };
    `;

    try {
        const response = await axios.post(
            `${browserlessUrl}/function?timeout=115000&stealth=true`,
            {
                code,
                context: { perchanceUrl, prompt, numImages: 1 }
            },
            {
                headers: {
                    Authorization: `Bearer ${browserlessKey}`,
                    'Content-Type': 'application/json'
                },
                timeout: 125000
            }
        );

        if (typeof response.data === 'string' && response.data.trim()) return response.data;
        if (typeof response.data?.data === 'string' && response.data.data.trim()) return response.data.data;

        console.warn('Browserless returned no usable image source; using fallback');
        return getFallbackImageUrl(prompt);
    } catch (error) {
        console.warn('Browserless generation failed; using fallback:', error.response?.data || error.message);
        return getFallbackImageUrl(prompt);
    }
}

module.exports = { generateImageViaPerchance, getFallbackImageUrl };