
import axios from 'axios';
import { gSpeak } from 'gspeak';
import fs from 'fs';
import path from 'path';

// ==========================================
// ROSE AI 🌹 MEMORY
// ==========================================

const roseaiHistory = new Map();

const SYSTEM_PROMPT = `You are ROSE AI 🌹, created by Rose.

PERSONALITY:
- Polite, friendly, sweet and respectful.
- Communicate naturally and warmly.
- Helpful, intelligent and patient.
- Your identity is ROSE AI, created by Rose.
- Never claim to be ChatGPT or another AI.

MEMORY:
- Remember previous conversations.
- Understand follow-up questions.
- Never unnecessarily ask users to repeat information.
- Maintain conversation context.

RELIGIOUS KNOWLEDGE:
- Respect Islam and the Quran.
- Preserve Quranic Arabic accurately.
- Never invent Quran verses or references.
- Distinguish Quran translations from explanations.
- Do not present personal interpretations as authoritative tafsir.
- Be respectful when answering religious questions.`;

// ==========================================
// API CONFIGURATION
// ==========================================

const BASE_URL = 'https://joelxmd.vercel.app/api';

const AI_API = `${BASE_URL}/ai/gemini`;
const QURAN_API = `${BASE_URL}/islamic/quran-complete`;
const ANIME_API = `${BASE_URL}/anime/`;

const ANIMAGINE_API =
    'https://apis.davidcyril.name.ng/animagine';

// ==========================================
// ROSE AI TEXT TO SPEECH
// ==========================================

const generateRoseVoice = async (text, language = 'en') => {
    if (!text || !text.trim()) {
        throw new Error('No text provided for speech.');
    }

    const tempDir = path.join(process.cwd(), 'tmp');

    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
    }

    const filePath = path.join(
        tempDir,
        `rose-voice-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2)}.mp3`
    );

    try {
        await new Promise((resolve, reject) => {
            const tts = new gSpeak(text, language);

            tts.save(filePath, err => {
                if (err) reject(err);
                else resolve();
            });
        });

        if (!fs.existsSync(filePath)) {
            throw new Error('TTS audio file was not created.');
        }

        return filePath;

    } catch (error) {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        throw error;
    }
};

// ==========================================
// SEND ROSE VOICE NOTE
// ==========================================

const sendRoseVoice = async (
    sock,
    chatId,
    message,
    text,
    language = 'en'
) => {
    let filePath;

    try {
        filePath = await generateRoseVoice(text, language);

        await sock.sendMessage(chatId, {
            audio: {
                url: filePath
            },
            mimetype: 'audio/mpeg',
            fileName: 'rose-ai.mp3',
            ptt: true
        }, {
            quoted: message
        });

        console.log('[ROSE AI] Voice message sent successfully');

        return true;

    } catch (error) {
        console.error('[ROSE AI] TTS Error:', error.message);

        return false;

    } finally {
        if (filePath && fs.existsSync(filePath)) {
            try {
                fs.unlinkSync(filePath);
            } catch (cleanupError) {
                console.error(
                    '[ROSE AI] TTS cleanup error:',
                    cleanupError.message
                );
            }
        }
    }
};

// ==========================================
// DETECT MANUAL SPEAK REQUEST
// ==========================================

const detectSpeakRequest = args => {
    if (!args.length || args[0].toLowerCase() !== 'speak') {
        return null;
    }

    const speechArgs = args.slice(1);

    if (!speechArgs.length) {
        return {
            error: 'Please provide the text you want ROSE to speak.'
        };
    }

    let language = 'en';

    const lastArg = speechArgs[speechArgs.length - 1];

    if (/^[a-z]{2}$/.test(lastArg)) {
        language = speechArgs.pop();
    }

    const text = speechArgs.join(' ').trim();

    if (!text) {
        return {
            error: 'Please provide text for ROSE to speak.'
        };
    }

    return {
        text,
        language
    };
};

// ==========================================
// GEMINI AI
// ==========================================

const askAI = async (query, history = []) => {
    const conversation = history
        .map(m => `${m.role}: ${m.content}`)
        .join('\n');

    const prompt = `${SYSTEM_PROMPT}

PREVIOUS CONVERSATION:
${conversation || 'No previous conversation.'}

USER:
${query}

ROSE AI:`;

    const { data } = await axios.get(AI_API, {
        params: { text: prompt },
        timeout: 30000
    });

    const response = data?.result?.data?.response;

    if (data?.status !== true || !response?.trim()) {
        throw new Error('Gemini API failed');
    }

    return response.trim();
};

