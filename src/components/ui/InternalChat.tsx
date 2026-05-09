'use client';
import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, User, Minimize2, Maximize2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { collection, addDoc, onSnapshot, query, orderBy, Timestamp, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { cn } from '@/lib/utils';

interface ChatMessage {
  id: string;
  text: string;
  senderName: string;
  senderRole: string;
  senderId: string;
  timestamp: Date;
}

export const InternalChat: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
      setUnreadCount(0);
    }
  }, [messages, isOpen, isMinimized]);

  // Fetch messages from Firebase
  useEffect(() => {
    if (!user) return;
    
    const q = query(collection(db, 'internal_chats'), orderBy('timestamp', 'asc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate() || new Date()
      })) as ChatMessage[];
      
      setMessages(msgs);
      
      // Calculate unread count if closed or minimized
      if (!isOpen || isMinimized) {
        // Just increment for new messages if we already have initial load
        if (messages.length > 0 && msgs.length > messages.length) {
          setUnreadCount(prev => prev + (msgs.length - messages.length));
        } else if (messages.length === 0 && msgs.length > 0) {
          // Optional: Initial unread count could be set here, but we usually start with 0 
          // or just show a red dot.
          setUnreadCount(msgs.length > 5 ? 5 : msgs.length); // max 5 to not overwhelm
        }
      }
    });

    return () => unsubscribe();
  }, [user, isOpen, isMinimized, messages.length]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user) return;

    try {
      await addDoc(collection(db, 'internal_chats'), {
        text: newMessage.trim(),
        senderName: user.fullName || 'Nhân viên',
        senderRole: user.role || 'Staff',
        senderId: user.email, // using email as ID since we don't have user.id in context typically
        timestamp: Timestamp.now()
      });
      setNewMessage('');
    } catch (error) {
      console.error("Lỗi gửi tin nhắn:", error);
    }
  };

  if (!user) return null;

  // Render floating button
  if (!isOpen) {
    return (
      <button
        onClick={() => { setIsOpen(true); setIsMinimized(false); setUnreadCount(0); }}
        className="fixed bottom-6 right-6 w-14 h-14 bg-[#4EB5C3] text-white rounded-full flex items-center justify-center shadow-lg hover:bg-[#3da4b2] hover:scale-105 transition-all z-50 animate-in zoom-in duration-300"
      >
        <MessageCircle className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 rounded-full border-2 border-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    );
  }

  // Render chat window
  return (
    <div 
      className={cn(
        "fixed right-6 bottom-6 bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col transition-all duration-300 z-50 overflow-hidden",
        isMinimized ? "w-72 h-14" : "w-80 h-[500px]"
      )}
    >
      {/* Header */}
      <div 
        className="h-14 bg-slate-900 text-white px-4 flex items-center justify-between cursor-pointer flex-shrink-0"
        onClick={() => setIsMinimized(!isMinimized)}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-[#4EB5C3]" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Chat nội bộ</h3>
            {!isMinimized && <p className="text-[10px] text-slate-400">Trao đổi công việc chung</p>}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button 
            onClick={(e) => { e.stopPropagation(); setIsMinimized(!isMinimized); }}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-slate-300"
          >
            {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
            className="p-1.5 hover:bg-red-500/20 hover:text-red-400 rounded-lg transition-colors text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!isMinimized && (
        <>
          <div className="flex-1 overflow-y-auto p-4 bg-slate-50 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <MessageCircle className="w-10 h-10 opacity-20" />
                <p className="text-xs">Chưa có tin nhắn nào.</p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isMe = msg.senderId === user.email;
                const showAvatar = idx === messages.length - 1 || messages[idx + 1].senderId !== msg.senderId;
                
                return (
                  <div key={msg.id} className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
                    {!isMe && (
                      <div className="flex items-center gap-1.5 ml-9 mb-1">
                        <span className="text-[10px] font-bold text-slate-700">
                          {msg.senderName}
                        </span>
                        <span className={cn(
                          "text-[9px] px-1.5 py-0.5 rounded font-bold uppercase",
                          msg.senderRole === 'Admin' 
                            ? "bg-amber-100 text-amber-700 border border-amber-200" 
                            : "bg-slate-200 text-slate-600 border border-slate-300"
                        )}>
                          {msg.senderRole}
                        </span>
                      </div>
                    )}
                    <div className={cn("flex items-end gap-2 max-w-[85%]", isMe ? "flex-row-reverse" : "flex-row")}>
                      {/* Avatar placeholder for others */}
                      {!isMe && (
                        <div className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-xs shadow-sm",
                          msg.senderRole === 'Admin' ? "bg-amber-500 text-white" : "bg-[#4EB5C3] text-white"
                        )}>
                          {showAvatar ? msg.senderName.charAt(0).toUpperCase() : ''}
                        </div>
                      )}
                      
                      {/* Message Bubble */}
                      <div 
                        className={cn(
                          "px-4 py-2 text-sm shadow-sm",
                          isMe 
                            ? "bg-[#4EB5C3] text-white rounded-2xl rounded-br-sm shadow-[#4EB5C3]/20" 
                            : cn(
                                "bg-white border text-slate-800 rounded-2xl rounded-bl-sm",
                                msg.senderRole === 'Admin' ? "border-amber-200 bg-amber-50/30" : "border-slate-200"
                              )
                        )}
                      >
                        {msg.text}
                      </div>
                    </div>
                    <span className={cn("text-[9px] text-slate-400 mt-1", isMe ? "mr-2" : "ml-9")}>
                      {msg.timestamp.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer */}
          <div className="p-3 bg-white border-t border-slate-200 flex-shrink-0">
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                placeholder="Nhập tin nhắn..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4EB5C3]/20"
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="w-10 h-10 bg-[#4EB5C3] text-white rounded-xl flex items-center justify-center hover:bg-[#3da4b2] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
              >
                <Send className="w-4 h-4 ml-0.5" />
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
};
