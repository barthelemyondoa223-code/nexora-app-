type VideoWatermarkProps = {
  username?: string | null;
  className?: string;
  compact?: boolean;
};

export default function VideoWatermark({ username, className = '', compact = false }: VideoWatermarkProps) {
  const handle = username?.trim().replace(/^@/, '');

  return (
    <div
      role="img"
      aria-label={`Vidéo signée par NEXORA${handle ? ` et @${handle}` : ''}`}
      className={`nexora-video-watermark pointer-events-none absolute z-30 inline-flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-xl border border-white/20 ${compact ? 'px-1.5 py-1' : 'px-2 py-1.5'} ${className}`}
    >
      <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-lg bg-gradient-accent font-display font-bold text-white shadow-[0_0_15px_rgba(0,212,255,.28)] ${compact ? 'h-5 w-5 text-[10px]' : 'h-6 w-6 text-xs'}`}>
        N
      </span>
      <span className="min-w-0 leading-tight">
        <span className={`block font-display font-bold tracking-[.16em] text-white ${compact ? 'text-[8px]' : 'text-[9px]'}`}>NEXORA</span>
        {handle && <span className={`block max-w-[112px] truncate font-medium text-white/80 ${compact ? 'text-[8px]' : 'text-[9px]'}`}>@{handle}</span>}
      </span>
    </div>
  );
}
