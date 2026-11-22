import { useApp } from '@/context/AppContext';
import { CheckCircle2, Info, AlertCircle } from 'lucide-react';

export default function Toast() {
  const { toast } = useApp();
  if (!toast) return null;

  const icons = {
    success: <CheckCircle2 size={18} className="text-accent-green" />,
    info: <Info size={18} className="text-accent-blue" />,
    error: <AlertCircle size={18} className="text-accent-red" />,
  };

  return (
    <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[100] animate-slide-in-bottom">
      <div className="glass-strong rounded-2xl px-5 py-3 flex items-center gap-3 shadow-2xl min-w-[280px]">
        {icons[toast.type]}
        <span className="text-sm font-medium text-ink-100 flex-1">{toast.message}</span>
      </div>
    </div>
  );
}
