import { GoogleGenAI, Modality } from "@google/genai";

const ttsCache: Record<string, string> = {};

export async function generateTTS(text: string, voiceName: string, retries = 3): Promise<string | null> {
  if (!text) return null;
  const cacheKey = `${voiceName}:${text}`;
  if (ttsCache[cacheKey]) return ttsCache[cacheKey];

  for (let i = 0; i < retries; i++) {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.error("GEMINI_API_KEY is missing");
        return null;
      }
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: text.startsWith('Say with') ? text : `Say with a natural Nigerian accent: ${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceName as any },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      const mimeType = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.mimeType || 'audio/wav';
      
      if (base64Audio) {
        const url = `data:${mimeType};base64,${base64Audio}`;
        ttsCache[cacheKey] = url;
        return url;
      }
      return null;
    } catch (error: any) {
      const isRateLimit = error?.message?.includes('429') || error?.status === 429 || JSON.stringify(error).includes('429');
      
      if (isRateLimit && i < retries - 1) {
        const delay = Math.pow(2, i) * 2000; // Exponential backoff: 2s, 4s, 8s
        console.warn(`Rate limit hit for TTS. Retrying in ${delay}ms... (Attempt ${i + 1}/${retries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      console.error("TTS Error:", error);
      return null;
    }
  }
  return null;
}

export const playSound = (type: 'sent' | 'received') => {
  const audio = new Audio(
    type === 'sent' 
      ? 'https://www.soundjay.com/communication/sounds/message-sent-1.mp3' 
      : 'https://www.soundjay.com/communication/sounds/message-received-1.mp3'
  );
  audio.volume = 0.5;
  audio.play().catch(e => console.log("Audio play blocked", e));
};
