import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Button, Input, Label, Card, CardHeader, CardTitle, CardContent } from './ui';
import { Sparkles, Loader2, ImagePlus, X } from 'lucide-react';
import { ChatState } from '../types';

interface AIChatGeneratorProps {
  onGenerated: (state: ChatState) => void;
}

export default function AIChatGenerator({ onGenerated }: AIChatGeneratorProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [images, setImages] = useState<{ data: string; mimeType: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result;
        if (typeof result === 'string') {
          const base64 = result.split(',')[1];
          setImages(prev => [...prev, { data: base64, mimeType: file.type }]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const generateChat = async () => {
    if (!prompt.trim()) return;
    setIsGenerating(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      const imageParts = images.map(img => ({
        inlineData: {
          data: img.data,
          mimeType: img.mimeType
        }
      }));

      const textPart = {
        text: `Generate a realistic WhatsApp chat simulation based on this description: "${prompt}". 
        
        Rules:
        1. The response must be a valid JSON object matching the ChatState structure.
        2. Include 5-10 messages.
        3. Names (personA.name, personB.name) MUST be short human names (e.g., "Mom", "John", "Dr. Sarah"). 
           DO NOT use URLs, long descriptions, or special characters for names.
        4. Avatars (personA.avatar, personB.avatar) MUST be 1-2 character initials (e.g., "M", "JS"). 
           DO NOT use URLs for avatars.
        5. Set realistic 'delayMs' values: 
           - ALWAYS between 4000ms and 8000ms (4-8 seconds) regardless of message length.
           - This ensures the generated video has a natural reading pace.
        6. If images are provided in the input, reference them in the chat. You can optionally include an 'imageUrl' for some messages. 
           - For the images provided in the input, use placeholder URLs like 'https://picsum.photos/seed/[random]/400/300' in the JSON, but make the text content reflect that an image was sent.
        7. You can also generate voice messages. If a message should be a voice note, provide a 'voicePrompt' which is the text to be spoken.
        8. Ensure the conversation flows naturally and feels like a real WhatsApp chat.
        9. Person A is the sender (right side), Person B is the receiver (left side).
        10. Set 'config.isBackgroundVideoActive' to true and 'config.backgroundVideo' to a viral background video URL (e.g., a satisfying video or a nature loop).
        11. Set 'config.ttsEnabled' to true.
        12. Set 'config.wpm' to 180 and 'config.speedMultiplier' to 1.5.
        13. Set 'config.bubbleOpacity' to 0.9.`
      };

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: [...imageParts, textPart] },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              config: {
                type: Type.OBJECT,
                properties: {
                  personA: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      avatar: { type: Type.STRING },
                      avatarColor: { type: Type.STRING },
                      voiceName: { type: Type.STRING, enum: ["Zephyr", "Kore", "Puck", "Charon", "Fenrir"] }
                    },
                    required: ["name", "avatar", "avatarColor", "voiceName"]
                  },
                  personB: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      avatar: { type: Type.STRING },
                      avatarColor: { type: Type.STRING },
                      voiceName: { type: Type.STRING, enum: ["Zephyr", "Kore", "Puck", "Charon", "Fenrir"] }
                    },
                    required: ["name", "avatar", "avatarColor", "voiceName"]
                  },
                  backgroundVideo: { type: Type.STRING },
                  isBackgroundVideoActive: { type: Type.BOOLEAN },
                  ttsEnabled: { type: Type.BOOLEAN },
                  wpm: { type: Type.NUMBER },
                  speedMultiplier: { type: Type.NUMBER },
                  bubbleOpacity: { type: Type.NUMBER }
                },
                required: ["personA", "personB", "backgroundVideo", "isBackgroundVideoActive", "ttsEnabled", "wpm", "speedMultiplier", "bubbleOpacity"]
              },
              messages: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    sender: { type: Type.STRING, enum: ["A", "B"] },
                    text: { type: Type.STRING },
                    imagePrompt: { type: Type.STRING, description: "If an image should be in this message, provide a descriptive prompt for it. Especially if referencing uploaded images." },
                    voicePrompt: { type: Type.STRING, description: "If this should be a voice message, provide the text to be spoken." },
                    timestamp: { type: Type.STRING },
                    isRead: { type: Type.BOOLEAN },
                    delayMs: { type: Type.NUMBER }
                  },
                  required: ["id", "sender", "text", "timestamp", "isRead", "delayMs"]
                }
              }
            },
            required: ["config", "messages"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}') as any;
      
      // Hydrate images and voice notes
      const hydratedMessages = await Promise.all(result.messages.map(async (msg: any) => {
        let updatedMsg = { ...msg };

        // Handle Image Generation
        if (msg.imagePrompt) {
          try {
            const imgResponse = await ai.models.generateContent({
              model: "gemini-2.5-flash-image",
              contents: {
                parts: [
                  ...imageParts,
                  { text: `Generate an image for a WhatsApp chat based on this prompt: ${msg.imagePrompt}. The image should look like a real photo or product shot.` }
                ]
              }
            });

            const imagePart = imgResponse.candidates?.[0]?.content?.parts.find(p => p.inlineData);
            if (imagePart?.inlineData) {
              updatedMsg.imageUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
            }
          } catch (err) {
            console.error("Image generation failed for message:", msg.id, err);
          }
        }

        // Handle Voice Message Generation
        if (msg.voicePrompt) {
          try {
            const voiceResponse = await ai.models.generateContent({
              model: "gemini-2.5-flash-preview-tts",
              contents: [{ parts: [{ text: `Say with a natural Nigerian accent: ${msg.voicePrompt}` }] }],
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: msg.sender === 'A' ? (result.config.personA.voiceName || 'Kore') : (result.config.personB.voiceName || 'Puck') },
                  },
                },
              },
            });

            const audioData = voiceResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (audioData) {
              updatedMsg.audioUrl = `data:audio/wav;base64,${audioData}`;
              // Estimate duration: roughly 1 second per 3 words, or just a default
              updatedMsg.duration = Math.max(2, Math.ceil(msg.voicePrompt.split(' ').length / 2.5));
              updatedMsg.text = '🎤 Voice message';
            }
          } catch (err) {
            console.error("Voice generation failed for message:", msg.id, err);
          }
        }

        return updatedMsg;
      }));

      onGenerated({
        ...result,
        messages: hydratedMessages
      });
      setPrompt('');
      setImages([]);
    } catch (error) {
      console.error("AI Generation failed:", error);
      alert("Failed to generate chat. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Card className="border-emerald-200 bg-emerald-50/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2 text-emerald-700">
          <Sparkles className="w-4 h-4" />
          AI Chat Generator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-emerald-600">Describe the conversation</Label>
          <textarea
            className="flex min-h-[60px] w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            placeholder="e.g., Two friends planning a surprise birthday party for their mutual friend..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-emerald-600">Reference Images (Optional)</Label>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-7 text-[10px] gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="w-3 h-3" />
              Add Images
            </Button>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              multiple 
              accept="image/*" 
              onChange={handleImageUpload} 
            />
          </div>

          {images.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {images.map((img, idx) => (
                <div key={idx} className="relative shrink-0">
                  <img 
                    src={`data:${img.mimeType};base64,${img.data}`} 
                    alt="" 
                    className="w-12 h-12 rounded-md object-cover border border-emerald-200" 
                  />
                  <button 
                    onClick={() => removeImage(idx)}
                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 shadow-sm"
                  >
                    <X className="w-2 h-2" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <Button 
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2 h-9 text-xs" 
          onClick={generateChat}
          disabled={isGenerating || !prompt.trim()}
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="w-3 h-3" />
              Generate with AI
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
