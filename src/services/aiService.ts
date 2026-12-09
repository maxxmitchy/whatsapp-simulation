import type { ChatState } from '../types';
import { apiUrl } from './apiUrl';
import { getFreshIdToken } from './firebaseRest';
import type { FirebaseSession } from './firebaseRest';

export async function generateConversationDraft(prompt: string, session: FirebaseSession): Promise<ChatState> {
  const token = await getFreshIdToken(session);
  const response = await fetch(apiUrl('/api/ai/conversations/generate'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt: prompt.trim() }),
  });
  const payload = await response.json() as { project?: unknown; message?: string; error?: string };
  if (!response.ok) throw new Error(payload.message ?? payload.error ?? 'AI generation failed. Please try again.');
  const { ChatStateSchema } = await import('../lib/projectSchema');
  const validated = ChatStateSchema.safeParse(payload.project);
  if (!validated.success) throw new Error('The AI response was not a valid conversation draft.');
  return validated.data;
}
