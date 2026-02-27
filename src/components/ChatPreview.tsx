import React, { useEffect, useState, useRef, useMemo } from 'react';
import { ChatState, Message } from '../types';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { Battery, Wifi, Signal, MoreVertical, Phone, Video, ArrowLeft, CheckCheck, Smile, Paperclip, Camera, SendHorizontal, Play, Mic, Plus, Loader2 } from 'lucide-react';
import { generateTTS, playSound } from '../services/audioService';

interface ChatPreviewProps {
  state: ChatState;
  isPlaying?: boolean;
  onFinished?: () => void;
  key?: React.Key;
}

const ReactionBadge = ({ reaction, sender, platform }: { reaction: string, sender: 'A' | 'B', platform: string }) => (
  <motion.div
    initial={{ scale: 0, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    className={cn(
      "absolute -bottom-3 z-20 flex items-center justify-center bg-white border border-zinc-100 rounded-full px-1.5 py-0.5 text-[12px] shadow-md",
      platform === 'whatsapp' 
        ? (sender === 'A' ? "right-2" : "left-2")
        : (sender === 'A' ? "right-4" : "left-4")
    )}
  >
    {reaction}
  </motion.div>
);

export default function ChatPreview({ state, isPlaying = true, onFinished }: ChatPreviewProps) {
  const [visibleMessages, setVisibleMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isVoiceLoading, setIsVoiceLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { wpm = 180, speedMultiplier = 1, soundEnabled = true, ttsEnabled = true, bubbleOpacity = 0.9 } = state.config;

  // Pre-fetch TTS for all messages when state changes or isPlaying becomes true
  useEffect(() => {
    if (!isPlaying || !ttsEnabled) return;

    const prefetchTTS = async () => {
      setIsVoiceLoading(true);
      for (const msg of state.messages) {
        if (msg.text && !msg.imageUrl) {
          const voice = msg.sender === 'A' ? state.config.personA.voiceName : state.config.personB.voiceName;
          try {
            await generateTTS(msg.text, voice || 'Zephyr');
            // Increased delay to avoid rate limits (1s between calls)
            await new Promise(r => setTimeout(r, 1000));
          } catch (e) {
            console.error("Prefetch TTS failed for", msg.id, e);
          }
        }
      }
      setIsVoiceLoading(false);
    };

    prefetchTTS();
  }, [state.messages, isPlaying, ttsEnabled]);

  // Animation logic
  useEffect(() => {
    if (!isPlaying) {
      setVisibleMessages(state.messages);
      setIsTyping(false);
      return;
    }

    setVisibleMessages([]);
    let currentIdx = 0;
    let timeoutId: NodeJS.Timeout;

    const showNextMessage = async () => {
      if (currentIdx >= state.messages.length) {
        setIsTyping(false);
        onFinished?.();
        return;
      }

      const nextMsg = state.messages[currentIdx];
      
      // Calculate delay based on WPM
      const wordCount = nextMsg.text.split(/\s+/).length;
      const baseDelayMs = (wordCount / wpm) * 60 * 1000;
      const finalDelayMs = (baseDelayMs / speedMultiplier);
      
      // Typing duration: 0.5 to 1.0 seconds as requested
      const typingDuration = Math.min(Math.max(finalDelayMs * 0.3, 500), 1000);

      setIsTyping(true);
      
      // Wait for the calculated delay (pacing)
      timeoutId = setTimeout(async () => {
        setIsTyping(false);
        setVisibleMessages(prev => [...prev, nextMsg]);
        
        // Audio Triggers
        if (soundEnabled) {
          playSound(nextMsg.sender === 'A' ? 'sent' : 'received');
        }

        // TTS
        if (ttsEnabled && nextMsg.text && !nextMsg.imageUrl) {
          const voice = nextMsg.sender === 'A' ? state.config.personA.voiceName : state.config.personB.voiceName;
          generateTTS(nextMsg.text, voice || 'Zephyr').then(url => {
            if (url) {
              const audio = new Audio(url);
              audio.play().catch(e => console.log("TTS play blocked", e));
            }
          });
        }

        currentIdx++;
        
        // Add a small pause after message pops before starting next typing
        timeoutId = setTimeout(showNextMessage, 300 / speedMultiplier);
      }, typingDuration);
    };

    showNextMessage();

    return () => clearTimeout(timeoutId);
  }, [state.messages, isPlaying, onFinished, wpm, speedMultiplier, soundEnabled, ttsEnabled]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [visibleMessages, isTyping]);

  const platform = state.config.platform || 'whatsapp';

  return (
    <div className="flex items-center justify-center h-full py-4">
      <motion.div 
        ref={containerRef}
        id="chat-preview"
        animate={{
          scale: [1, 1.05],
          transition: {
            duration: 20,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "linear"
          }
        }}
        className={cn(
          "relative w-[432px] h-[932px] rounded-[40px] border-[12px] border-zinc-900 shadow-2xl overflow-hidden flex flex-col",
          platform === 'instagram' ? "bg-white" : "bg-[#F0F2F5]"
        )}
        style={{ 
          backgroundColor: platform === 'whatsapp' ? (state.config.background || '#F0F2F5') : undefined,
          backgroundImage: state.config.backgroundImage ? `url(${state.config.backgroundImage})` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      >
        {/* Background Video */}
        {state.config.isBackgroundVideoActive && state.config.backgroundVideo && (
          <video
            ref={videoRef}
            src={state.config.backgroundVideo}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover z-0"
          />
        )}

        {/* Voice Loading Indicator */}
        {isVoiceLoading && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-2 text-[10px] text-white">
            <Loader2 className="w-3 h-3 animate-spin" />
            Generating AI Voices...
          </div>
        )}

        {/* Status Bar */}
        <div className={cn(
          "h-10 flex items-center justify-between px-8 text-xs font-medium z-10",
          platform === 'whatsapp' ? "bg-white/80 backdrop-blur-sm text-zinc-900" : "text-zinc-900"
        )}>
          <span>19:45</span>
          <div className="flex items-center gap-1.5">
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <Battery className="w-3 h-3 rotate-90" />
          </div>
        </div>

        {/* Header */}
        {platform === 'whatsapp' && (
          <div className="h-16 bg-white flex items-center px-3 gap-2 text-zinc-800 shadow-sm z-10 shrink-0 border-b border-zinc-100">
            <div className="flex items-center gap-1 shrink-0">
              <ArrowLeft className="w-5 h-5 text-zinc-600" />
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold overflow-hidden bg-zinc-200 shrink-0">
                {state.config.personB.avatar && state.config.personB.avatar.startsWith('http') ? (
                  <img src={state.config.personB.avatar} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="truncate px-1 text-zinc-500 uppercase">{state.config.personB.avatar || 'B'}</span>
                )}
              </div>
            </div>
            <div className="flex-1 min-w-0 overflow-hidden">
              <h3 className="font-semibold text-[16px] truncate leading-tight w-full">
                {state.config.personB.name || 'Contact'}
              </h3>
              <p className="text-[12px] text-zinc-500 leading-tight">online</p>
            </div>
            <div className="flex items-center gap-4 shrink-0 ml-auto px-2">
              <Video className="w-5 h-5 text-zinc-600" />
              <Phone className="w-5 h-5 text-zinc-600" />
              <MoreVertical className="w-5 h-5 text-zinc-600" />
            </div>
          </div>
        )}

        {platform === 'instagram' && (
          <div className="h-16 bg-white flex items-center px-4 gap-4 text-zinc-900 z-10 shrink-0 border-b border-zinc-100">
            <ArrowLeft className="w-6 h-6" />
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-zinc-200 shrink-0">
                {state.config.personB.avatar && state.config.personB.avatar.startsWith('http') ? (
                  <img src={state.config.personB.avatar} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-bold text-zinc-500 uppercase">
                    {state.config.personB.avatar || 'B'}
                  </div>
                )}
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-sm truncate">{state.config.personB.name}</span>
                <span className="text-[11px] text-zinc-500">Active now</span>
              </div>
            </div>
            <div className="flex items-center gap-5">
              <Phone className="w-6 h-6" />
              <Video className="w-6 h-6" />
            </div>
          </div>
        )}

        {platform === 'imessage' && (
          <div className="h-24 bg-zinc-50/90 backdrop-blur-md flex flex-col items-center justify-center px-4 z-10 shrink-0 border-b border-zinc-200">
            <div className="w-full flex justify-between items-center mb-1">
              <ArrowLeft className="w-6 h-6 text-blue-500" />
              <div className="w-10 h-10 rounded-full overflow-hidden bg-zinc-300">
                {state.config.personB.avatar && state.config.personB.avatar.startsWith('http') ? (
                  <img src={state.config.personB.avatar} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white uppercase">
                    {state.config.personB.avatar || 'B'}
                  </div>
                )}
              </div>
              <div className="w-6 h-6" /> {/* Spacer */}
            </div>
            <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1">
              {state.config.personB.name} <span className="text-zinc-400">›</span>
            </span>
          </div>
        )}

        {/* Chat Area */}
        <div 
          ref={scrollRef}
          className={cn(
            "flex-1 overflow-y-auto p-4 space-y-2 scroll-smooth relative z-10",
            platform === 'instagram' && !state.config.isBackgroundVideoActive ? "bg-white" : ""
          )}
        >
          {platform === 'whatsapp' && !state.config.isBackgroundVideoActive && (
            <div className="absolute inset-0 whatsapp-bg pointer-events-none opacity-40" />
          )}
          
          <div className="relative z-10">
            <div className="flex justify-center my-4">
              <span className={cn(
                "text-[12px] px-3 py-1 rounded-lg shadow-sm uppercase font-medium",
                platform === 'whatsapp' ? "bg-white/90 backdrop-blur-sm text-zinc-500" : "text-zinc-400"
              )}>
                Today
              </span>
            </div>

            <AnimatePresence mode="popLayout">
              {visibleMessages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className={cn(
                    "flex w-full mb-1",
                    msg.sender === 'A' ? "justify-end" : "justify-start"
                  )}
                >
                  {platform === 'whatsapp' ? (
                    <div 
                      className={cn(
                        "relative max-w-[85%] rounded-lg shadow-sm overflow-hidden",
                        msg.sender === 'A' 
                          ? "bg-[#E7FFDB] rounded-tr-none" 
                          : "bg-white rounded-tl-none",
                        msg.imageUrl ? "p-1" : "px-3 py-1.5"
                      )}
                      style={{ opacity: bubbleOpacity }}
                    >
                      {/* Bubble Tail */}
                      <div className={cn(
                        "absolute top-0 w-2 h-2",
                        msg.sender === 'A' 
                          ? "-right-2 bg-[#E7FFDB] [clip-path:polygon(0_0,0_100%,100%_0)]" 
                          : "-left-2 bg-white [clip-path:polygon(100%_0,100%_100%,0_0)]"
                      )} style={{ opacity: bubbleOpacity }} />
                      
                      {msg.imageUrl && (
                        <div className="mb-1 rounded-md overflow-hidden bg-zinc-100 aspect-video flex items-center justify-center">
                          <img 
                            src={msg.imageUrl} 
                            alt="" 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer"
                            onLoad={() => {
                              if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                            }}
                          />
                        </div>
                      )}

                      {msg.audioUrl && (
                        <div className="flex items-center gap-3 py-2 px-1 min-w-[200px]">
                          <div className="relative">
                            <button 
                              className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center hover:bg-emerald-600 transition-colors"
                              onClick={() => {
                                const audio = new Audio(msg.audioUrl);
                                audio.play().catch(e => console.log("Audio play blocked", e));
                              }}
                            >
                              <Play className="w-5 h-5 text-white fill-current" />
                            </button>
                            <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white flex items-center justify-center shadow-sm">
                              <Mic className="w-2.5 h-2.5 text-emerald-500" />
                            </div>
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="h-1 bg-zinc-200 rounded-full relative overflow-hidden">
                              <div className="absolute inset-0 bg-emerald-500 w-1/3" />
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] text-zinc-500">0:{msg.duration?.toString().padStart(2, '0')}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="relative">
                        <p className={cn(
                          "whitespace-pre-wrap break-words text-[17px] font-semibold",
                          msg.imageUrl ? "px-1 pb-6" : "pb-1 pr-1"
                        )}>
                          {msg.text}
                          {!msg.imageUrl && <span className="inline-block w-14" />}
                        </p>
                        <div className={cn(
                          "absolute bottom-0 right-0 flex items-center gap-1",
                          msg.imageUrl 
                            ? "bg-black/20 backdrop-blur-sm px-1.5 py-0.5 rounded-full text-white m-1" 
                            : "text-zinc-400 mb-1 mr-1"
                        )}>
                          <span className={cn(
                            "text-[10px] whitespace-nowrap",
                            msg.imageUrl ? "text-white" : "text-zinc-400"
                          )}>
                            {msg.timestamp}
                          </span>
                          {msg.sender === 'A' && (
                            <CheckCheck className={cn(
                              "w-3.5 h-3.5 shrink-0",
                              msg.imageUrl ? "text-white" : "text-[#34B7F1]"
                            )} />
                          )}
                        </div>
                      </div>
                      {msg.reaction && <ReactionBadge reaction={msg.reaction} sender={msg.sender} platform={platform} />}
                    </div>
                  ) : platform === 'instagram' ? (
                    <div className={cn(
                      "flex items-end gap-2 max-w-[85%]",
                      msg.sender === 'A' ? "flex-row-reverse" : "flex-row"
                    )}>
                      {msg.sender === 'B' && (
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-zinc-200 shrink-0 mb-1">
                          {state.config.personB.avatar && state.config.personB.avatar.startsWith('http') ? (
                            <img src={state.config.personB.avatar} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-zinc-500 uppercase">
                              {state.config.personB.avatar || 'B'}
                            </div>
                          )}
                        </div>
                      )}
                      <div 
                        className={cn(
                          "rounded-[22px] px-4 py-2.5 shadow-sm",
                          msg.sender === 'A' 
                            ? "bg-[#A033FF] text-white rounded-br-none" 
                            : "bg-[#F0F0F0] text-zinc-900 rounded-bl-none",
                          msg.imageUrl && "p-0 overflow-hidden"
                        )}
                        style={{ opacity: bubbleOpacity }}
                      >
                        {msg.imageUrl && (
                          <img 
                            src={msg.imageUrl} 
                            alt="" 
                            className="max-w-full h-auto block" 
                            onLoad={() => {
                              if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                            }}
                          />
                        )}
                        {!msg.imageUrl && <p className="text-[17px] font-semibold">{msg.text}</p>}
                        {msg.reaction && <ReactionBadge reaction={msg.reaction} sender={msg.sender} platform={platform} />}
                      </div>
                    </div>
                  ) : (
                    /* iMessage */
                    <div 
                      className={cn(
                        "relative max-w-[75%] rounded-[20px] px-4 py-2",
                        msg.sender === 'A' 
                          ? "bg-[#007AFF] text-white rounded-br-none" 
                          : "bg-[#E9E9EB] text-zinc-900 rounded-bl-none",
                        msg.imageUrl && "p-0 overflow-hidden bg-transparent"
                      )}
                      style={{ opacity: bubbleOpacity }}
                    >
                      {msg.imageUrl && (
                        <img 
                          src={msg.imageUrl} 
                          alt="" 
                          className="rounded-[18px] max-w-full h-auto block"
                          onLoad={() => {
                            if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                          }}
                        />
                      )}
                      {!msg.imageUrl && <p className="text-[18px] font-semibold">{msg.text}</p>}
                      {msg.reaction && <ReactionBadge reaction={msg.reaction} sender={msg.sender} platform={platform} />}
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {isTyping && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex justify-start mb-2"
              >
                <div className={cn(
                  "px-3 py-2 rounded-lg shadow-sm flex gap-1 items-center",
                  platform === 'whatsapp' ? "bg-white rounded-tl-none" : "bg-zinc-100 rounded-full"
                )} style={{ opacity: bubbleOpacity }}>
                  <motion.div 
                    animate={{ opacity: [0.4, 1, 0.4] }} 
                    transition={{ repeat: Infinity, duration: 1 }}
                    className="w-1.5 h-1.5 bg-zinc-400 rounded-full" 
                  />
                  <motion.div 
                    animate={{ opacity: [0.4, 1, 0.4] }} 
                    transition={{ repeat: Infinity, duration: 1, delay: 0.2 }}
                    className="w-1.5 h-1.5 bg-zinc-400 rounded-full" 
                  />
                  <motion.div 
                    animate={{ opacity: [0.4, 1, 0.4] }} 
                    transition={{ repeat: Infinity, duration: 1, delay: 0.4 }}
                    className="w-1.5 h-1.5 bg-zinc-400 rounded-full" 
                  />
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Input Bar */}
        {platform === 'whatsapp' && (
          <div className="p-2 flex items-center gap-2 z-10 bg-white/80 backdrop-blur-sm border-t border-zinc-100">
            <div className="flex-1 bg-white rounded-full h-12 flex items-center px-3 gap-3 shadow-sm">
              <Smile className="w-6 h-6 text-zinc-400" />
              <span className="flex-1 text-zinc-400 text-base">Message</span>
              <Paperclip className="w-6 h-6 text-zinc-400 -rotate-45" />
              <Camera className="w-6 h-6 text-zinc-400" />
            </div>
            <div className="w-12 h-12 bg-[#00A884] rounded-full flex items-center justify-center shadow-sm">
              <SendHorizontal className="w-6 h-6 text-white ml-1" />
            </div>
          </div>
        )}

        {platform === 'instagram' && (
          <div className="p-3 flex items-center gap-3 z-10 bg-white border-t border-zinc-100">
            <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center shrink-0">
              <Camera className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 bg-zinc-100 rounded-full h-11 flex items-center px-4 gap-3">
              <span className="flex-1 text-zinc-500 text-sm">Message...</span>
              <Mic className="w-5 h-5 text-zinc-800" />
              <div className="w-5 h-5 border-2 border-zinc-800 rounded-md flex items-center justify-center">
                <div className="w-2 h-2 bg-zinc-800 rounded-full" />
              </div>
              <Plus className="w-6 h-6 text-zinc-800" />
            </div>
          </div>
        )}

        {platform === 'imessage' && (
          <div className="p-2 pb-8 flex items-center gap-2 z-10 bg-zinc-50 border-t border-zinc-200">
            <Camera className="w-7 h-7 text-zinc-400" />
            <div className="w-7 h-7 rounded-full bg-zinc-200 flex items-center justify-center">
              <span className="text-blue-500 font-bold text-xs">A</span>
            </div>
            <div className="flex-1 bg-white border border-zinc-300 rounded-full h-9 flex items-center px-3">
              <span className="flex-1 text-zinc-300 text-sm">iMessage</span>
              <Mic className="w-5 h-5 text-zinc-300" />
            </div>
          </div>
        )}

        {/* Android Navigation (Only for Android platforms) */}
        {(platform === 'whatsapp' || platform === 'instagram') && (
          <div className="h-12 flex items-center justify-around px-12 z-10 bg-white/80 backdrop-blur-sm">
            <div className="w-4 h-4 border-2 border-zinc-400/50 rounded-sm" />
            <div className="w-4 h-4 border-2 border-zinc-400/50 rounded-full" />
            <div className="w-0 h-0 border-y-[6px] border-y-transparent border-r-[10px] border-r-zinc-400/50" />
          </div>
        )}
      </motion.div>
    </div>
  );
}