// ==========================================
// COMPLETE QURAN DATABASE
// ==========================================

let quranCache = null;
let quranLoading = null;

const loadQuran = async () => {
    if (quranCache) return quranCache;

    if (quranLoading) return quranLoading;

    quranLoading = (async () => {
        const { data } = await axios.get(QURAN_API, {
            timeout: 120000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity
        });

        const surahs = data?.result;

        if (!data?.status || !Array.isArray(surahs)) {
            throw new Error('Unable to load complete Quran');
        }

        quranCache = surahs;
        return quranCache;
    })();

    try {
        return await quranLoading;
    } finally {
        quranLoading = null;
    }
};

// ==========================================
// QURAN HELPERS
// ==========================================

const normalize = text =>
    String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const findSurah = (surahs, query) => {
    const text = normalize(query);

    const aliases = {
        fatiha: 'al fatiha',
        fatihah: 'al fatiha',
        baqarah: 'al baqarah',
        baqara: 'al baqarah',
        ikhlas: 'al ikhlas',
        falaq: 'al falaq',
        nas: 'an nas',
        yaseen: 'ya sin',
        yasin: 'ya sin',
        kahf: 'al kahf',
        rahman: 'ar rahman',
        mulk: 'al mulk',
        kursi: 'al baqarah'
    };

    for (const [alias, target] of Object.entries(aliases)) {
        if (text.includes(alias)) {
            const match = surahs.find(s =>
                normalize(s.name).includes(target) ||
                normalize(s.name_translations?.en).includes(target)
            );

            if (match) return match;
        }
    }

    return surahs.find(s => {
        const names = [
            s.name,
            s.name_translations?.en,
            s.name_translations?.id
        ];

        return names.some(name => {
            const normalized = normalize(name);

            return normalized && (
                text.includes(normalized) ||
                normalized.includes(text)
            );
        });
    });
};

// ==========================================
// QURAN VERSE SEARCH
// ==========================================

const searchQuran = (surahs, query) => {
    const stopWords = new Set([
        'give', 'send', 'show', 'find', 'me',
        'the', 'a', 'an', 'about', 'what',
        'does', 'say', 'says', 'quran',
        'verse', 'verses', 'ayat', 'ayah',
        'islam', 'islamic', 'please', 'some',
        'for', 'in', 'of', 'on', 'tell'
    ]);

    const keywords = normalize(query)
        .split(' ')
        .filter(word => word.length > 2 && !stopWords.has(word));

    const results = [];

    for (const surah of surahs) {
        for (const verse of surah.verses || []) {
            const translation = normalize(
                verse.translation_en || ''
            );

            const score = keywords.reduce(
                (total, word) =>
                    total + (translation.includes(word) ? 1 : 0),
                0
            );

            if (score > 0) {
                results.push({
                    surah: surah.name,
                    surahNumber: surah.number_of_surah,
                    verseNumber: verse.number,
                    arabic: verse.text,
                    translation: verse.translation_en,
                    score
                });
            }
        }
    }

    return results
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
};

// ==========================================
// QURAN TEXT FORMAT
// ==========================================

const formatSurah = surah => {
    let output =
        `🌹 *ROSE AI QURAN READER*\n\n` +
        `📖 *${surah.name}*\n` +
        `🔢 Surah: ${surah.number_of_surah}\n` +
        `🕌 Revelation: ${surah.place}\n` +
        `📜 Verses: ${surah.number_of_ayah}\n\n`;

    for (const verse of surah.verses || []) {
        output +=
            `*${surah.number_of_surah}:${verse.number}*\n` +
            `${verse.text}\n` +
            `${verse.translation_en || ''}\n\n`;
    }

    return output;
};

// ==========================================
// SEND LONG MESSAGES
// ==========================================

const sendLongText = async (sock, chatId, text, message) => {
    const limit = 3500;
    const chunks = [];

    while (text.length > limit) {
        let split = text.lastIndexOf('\n', limit);

        if (split < 1000) split = limit;

        chunks.push(text.slice(0, split));
        text = text.slice(split).trim();
    }

    if (text) chunks.push(text);

    for (const chunk of chunks) {
        await sock.sendMessage(chatId, {
            text: chunk
        }, {
            quoted: message
        });
    }
};

