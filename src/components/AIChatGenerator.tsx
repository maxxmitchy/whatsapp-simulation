import React, { useState } from 'react';
import { Button, Card, CardContent, CardHeader, CardTitle, Label } from './ui';
import { Loader2, Sparkles } from 'lucide-react';
import type { ChatState } from '../types';
import { restoreFirebaseSession } from '../services/firebaseRest';
import { generateConversationDraft } from '../services/aiService';

interface AIChatGeneratorProps {
  onGenerated: (state: ChatState) => void;
}

export default function AIChatGenerator({ onGenerated }: AIChatGeneratorProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');

  const generateChat = async () => {
    if (prompt.trim().length < 10) return;
    setIsGenerating(true);
    setError('');
    try {
      const session = await restoreFirebaseSession();
      if (!session) throw new Error('Sign in to generate conversations with AI.');
      const project = await generateConversationDraft(prompt, session);
      onGenerated(project);
      setPrompt('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'AI generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Card className="border-emerald-200 bg-emerald-50/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2 text-emerald-700">
          <Sparkles className="w-4 h-4" /> AI conversation assistant
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-emerald-700">Describe your scene</Label>
          <textarea
            className="flex min-h-[90px] w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            placeholder="Two friends discover that one of them has been accepted into their dream university..."
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
          />
        </div>
        {error && <p className="text-xs text-red-700" role="alert">{error}</p>}
        <Button className="w-full bg-emerald-600 text-white gap-2" onClick={generateChat} disabled={isGenerating || prompt.trim().length < 10}>
          {isGenerating ? <><Loader2 className="w-3 h-3 animate-spin"/> Generating…</> : <><Sparkles className="w-3 h-3"/> Generate draft</>}
        </Button>
        <p className="text-[10px] text-emerald-800/70">AI requests are authenticated and processed on the server. Your provider key is never exposed in the browser.</p>
      </CardContent>
    </Card>
  );
}
