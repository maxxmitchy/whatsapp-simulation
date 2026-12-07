import React, { useState, useRef } from 'react';
import { useChat } from '../lib/useChat';
import { Button, Input, Label, Card, CardHeader, CardTitle, CardContent, Select } from './ui';
import { Plus, Trash2, Download, Upload, FileJson, User, Sparkles, Mic, Square, Play, Pause, ImagePlus, Smile, Volume2, VolumeX, Type, Zap, Video, VideoOff, Loader2 } from 'lucide-react';
import { TEMPLATES } from '../lib/templates';
import { cn } from '../lib/utils';
import AIChatGenerator from './AIChatGenerator';
import { generateTTS } from '../services/audioService';
import { extractAudioWaveform } from '../lib/audioWaveform';
import type { Message } from '../types';

const VIRAL_BACKGROUNDS = [
  { name: 'Custom URL', url: '' },
  { name: 'Satisfying Sand', url: 'https://assets.mixkit.co/videos/preview/mixkit-slow-motion-of-sand-falling-31313-large.mp4' },
  { name: 'Nature Loop', url: 'https://assets.mixkit.co/videos/preview/mixkit-forest-stream-in-the-sunlight-529-large.mp4' },
  { name: 'Abstract Waves', url: 'https://assets.mixkit.co/videos/preview/mixkit-blue-and-white-ink-swirling-in-water-4402-large.mp4' },
  { name: 'City Night', url: 'https://assets.mixkit.co/videos/preview/mixkit-city-traffic-at-night-1040-large.mp4' },
];

