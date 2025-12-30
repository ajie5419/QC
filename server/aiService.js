
const { GoogleGenAI, Type } = require('@google/genai');
const { logger } = require('./database');

const AI_TIMEOUT_MS = 15000;

class APIError extends Error {
    constructor(message, statusCode = 500) {
        super(message);
        this.statusCode = statusCode;
    }
}

const timeoutPromise = (ms) => new Promise((_, reject) => setTimeout(() => reject(new APIError('AI Timeout', 504)), ms));

const aiService = {
    /**
     * Unified generation method. 
     * Handles provider switching internally.
     */
    async generate(settings, { systemPrompt, userPrompt, jsonMode = true, schema = null }) {
        const { provider, gemini_key, deepseek_key } = settings;

        logger.debug(`AI Request: Provider=${provider}, JSON=${jsonMode}`);

        if (provider === 'deepseek') {
            return this.callDeepSeek(deepseek_key, systemPrompt, userPrompt, jsonMode);
        } else {
            // Default to Gemini
            return this.callGemini(gemini_key, systemPrompt, userPrompt, schema);
        }
    },

    async callDeepSeek(apiKey, systemPrompt, userPrompt, jsonMode = true) {
        if (!apiKey) throw new APIError("DeepSeek API Key Missing", 400);
        const controller = new AbortController();
        
        const fetchPromise = fetch("https://api.deepseek.com/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
            body: JSON.stringify({
                model: "deepseek-chat",
                messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
                response_format: jsonMode ? { type: "json_object" } : { type: "text" },
                stream: false, temperature: 1.0
            }),
            signal: controller.signal
        });

        try {
            const response = await Promise.race([fetchPromise, timeoutPromise(AI_TIMEOUT_MS)]);
            if (!response.ok) {
                const errText = await response.text();
                logger.error(`DeepSeek API Error: ${errText}`);
                throw new Error("DeepSeek Provider Error");
            }
            const data = await response.json();
            return data.choices[0].message.content;
        } catch (e) {
            controller.abort();
            logger.error(`DeepSeek Call Failed: ${e.message}`);
            throw e;
        }
    },

    async callGemini(apiKey, systemPrompt, userPrompt, schemaType = null) {
        if (!apiKey) throw new APIError("Gemini API Key Missing", 400);
        
        const ai = new GoogleGenAI({ apiKey });
        const config = { systemInstruction: systemPrompt, responseMimeType: "application/json" };
        if (schemaType) config.responseSchema = schemaType;

        const generatePromise = ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: userPrompt,
            config: config
        });

        try {
            const response = await Promise.race([generatePromise, timeoutPromise(AI_TIMEOUT_MS)]);
            return response.text;
        } catch (e) {
            logger.error(`Gemini Call Failed: ${e.message}`);
            throw e;
        }
    }
};

module.exports = { aiService, APIError };
