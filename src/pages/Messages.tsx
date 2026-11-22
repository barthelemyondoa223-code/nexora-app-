import { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { conversations, messageThread } from '@/data';
import type { Message } from '@/types';
import { Search, Send, CheckCircle2, Store, ArrowLeft, Paperclip, Phone, Video as VideoIcon, ShoppingBag } from 'lucide-react';

export default function Messages() {
  const { pageData, navigate } = useApp();
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [msgText, setMsgText] = useState('');
  const [search, setSearch] = useState('');
  const [thread, setThread] = useState<Record<string, Message[]>>(messageThread);

  useEffect(() => {
    if (pageData?.messageUserId) {
      const conv = conversations.find(c => c.userId === pageData.messageUserId);
      if (conv) setActiveConv(conv.id);
    }
  }, [pageData]);

  const filteredConvs = conversations.filter(c =>
    c.username.toLowerCase().includes(search.toLowerCase())
  );

  const activeConvData = conversations.find(c => c.id === activeConv);
  const activeMessages = activeConv ? thread[activeConv] || [] : [];

  const handleSend = () => {
    if (!msgText.trim() || !activeConv) return;
    const newMsg: Message = {
      id: `m_new_${Date.now()}`,
      senderId: 'u_me',
      text: msgText,
      time: 'maintenant',
      type: 'text',
    };
    setThread(prev => ({ ...prev, [activeConv]: [...(prev[activeConv] || []), newMsg] }));
    setMsgText('');
  };

  return (
    <div className="flex h-[calc(100vh-57px)] lg:h-[calc(100vh-57px)]">
      <div className={`w-full md:w-80 lg:w-96 border-r border-nexora-500/15 flex flex-col ${activeConv ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-nexora-500/15">
          <h1 className="text-xl font-bold text-white mb-3">Messages</h1>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-full bg-ink-800/60 rounded-full pl-9 pr-4 py-2 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {filteredConvs.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveConv(c.id)}
              className={`w-full flex items-center gap-3 p-3 hover:bg-ink-700/30 transition-colors text-left ${
                activeConv === c.id ? 'bg-ink-700/40' : ''
              }`}
            >
              <div className="relative shrink-0">
                <img src={c.avatar} alt={c.username} className="w-12 h-12 rounded-full object-cover cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all" onClick={(e) => { e.stopPropagation(); navigate('profile', { userId: c.userId }); }} />
                {c.online && <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-accent-green border-2 border-ink-900" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-semibold text-white truncate cursor-pointer hover:text-accent-blue transition-colors" onClick={(e) => { e.stopPropagation(); navigate('profile', { userId: c.userId }); }}>@{c.username}</span>
                  {c.isVerified && <CheckCircle2 size={12} className="text-accent-blue shrink-0" />}
                  {c.isSeller && <Store size={12} className="text-accent-purple shrink-0" />}
                </div>
                <p className="text-xs text-ink-300 truncate">{c.lastMessage}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] text-ink-400">{c.lastTime}</span>
                {c.unread > 0 && (
                  <div className="mt-1 w-5 h-5 rounded-full bg-accent-pink text-white text-[10px] font-bold flex items-center justify-center">
                    {c.unread}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className={`flex-1 flex flex-col ${!activeConv ? 'hidden md:flex' : 'flex'}`}>
        {activeConvData ? (
          <>
            <div className="p-4 border-b border-nexora-500/15 flex items-center gap-3 glass-strong">
              <button onClick={() => setActiveConv(null)} className="md:hidden text-ink-200">
                <ArrowLeft size={20} />
              </button>
              <img src={activeConvData.avatar} alt={activeConvData.username} className="w-10 h-10 rounded-full object-cover cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all" onClick={() => navigate('profile', { userId: activeConvData.userId })} />
              <div className="flex-1">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-semibold text-white cursor-pointer hover:text-accent-blue transition-colors" onClick={() => navigate('profile', { userId: activeConvData.userId })}>@{activeConvData.username}</span>
                  {activeConvData.isVerified && <CheckCircle2 size={12} className="text-accent-blue" />}
                </div>
                <span className="text-xs text-accent-green">{activeConvData.online ? 'En ligne' : 'Hors ligne'}</span>
              </div>
              <button className="w-9 h-9 rounded-full glass flex items-center justify-center hover:bg-ink-700/60">
                <Phone size={16} className="text-ink-100" />
              </button>
              <button className="w-9 h-9 rounded-full glass flex items-center justify-center hover:bg-ink-700/60">
                <VideoIcon size={16} className="text-ink-100" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3 bg-gradient-nexora">
              {activeMessages.map((m) => {
                const isMe = m.senderId === 'u_me';
                if (m.type === 'product') {
                  return (
                    <div key={m.id} className="flex justify-start">
                      <div className="card rounded-2xl p-3 max-w-[250px]">
                        <p className="text-xs text-accent-purple mb-2 font-medium flex items-center gap-1">
                          <ShoppingBag size={12} /> Produit partagé
                        </p>
                        <img src="https://picsum.photos/seed/p1a/300/300" alt="" className="w-full rounded-xl mb-2" />
                        <p className="text-sm text-white font-medium">Robe Wax Premium</p>
                        <p className="text-sm text-gradient-blue font-bold">$39.99</p>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 ${
                      isMe ? 'bg-gradient-accent text-white rounded-br-md' : 'card text-ink-100 rounded-bl-md'
                    }`}>
                      <p className="text-sm">{m.text}</p>
                      <p className={`text-[10px] mt-1 ${isMe ? 'text-white/60' : 'text-ink-400'}`}>{m.time}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 border-t border-nexora-500/15 glass-strong flex items-center gap-2">
              <button className="w-9 h-9 rounded-full glass flex items-center justify-center hover:bg-ink-700/60 shrink-0">
                <Paperclip size={18} className="text-ink-100" />
              </button>
              <input
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Message..."
                className="flex-1 bg-ink-800/60 rounded-full px-4 py-2.5 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10"
              />
              <button
                onClick={handleSend}
                className="w-10 h-10 rounded-full bg-gradient-accent flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
              >
                <Send size={18} className="text-white" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-ink-700/40 flex items-center justify-center mx-auto mb-3">
                <Send size={28} className="text-ink-300" />
              </div>
              <p className="text-ink-200">Sélectionnez une conversation</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