export default function ChatBuilder({ chat }: { chat: ReturnType<typeof useChat> }) {
  const { state, addMessage, removeMessage, updateMessage, clearMessages, updatePerson, loadTemplate, importChat, exportChat, updateConfig, setFullState } = chat;
  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const messageImageInputRef = useRef<HTMLInputElement>(null);
  const [sender, setSender] = useState<'A' | 'B'>('A');
  const [timestamp, setTimestamp] = useState('12:00');
  const [delay, setDelay] = useState(1);
  const bgInputRef = useRef<HTMLInputElement>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setDuration(0);
      
      timerRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Failed to start recording:", err);
      alert("Microphone access denied or not available.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const handleAddVoiceMessage = () => {
    if (!audioUrl) return;
    
    // Convert blob to base64 to store in state (so it persists on export/import)
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      addMessage({
        sender,
        text: '',
        messageType: 'voice_note',
        audioUrl: base64,
        audioMimeType: audioBlob?.type.split(';')[0] as Message['audioMimeType'],
        audioWaveform: await extractAudioWaveform(audioBlob!, 40),
        audioPlayed: false,
        duration,
        timestamp,
        isRead: true,
        delayMs: delay * 1000
      });
      setAudioBlob(null);
      setAudioUrl(null);
      setDuration(0);
    };
    reader.readAsDataURL(audioBlob!);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() && !imageUrl.trim()) return;
    addMessage({
      sender,
      text,
      imageUrl: imageUrl.trim() || undefined,
      timestamp,
      isRead: true,
      delayMs: delay * 1000
    });
    setText('');
    setImageUrl('');
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      updateConfig({ backgroundImage: event.target?.result as string });
    };
    reader.readAsDataURL(file);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleSubmit();
    }
  };

  const handleExport = () => {
    const data = exportChat();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-export-${new Date().getTime()}.json`;
    a.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      importChat(content);
    };
    reader.readAsText(file);
  };

  const [isTestingVoiceA, setIsTestingVoiceA] = useState(false);
  const [isTestingVoiceB, setIsTestingVoiceB] = useState(false);

  const testVoice = async (person: 'A' | 'B') => {
    const config = person === 'A' ? state.config.personA : state.config.personB;
    const setter = person === 'A' ? setIsTestingVoiceA : setIsTestingVoiceB;
    
    setter(true);
    try {
      const url = await generateTTS(`Hello, I am ${config.name}. This is my Nigerian voice.`, config.voiceName || 'Zephyr');
      if (url) {
        const audio = new Audio(url);
        await audio.play();
      } else {
        alert("Failed to generate test voice. Check your API key.");
      }
    } catch (e) {
      console.error(e);
      alert("Error playing voice.");
    } finally {
      setter(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 h-full overflow-y-auto pr-2">
      <AIChatGenerator onGenerated={setFullState} />

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center justify-between">
            <span>Profiles</span>
            <div className="flex gap-2">
              <Select 
                className="w-40 h-8 text-xs" 
                onChange={(e) => loadTemplate(e.target.value)}
                defaultValue=""
              >
                <option value="" disabled>Load Template</option>
                {Object.keys(TEMPLATES).map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </Select>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-emerald-600 text-xs">Person A (You)</Label>
              <Input 
                placeholder="Name" 
                className="h-9 text-sm"
                value={state.config.personA.name || ''} 
                onChange={(e) => updatePerson('personA', { name: e.target.value })}
              />
              <div className="flex gap-2">
                <Input 
                  placeholder="Initials" 
                  maxLength={3} 
                  className="h-9 text-sm"
                  value={state.config.personA.avatar || ''} 
                  onChange={(e) => updatePerson('personA', { avatar: e.target.value })}
                />
                <Select 
                  className="h-9 text-xs flex-1"
                  value={state.config.personA.voiceName || 'Zephyr'}
                  onChange={(e) => updatePerson('personA', { voiceName: e.target.value as any })}
                >
                  <option value="Zephyr">Voice: Zephyr</option>
                  <option value="Kore">Voice: Kore</option>
                  <option value="Puck">Voice: Puck</option>
                  <option value="Charon">Voice: Charon</option>
                  <option value="Fenrir">Voice: Fenrir</option>
                </Select>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-9 px-2 shrink-0"
                  onClick={() => testVoice('A')}
                  disabled={isTestingVoiceA}
                >
                  {isTestingVoiceA ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                </Button>
                <Input 
                  type="color" 
                  className="w-10 h-9 p-1 shrink-0" 
                  value={state.config.personA.avatarColor} 
                  onChange={(e) => updatePerson('personA', { avatarColor: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-blue-600 text-xs">Person B</Label>
              <Input 
                placeholder="Name" 
                className="h-9 text-sm"
                value={state.config.personB.name || ''} 
                onChange={(e) => updatePerson('personB', { name: e.target.value })}
              />
              <div className="flex gap-2">
                <Input 
                  placeholder="Initials" 
                  maxLength={3} 
                  className="h-9 text-sm"
                  value={state.config.personB.avatar || ''} 
                  onChange={(e) => updatePerson('personB', { avatar: e.target.value })}
                />
                <Select 
                  className="h-9 text-xs flex-1"
                  value={state.config.personB.voiceName || 'Kore'}
                  onChange={(e) => updatePerson('personB', { voiceName: e.target.value as any })}
                >
                  <option value="Kore">Voice: Kore</option>
                  <option value="Zephyr">Voice: Zephyr</option>
                  <option value="Puck">Voice: Puck</option>
                  <option value="Charon">Voice: Charon</option>
                  <option value="Fenrir">Voice: Fenrir</option>
                </Select>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-9 px-2 shrink-0"
                  onClick={() => testVoice('B')}
                  disabled={isTestingVoiceB}
                >
                  {isTestingVoiceB ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                </Button>
                <Input 
                  type="color" 
                  className="w-10 h-9 p-1 shrink-0" 
                  value={state.config.personB.avatarColor} 
                  onChange={(e) => updatePerson('personB', { avatarColor: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-zinc-100">
            <div className="space-y-2">
              <Label className="text-zinc-500 text-xs flex items-center gap-1">
                <Zap className="w-3 h-3" /> Pacing (WPM: {state.config.wpm})
              </Label>
              <input 
                type="range" 
                min="60" 
                max="300" 
                step="10" 
                className="w-full h-1.5 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                value={state.config.wpm || 180}
                onChange={(e) => updateConfig({ wpm: parseInt(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-500 text-xs">Speed Multiplier</Label>
              <Select 
                className="h-9 text-sm w-full"
                value={state.config.speedMultiplier || 1}
                onChange={(e) => updateConfig({ speedMultiplier: parseFloat(e.target.value) })}
              >
                <option value="1">1x (Normal)</option>
                <option value="1.5">1.5x (Fast)</option>
                <option value="2">2x (Viral)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-zinc-100">
            <div className="space-y-2">
              <Label className="text-zinc-500 text-xs flex items-center gap-1">
                <Video className="w-3 h-3" /> Background Video
              </Label>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button 
                    variant={state.config.isBackgroundVideoActive ? "default" : "outline"} 
                    size="sm" 
                    className="h-9 px-3 shrink-0"
                    onClick={() => updateConfig({ isBackgroundVideoActive: !state.config.isBackgroundVideoActive })}
                  >
                    {state.config.isBackgroundVideoActive ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  </Button>
                  <Select 
                    className="h-9 text-xs flex-1"
                    value={VIRAL_BACKGROUNDS.find(v => v.url === state.config.backgroundVideo) ? state.config.backgroundVideo : ''}
                    onChange={(e) => updateConfig({ backgroundVideo: e.target.value, isBackgroundVideoActive: !!e.target.value })}
                  >
                    {VIRAL_BACKGROUNDS.map(v => (
                      <option key={v.name} value={v.url}>{v.name}</option>
                    ))}
                    {!VIRAL_BACKGROUNDS.find(v => v.url === state.config.backgroundVideo) && state.config.backgroundVideo && (
                      <option value={state.config.backgroundVideo}>Custom Video</option>
                    )}
                  </Select>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="h-9 px-3 shrink-0"
                    onClick={() => {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.accept = 'video/*';
                      input.onchange = (e) => {
                        const file = (e.target as HTMLInputElement).files?.[0];
                        if (file) {
                          // Use ObjectURL instead of base64 to prevent crashes with large files
                          const url = URL.createObjectURL(file);
                          updateConfig({ backgroundVideo: url, isBackgroundVideoActive: true });
                        }
                      };
                      input.click();
                    }}
                  >
                    <Upload className="w-4 h-4" />
                  </Button>
                </div>
                {!VIRAL_BACKGROUNDS.find(v => v.url === state.config.backgroundVideo) && (
                  <Input 
                    placeholder="Or paste Video URL here..." 
                    className="h-8 text-[10px]"
                    value={state.config.backgroundVideo || ''} 
                    onChange={(e) => updateConfig({ backgroundVideo: e.target.value })}
                  />
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-500 text-xs">Bubble Opacity ({state.config.bubbleOpacity})</Label>
              <input 
                type="range" 
                min="0.1" 
                max="1" 
                step="0.05" 
                className="w-full h-1.5 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                value={state.config.bubbleOpacity || 0.9}
                onChange={(e) => updateConfig({ bubbleOpacity: parseFloat(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-100">
            <div className="flex items-center justify-between p-2 bg-zinc-50 rounded-lg">
              <Label className="text-xs font-medium flex items-center gap-2">
                {state.config.soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-600" /> : <VolumeX className="w-4 h-4 text-zinc-400" />}
                Sound Effects
              </Label>
              <input 
                type="checkbox" 
                className="w-4 h-4 accent-emerald-600"
                checked={!!state.config.soundEnabled}
                onChange={(e) => updateConfig({ soundEnabled: e.target.checked })}
              />
            </div>
            <div className="flex items-center justify-between p-2 bg-zinc-50 rounded-lg">
              <Label className="text-xs font-medium flex items-center gap-2">
                <Mic className="w-4 h-4 text-emerald-600" />
                AI Voiceover (TTS)
              </Label>
              <input 
                type="checkbox" 
                className="w-4 h-4 accent-emerald-600"
                checked={!!state.config.ttsEnabled}
                onChange={(e) => updateConfig({ ttsEnabled: e.target.checked })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-100">
            <div className="space-y-2">
              <Label className="text-zinc-500 text-xs">Platform Skin</Label>
              <Select 
                className="h-9 text-sm w-full"
                value={state.config.platform}
                onChange={(e) => updateConfig({ platform: e.target.value as any })}
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="instagram">Instagram (Android)</option>
                <option value="imessage">iMessage (iOS)</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-500 text-xs">Chat Background</Label>
              <div className="flex gap-2">
                <Input 
                  type="color" 
                  className="w-10 h-9 p-1 shrink-0" 
                  value={state.config.background || '#E5DDD5'} 
                  onChange={(e) => updateConfig({ background: e.target.value })}
                />
                <Select 
                  className="h-9 text-sm flex-1"
                  value={state.config.background || '#E5DDD5'}
                  onChange={(e) => updateConfig({ background: e.target.value })}
                >
                  <option value="#E5DDD5">Classic WhatsApp</option>
                  <option value="#F0F2F5">Light Gray</option>
                  <option value="#FFFFFF">Pure White</option>
                  <option value="#0B141A">Dark Mode</option>
                  <option value="#E1F5FE">Soft Blue</option>
                </Select>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-9 px-2"
                  onClick={() => bgInputRef.current?.click()}
                  title="Upload Background Image"
                >
                  <ImagePlus className="w-4 h-4" />
                </Button>
                <input 
                  type="file" 
                  ref={bgInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleBgUpload} 
                />
                {state.config.backgroundImage && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-9 px-2 text-red-500"
                    onClick={() => updateConfig({ backgroundImage: undefined })}
                    title="Remove Background Image"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add Message</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Sender</Label>
                <Select className="h-9 text-sm" value={sender} onChange={(e) => setSender(e.target.value as 'A' | 'B')}>
                  <option value="A">{state.config.personA.name || 'Person A'}</option>
                  <option value="B">{state.config.personB.name || 'Person B'}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Time</Label>
                <Input className="h-9 text-sm" type="time" value={timestamp} onChange={(e) => setTimestamp(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Message Text</Label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                placeholder="Type your message... (Ctrl+Enter to add)"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            </div>
            <div className="space-y-2">
              <Label>Image (Optional)</Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" className="h-9 px-3" onClick={() => messageImageInputRef.current?.click()}>
                  <ImagePlus className="w-4 h-4" /> {imageUrl ? 'Replace image' : 'Upload image'}
                </Button>
                {imageUrl && <Button type="button" variant="ghost" size="sm" onClick={() => setImageUrl('')}>Remove</Button>}
                <input ref={messageImageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (!file) return;
                  if (!file.type.startsWith('image/')) return;
                  const reader = new FileReader();
                  reader.onload = result => { if (typeof result.target?.result === 'string') setImageUrl(result.target.result); };
                  reader.readAsDataURL(file);
                }}/>
              </div>
              {imageUrl && <img src={imageUrl} alt="Message attachment preview" className="max-h-36 max-w-full rounded-md object-contain"/>}
            </div>
            <div className="space-y-2">
              <Label>Delay before message (seconds): {delay}s</Label>
              <input 
                type="range" 
                min="0" 
                max="10" 
                step="0.5" 
                className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                value={delay}
                onChange={(e) => setDelay(parseFloat(e.target.value))}
              />
            </div>
            
            <div className="pt-4 border-t border-zinc-100 space-y-3">
              <Label className="text-xs text-zinc-500 uppercase font-bold">Or Send Voice Message</Label>
              <div className="flex items-center gap-3">
                {!audioUrl ? (
                  <Button 
                    type="button"
                    variant={isRecording ? "destructive" : "outline"}
                    className="flex-1 gap-2"
                    onClick={isRecording ? stopRecording : startRecording}
                  >
                    {isRecording ? (
                      <>
                        <Square className="w-4 h-4" /> Stop ({duration}s)
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" /> Start Recording
                      </>
                    )}
                  </Button>
                ) : (
                  <div className="flex-1 flex items-center gap-2">
                    <Button 
                      type="button" 
                      variant="outline" 
                      className="flex-1 gap-2 text-emerald-600 border-emerald-200"
                      onClick={handleAddVoiceMessage}
                    >
                      <Plus className="w-4 h-4" /> Add Voice ({duration}s)
                    </Button>
                    <Button 
                      type="button" 
                      variant="ghost" 
                      size="icon" 
                      className="text-zinc-400"
                      onClick={() => { setAudioUrl(null); setAudioBlob(null); }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <Button type="submit" className="w-full gap-2">
              <Plus className="w-4 h-4" /> Add Message
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="flex-1 min-h-0 flex flex-col">
        <CardHeader className="pb-4 flex flex-row items-center justify-between">
          <CardTitle>Message List ({state.messages.length})</CardTitle>
          <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600" onClick={clearMessages}>
            Clear All
          </Button>
        </CardHeader>
        <CardContent className="flex-1 overflow-y-auto space-y-2">
          {state.messages.length === 0 ? (
            <div className="text-center py-8 text-zinc-400 text-sm italic">
              No messages added yet.
            </div>
          ) : (
            state.messages.map((msg, idx) => (
              <div key={msg.id} className="group flex items-center justify-between p-2 rounded-lg border border-zinc-100 hover:bg-zinc-50 transition-colors">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {msg.imageUrl && (
                    <img 
                      src={msg.imageUrl} 
                      alt="" 
                      className="w-10 h-10 rounded object-cover border border-zinc-200 shrink-0" 
                      referrerPolicy="no-referrer"
                    />
                  )}
                  {msg.audioUrl && (
                    <div className="w-10 h-10 rounded bg-emerald-100 flex items-center justify-center shrink-0">
                      <Mic className="w-5 h-5 text-emerald-600" />
                    </div>
                  )}
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className={cn("text-xs font-bold", msg.sender === 'A' ? "text-emerald-600" : "text-blue-600")}>
                      {msg.sender === 'A' ? state.config.personA.name : state.config.personB.name}
                    </span>
                    <p className="text-sm line-clamp-1">
                      {msg.audioUrl ? `Voice message (${msg.duration}s)` : msg.text}
                    </p>
                    <span className="text-[10px] text-zinc-400">{msg.timestamp} • {msg.delayMs/1000}s delay</span>
                    {msg.reaction && (
                      <div className="mt-1 inline-flex items-center bg-white border border-zinc-200 rounded-full px-1.5 py-0.5 text-xs shadow-sm">
                        {msg.reaction}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {(msg.sender !== 'A' || Boolean(msg.senderId)) && <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    {['❤️', '👍', '😂', '😮', '😢', '🙏'].map(emoji => (
                      <button
                        key={emoji}
                        aria-label={`React with ${emoji}`}
                        onClick={() => updateMessage(msg.id, { reaction: msg.reaction === emoji ? undefined : emoji, reactionDelayMs: msg.reaction === emoji ? undefined : msg.reactionDelayMs ?? 900 })}
                        className={cn(
                          "p-1 hover:bg-zinc-200 rounded text-xs transition-colors",
                          msg.reaction === emoji && "bg-emerald-100 hover:bg-emerald-200"
                        )}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>}
                  <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-500" onClick={() => removeMessage(msg.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
        <div className="p-4 border-t border-zinc-100 grid grid-cols-2 gap-2">
          <Button variant="outline" className="gap-2 text-xs" onClick={handleExport}>
            <Download className="w-3 h-3" /> Export JSON
          </Button>
          <div className="relative">
            <Button variant="outline" className="gap-2 text-xs w-full">
              <Upload className="w-3 h-3" /> Import JSON
            </Button>
            <input 
              type="file" 
              className="absolute inset-0 opacity-0 cursor-pointer" 
              accept=".json" 
              onChange={handleImport}
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
