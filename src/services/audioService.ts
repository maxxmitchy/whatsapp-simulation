/**
 * Voice generation is intentionally server-only.
 * The authenticated speech endpoint will be enabled when the TTS workflow is implemented.
 * Never initialise a provider SDK or read provider secrets from browser code.
 */
export async function generateTTS(_text: string, _voiceName: string, _retries = 1): Promise<string | null> {
  return null;
}

export const playSound = (type: 'sent' | 'received') => {
  const audio = new Audio(
    type === 'sent'
      ? 'https://www.soundjay.com/communication/sounds/message-sent-1.mp3'
      : 'https://www.soundjay.com/communication/sounds/message-received-1.mp3'
  );
  audio.volume = 0.5;
  audio.play().catch(() => undefined);
};
