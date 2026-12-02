import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const API_URL = 'https://joelxmd.vercel.app/api/ai/gemini';
const HISTORY_FILE = path.resolve(process.cwd(), 'ai_history.json');
const MAX_STORED_TURNS = 20;
const MAX_PROMPT_TURNS = 10;

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function readAllHistory() {
  try {
    if (!fs.existsSync(HISTORY_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllHistory(data) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function clipText(str, max = 500) {
  return str.length > max ? `${str.slice(0, max)}...` : str;
}

async function askJoelApiWithHistory(sessionKey, userMessage) {
  const allHistory = readAllHistory();
  const history = Array.isArray(allHistory[sessionKey]) ? allHistory[sessionKey] : [];

  const promptParts = [
    'System: Respond in natural, conversational spoken language under 60 words with no markdown formatting.'
  ];
  if (history.length > 0) {
    promptParts.push('Past conversation:');
    for (const item of history.slice(-MAX_PROMPT_TURNS)) {
      const label = item.role === 'user' ? 'User' : 'Assistant';
      promptParts.push(`${label}: ${clipText(item.text, 350)}`);
    }
  }
  promptParts.push(`User: ${userMessage}`);

  const res = await fetch(`${API_URL}?text=${encodeURIComponent(promptParts.join('\n'))}`);
  if (!res.ok) {
    throw new Error(`API HTTP ${res.status}`);
  }

  const json = await res.json();
  const reply = json?.result?.data?.response?.trim();
  if (!json?.status || !json?.result?.success || !reply) {
    throw new Error('Unexpected response from AI API.');
  }

  const nextHistory = [
    ...history,
    { role: 'user', text: clipText(userMessage, 800), ts: Date.now() },
    { role: 'assistant', text: clipText(reply, 1000), ts: Date.now() }
  ].slice(-MAX_STORED_TURNS);

  allHistory[sessionKey] = nextHistory;
  writeAllHistory(allHistory);

  return reply;
}

function getGenAiClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });
}

export default {
  command: 'voicechat',
  aliases: ['vc', 'aispeak', 'speak'],
  category: 'ai chat',
  description: 'Have a voice conversation with AI using joelxmd API and persistent history.',
  usage: 'voicechat <prompt|reset> (or reply to a voice note)',

  async execute({ sock, m, from, sender, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const audioMsg = m.message?.audioMessage || quotedMsg?.audioMessage;
    let prompt = text.trim();

    if (!prompt && !audioMsg) {
      return sock.sendMessage(
        from,
        { text: `Send a prompt or reply to a voice note.\nUsage: ${prefix}voicechat Tell me a short motivational quote` },
        { quoted: m }
      );
    }

    const sessionKey = `voicechat:${from}:${sender}`;
    if (prompt.toLowerCase() === 'reset' || prompt.toLowerCase() === 'clear') {
      const allHistory = readAllHistory();
      delete allHistory[sessionKey];
      writeAllHistory(allHistory);
      return sock.sendMessage(from, { text: 'Voice chat history cleared.' }, { quoted: m });
    }

    try {
      const ai = getGenAiClient();

      if (audioMsg && !prompt) {
        if (!ai) {
          return sock.sendMessage(
            from,
            { text: 'Send text with the command (GEMINI_API_KEY is needed to transcribe voice notes).' },
            { quoted: m }
          );
        }
        const stream = await downloadContentFromMessage(audioMsg, 'audio');
        const audioBuffer = await streamToBuffer(stream);
        const transcription = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: audioMsg.mimetype || 'audio/ogg',
                  data: audioBuffer.toString('base64')
                }
              },
              { text: 'Transcribe this audio accurately.' }
            ]
          }
        });
        prompt = transcription.text?.trim() || '';
      }

      if (!prompt) {
        return sock.sendMessage(from, { text: 'Could not transcribe the audio message.' }, { quoted: m });
      }

      const spokenText = await askJoelApiWithHistory(sessionKey, prompt);

      if (!ai) {
        return sock.sendMessage(from, { text: spokenText }, { quoted: m });
      }

      const ttsResponse = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: spokenText,
                speechMetadata: { style: 'Warm, natural conversational tone' }
              }
            ]
          }
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' }
            }
          }
        }
      });

      const base64Audio =
        ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return sock.sendMessage(from, { text: spokenText }, { quoted: m });
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      return sock.sendMessage(
        from,
        {
          audio: wavBuffer,
          mimetype: 'audio/wav',
          ptt: true
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Voice chat error: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