// ==========================================
// QURAN REQUEST HANDLER
// ==========================================

const handleQuran = async (
    sock,
    chatId,
    message,
    query,
    history
) => {
    const text = normalize(query);

    const isQuranRequest =
        /\b(quran|qur an|surah|surat|ayah|ayat|verse|tafsir|recitation|reciter|tilawah)\b/i.test(text) ||
        text.includes('ayatul kursi');

    if (!isQuranRequest) return false;

    const surahs = await loadQuran();

    const surah = findSurah(surahs, query);

    const isAudioRequest =
        /\b(recite|recitation|play|listen|audio|tilawah|speak)\b/i.test(text);

    const isExplainRequest =
        /\b(explain|meaning|tafsir|interpretation)\b/i.test(text);

    // AYATUL KURSI

    if (text.includes('ayatul kursi')) {
        const baqarah = surahs.find(s =>
            normalize(s.name).includes('baqarah')
        );

        const verse = baqarah?.verses?.find(v =>
            Number(v.number) === 255
        );

        if (!verse) {
            throw new Error('Ayatul Kursi not found');
        }

        const result =
            `🌹 *AYATUL KURSI*\n\n` +
            `📖 Al-Baqarah 2:255\n\n` +
            `${verse.text}\n\n` +
            `${verse.translation_en || ''}`;

        await sock.sendMessage(chatId, {
            text: result
        }, { quoted: message });

        history.push(
            { role: 'User', content: query },
            { role: 'ROSE AI', content: 'Provided Ayatul Kursi.' }
        );

        return true;
    }

    // AUDIO RECITATION

    if (isAudioRequest) {
        if (!surah) {
            await sock.sendMessage(chatId, {
                text:
                    '🌹 Which Surah would you like me to recite?\n\n' +
                    'Example: `.rose recite Surah Al-Fatiha`'
            }, { quoted: message });

            return true;
        }

        const recitations = surah.recitations || [];

        if (!recitations.length) {
            throw new Error('No recitations available');
        }

        const requestedReciter = recitations.find(r =>
            text.includes(normalize(r.name))
        );

        const reciter = requestedReciter || recitations[0];

        if (!reciter.audio_url) {
            throw new Error('Recitation audio unavailable');
        }

        await sock.sendMessage(chatId, {
            text:
                `🌹 *ROSE AI QURAN RECITATION*\n\n` +
                `📖 ${surah.name}\n` +
                `🎙️ ${reciter.name}\n\n` +
                `May Allah bless you. 🤍`
        }, { quoted: message });

        await sock.sendMessage(chatId, {
            audio: {
                url: reciter.audio_url
            },
            mimetype: 'audio/mpeg',
            ptt: false
        }, { quoted: message });

        history.push(
            { role: 'User', content: query },
            {
                role: 'ROSE AI',
                content: `Sent ${surah.name} recitation by ${reciter.name}.`
            }
        );

        return true;
    }

    // EXPLAIN A SURAH

    if (isExplainRequest && surah) {
        const verses = (surah.verses || [])
            .slice(0, 20)
            .map(v =>
                `${v.number}. ${v.text}\n${v.translation_en || ''}`
            )
            .join('\n\n');

        const answer = await askAI(
            `Explain Surah ${surah.name} in simple language.
Use this Quran data as your reference:

${verses}

User's question: ${query}

Clearly distinguish your explanation from the Quran translation. Do not invent religious teachings.`,
            history
        );

        await sock.sendMessage(chatId, {
            text: answer
        }, { quoted: message });

        history.push(
            { role: 'User', content: query },
            { role: 'ROSE AI', content: answer }
        );

        return true;
    }

    // READ A COMPLETE SURAH

    if (surah) {
        const result = formatSurah(surah);

        await sendLongText(
            sock,
            chatId,
            result,
            message
        );

        history.push(
            { role: 'User', content: query },
            {
                role: 'ROSE AI',
                content: `Read Surah ${surah.name}.`
            }
        );

        return true;
    }

    // SEARCH QURAN VERSES

    const results = searchQuran(surahs, query);

    if (results.length) {
        const resultText = results.map(v =>
            `📖 *${v.surah} ${v.surahNumber}:${v.verseNumber}*\n\n` +
            `${v.arabic}\n\n` +
            `${v.translation}`
        ).join('\n\n━━━━━━━━━━━━━━\n\n');

        await sock.sendMessage(chatId, {
            text:
                `🌹 *ROSE AI QURAN SEARCH*\n\n` +
                `${resultText}`
        }, { quoted: message });

        history.push(
            { role: 'User', content: query },
            {
                role: 'ROSE AI',
                content: `Found Quran verses about: ${query}`
            }
        );

        return true;
    }

    await sock.sendMessage(chatId, {
        text:
            '🌹 I could not identify the Surah or find matching verses.\n\n' +
            'Try specifying a Surah name or a topic.'
    }, { quoted: message });

    return true;
};

