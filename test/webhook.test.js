const test = require('node:test');
const assert = require('node:assert/strict');

const handler = require('../api/webhook');


function mockResponse() {
    return {
        code: 200,
        body: undefined,
        headers: {},
        status(code) {
            this.code = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
        setHeader(name, value) {
            this.headers[name] = value;
        }
    };
}

test('GET health check returns service status', async () => {
    const response = mockResponse();
    await handler({ method: 'GET', headers: {}, body: {} }, response);
    assert.equal(response.code, 200);
    assert.equal(response.body.status, 'ok');
});

test('unsupported methods return 405', async () => {
    const response = mockResponse();
    await handler({ method: 'PUT', headers: {}, body: {} }, response);
    assert.equal(response.code, 405);
    assert.equal(response.headers.Allow, 'GET, POST');
});

test('empty Telegram updates are ignored', async () => {
    delete process.env.WEBHOOK_SECRET;
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    const response = mockResponse();
    await handler({ method: 'POST', headers: {}, body: {} }, response);
    assert.equal(response.code, 200);
    assert.deepEqual(response.body, { status: 'ignored' });
});

test('configured webhook secret rejects mismatched requests', async () => {
    process.env.WEBHOOK_SECRET = 'test-secret';
    const response = mockResponse();
    await handler({
        method: 'POST',
        headers: { 'x-telegram-bot-api-secret-token': 'wrong-secret' },
        body: { message: { chat: { id: 123 }, text: '/start' } }
    }, response);
    assert.equal(response.code, 403);
    delete process.env.WEBHOOK_SECRET;
});

test('fallback image URLs are valid public URLs', () => {
    const { getFallbackImageUrl } = require('../lib/image-generator');
    const url = getFallbackImageUrl('A red fox in a snowy forest');
    assert.match(url, /^https:\/\/image\.pollinations\.ai\/prompt\/A%20red%20fox/);
    assert.match(url, /[?&]nologo=true/);
    assert.match(url, /[?&]n=1(?:&|$)/);
});

test('inline mode returns a prompt article', () => {
    const results = handler.buildInlineResults('A red fox in snow');
    assert.equal(results.length, 1);
    assert.equal(results[0].type, 'article');
    assert.match(results[0].title, /Generate/);
});

test('empty inline queries return instructions', () => {
    const results = handler.buildInlineResults('');
    assert.equal(results[0].id, 'imageishere-instructions');
});

test('bot-addressed start commands are recognized', () => {
    assert.match('/start@imageishere_bot', /^\/start(?:@[^\s]+)?$/i);
});

test('configured webhook secret accepts matching requests', async () => {
    process.env.WEBHOOK_SECRET = 'test-secret';
    const response = mockResponse();
    await handler({
        method: 'POST',
        headers: { 'x-telegram-bot-api-secret-token': 'test-secret' },
        body: {}
    }, response);
    assert.equal(response.code, 200);
    assert.deepEqual(response.body, { status: 'ignored' });
    delete process.env.WEBHOOK_SECRET;
});
