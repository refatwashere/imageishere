const axios = require('axios');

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
                const { perchanceUrl, prompt } = context;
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

                await generatorFrame.evaluate((promptText) => {
                    const textareas = Array.from(document.querySelectorAll('textarea'));
                    const input = textareas.find((element) =>
                        (element.offsetWidth || element.offsetHeight) &&
                        (element.placeholder || '').includes('robotic knight')
                    ) || textareas.find((element) =>
                        element.offsetWidth || element.offsetHeight
                    );

                    if (!input) throw new Error('No prompt textarea found');
                    input.focus();
                    input.value = promptText;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                }, prompt);

                await generatorFrame.click('#generateButtonEl');

                const imageSource = await generatorFrame.evaluate(async () => {
                    const deadline = Date.now() + 120000;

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

    const response = await axios.post(
        `${browserlessUrl}/function?timeout=150000&stealth=true`,
        {
            code,
            context: { perchanceUrl, prompt }
        },
        {
            headers: {
                Authorization: `Bearer ${browserlessKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 160000
        }
    );

    if (typeof response.data === 'string') return response.data;
    if (typeof response.data?.data === 'string') return response.data.data;

    throw new Error('Invalid response from Browserless');
}

module.exports = { generateImageViaPerchance };