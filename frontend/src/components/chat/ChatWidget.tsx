'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle, X, Send, Bot, User } from 'lucide-react';
import { apiUrl } from '@/lib/api';

interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export default function ChatWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionToken, setSessionToken] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Tự động ẩn ở trang Booking và Checkout
  const hiddenRoutes = ['/booking', '/checkout'];
  const isHidden = hiddenRoutes.some(route => pathname?.startsWith(route));

  // 2. Khởi tạo sessionToken
  useEffect(() => {
    let token = localStorage.getItem('chatSessionToken');
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem('chatSessionToken', token);
    }
    setSessionToken(token);
    
    // Câu chào mặc định
    setMessages([{ role: 'model', content: 'Dạ HAIBAO CINEMA xin chào! Em là trợ lý AI, anh/chị cần hỗ trợ tìm lịch chiếu phim nào ạ?' }]);
  }, []);

  // 3. Tự động cuộn xuống cuối khi có tin nhắn mới
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const res = await fetch(apiUrl('/ai/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage,
          sessionToken: sessionToken,
        }),
      });

      if (res.status === 429) {
        setMessages(prev => [...prev, { role: 'model', content: 'Dạ anh/chị chat hơi nhanh, xin vui lòng đợi một lát rồi thử lại ạ.' }]);
        return;
      }

      if (!res.ok) throw new Error('API Error');

      const data = await res.json();
      setMessages(prev => [...prev, { role: 'model', content: data.reply }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'model', content: 'Dạ hiện tại hệ thống AI đang bận, anh/chị vui lòng thử lại sau ạ.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (isHidden) return null;

  return (
    <div className="no-print fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Cửa sổ Chat */}
      {isOpen && (
        <div className="w-80 h-96 mb-4 bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-5">
          {/* Header */}
          <div className="bg-primary/90 text-primary-foreground p-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Bot size={20} />
              <span className="font-semibold">CineBot AI</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-primary p-1 rounded-full transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Tin nhắn */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-900/50">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`flex gap-2 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-blue-600' : 'bg-primary'}`}>
                    {msg.role === 'user' ? <User size={14} className="text-white"/> : <Bot size={14} className="text-white"/>}
                  </div>
                  <div className={`p-2 rounded-xl text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-zinc-800 text-zinc-100 border border-zinc-700 rounded-tl-none'}`}>
                    {msg.content}
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="flex gap-2 max-w-[85%] flex-row">
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0">
                    <Bot size={14} className="text-white"/>
                  </div>
                  <div className="p-2 rounded-xl text-sm bg-zinc-800 text-zinc-400 border border-zinc-700 rounded-tl-none flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-3 bg-zinc-900 border-t border-zinc-800">
            <form 
              onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
              className="flex items-center bg-zinc-800 rounded-full pr-1 pl-3 py-1 border border-zinc-700 focus-within:border-primary transition-colors"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Hỏi về lịch chiếu, giá vé..."
                className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
              />
              <button 
                type="submit" 
                disabled={!input.trim() || isLoading}
                className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50 disabled:bg-zinc-700 transition-colors"
              >
                <Send size={14} className="ml-0.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Nút Bong Bóng */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="w-14 h-14 bg-primary text-primary-foreground rounded-full flex items-center justify-center shadow-lg hover:shadow-primary/30 hover:scale-105 transition-all animate-bounce hover:animate-none"
        >
          <MessageCircle size={28} />
        </button>
      )}
    </div>
  );
}
