import React, { useState, useRef } from 'react';
import { Button, Card, CardHeader, CardTitle, CardContent, Select, Label } from './ui';
import { Video, Download, Loader2, SendHorizontal, AlertCircle, Music, Play } from 'lucide-react';
import { ChatState, Message } from '../types';
import { generateTTS } from '../services/audioService';

const SOUNDTRACKS = [
  { name: 'None', url: '' },
  { name: 'Happy Vibes', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { name: 'Lofi Chill', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { name: 'Upbeat Pop', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' },
];

export default function VideoExporter({ state }: { state: ChatState }) {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [format, setFormat] = useState<'webm' | 'png'>('webm');
  const [soundtrack, setSoundtrack] = useState(SOUNDTRACKS[0].url);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [fps, setFps] = useState<30 | 60>(30);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());

  const loadImage = (url: string): Promise<HTMLImageElement> => {
    if (imageCache.current.has(url)) return Promise.resolve(imageCache.current.get(url)!);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        imageCache.current.set(url, img);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  };

  const drawChatFrame = (
    ctx: CanvasRenderingContext2D, 
    state: ChatState, 
    visibleMessages: Message[], 
    isTyping: boolean,
    scrollOffset: number = 0
  ) => {
    const width = 432;
    const height = 932;
    const platform = state.config.platform || 'whatsapp';
    const headerHeight = platform === 'imessage' ? 140 : 104;
    const footerHeight = platform === 'imessage' ? 140 : 120;
    const chatAreaHeight = height - headerHeight - footerHeight;

    // 1. Background
    if (state.config.isBackgroundVideoActive && state.config.backgroundVideo) {
      const video = document.getElementById('export-bg-video') as HTMLVideoElement;
      if (video && video.readyState >= 2) {
        const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
        const w = video.videoWidth * scale;
        const h = video.videoHeight * scale;
        ctx.drawImage(video, (width - w) / 2, (height - h) / 2, w, h);
        
        // Add a dark overlay if needed for readability
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(0, 0, width, height);
      }
    } else if (state.config.backgroundImage && imageCache.current.has(state.config.backgroundImage)) {
      const bgImg = imageCache.current.get(state.config.backgroundImage)!;
      const scale = Math.max(width / bgImg.width, height / bgImg.height);
      const w = bgImg.width * scale;
      const h = bgImg.height * scale;
      ctx.drawImage(bgImg, (width - w) / 2, (height - h) / 2, w, h);
    } else if (platform === 'instagram' || platform === 'imessage') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = state.config.background || '#F0F2F5';
      ctx.fillRect(0, 0, width, height);
    }
    
    if (platform === 'whatsapp' && !state.config.backgroundImage) {
      // Subtle pattern for WhatsApp
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = 'rgba(0,0,0,0.05)';
      for(let i=0; i<width; i+=40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
      }
      ctx.globalAlpha = 1.0;
    }

    // --- START CLIPPING FOR CHAT AREA ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, headerHeight, width, chatAreaHeight);
    ctx.clip();

    // 4. Messages
    let currentY = headerHeight + 20 - scrollOffset;
    
    // Date Separator
    if (platform === 'whatsapp') {
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.roundRect(width/2 - 40, currentY, 80, 24, 8);
      ctx.fill();
      ctx.fillStyle = '#51616B';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TODAY', width/2, currentY + 16);
      currentY += 40;
    } else {
      ctx.fillStyle = '#999';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TODAY', width/2, currentY + 16);
      currentY += 30;
    }

    visibleMessages.forEach((msg) => {
      const isMe = msg.sender === 'A';
      ctx.font = platform === 'imessage' ? '17px sans-serif' : '15px sans-serif';
      
      // Multi-line text handling
      const lineHeight = platform === 'imessage' ? 22 : 20;
      const words = msg.text.split(' ');
      let line = '';
      let lines: string[] = [];
      const maxWidth = width * (platform === 'imessage' ? 0.65 : 0.72) - 30;

      for(let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        let metrics = ctx.measureText(testLine);
        let testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
          lines.push(line);
          line = words[n] + ' ';
        } else {
          line = testLine;
        }
      }
      lines.push(line);

      // Calculate bubble width based on longest line
      let maxLineWidth = 0;
      lines.forEach(l => {
        const w = ctx.measureText(l).width;
        if (w > maxLineWidth) maxLineWidth = w;
      });
      
      const timeText = msg.timestamp;
      ctx.font = '10px sans-serif';
      const timeWidth = ctx.measureText(timeText).width + (isMe ? 20 : 0);
      ctx.font = platform === 'imessage' ? '17px sans-serif' : '15px sans-serif';

      // If the last line is too long, we might need more space for the timestamp
      const lastLineWidth = ctx.measureText(lines[lines.length - 1]).width;
      let bubbleWidth = Math.max(80, maxLineWidth + 24);
      let bubbleHeight = lines.length * lineHeight + 25;

      // Add voice message height if present
      if (msg.audioUrl) {
        bubbleWidth = 200;
        bubbleHeight = 60;
      }

      // Check if timestamp fits on the last line
      if (platform === 'whatsapp' && lastLineWidth + timeWidth + 20 > bubbleWidth && !msg.imageUrl && !msg.audioUrl) {
        // If it doesn't fit, we either make the bubble wider (up to maxWidth) or taller
        if (bubbleWidth < maxWidth + 24) {
          bubbleWidth = Math.min(maxWidth + 24, lastLineWidth + timeWidth + 30);
        } else {
          bubbleHeight += 15; // Add extra height for timestamp
        }
      }
      
      // Add image height if present
      let imageHeight = 0;
      let imgObj: HTMLImageElement | null = null;
      if (msg.imageUrl && imageCache.current.has(msg.imageUrl)) {
        imgObj = imageCache.current.get(msg.imageUrl)!;
        const aspectRatio = imgObj.width / imgObj.height;
        imageHeight = (bubbleWidth - 10) / aspectRatio;
        bubbleHeight += imageHeight + 10;
      }

      const x = isMe ? width - bubbleWidth - 20 : 20 + (platform === 'instagram' ? 40 : 0);

      // Bubble
      ctx.beginPath();
      ctx.globalAlpha = state.config.bubbleOpacity || 0.9;
      if (platform === 'whatsapp') {
        ctx.fillStyle = isMe ? '#E7FFDB' : 'white';
        ctx.roundRect(x, currentY, bubbleWidth, bubbleHeight, 8);
        ctx.fill();
        
        // Bubble Tail
        ctx.beginPath();
        if (isMe) {
          ctx.moveTo(x + bubbleWidth, currentY);
          ctx.lineTo(x + bubbleWidth + 8, currentY);
          ctx.lineTo(x + bubbleWidth, currentY + 8);
        } else {
          ctx.moveTo(x, currentY);
          ctx.lineTo(x - 8, currentY);
          ctx.lineTo(x, currentY + 8);
        }
        ctx.fill();
      } else if (platform === 'instagram') {
        if (!isMe) {
          // Instagram Avatar next to bubble
          ctx.beginPath();
          ctx.arc(35, currentY + bubbleHeight - 15, 14, 0, Math.PI * 2);
          ctx.fillStyle = '#E5E7EB';
          ctx.fill();
          ctx.fillStyle = '#6B7280';
          ctx.font = 'bold 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(state.config.personB.avatar.substring(0, 2).toUpperCase(), 35, currentY + bubbleHeight - 12);
        }
        
        ctx.fillStyle = isMe ? '#A033FF' : '#F0F0F0';
        ctx.roundRect(x, currentY, bubbleWidth, bubbleHeight, 22);
        ctx.fill();
      } else if (platform === 'imessage') {
        ctx.fillStyle = isMe ? '#007AFF' : '#E9E9EB';
        ctx.roundRect(x, currentY, bubbleWidth, bubbleHeight, 20);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;
      
      ctx.shadowColor = 'transparent';

      // Draw Voice Message if present
      let textOffsetY = 22;
      if (msg.audioUrl) {
        // Play button circle
        ctx.fillStyle = platform === 'whatsapp' ? '#00A884' : (isMe ? '#FFFFFF' : '#007AFF');
        ctx.beginPath();
        ctx.arc(x + 25, currentY + 30, 18, 0, Math.PI * 2);
        ctx.fill();
        
        // Play triangle
        ctx.fillStyle = platform === 'whatsapp' ? 'white' : (isMe ? '#007AFF' : 'white');
        ctx.beginPath();
        ctx.moveTo(x + 22, currentY + 24);
        ctx.lineTo(x + 32, currentY + 30);
        ctx.lineTo(x + 22, currentY + 36);
        ctx.fill();
        
        // Waveform placeholder
        ctx.strokeStyle = isMe && platform !== 'whatsapp' ? 'rgba(255,255,255,0.5)' : '#999';
        ctx.lineWidth = 2;
        for(let i=0; i<15; i++) {
          const sample = msg.audioWaveform?.[Math.floor(i * ((msg.audioWaveform?.length ?? 15) / 15))] ?? (5 + Math.abs(Math.sin((i + 2) * 3.7)) * 15);
          const h = 5 + (sample / 32) * 17;
          ctx.beginPath();
          ctx.moveTo(x + 55 + i*6, currentY + 30 - h/2);
          ctx.lineTo(x + 55 + i*6, currentY + 30 + h/2);
          ctx.stroke();
        }
        
        // Duration
        ctx.fillStyle = isMe && platform !== 'whatsapp' ? 'rgba(255,255,255,0.8)' : '#999';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`0:${msg.duration?.toString().padStart(2, '0')}`, x + 55, currentY + 50);
        
        textOffsetY = 0; // Don't draw text for voice messages
      }

      // Draw Image if present
      if (imgObj && imageHeight > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + 5, currentY + 5, bubbleWidth - 10, imageHeight, 4);
        ctx.clip();
        ctx.drawImage(imgObj, x + 5, currentY + 5, bubbleWidth - 10, imageHeight);
        ctx.restore();
        textOffsetY += imageHeight + 10;
      }

      // Text
      if (!msg.audioUrl) {
        ctx.textAlign = 'left';
        ctx.fillStyle = (isMe && (platform === 'instagram' || platform === 'imessage')) ? '#FFF' : '#000';
        lines.forEach((l, i) => {
          ctx.fillText(l, x + 12, currentY + textOffsetY + (i * lineHeight));
        });
      }

      // Time & Status (WhatsApp only)
      if (platform === 'whatsapp') {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'right';
        
        ctx.fillStyle = msg.imageUrl ? '#FFF' : '#999';
        ctx.fillText(timeText, x + bubbleWidth - 10, currentY + bubbleHeight - 8);
        
        if (isMe) {
          ctx.fillStyle = msg.imageUrl ? '#FFF' : '#34B7F1';
          const rawTimeWidth = ctx.measureText(timeText).width;
          ctx.fillText('✓✓', x + bubbleWidth - 15 - rawTimeWidth, currentY + bubbleHeight - 8);
        }
      }

      // Draw Reaction
      if (msg.reaction) {
        const rx = isMe ? x + bubbleWidth - 25 : x + 15;
        const ry = currentY + bubbleHeight - 5;
        
        ctx.fillStyle = 'white';
        ctx.shadowColor = 'rgba(0,0,0,0.1)';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        
        ctx.strokeStyle = '#F0F0F0';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = 'black';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(msg.reaction, rx, ry + 4);
      }

      currentY += bubbleHeight + 8;
    });

    // 5. Typing Indicator
    if (isTyping) {
      ctx.fillStyle = platform === 'whatsapp' ? 'white' : '#F0F0F0';
      ctx.beginPath();
      ctx.roundRect(20 + (platform === 'instagram' ? 40 : 0), currentY, 60, 30, 15);
      ctx.fill();
      ctx.fillStyle = '#999';
      for(let i=0; i<3; i++) {
        ctx.beginPath();
        ctx.arc(35 + (platform === 'instagram' ? 40 : 0) + i*10, currentY + 15, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // --- END CLIPPING ---

    // 2. Status Bar
    ctx.fillStyle = platform === 'whatsapp' ? 'white' : 'transparent';
    ctx.fillRect(0, 0, width, 40);
    ctx.fillStyle = '#000';
    ctx.font = '500 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('19:45', 30, 25);

    // Status Bar Icons (Signal, Wifi, Battery)
    ctx.textAlign = 'right';
    const iconX = width - 30;
    const iconY = 20;
    
    // Signal
    ctx.fillStyle = '#000';
    for(let i=0; i<4; i++) {
      ctx.fillRect(iconX - 65 + (i*4), iconY - (i*3) + 2, 3, (i*3) + 3);
    }
    
    // Wifi
    ctx.beginPath();
    ctx.arc(iconX - 45, iconY + 5, 8, Math.PI * 1.2, Math.PI * 1.8);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#000';
    ctx.stroke();
    
    // Battery
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(iconX - 25, iconY - 5, 18, 10);
    ctx.fillRect(iconX - 7, iconY - 2, 2, 4);
    ctx.fillStyle = '#000';
    ctx.fillRect(iconX - 23, iconY - 3, 10, 6);

    // 3. Header
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 40, width, headerHeight - 40);
    ctx.strokeStyle = '#F0F2F5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, headerHeight);
    ctx.lineTo(width, headerHeight);
    ctx.stroke();
    
    if (platform === 'whatsapp') {
      // Avatar
      ctx.save();
      ctx.beginPath();
      ctx.arc(70, 72, 20, 0, Math.PI * 2);
      ctx.clip();
      if (state.config.personB.avatar && imageCache.current.has(state.config.personB.avatar)) {
        ctx.drawImage(imageCache.current.get(state.config.personB.avatar)!, 50, 52, 40, 40);
      } else {
        ctx.fillStyle = '#E5E7EB';
        ctx.fill();
        ctx.fillStyle = '#6B7280';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(state.config.personB.avatar.substring(0, 2).toUpperCase(), 70, 77);
      }
      ctx.restore();
      
      // Name
      ctx.textAlign = 'left';
      ctx.fillStyle = '#111827';
      ctx.font = '600 16px sans-serif';
      ctx.fillText(state.config.personB.name, 105, 68);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#6B7280';
      ctx.fillText('online', 105, 84);
    } else if (platform === 'instagram') {
      // Instagram Header
      ctx.save();
      ctx.beginPath();
      ctx.arc(60, 72, 18, 0, Math.PI * 2);
      ctx.clip();
      if (state.config.personB.avatar && imageCache.current.has(state.config.personB.avatar)) {
        ctx.drawImage(imageCache.current.get(state.config.personB.avatar)!, 42, 54, 36, 36);
      } else {
        ctx.fillStyle = '#E5E7EB';
        ctx.fill();
        ctx.fillStyle = '#6B7280';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(state.config.personB.avatar.substring(0, 2).toUpperCase(), 60, 76);
      }
      ctx.restore();
      
      ctx.textAlign = 'left';
      ctx.fillStyle = '#000';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(state.config.personB.name, 90, 68);
      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#666';
      ctx.fillText('Active now', 90, 82);
    } else if (platform === 'imessage') {
      // iMessage Header
      ctx.save();
      ctx.beginPath();
      ctx.arc(width/2, 75, 20, 0, Math.PI * 2);
      ctx.clip();
      if (state.config.personB.avatar && imageCache.current.has(state.config.personB.avatar)) {
        ctx.drawImage(imageCache.current.get(state.config.personB.avatar)!, width/2 - 20, 55, 40, 40);
      } else {
        ctx.fillStyle = '#E5E7EB';
        ctx.fill();
        ctx.fillStyle = '#6B7280';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(state.config.personB.avatar.substring(0, 2).toUpperCase(), width/2, 80);
      }
      ctx.restore();
      
      ctx.fillStyle = '#000';
      ctx.font = '500 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.config.personB.name + ' >', width/2, 115);
    }

    // Header Action Icons (Video, Phone, More)
    const actionX = width - 30;
    const actionY = 72;
    ctx.strokeStyle = '#555';
    ctx.fillStyle = '#555';
    ctx.lineWidth = 2;

    // Video Icon
    ctx.strokeRect(actionX - 100, actionY - 6, 12, 10);
    ctx.beginPath();
    ctx.moveTo(actionX - 88, actionY - 1);
    ctx.lineTo(actionX - 82, actionY - 5);
    ctx.lineTo(actionX - 82, actionY + 3);
    ctx.closePath();
    ctx.fill();

    // Phone Icon
    ctx.beginPath();
    ctx.arc(actionX - 55, actionY, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillRect(actionX - 62, actionY - 4, 3, 3);
    ctx.fillRect(actionX - 51, actionY - 4, 3, 3);

    // More Icon
    for(let i=0; i<3; i++) {
      ctx.beginPath();
      ctx.arc(actionX - 15, actionY - 7 + (i*7), 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Input Bar
    ctx.fillStyle = platform === 'whatsapp' ? '#F0F2F5' : 'white';
    ctx.fillRect(0, height - footerHeight, width, footerHeight);
    
    if (platform === 'whatsapp') {
      // Message Input
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.roundRect(10, height - 80, width - 80, 48, 24);
      ctx.fill();
      
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Message', 50, height - 48);
      
      // Send Button
      ctx.fillStyle = '#00A884';
      ctx.beginPath();
      ctx.arc(width - 35, height - 56, 24, 0, Math.PI * 2);
      ctx.fill();
      
      // Send Icon (simplified paper plane)
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.moveTo(width - 45, height - 65);
      ctx.lineTo(width - 20, height - 56);
      ctx.lineTo(width - 45, height - 47);
      ctx.lineTo(width - 45, height - 54);
      ctx.lineTo(width - 35, height - 56);
      ctx.lineTo(width - 45, height - 58);
      ctx.closePath();
      ctx.fill();
    } else if (platform === 'instagram') {
      ctx.fillStyle = '#F0F0F0';
      ctx.beginPath();
      ctx.roundRect(60, height - 80, width - 80, 44, 22);
      ctx.fill();
      
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath();
      ctx.arc(30, height - 58, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (platform === 'imessage') {
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.strokeRect(60, height - 80, width - 100, 36);
    }
  };

  const calculateTotalHeight = (ctx: CanvasRenderingContext2D, state: ChatState, visibleMessages: Message[], isTyping: boolean) => {
    const platform = state.config.platform || 'whatsapp';
    let currentY = platform === 'whatsapp' ? 40 : 30; // Date separator
    const width = 432;
    
    visibleMessages.forEach((msg) => {
      ctx.font = platform === 'imessage' ? '17px sans-serif' : '15px sans-serif';
      const lineHeight = platform === 'imessage' ? 22 : 20;
      const words = msg.text.split(' ');
      let line = '';
      let linesCount = 0;
      const maxWidth = width * (platform === 'imessage' ? 0.65 : 0.72) - 30;

      for(let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        let metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && n > 0) {
          linesCount++;
          line = words[n] + ' ';
        } else {
          line = testLine;
        }
      }
      linesCount++;

      // More accurate bubble width calculation
      let maxLineWidth = 0;
      const testLines = msg.text.split('\n'); // Simple approximation if text has newlines
      // Re-calculating lines properly for width
      let currentLine = '';
      let actualMaxW = 0;
      for(let n = 0; n < words.length; n++) {
        let testLine = currentLine + words[n] + ' ';
        if (ctx.measureText(testLine).width > maxWidth && n > 0) {
          actualMaxW = Math.max(actualMaxW, ctx.measureText(currentLine).width);
          currentLine = words[n] + ' ';
        } else {
          currentLine = testLine;
        }
      }
      actualMaxW = Math.max(actualMaxW, ctx.measureText(currentLine).width);
      
      const timeText = msg.timestamp;
      ctx.font = '10px sans-serif';
      const isMe = msg.sender === 'A';
      const timeWidth = ctx.measureText(timeText).width + (isMe ? 20 : 0);
      ctx.font = platform === 'imessage' ? '17px sans-serif' : '15px sans-serif';

      const lastLineWidth = ctx.measureText(currentLine).width;
      let bubbleWidth = Math.max(80, actualMaxW + 24);
      let bubbleHeight = linesCount * lineHeight + 25;

      if (msg.audioUrl) {
        bubbleWidth = 200;
        bubbleHeight = 60;
      }

      if (platform === 'whatsapp' && lastLineWidth + timeWidth + 20 > bubbleWidth && !msg.imageUrl && !msg.audioUrl) {
        if (bubbleWidth < maxWidth + 24) {
          bubbleWidth = Math.min(maxWidth + 24, lastLineWidth + timeWidth + 30);
        } else {
          bubbleHeight += 15;
        }
      }

      if (msg.imageUrl && imageCache.current.has(msg.imageUrl)) {
        const imgObj = imageCache.current.get(msg.imageUrl)!;
        const aspectRatio = imgObj.width / imgObj.height;
        const imageHeight = (bubbleWidth - 10) / aspectRatio;
        bubbleHeight += imageHeight + 10;
      }

      if (msg.reaction) {
        bubbleHeight += 10;
      }

      currentY += bubbleHeight + 8;
    });

    if (isTyping) currentY += 38;
    return currentY;
  };

  const exportChat = async () => {
    if (state.messages.length === 0) {
      alert("Add some messages first!");
      return;
    }

    setIsExporting(true);
    setProgress(0);
    setExportUrl(null);
    setStatus('Preparing canvas...');

    const canvas = canvasRef.current;
    if (!canvas) return;

    // Calculate dimensions
    const is1080 = resolution === '1080p';
    let targetW = 720;
    let targetH = 1280;
    if (aspectRatio === '9:16') { targetW = is1080 ? 1080 : 720; targetH = is1080 ? 1920 : 1280; }
    else if (aspectRatio === '1:1') { targetW = is1080 ? 1080 : 720; targetH = is1080 ? 1080 : 720; }
    else if (aspectRatio === '16:9') { targetW = is1080 ? 1920 : 1280; targetH = is1080 ? 1080 : 720; }

    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Pre-load all images
    setStatus('Loading images...');
    const imageUrls = state.messages.filter(m => m.imageUrl).map(m => m.imageUrl!);
    if (state.config.backgroundImage) imageUrls.push(state.config.backgroundImage);
    if (state.config.personB.avatar) imageUrls.push(state.config.personB.avatar);
    
    try {
      await Promise.all(imageUrls.map(url => loadImage(url)));
    } catch (err) {
      console.warn("Some images failed to load:", err);
    }

    // Handle Background Video
    if (state.config.isBackgroundVideoActive && state.config.backgroundVideo) {
      setStatus('Loading background video...');
      const video = document.getElementById('export-bg-video') as HTMLVideoElement;
      if (video) {
        video.src = state.config.backgroundVideo;
        await new Promise((resolve) => {
          video.oncanplaythrough = resolve;
          video.onerror = resolve;
          video.load();
        });
        video.play().catch(e => console.warn("Video play failed:", e));
      }
    }

    if (format === 'webm') {
      const canvasStream = canvas.captureStream(fps);
      let combinedStream = canvasStream;

      // Handle Audio
      let audioContext: AudioContext | null = null;
      let audioDestination: MediaStreamAudioDestinationNode | null = null;
      let audio: HTMLAudioElement | null = null;

      try {
        // Create audio context if we have soundtrack or voice notes
        const hasVoiceNotes = state.messages.some(m => m.audioUrl);
        if (soundtrack || hasVoiceNotes) {
          audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
          
          // Resume context if suspended (browser policy)
          if (audioContext.state === 'suspended') {
            await audioContext.resume();
          }

          audioDestination = audioContext.createMediaStreamDestination();
          
          // Create a gain node to ensure audio is active
          const mainGain = audioContext.createGain();
          mainGain.gain.value = 1.0;
          mainGain.connect(audioDestination);
          mainGain.connect(audioContext.destination);

          // Add a silent oscillator to keep the audio track "alive" for the MediaRecorder
          // This fixes issues where the audio track is missing if it's silent at the start
          const oscillator = audioContext.createOscillator();
          const silentGain = audioContext.createGain();
          silentGain.gain.value = 0.0001; // Nearly silent but enough to keep track active
          oscillator.connect(silentGain);
          silentGain.connect(audioDestination);
          oscillator.start();

          if (soundtrack) {
            audio = new Audio();
            audio.crossOrigin = "anonymous";
            audio.src = soundtrack;
            audio.loop = true;
            audioRef.current = audio;
            
            await new Promise((resolve) => {
              const timeout = setTimeout(() => {
                console.warn("Audio load timeout");
                resolve(null);
              }, 8000);

              audio!.oncanplaythrough = () => {
                clearTimeout(timeout);
                resolve(null);
              };
              audio!.onerror = (e) => {
                console.error("Audio error:", e);
                clearTimeout(timeout);
                resolve(null);
              };
              audio!.load();
            });
            
            try {
              const audioSource = audioContext.createMediaElementSource(audio);
              audioSource.connect(mainGain);
            } catch (audioErr) {
              console.error("Failed to connect soundtrack source:", audioErr);
            }
          }

          const audioStream = audioDestination.stream;
          combinedStream = new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...audioStream.getAudioTracks()
          ]);
        }

        let mimeType = 'video/webm;codecs=vp9,opus';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'video/webm;codecs=vp8,opus';
        }
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'video/webm';
        }

        const recorder = new MediaRecorder(combinedStream, { 
          mimeType,
          videoBitsPerSecond: 2500000
        });
        
        const chunks: Blob[] = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = () => {
          if (audio) {
            audio.pause();
            audio.src = "";
            audioRef.current = null;
          }
          if (audioContext && audioContext.state !== 'closed') {
            audioContext.close();
          }
          
          if (chunks.length === 0) {
            setStatus('Export failed: No data recorded');
            setIsExporting(false);
            return;
          }

          const blob = new Blob(chunks, { type: 'video/webm' });
          setExportUrl(URL.createObjectURL(blob));
          setIsExporting(false);
          setStatus('Export complete!');
          setProgress(100);
        };

        recorder.start();
        if (audio) {
          audio.play().catch(err => console.warn("Audio play failed:", err));
        }
        
        setStatus('Recording...');

          // Simulation loop
          let visibleMessages: Message[] = [];
          let currentScrollOffset = 0;
          const phoneWidth = 432;
          const phoneHeight = 932;
          const platform = state.config.platform || 'whatsapp';
          const headerHeight = platform === 'imessage' ? 140 : 104;
          const footerHeight = platform === 'imessage' ? 140 : 120;
          const chatAreaHeight = phoneHeight - headerHeight - footerHeight;
          
          // Calculate scale to fit phone in target canvas
          const scale = Math.min(targetW / phoneWidth, targetH / phoneHeight);
          const offsetX = (targetW - phoneWidth * scale) / 2;
          const offsetY = (targetH - phoneHeight * scale) / 2;

          for (let i = 0; i < state.messages.length; i++) {
            const msg = state.messages[i];
            
            // Calculate dynamic pacing
            const wpm = state.config.wpm || 180;
            const speedMultiplier = state.config.speedMultiplier || 1;
            const wordsCount = msg.text.split(' ').length;
            const baseDelay = (wordsCount / wpm) * 60 * 1000;
            const totalDelay = (msg.delayMs || baseDelay) / speedMultiplier;
            
            // Viral Pacing: Typing indicator should be short
            const typingDuration = Math.min(1000, totalDelay * 0.3); 
            const holdDuration = totalDelay - typingDuration;

            setStatus(`Processing message ${i + 1}/${state.messages.length}...`);

            // Generate TTS if enabled and not present
            let ttsUrl = msg.audioUrl;
            if (state.config.ttsEnabled && !ttsUrl) {
              const voiceName = msg.sender === 'A' ? (state.config.personA.voiceName || 'Zephyr') : (state.config.personB.voiceName || 'Kore');
              ttsUrl = await generateTTS(msg.text, voiceName) || undefined;
            }

            // Typing phase
            if (typingDuration > 100) {
              const typingSteps = 10;
              for (let j = 0; j < typingSteps; j++) {
                const totalHeight = calculateTotalHeight(ctx, state, visibleMessages, true);
                const targetOffset = Math.max(0, totalHeight - chatAreaHeight + 40);
                currentScrollOffset += (targetOffset - currentScrollOffset) * 0.3;
                
                // Zoom Effect
                const zoomFactor = 1 + (i * 10 + j) * 0.0001;

                ctx.save();
                ctx.translate(targetW / 2, targetH / 2);
                ctx.scale(zoomFactor, zoomFactor);
                ctx.translate(-targetW / 2, -targetH / 2);
                
                ctx.translate(offsetX, offsetY);
                ctx.scale(scale, scale);
                drawChatFrame(ctx, state, visibleMessages, true, currentScrollOffset);
                ctx.restore();
                
                const currentProgress = ((i * 10 + j) / (state.messages.length * 10)) * 95;
                setProgress(currentProgress);
                await new Promise(r => setTimeout(r, typingDuration / typingSteps));
              }
            }

            visibleMessages.push(msg);
            
            // Play voice note or TTS if present
            if (ttsUrl && audioContext && audioDestination) {
              try {
                const voiceAudio = new Audio(ttsUrl);
                voiceAudio.crossOrigin = "anonymous";
                
                await new Promise((resolve) => {
                  voiceAudio.oncanplaythrough = resolve;
                  voiceAudio.onerror = resolve;
                  setTimeout(resolve, 2000);
                  voiceAudio.load();
                });

                const voiceSource = audioContext.createMediaElementSource(voiceAudio);
                voiceSource.connect(audioDestination);
                voiceSource.connect(audioContext.destination);
                
                voiceAudio.play().catch(e => console.warn("Voice note play failed:", e));
              } catch (e) {
                console.warn("Could not play voice note during export:", e);
              }
            }
            const holdSteps = 5;
            for (let j = 0; j < holdSteps; j++) {
              const totalHeight = calculateTotalHeight(ctx, state, visibleMessages, false);
              const targetOffset = Math.max(0, totalHeight - chatAreaHeight + 40);
              currentScrollOffset += (targetOffset - currentScrollOffset) * 0.3;
              
              // Zoom Effect
              const zoomFactor = 1 + (i * 10 + (typingDuration > 100 ? 10 : 0) + j) * 0.0001;

              ctx.save();
              ctx.translate(targetW / 2, targetH / 2);
              ctx.scale(zoomFactor, zoomFactor);
              ctx.translate(-targetW / 2, -targetH / 2);

              ctx.translate(offsetX, offsetY);
              ctx.scale(scale, scale);
              drawChatFrame(ctx, state, visibleMessages, false, currentScrollOffset);
              ctx.restore();
              await new Promise(r => setTimeout(r, holdDuration / holdSteps));
            }
          }

        // Final hold
        setStatus('Finishing...');
        await new Promise(r => setTimeout(r, 1500));
        recorder.stop();
      } catch (err) {
        console.error("Export error:", err);
        setStatus('Export failed. Check console.');
        setIsExporting(false);
      }
    } else {
      // PNG Export (Static image)
      setStatus('Generating PNG preview...');
      drawChatFrame(ctx, state, state.messages, false);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        setExportUrl(URL.createObjectURL(blob));
        setStatus('Static preview generated');
      }
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <canvas ref={canvasRef} width={432} height={932} className="hidden" />
      <video 
        id="export-bg-video" 
        className="hidden" 
        muted 
        loop 
        playsInline 
        crossOrigin="anonymous"
      />
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="w-5 h-5 text-emerald-600" />
            Video Exporter
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-zinc-50 rounded-lg border border-zinc-100 space-y-3">
            <div className="flex items-start gap-3 text-sm text-zinc-600">
              <AlertCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <p>
                Uses <strong>MediaRecorder API</strong>. Fast, native browser recording. No external servers or heavy libraries.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-[10px] uppercase font-bold text-zinc-400">Aspect Ratio</Label>
              <Select 
                className="h-9 text-xs w-full"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as any)}
              >
                <option value="9:16">Vertical (9:16)</option>
                <option value="1:1">Square (1:1)</option>
                <option value="16:9">Horizontal (16:9)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase font-bold text-zinc-400">Resolution</Label>
              <Select 
                className="h-9 text-xs w-full"
                value={resolution}
                onChange={(e) => setResolution(e.target.value as any)}
              >
                <option value="720p">720p (HD)</option>
                <option value="1080p">1080p (Full HD)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-[10px] uppercase font-bold text-zinc-400">Frame Rate</Label>
              <Select 
                className="h-9 text-xs w-full"
                value={fps.toString()}
                onChange={(e) => setFps(parseInt(e.target.value) as any)}
              >
                <option value="30">30 FPS</option>
                <option value="60">60 FPS</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase font-bold text-zinc-400">Format</Label>
              <Select 
                className="h-9 text-xs w-full"
                value={format}
                onChange={(e) => setFormat(e.target.value as any)}
              >
                <option value="webm">WebM Video</option>
                <option value="png">Static Preview (PNG)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 flex items-center gap-1">
              <Music className="w-3 h-3" /> Soundtrack
            </label>
            <div className="flex gap-2">
              <Select 
                value={soundtrack} 
                onChange={(e) => setSoundtrack(e.target.value)}
                className="text-xs h-9 flex-1"
              >
                {SOUNDTRACKS.map(s => (
                  <option key={s.name} value={s.url}>{s.name}</option>
                ))}
              </Select>
              {soundtrack && (
                <Button 
                  variant="outline" 
                  size="icon" 
                  className="h-9 w-9"
                  onClick={() => {
                    if (audioRef.current && !audioRef.current.paused) {
                      audioRef.current.pause();
                    } else {
                      const audio = new Audio(soundtrack);
                      audio.play();
                      audioRef.current = audio;
                    }
                  }}
                >
                  <Play className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>

          <Button 
            className="w-full h-12 text-base gap-2" 
            onClick={exportChat}
            disabled={isExporting}
          >
            {isExporting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {progress.toFixed(0)}% - {status}
              </>
            ) : (
              <>
                <SendHorizontal className="w-5 h-5" /> Generate {format.toUpperCase()}
              </>
            )}
          </Button>

          {exportUrl && (
            <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
              <div className="aspect-[9/16] bg-black rounded-lg overflow-hidden border border-zinc-200 shadow-inner flex items-center justify-center">
                {format === 'webm' ? (
                  <video src={exportUrl} controls className="w-full h-full" />
                ) : (
                  <img src={exportUrl} alt="Exported Preview" className="w-full h-full object-contain" />
                )}
              </div>
              <Button variant="outline" className="w-full gap-2" asChild>
                <a href={exportUrl} download={`whatsapp-simulation.${format}`}>
                  <Download className="w-4 h-4" /> Download {format.toUpperCase()}
                </a>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Export Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500">Output Format</label>
            <Select 
              value={format} 
              onChange={(e) => setFormat(e.target.value as 'webm' | 'png')}
              className="text-xs h-8"
            >
              <option value="webm">WebM (High Quality Video)</option>
              <option value="png">PNG (Static Preview)</option>
            </Select>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