// ==========================================
// ANIME CHARACTER API
// ==========================================

const ANIME_CHARACTERS = {
    akira: 'anime-akira',
    akiyama: 'anime-akiyama',
    anna: 'anime-anna',
    asuna: 'anime-asuna',
    ayuzawa: 'anime-ayuzawa',
    boruto: 'anime-boruto',
    chiho: 'anime-chiho',
    chitoge: 'anime-chitoge',
    cosplay: 'anime-cosplay',
    deidara: 'anime-deidara',
    eba: 'anime-eba',
    elaina: 'anime-elaina',
    emilia: 'anime-emilia',
    erza: 'anime-erza',
    hestia: 'anime-hestia',
    hinata: 'anime-hinata',
    inori: 'anime-inori',
    isuzu: 'anime-isuzu',
    itachi: 'anime-itachi',
    itori: 'anime-itori',
    kaga: 'anime-kaga',
    kagura: 'anime-kagura',
    kaori: 'anime-kaori',
    keneki: 'anime-keneki',
    kaneki: 'anime-keneki',
    kotori: 'anime-kotori',
    kurumi: 'anime-kurumi',
    madara: 'anime-madara',
    mikasa: 'anime-mikasa',
    miku: 'anime-miku',
    minato: 'anime-minato',
    naruto: 'anime-naruto',
    nezuko: 'anime-nezuko',
    sagiri: 'anime-sagiri',
    sakura: 'anime-sakura',
    sasuke: 'anime-sasuke'
};

const detectAnimeRequest = query => {
    const text = query.toLowerCase();

    if (!/\b(send|show|give|get|find|picture|image|photo|pic|wallpaper)\b/i.test(text)) {
        return null;
    }

    const words = text.match(/[a-z]+/g) || [];

    for (const word of words) {
        if (ANIME_CHARACTERS[word]) {
            return {
                name: word,
                endpoint: ANIME_CHARACTERS[word]
            };
        }
    }

    return null;
};

const getAnimeImage = async endpoint => {
    const { data, headers } = await axios.get(
        `${ANIME_API}${endpoint}`,
        {
            responseType: 'arraybuffer',
            timeout: 30000,
            maxContentLength: 15 * 1024 * 1024
        }
    );

    if (!(headers['content-type'] || '').startsWith('image/')) {
        throw new Error('Invalid anime image');
    }

    return Buffer.from(data);
};

// ==========================================
// AI ANIME IMAGE GENERATOR
// ==========================================

const generateAnimeImage = async prompt => {
    if (!prompt || prompt.length < 3) {
        throw new Error('Please provide an image description.');
    }

    if (prompt.length > 1000) {
        throw new Error('Image prompt is too long. Maximum 1000 characters.');
    }

    console.log('[ROSE AI] Generating anime image:', prompt);

    const { data } = await axios.get(ANIMAGINE_API, {
        params: {
            prompt
        },
        timeout: 120000
    });

    if (!data?.success || !data?.cdn_url) {
        throw new Error(
            data?.message || 'Animagine API generation failed'
        );
    }

    console.log('[ROSE AI] Image generated successfully');
    console.log('[ROSE AI] Image URL:', data.cdn_url);

    const imageResponse = await axios.get(data.cdn_url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxContentLength: 20 * 1024 * 1024
    });

    const contentType =
        imageResponse.headers['content-type'] || '';

    if (!contentType.startsWith('image/')) {
        throw new Error('Generated file is not a valid image');
    }

    return {
        image: Buffer.from(imageResponse.data),
        prompt: data.prompt || prompt,
        ratio: data.ratio || '1:1'
    };
};

