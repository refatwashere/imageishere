// Real services for the assistant (/ask) and web search (/search) commands.
//   /ask    -> OpenAI Chat Completions (requires OPENAI_API_KEY)
//   /search -> DuckDuckGo Instant Answer API (free, no key required)
const axios = require('axios');

const SYSTEM_PROMPT =
    'You are the imageishere Telegram assistant. Answer concisely and clearly in plain text. ' +
    'No markdown, no lists unless the user asks. Keep replies under 1500 characters.';

async function askAssistant(question) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        return '⚠️ The assistant needs an OpenAI API key. Set OPENAI_API_KEY in your environment, then try again.';
    }
    try {
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o-mini',
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: question }
                ],
                max_tokens: 400,
                temperature: 0.4
            },
            {
                headers: { Authorization: `Bearer ${apiKey}` },
                timeout: 30000
            }
        );
        const answer = response.data?.choices?.[0]?.message?.content?.trim();
        if (!answer) return 'The assistant returned an empty answer. Please try again.';
        return `🤖 ${answer}`;
    } catch (error) {
        const detail = error.response?.data?.error?.message || error.message;
        return `💥 Assistant error: ${detail}`;
    }
}

async function webSearch(query) {
    try {
        const response = await axios.get('https://api.duckduckgo.com', {
            params: { q: query, format: 'json', sk: '1', kl: 'us-en' },
            timeout: 15000
        });
        const data = response.data || {};
        const parts = [];

        if (data.AbstractText) {
            parts.push(`📄 ${data.AbstractText}`);
        }
        if (data.AbstractURL) {
            parts.push(`🔗 ${data.AbstractURL}`);
        }

        const related = (data.RelatedTopics || [])
            .filter((t) => t && t.Text && t.FirstURL)
            .slice(0, 5)
            .map((t) => `• ${t.Text} — ${t.FirstURL}`);
        if (related.length) {
            parts.push('\nRelated:\n' + related.join('\n'));
        }

        if (!data.AbstractText && !related.length) {
            return `🔎 No instant answer found for "${query}". Try a more specific query.`;
        }
        return parts.join('\n\n');
    } catch (error) {
        return `💥 Search error: ${error.message}`;
    }
}

module.exports = { askAssistant, webSearch };