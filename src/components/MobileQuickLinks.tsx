import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Clapperboard, MoreHorizontal, ShoppingBag } from 'lucide-react';

export default function MobileQuickLinks({ className = '' }: { className?: string }) {
  const { navigate } = useApp();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.type === 'keydown' && (event as KeyboardEvent).key !== 'Escape') return;
      if (event.type === 'pointerdown' && menuRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [open]);

  return (
    <div ref={menuRef} className={className || 'relative'}>
      <button
        type="button"
        aria-label="Ouvrir les autres pages"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(value => !value)}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-xl transition hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
      >
        <MoreHorizontal size={19}/>
      </button>
      {open && <div role="menu" className="absolute right-0 top-full z-[60] mt-2 min-w-48 overflow-hidden rounded-2xl border border-white/10 bg-[#0c1220]/95 p-1.5 shadow-2xl backdrop-blur-xl">
        <button type="button" role="menuitem" onClick={() => { setOpen(false); navigate('marketplace'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-white/90 transition hover:bg-white/10">
          <ShoppingBag size={16} className="text-accent-blue"/>Boutique
        </button>
        <button type="button" role="menuitem" onClick={() => { setOpen(false); navigate('ai-video-studio'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-white/90 transition hover:bg-white/10">
          <Clapperboard size={16} className="text-accent-purple"/>AI Video Studio
        </button>
      </div>}
    </div>
  );
}