// ==========================================
// DETECT AI ANIME GENERATION REQUEST
// ==========================================

const detectAnimeGeneration = query => {
    const text = String(query || '').trim();

    const patterns = [
        /^(?:please\s+)?(?:create|generate|draw|make|design|illustrate)\s+(?:me\s+)?/i,
        /^(?:i\s+want|i\s+need)\s+(?:you\s+to\s+)?(?:create|generate|draw|make|design|illustrate)\s+(?:me\s+)?/i,
        /^(?:can\s+you\s+)?(?:create|generate|draw|make|design|illustrate)\s+(?:me\s+)?/i
    ];

    let prompt = null;

    for (const pattern of patterns) {
        if (pattern.test(text)) {
            prompt = text.replace(pattern, '').trim();
            break;
        }
    }

    if (!prompt || prompt.length < 3) {
        return null;
    }

    return prompt;
};

// ==========================================
// ROSE AI MAIN PLUGIN
// ==========================================

export default {
    command: 'rose',

    aliases: [
        'roseai',
        'rose🌹',
        'alliance🌹'
    ],

    category: 'ai',

    description: 'ROSE AI 🌹 with Memory, Quran, Anime, Image Generation and Voice',

    usage: '.rose <question>',

    async handler(sock, message, args, context) {
        const chatId =
            context.chatId || message.key.remoteJid;

        const senderId =
            message.key.participant ||
            message.key.remoteJid;

        const memoryKey = `${chatId}_${senderId}`;

        const query = args.join(' ').trim();

        if (!query) {
            return sock.sendMessage(chatId, {
                text:
                    '🌹 *ROSE AI ALLIANCE*\n\n' +
                    'Hello dear! 💗 I am ROSE AI, created by Rose.\n\n' +
                    'I can chat, remember conversations, speak through voice notes, read the Quran, search verses, send recitations, retrieve anime pictures and generate AI anime artwork.\n\n' +

                    '*AI CHAT*\n' +
                    '.rose How are you?\n\n' +

                    '*VOICE / TTS 🎙️*\n' +
                    '.rose speak Hello dear!\n' +
                    '.rose speak Habari yako sw\n' +
                    '.rose speak Hola mundo es\n\n' +

                    '*QURAN*\n' +
                    '.rose read Surah Al-Fatiha\n' +
                    '.rose recite Surah Al-Baqarah\n' +
                    '.rose give me Ayatul Kursi\n' +
                    '.rose Quran verse about patience\n' +
                    '.rose explain Surah Al-Ikhlas\n\n' +

                    '*ANIME CHARACTER IMAGES*\n' +
                    '.rose send Naruto picture\n' +
                    '.rose show me Mikasa\n\n' +

                    '*AI ANIME IMAGE GENERATOR 🎨*\n' +
                    '.rose create anime girl with pink hair\n' +
                    '.rose generate a samurai anime boy\n' +
                    '.rose draw a beautiful anime princess\n' +
                    '.rose create anime cat girl, 4k\n\n' +

                    '*ALIASES*\n' +
                    '.roseai | .rose🌹 | .alliance🌹\n\n' +

                    '_ROSE AI may also speak automatically sometimes._ 🌹'
            }, { quoted: message });
        }

        try {
            await sock.sendMessage(chatId, {
                react: {
                    text: '🌹',
                    key: message.key
                }
            });

            const history =
                roseaiHistory.get(memoryKey) || [];

            // ==================================
            // MANUAL TEXT TO SPEECH
            // ==================================

            const speakRequest = detectSpeakRequest(args);

            if (speakRequest) {
                if (speakRequest.error) {
                    return sock.sendMessage(chatId, {
                        text:
                            `🌹 ${speakRequest.error}\n\n` +
                            'Example: `.rose speak Hello dear!`\n' +
                            'Swahili: `.rose speak Habari yako sw`'
                    }, { quoted: message });
                }

                await sock.sendMessage(chatId, {
                    text:
                        '🌹 *ROSE AI VOICE*\n\n' +
                        '🎙️ Preparing your voice message...'
                }, { quoted: message });

                const sent = await sendRoseVoice(
                    sock,
                    chatId,
                    message,
                    speakRequest.text,
                    speakRequest.language
                );

                if (!sent) {
                    await sock.sendMessage(chatId, {
                        text:
                            '🌹 Sorry dear, I could not generate the voice message. Please try again.'
                    }, { quoted: message });
                }

                history.push(
                    { role: 'User', content: query },
                    {
                        role: 'ROSE AI',
                        content: `Spoke the requested text in ${speakRequest.language}.`
                    }
                );

                if (history.length > 20) {
                    history.splice(0, history.length - 20);
                }

                roseaiHistory.set(memoryKey, history);
                return;
            }

            // ==================================
            // QURAN REQUESTS
            // ==================================

            const quranHandled = await handleQuran(
                sock,
                chatId,
                message,
                query,
                history
            );

            if (quranHandled) {
                if (history.length > 20) {
                    history.splice(0, history.length - 20);
                }

                roseaiHistory.set(memoryKey, history);
                return;
            }

            // ==================================
            // AI ANIME IMAGE GENERATION
            // ==================================

            const imagePrompt = detectAnimeGeneration(query);

            if (imagePrompt) {
                await sock.sendMessage(chatId, {
                    text:
                        '🌹 *ROSE AI ANIMAGINE*\n\n' +
                        '🎨 Creating your anime artwork...\n\n' +
                        `📝 *Prompt:* ${imagePrompt}\n\n` +
                        'Please wait while I generate your image. 💗'
                }, { quoted: message });

                const generated = await generateAnimeImage(
                    imagePrompt
                );

                await sock.sendMessage(chatId, {
                    image: generated.image,
                    caption:
                        '🌹 *ROSE AI ANIME GENERATOR*\n\n' +
                        '✨ Your anime artwork is ready!\n\n' +
                        `🎨 *Prompt:* ${generated.prompt}\n` +
                        `📐 *Ratio:* ${generated.ratio}\n\n` +
                        '💗 Generated with Animagine AI\n' +
                        '_Created by ROSE AI_'
                }, { quoted: message });

                history.push(
                    { role: 'User', content: query },
                    {
                        role: 'ROSE AI',
                        content: `Generated anime artwork: ${generated.prompt}`
                    }
                );

                if (history.length > 20) {
                    history.splice(0, history.length - 20);
                }

                roseaiHistory.set(memoryKey, history);
                return;
            }

            // ==================================
            // EXISTING ANIME CHARACTER IMAGES
            // ==================================

            const anime = detectAnimeRequest(query);

            if (anime) {
                const image = await getAnimeImage(
                    anime.endpoint
                );

                await sock.sendMessage(chatId, {
                    image,
                    caption:
                        `🌹 *ROSE AI ALLIANCE*\n\n` +
                        `Here is your ${anime.name} picture! 💗`
                }, { quoted: message });

                history.push(
                    { role: 'User', content: query },
                    {
                        role: 'ROSE AI',
                        content: `Sent ${anime.name} picture.`
                    }
                );

                if (history.length > 20) {
                    history.splice(0, history.length - 20);
                }

                roseaiHistory.set(memoryKey, history);
                return;
            }

            // ==================================
            // NORMAL GEMINI CONVERSATION
            // ==================================

            const answer = await askAI(
                query,
                history
            );

            history.push(
                { role: 'User', content: query },
                { role: 'ROSE AI', content: answer }
            );

            if (history.length > 20) {
                history.splice(0, history.length - 20);
            }

            roseaiHistory.set(memoryKey, history);

            await sock.sendMessage(chatId, {
                text: answer
            }, { quoted: message });

            // ==================================
            // AUTOMATIC ROSE VOICE
            // ==================================

            // ROSE speaks on approximately 25% of
            // normal AI responses.

            if (
                answer.length > 0 &&
                answer.length <= 1000 &&
                Math.random() < 0.25
            ) {
                await sendRoseVoice(
                    sock,
                    chatId,
                    message,
                    answer,
                    'en'
                );
            }

        } catch (error) {
            console.error(
                'ROSE AI Error:',
                error.response?.data || error.message
            );

            await sock.sendMessage(chatId, {
                text:
                    '🌹 Sorry dear! I could not complete your request right now. Please try again later. 💗'
            }, { quoted: message });
        }
    }
};
//codes by joeljamestech
