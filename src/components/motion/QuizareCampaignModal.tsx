import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Film,
  FileText,
  Image as ImageIcon,
  Layers,
  Music,
  Play,
  Share2,
  ShieldCheck,
  Subtitles,
  X,
} from 'lucide-react';
import {
  QUIZARE_CAMPAIGN_ASSETS,
  QUIZARE_CAMPAIGN_BRAND,
  QUIZARE_CAMPAIGN_FILMS,
  QUIZARE_ENDCARDS,
  type QuizareCampaignFilm,
} from '../../data/quizareCampaign';

interface QuizareCampaignModalProps {
  onClose: () => void;
}

type DetailTab = 'storyboard' | 'endcards' | 'assets' | 'social';

export default function QuizareCampaignModal({ onClose }: QuizareCampaignModalProps) {
  const [selectedFilmId, setSelectedFilmId] = useState<string>(QUIZARE_CAMPAIGN_FILMS[0].id);
  const [quality, setQuality] = useState<'1080p' | '4k'>('1080p');
  const [captionsEnabled, setCaptionsEnabled] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<DetailTab>('storyboard');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [videoAvailable, setVideoAvailable] = useState<boolean | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeFilm: QuizareCampaignFilm =
    QUIZARE_CAMPAIGN_FILMS.find(f => f.id === selectedFilmId) ?? QUIZARE_CAMPAIGN_FILMS[0];

  const activeVideoSrc = quality === '4k' ? activeFilm.video4kUrl : activeFilm.video1080Url;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) {
          setLightboxImage(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage, onClose]);

  useEffect(() => {
    setVideoAvailable(null);
    setCurrentTime(0);
  }, [activeFilm.id, quality]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const syncTracks = () => {
      for (let i = 0; i < video.textTracks.length; i++) {
        video.textTracks[i].mode = captionsEnabled ? 'showing' : 'hidden';
      }
    };
    syncTracks();
    video.addEventListener('loadedmetadata', syncTracks);
    return () => video.removeEventListener('loadedmetadata', syncTracks);
  }, [captionsEnabled, activeFilm.id, quality]);

  const handleSelectFilm = (filmId: string) => {
    setSelectedFilmId(filmId);
    setCurrentTime(0);
    setVideoAvailable(null);
  };

  const handleSeekToCue = (sec: number) => {
    const video = videoRef.current;
    if (!video || videoAvailable === false) return;
    video.currentTime = sec;
    setCurrentTime(sec);
    void video.play().catch(() => {
      // Autoplay may be blocked until user interaction
    });
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(prev => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  const activeCueId = (() => {
    let found: string | null = null;
    for (const cue of activeFilm.cues) {
      if (currentTime >= cue.startSec - 0.15) {
        found = cue.id;
      }
    }
    return found;
  })();

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#060908]/85 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="QUIZARE Global Product Introduction Campaign Screening Room"
    >
      <div className="relative flex h-[92vh] w-full max-w-[1380px] flex-col overflow-hidden border border-[#29483f]/60 bg-[#0b100e] text-[#f4f1e9] shadow-2xl">
        {/* Top Masthead */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#29483f]/50 bg-[#0d1b17] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center border border-[#f3b76b]/45 bg-[#172d29] font-serif text-lg font-semibold tracking-tight text-[#f3b76b]">
              Q
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold tracking-[0.14em] text-[#f4f1e9] uppercase sm:text-lg">
                  {QUIZARE_CAMPAIGN_BRAND.name}
                </h2>
                <span className="h-3.5 w-px bg-[#29483f]" />
                <span className="font-mono text-[11px] tracking-[0.16em] text-[#f3b76b] uppercase">
                  Three-Film Global Campaign
                </span>
              </div>
              <p className="mt-0.5 text-xs tracking-[0.12em] text-[#f4f1e9]/65 uppercase">
                {QUIZARE_CAMPAIGN_BRAND.tagline} &middot; {QUIZARE_CAMPAIGN_BRAND.url}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href={QUIZARE_CAMPAIGN_BRAND.fullUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 border border-[#29483f] bg-[#10211c] px-3 py-1.5 text-xs font-medium text-[#f4f1e9]/85 transition hover:border-[#f3b76b]/60 hover:text-[#f3b76b] sm:inline-flex"
            >
              {QUIZARE_CAMPAIGN_BRAND.url}
              <ExternalLink size={12} />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 border border-[#29483f] bg-[#172d29] px-3 py-1.5 text-xs font-medium text-[#f4f1e9] transition hover:border-[#f3b76b]/60 hover:bg-[#203c33]"
            >
              <X size={14} />
              Close
            </button>
          </div>
        </header>

        {/* Scrollable Campaign Body */}
        <div className="flex-1 overflow-y-auto">
          {/* Film Selector Strip */}
          <div className="grid grid-cols-1 border-b border-[#29483f]/45 bg-[#10211c]/60 md:grid-cols-3">
            {QUIZARE_CAMPAIGN_FILMS.map((film, idx) => {
              const isSelected = film.id === activeFilm.id;
              return (
                <button
                  key={film.id}
                  type="button"
                  onClick={() => handleSelectFilm(film.id)}
                  className={`group flex flex-col items-start gap-1 px-5 py-4 text-left transition ${
                    idx > 0 ? 'border-t border-[#29483f]/40 md:border-t-0 md:border-l' : ''
                  } ${
                    isSelected
                      ? 'bg-[#172d29] text-[#f4f1e9] shadow-[inset_0_-2px_0_0_#f3b76b]'
                      : 'text-[#f4f1e9]/70 hover:bg-[#172d29]/45 hover:text-[#f4f1e9]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
                    <span className={isSelected ? 'text-[#f3b76b]' : 'text-[#f4f1e9]/45'}>
                      Film {film.number}
                    </span>
                    <span className="text-[#f4f1e9]/45">02:00 &middot; 24 FPS</span>
                  </div>
                  <div className="text-sm font-semibold tracking-tight sm:text-base">{film.title}</div>
                  <div className="text-xs text-[#f4f1e9]/60">{film.subtitle}</div>
                </button>
              );
            })}
          </div>

          {/* Primary Screening Stage */}
          <section className="grid grid-cols-1 gap-0 border-b border-[#29483f]/45 lg:grid-cols-12">
            <div className="bg-[#070a09] p-4 sm:p-6 lg:col-span-8 lg:border-r lg:border-[#29483f]/45">
              <div className="relative aspect-video w-full overflow-hidden border border-[#29483f]/60 bg-black">
                <video
                  key={`${activeFilm.id}-${quality}`}
                  ref={videoRef}
                  src={activeVideoSrc}
                  poster={activeFilm.posterUrl}
                  controls={videoAvailable !== false}
                  playsInline
                  crossOrigin="anonymous"
                  onLoadedMetadata={() => setVideoAvailable(true)}
                  onError={() => setVideoAvailable(false)}
                  onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
                  className="h-full w-full object-contain"
                >
                  <track
                    kind="subtitles"
                    src={activeFilm.subtitlesVttUrl}
                    srcLang="en"
                    label="English"
                    default
                  />
                </video>
                {videoAvailable === false && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#070a09]/95 p-6 text-center" role="status" aria-live="polite">
                    <div className="max-w-md">
                      <Film size={28} className="mx-auto text-[#f3b76b]" />
                      <p className="mt-4 font-mono text-xs uppercase tracking-[0.16em] text-[#f3b76b]">Film export pending</p>
                      <p className="mt-2 text-sm leading-relaxed text-[#f4f1e9]/75">The selected MP4 is not available in this deployment yet. The script, storyboard, visual references and subtitle files remain available below.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Player Utility Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex border border-[#29483f] bg-[#10211c]">
                    <button
                      type="button"
                      onClick={() => setQuality('1080p')}
                      className={`px-3 py-1.5 font-mono text-xs transition ${
                        quality === '1080p'
                          ? 'bg-[#f3b76b] font-semibold text-[#0b100e]'
                          : 'text-[#f4f1e9]/75 hover:text-[#f4f1e9]'
                      }`}
                    >
                      1080p Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuality('4k')}
                      className={`border-l border-[#29483f] px-3 py-1.5 font-mono text-xs transition ${
                        quality === '4k'
                          ? 'bg-[#f3b76b] font-semibold text-[#0b100e]'
                          : 'text-[#f4f1e9]/75 hover:text-[#f4f1e9]'
                      }`}
                    >
                      4K UHD Master
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCaptionsEnabled(prev => !prev)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition ${
                      captionsEnabled
                        ? 'border-[#f3b76b]/60 bg-[#172d29] text-[#f3b76b]'
                        : 'border-[#29483f] bg-[#10211c] text-[#f4f1e9]/65 hover:text-[#f4f1e9]'
                    }`}
                  >
                    <Subtitles size={13} />
                    Subtitles {captionsEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {videoAvailable === true ? (
                    <>
                      <a
                        href={activeVideoSrc}
                        download
                        className="inline-flex items-center gap-1.5 border border-[#29483f] bg-[#10211c] px-2.5 py-1.5 text-xs text-[#f4f1e9]/85 transition hover:border-[#f3b76b]/60 hover:text-[#f3b76b]"
                      >
                        <Download size={12} />
                        {quality === '4k' ? '4K MP4' : '1080p MP4'}
                      </a>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 border border-[#29483f] px-2.5 py-1.5 text-xs text-[#f4f1e9]/45" aria-live="polite">
                      <Film size={12} />
                      {videoAvailable === false ? 'Film exports pending' : 'Checking film export'}
                    </span>
                  )}
                  <a
                    href={activeFilm.subtitlesSrtUrl}
                    download
                    className="inline-flex items-center gap-1.5 border border-[#29483f] bg-[#10211c] px-2.5 py-1.5 text-xs text-[#f4f1e9]/85 transition hover:border-[#f3b76b]/60 hover:text-[#f3b76b]"
                  >
                    <Download size={12} />
                    SRT Draft
                  </a>
                  <a
                    href={activeFilm.subtitlesVttUrl}
                    download
                    className="inline-flex items-center gap-1.5 border border-[#29483f] bg-[#10211c] px-2.5 py-1.5 text-xs text-[#f4f1e9]/85 transition hover:border-[#f3b76b]/60 hover:text-[#f3b76b]"
                  >
                    <Download size={12} />
                    VTT Draft
                  </a>
                </div>
              </div>
            </div>

            {/* Right Spec & Audio Architecture Column */}
            <aside className="flex flex-col justify-between bg-[#0d1b17]/70 p-5 sm:p-6 lg:col-span-4">
              <div className="space-y-5">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#f3b76b]">
                    Film {activeFilm.number} Specification
                  </div>
                  <h3 className="mt-1 text-xl font-semibold tracking-tight text-[#f4f1e9]">
                    {activeFilm.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#f4f1e9]/75">
                    {activeFilm.social.shortDescription}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 border-y border-[#29483f]/45 py-4 text-xs">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#f4f1e9]/45">
                      Target Master Format
                    </dt>
                    <dd className="mt-1 font-medium text-[#f4f1e9]">3840 &times; 2160 &middot; 24 FPS</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#f4f1e9]/45">
                      Target Delivery Format
                    </dt>
                    <dd className="mt-1 font-medium text-[#f4f1e9]">1920 &times; 1080 &middot; H.264</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#f4f1e9]/45">
                      Target Audio Master
                    </dt>
                    <dd className="mt-1 font-medium text-[#f4f1e9]">48kHz Stereo &middot; -14 LUFS</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#f4f1e9]/45">
                      Safe Framing
                    </dt>
                    <dd className="mt-1 font-medium text-[#f4f1e9]">16:9 + 9:16 Center-Safe</dd>
                  </div>
                </dl>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#f3b76b]">
                    <Music size={13} />
                    Original Score &amp; Voiceover
                  </div>
                  <div className="border border-[#29483f]/50 bg-[#0b100e]/70 p-3.5 text-xs leading-relaxed text-[#f4f1e9]/80">
                    <div className="font-mono text-[11px] text-[#f3b76b]">
                      {activeFilm.scoreProfile.bpm} BPM &middot; {activeFilm.scoreProfile.key}
                    </div>
                    <p className="mt-1.5">{activeFilm.scoreProfile.character}</p>
                    <p className="mt-2 border-t border-[#29483f]/35 pt-2 text-[#f4f1e9]/65">
                      VO Direction: {activeFilm.scoreProfile.voiceDirection}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-[#29483f]/45 pt-4">
                <div className="flex items-start gap-2 text-xs text-[#f4f1e9]/70">
                  <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#f3b76b]" />
                  <span>{QUIZARE_CAMPAIGN_BRAND.expansionStatement}</span>
                </div>
              </div>
            </aside>
          </section>

          {/* Deliverables Tabs */}
          <div className="border-b border-[#29483f]/45 bg-[#0d1b17]/90 px-5 sm:px-7">
            <nav className="flex flex-wrap gap-1" aria-label="Campaign deliverables navigation">
              {(
                [
                  { id: 'storyboard', label: 'Script & Storyboard', icon: FileText },
                  { id: 'endcards', label: '4K End Cards & QA Sheets', icon: ImageIcon },
                  { id: 'assets', label: 'Brand System & Assets', icon: Layers },
                  { id: 'social', label: 'Descriptions & Social Captions', icon: Share2 },
                ] as const
              ).map(tab => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-3.5 text-xs font-medium tracking-wide transition ${
                      active
                        ? 'border-b-2 border-[#f3b76b] text-[#f3b76b]'
                        : 'text-[#f4f1e9]/65 hover:text-[#f4f1e9]'
                    }`}
                  >
                    <Icon size={14} />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Tab Panels */}
          <div className="p-5 sm:p-7">
            {activeTab === 'storyboard' && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Interactive Voiceover Script */}
                <div className="lg:col-span-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                      Voiceover Script & Draft Cue Map
                    </h4>
                    <span className="text-xs text-[#f4f1e9]/50">{videoAvailable === false ? 'Seeking unlocks when the MP4 is available' : 'Click any cue to jump in player'}</span>
                  </div>
                  <div className="divide-y divide-[#29483f]/35 border border-[#29483f]/50 bg-[#10211c]/40">
                    {activeFilm.cues.map(cue => {
                      const isCurrent = cue.id === activeCueId;
                      return (
                        <button
                          key={cue.id}
                          type="button"
                          onClick={() => handleSeekToCue(cue.startSec)}
                          disabled={videoAvailable === false}
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            isCurrent
                              ? 'bg-[#172d29] text-[#f4f1e9]'
                              : 'text-[#f4f1e9]/75 hover:bg-[#172d29]/50 hover:text-[#f4f1e9]'
                          }`}
                        >
                          <span
                            className={`mt-0.5 inline-flex shrink-0 items-center gap-1 font-mono text-[11px] ${
                              isCurrent ? 'text-[#f3b76b]' : 'text-[#f4f1e9]/45'
                            }`}
                          >
                            <Play size={10} />
                            {cue.timecode}
                          </span>
                          <span className="text-xs leading-relaxed sm:text-sm">{cue.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scene-by-Scene Storyboard */}
                <div className="lg:col-span-7">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                      Scene-by-Scene Director Storyboard
                    </h4>
                    <span className="font-mono text-xs text-[#f4f1e9]/50">
                      {activeFilm.storyboard.length} Acts / Chapters
                    </span>
                  </div>
                  <div className="space-y-3">
                    {activeFilm.storyboard.map(beat => (
                      <div
                        key={beat.act}
                        className="border border-[#29483f]/50 bg-[#0d1b17]/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#f4f1e9]">{beat.act}</span>
                          <span className="font-mono text-xs text-[#f3b76b]">{beat.timeRange}</span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#f4f1e9]/85 sm:text-sm">
                          {beat.visualDirection}
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#29483f]/35 pt-2.5 text-xs text-[#f4f1e9]/60 sm:grid-cols-2">
                          <div>
                            <strong className="text-[#f4f1e9]/80">Motion:</strong> {beat.cameraAndMotion}
                          </div>
                          <div>
                            <strong className="text-[#f4f1e9]/80">Sound:</strong> {beat.audioAndSfx}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'endcards' && (
              <div className="space-y-8">
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                        Native 4K End Cards (3840 &times; 2160 PNG)
                      </h4>
                      <p className="mt-1 text-xs text-[#f4f1e9]/65">
                        High-resolution closing slates built strictly from QUIZARE brand design tokens.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {QUIZARE_ENDCARDS.map(card => (
                      <div
                        key={card.id}
                        className="overflow-hidden border border-[#29483f]/55 bg-[#0d1b17]"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxImage({ src: card.path, title: card.label })}
                          className="block w-full overflow-hidden bg-black text-left"
                        >
                          <img
                            src={card.path}
                            alt={card.label}
                            className="aspect-video w-full object-cover transition duration-300 hover:scale-[1.02]"
                          />
                        </button>
                        <div className="flex items-center justify-between gap-3 px-4 py-3">
                          <div>
                            <div className="text-sm font-medium text-[#f4f1e9]">{card.label}</div>
                            <div className="font-mono text-[11px] text-[#f4f1e9]/50">{card.resolution}</div>
                          </div>
                          <a
                            href={card.path}
                            download
                            className="inline-flex items-center gap-1.5 border border-[#29483f] bg-[#172d29] px-3 py-1.5 text-xs text-[#f4f1e9] transition hover:border-[#f3b76b]/60 hover:text-[#f3b76b]"
                          >
                            <Download size={12} />
                            Download 4K PNG
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#29483f]/45 pt-7">
                  <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                    12-Frame Sampled Visual Contact Sheets
                  </h4>
                  <p className="mt-1 text-xs text-[#f4f1e9]/65">
                    These are 12 sampled frames per film, not a complete frame-by-frame export QA. Final release still requires full-length video, audio, subtitle and UI-accuracy review.
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-3">
                    {QUIZARE_CAMPAIGN_FILMS.map(film => (
                      <div
                        key={film.id}
                        className="overflow-hidden border border-[#29483f]/55 bg-[#0d1b17]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: film.qaContactSheetUrl,
                              title: `Film ${film.number} — ${film.title} (12-Frame Sample Sheet)`,
                            })
                          }
                          className="block w-full bg-black text-left"
                        >
                          <img
                            src={film.qaContactSheetUrl}
                            alt={`Film ${film.number} QA contact sheet`}
                            className="w-full object-cover transition duration-300 hover:opacity-90"
                          />
                        </button>
                        <div className="px-4 py-3">
                          <div className="font-mono text-[11px] text-[#f3b76b]">Film {film.number} QA</div>
                          <div className="text-sm font-medium text-[#f4f1e9]">{film.title}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'assets' && (
              <div className="space-y-8">
                {/* Brand Palette & Product Truth */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="border border-[#29483f]/50 bg-[#0d1b17]/60 p-5 lg:col-span-6">
                    <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                      Verified QUIZARE Brand Tokens
                    </h4>
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {QUIZARE_CAMPAIGN_BRAND.palette.map(swatch => (
                        <div
                          key={swatch.token}
                          className="border border-[#29483f]/50 bg-[#0b100e] p-2.5"
                        >
                          <div
                            className="h-10 w-full border border-white/10"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <div className="mt-2 text-xs font-medium text-[#f4f1e9]">{swatch.name}</div>
                          <div className="font-mono text-[11px] text-[#f4f1e9]/55">{swatch.hex}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border border-[#29483f]/50 bg-[#0d1b17]/60 p-5 lg:col-span-6">
                    <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                      Product Truth &amp; Commercial Rights Ledger
                    </h4>
                    <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#f4f1e9]/80 sm:text-sm">
                      {QUIZARE_CAMPAIGN_BRAND.truthCommitments.map(item => (
                        <li key={item} className="flex items-start gap-2.5">
                          <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#f3b76b]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Asset Gallery */}
                <div>
                  <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                    Original Campaign Plates &amp; Verified First-Party Assets
                  </h4>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {QUIZARE_CAMPAIGN_ASSETS.map(asset => (
                      <div
                        key={asset.id}
                        className="flex flex-col overflow-hidden border border-[#29483f]/50 bg-[#0d1b17]"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxImage({ src: asset.path, title: asset.title })}
                          className="block w-full overflow-hidden bg-black text-left"
                        >
                          <img
                            src={asset.path}
                            alt={asset.title}
                            className="aspect-video w-full object-cover transition duration-300 hover:scale-[1.03]"
                          />
                        </button>
                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f3b76b]">
                              <span>{asset.category}</span>
                              <span className="text-[#f4f1e9]/45">{asset.resolution}</span>
                            </div>
                            <div className="mt-1 text-sm font-medium text-[#f4f1e9]">{asset.title}</div>
                            <p className="mt-1.5 text-xs text-[#f4f1e9]/65">{asset.usage}</p>
                          </div>
                          <p className="mt-3 border-t border-[#29483f]/35 pt-2.5 text-[11px] text-[#f4f1e9]/50">
                            {asset.provenance}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'social' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#f3b76b]">
                      Launch Copy &amp; Social Distribution — Film {activeFilm.number}
                    </h4>
                    <p className="mt-1 text-xs text-[#f4f1e9]/65">
                      Ready-to-publish copy aligned strictly with QUIZARE product truth and verified URL.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {(
                    [
                      { key: 'linkedin', label: 'LinkedIn Launch Post', content: activeFilm.social.linkedin },
                      { key: 'youtube', label: 'YouTube Description', content: activeFilm.social.youtubeDescription },
                      { key: 'instagram', label: 'Instagram / Reels Caption', content: activeFilm.social.instagramReels },
                      { key: 'x', label: 'X (Twitter) Launch Post', content: activeFilm.social.xPost },
                    ] as const
                  ).map(card => {
                    const copyId = `${activeFilm.id}-${card.key}`;
                    const isCopied = copiedKey === copyId;
                    return (
                      <div
                        key={copyId}
                        className="flex flex-col justify-between border border-[#29483f]/50 bg-[#0d1b17]/70 p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs uppercase tracking-[0.12em] text-[#f3b76b]">
                              {card.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyText(copyId, card.content)}
                              className="inline-flex items-center gap-1.5 border border-[#29483f] bg-[#172d29] px-2.5 py-1 text-xs text-[#f4f1e9] transition hover:border-[#f3b76b]/60 hover:text-[#f3b76b]"
                            >
                              {isCopied ? <Check size={12} /> : <Copy size={12} />}
                              {isCopied ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#f4f1e9]/85 sm:text-sm">
                            {card.content}
                          </pre>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* High-Res Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/90 p-4 sm:p-8"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[92vh] max-w-[92vw] overflow-hidden border border-[#29483f]/70 bg-[#0b100e]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#29483f]/50 bg-[#0d1b17] px-4 py-2.5">
              <span className="flex items-center gap-2 text-xs font-medium text-[#f4f1e9]">
                <Film size={13} className="text-[#f3b76b]" />
                {lightboxImage.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="inline-flex items-center gap-1 border border-[#29483f] bg-[#172d29] px-2.5 py-1 text-xs text-[#f4f1e9] hover:border-[#f3b76b]/60"
              >
                <X size={13} />
                Close
              </button>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="max-h-[82vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
