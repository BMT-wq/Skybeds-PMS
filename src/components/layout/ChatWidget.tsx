'use client';
// src/components/layout/ChatWidget.tsx
// Chat nội bộ thời gian thực cho nhân viên

import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, X, User, ShieldCheck } from 'lucide-react';
import { collection, addDoc, query, orderBy, onSnapshot, Timestamp, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  createdAt: any;
}

export const ChatWidget: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // 1. Lắng nghe tin nhắn mới
  useEffect(() => {
    if (!isOpen) return;

    const q = query(
      collection(db, 'internal_messages'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];
      setMessages(msgs.reverse());
    });

    return () => unsubscribe();
  }, [isOpen]);

  // 2. Tự động cuộn xuống cuối
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  // 3. Gửi tin nhắn
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !user) return;

    try {
      await addDoc(collection(db, 'internal_messages'), {
        text: inputText.trim(),
        senderId: user.id,
        senderName: user.fullName,
        senderRole: user.role,
        createdAt: Timestamp.now()
      });
      setInputText('');
    } catch (error) {
      console.error("Lỗi gửi tin nhắn:", error);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Nút mở chat */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300",
          isOpen ? "bg-slate-800 rotate-90 scale-90" : "bg-[#4EB5C3] hover:scale-110 active:scale-95"
        )}
      >
        {isOpen ? <X className="text-white w-6 h-6" /> : <MessageSquare className="text-white w-6 h-6" />}
        {!isOpen && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white animate-pulse" />
        )}
      </button>

      {/* Cửa sổ chat */}
      {isOpen && (
        <div className="absolute bottom-16 right-0 w-[350px] h-[500px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
          {/* Header */}
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#4EB5C3] flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold">Chat Nội Bộ</h3>
                <p className="text-[10px] text-slate-400">Trực tuyến: Toàn hệ thống</p>
              </div>
            </div>
          </div>

          {/* Messages area */}
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50"
          >
            {messages.length === 0 && (
              <div className="text-center py-10">
                <p className="text-slate-400 text-xs italic">Chưa có tin nhắn nào. Hãy bắt đầu cuộc trò chuyện!</p>
              </div>
            )}
            
            {messages.map((msg) => {
              const isMe = msg.senderId === user?.id;
              const isAdmin = msg.senderRole === 'Admin';
              
              return (
                <div key={msg.id} className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
                  {/* Sender Info */}
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[10px] font-bold text-slate-500">{msg.senderName}</span>
                    <span className={cn(
                      "text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase",
                      isAdmin ? "bg-amber-100 text-amber-700" : "bg-slate-200 text-slate-600"
                    )}>
                      {msg.senderRole}
                    </span>
                  </div>
                  
                  {/* Message Bubble */}
                  <div className={cn(
                    "max-w-[85%] px-3 py-2 rounded-2xl text-sm shadow-sm",
                    isMe 
                      ? "bg-[#4EB5C3] text-white rounded-tr-none" 
                      : cn("bg-white text-slate-700 border border-slate-200 rounded-tl-none", isAdmin && "border-amber-200 bg-amber-50/30")
                  )}>
                    {msg.text}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Input Area */}
          <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-100 flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Nhập tin nhắn..."
              className="flex-1 px-4 py-2 bg-slate-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-[#4EB5C3]/20 outline-none"
            />
            <button 
              type="submit"
              disabled={!inputText.trim()}
              className="w-10 h-10 bg-[#4EB5C3] text-white rounded-xl flex items-center justify-center disabled:opacity-50 hover:bg-[#3da4b2] transition-colors shadow-lg shadow-[#4EB5C3]/20"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
