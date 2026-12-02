import { GoogleGenAI } from '@google/genai';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });
}

export default {
  command: 'remini',
  aliases: ['hd', 'enhance', 'upscale'],
  category: 'ai chat',
  description: 'Enhance, sharpen, and restore photo clarity using AI.',
  usage: 'remini [optional instruction] (reply to or send an image)',

  async execute({ sock, m, from, text, prefix }) {
    const quotedImage =
      m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
    const imageMsg = m.message?.imageMessage || quotedImage;

    if (!imageMsg) {
      return sock.sendMessage(
        from,
        { text: `Reply to an image or send an image with ${prefix}remini` },
        { quoted: m }
      );
    }

    await sock.sendMessage(from, { text: 'Enhancing image...' }, { quoted: m });

    try {
      const stream = await downloadContentFromMessage(imageMsg, 'image');
      const inputBuffer = await streamToBuffer(stream);
      const mimeType = imageMsg.mimetype || 'image/jpeg';

      const ai = getClient();
      const instruction =
        text.trim() ||
        'Enhance this photo to crisp high-definition quality: remove blur, compression artifacts, and noise while preserving natural faces, colors, and details.';

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [
            {
              inlineData: {
                data: inputBuffer.toString('base64'),
                mimeType
              }
            },
            { text: instruction }
          ]
        }
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      let outputBuffer = null;

      for (const part of parts) {
        if (part.inlineData?.data) {
          outputBuffer = Buffer.from(part.inlineData.data, 'base64');
          break;
        }
      }

      if (!outputBuffer) {
        return sock.sendMessage(
          from,
          { text: 'Could not generate an enhanced image. Try another photo.' },
          { quoted: m }
        );
      }

      return sock.sendMessage(
        from,
        { image: outputBuffer, caption: 'Enhanced with AI' },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Enhancement failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
