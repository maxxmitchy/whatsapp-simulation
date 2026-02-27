import React, { useState } from 'react';
import { useChat } from './lib/useChat';
import ChatBuilder from './components/ChatBuilder';
import ChatPreview from './components/ChatPreview';
import VideoExporter from './components/VideoExporter';
import { MessageSquare, RefreshCw, Github } from 'lucide-react';
import { Button } from './components/ui';

export default function App() {
  const chat = useChat();
  const [previewKey, setPreviewKey] = useState(0);

  const handleRestartPreview = () => {
    setPreviewKey(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* Header */}
      <header className="h-16 border-b border-zinc-200 bg-white flex items-center justify-between px-4 sm:px-6 sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-600 rounded-lg sm:rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-200 shrink-0">
            <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg font-bold tracking-tight truncate">WhatsApp Simulator</h1>
            <p className="hidden sm:block text-xs text-zinc-500 font-medium">Create & Export Chat Animations</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-4">
          <Button variant="outline" size="sm" className="gap-1 sm:gap-2 h-8 sm:h-10 px-2 sm:px-4" onClick={handleRestartPreview}>
            <RefreshCw className="w-3 h-3 sm:w-4 h-4" /> 
            <span className="text-xs sm:text-sm">Restart</span>
          </Button>
          <div className="h-6 w-[1px] bg-zinc-200 mx-1 sm:mx-2" />
          <a href="#" className="text-zinc-400 hover:text-zinc-900 transition-colors shrink-0">
            <Github className="w-4 h-4 sm:w-5 h-5" />
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Panel: Builder */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-2xl font-bold text-zinc-900 tracking-tight">Chat Builder</h2>
                <p className="text-zinc-500 text-sm">Design and script your conversation</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold border border-emerald-100">
                  {chat.state.messages.length} Messages
                </div>
              </div>
            </div>
            <div className="h-[calc(100vh-220px)] min-h-[600px]">
              <ChatBuilder chat={chat} />
            </div>
          </div>

          {/* Right Panel: Preview & Exporter */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col items-center">
            <div className="w-full max-w-[432px] sticky top-24 space-y-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between px-2">
                  <h2 className="text-sm font-bold text-zinc-900 uppercase tracking-wider">Live Preview</h2>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">432 x 932 px</span>
                  </div>
                </div>
                <div className="bg-white rounded-[2.5rem] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)] border border-zinc-200 overflow-hidden ring-1 ring-zinc-900/5">
                  <ChatPreview key={previewKey} state={chat.state} />
                </div>
              </div>

              <div className="space-y-4">
                <div className="px-2">
                  <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider">Export Video</h3>
                  <p className="text-[11px] text-zinc-500">Render your chat as a high-quality MP4/GIF</p>
                </div>
                <VideoExporter state={chat.state} />
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t border-zinc-200 text-center text-zinc-400 text-sm mt-12">
        <p>© 2026 WhatsApp Chat Simulator • Built with React & FFmpeg.wasm</p>
      </footer>
    </div>
  );
}
