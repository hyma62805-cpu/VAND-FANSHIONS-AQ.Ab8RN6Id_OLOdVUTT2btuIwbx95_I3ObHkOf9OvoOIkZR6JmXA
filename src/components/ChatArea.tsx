import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, Hash, MessageSquare, Shield, Smile, Reply, Trash2, 
  Search, X, Loader2, Sparkles, HelpCircle, Bot, Cpu, CornerDownRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ChatChannel, ChatMessage, UserPresence } from '../types';

interface ChatAreaProps {
  currentUser: any;
  userAvatarColor: string;
  activeChannel: ChatChannel | null;
  messages: ChatMessage[];
  onSendMessage: (text: string, replyTo: ChatMessage['replyTo']) => Promise<void>;
  onDeleteMessage: (msgId: string) => Promise<void>;
  onReactToMessage: (msgId: string, emoji: string) => Promise<void>;
  onTriggerAIBot: (roomName: string, messagesLogs: { role: 'user' | 'model'; text: string }[]) => Promise<string | null>;
}

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '😮', '😂', '💻'];

export default function ChatArea({
  currentUser,
  userAvatarColor,
  activeChannel,
  messages,
  onSendMessage,
  onDeleteMessage,
  onReactToMessage,
  onTriggerAIBot,
}: ChatAreaProps) {
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null);
  
  const [aiLoading, setAiLoading] = useState(false);
  const [isBotMode, setIsBotMode] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const prevChannelIdRef = useRef<string | null>(null);
  const prevMessagesLengthRef = useRef<number>(0);
  const prevAiLoadingRef = useRef<boolean>(false);

  // Elite helper to scroll the message feed container or fallback to Ref element
  const scrollToBottom = (behavior: 'smooth' | 'auto' = 'smooth') => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: behavior,
      });
    } else {
      feedEndRef.current?.scrollIntoView({ behavior });
    }
  };

  // Auto-scroll on new messages, channel switch, or AI assistant loader activity
  useEffect(() => {
    if (!activeChannel) return;

    const channelChanged = prevChannelIdRef.current !== activeChannel.id;
    const messagesCountChanged = messages.length !== prevMessagesLengthRef.current;
    const aiLoadingChanged = aiLoading && !prevAiLoadingRef.current;

    if (channelChanged) {
      // Switch active channel: Jump to the bottom instantly to avoid scrolling lag
      const timer = setTimeout(() => {
        scrollToBottom('auto');
      }, 50);
      prevChannelIdRef.current = activeChannel.id;
      prevMessagesLengthRef.current = messages.length;
      prevAiLoadingRef.current = aiLoading;
      return () => clearTimeout(timer);
    }

    if (messagesCountChanged || aiLoadingChanged) {
      // New message appended or AI became active: Scroll smoothly
      const timer = setTimeout(() => {
        scrollToBottom('smooth');
      }, 80);
      prevMessagesLengthRef.current = messages.length;
      prevAiLoadingRef.current = aiLoading;
      return () => clearTimeout(timer);
    }

    // Keep state refs in sync
    prevMessagesLengthRef.current = messages.length;
    prevAiLoadingRef.current = aiLoading;
  }, [messages, activeChannel, aiLoading]);

  if (!activeChannel) {
    return (
      <div id="no-channel-screen" className="flex-1 bg-slate-950 flex flex-col items-center justify-center text-center p-8 select-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-30 pointer-events-none"></div>
        <div className="h-16 w-16 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-center text-indigo-400 mb-4 shadow-xl">
          <MessageSquare size={28} />
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">No Active Workspace Room</h2>
        <p className="mt-2 text-sm text-slate-500 max-w-sm">
          Please select a lobby channel from the navigator sidebar or create a new custom one to start collaborating with your team!
        </p>
      </div>
    );
  }

  // Filter messages based on search query
  const filteredMessages = messages.filter((msg) => {
    if (!searchQuery.trim()) return true;
    return msg.text.toLowerCase().includes(searchQuery.toLowerCase()) || 
           msg.userName.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanText = inputText.trim();
    if (!cleanText) return;

    setInputText('');
    setReplyTarget(null);

    // Call user message standard sending
    try {
      // If the message starts with '@bot' or if we are in dedicated BotMode,
      // we'll trigger CoreAI!
      const isBotRequested = cleanText.startsWith('@bot') || isBotMode;
      const originalText = isBotRequested && !cleanText.startsWith('@bot') 
        ? `@bot ${cleanText}` 
        : cleanText;

      // 1. Send the user's message
      await onSendMessage(originalText, replyTarget ? {
        id: replyTarget.id,
        userName: replyTarget.userName,
        text: replyTarget.text
      } : undefined);

      // 2. If bot is requested, call our proxy Gemini AI Bot endpoint
      if (isBotRequested) {
        setAiLoading(true);
        
        // Assemble conversation history for the AI Stylist:
        // Convert to formatting expected by the bot server
        const mappedHistory = messages.slice(-8).map(m => ({
          role: m.userId === 'CoreAI' ? 'model' as const : 'user' as const,
          text: m.text
        }));

        // Include the current incoming user query
        mappedHistory.push({
          role: 'user' as const,
          text: originalText
        });

        const botReply = await onTriggerAIBot(activeChannel.name, mappedHistory);
        if (botReply) {
          // Send CoreAI's message to Firestore
          // We'll create a system message written by 'CoreAI'
          setAiLoading(false);
          setIsBotMode(false);
        }
      }
    } catch (err) {
      console.error("Failed to send message:", err);
      setAiLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatMessageTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div id="chat-stage" className="flex-1 bg-slate-950 flex flex-col h-full relative overflow-hidden">
      {/* Decorative Gradient Overlay */}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-slate-900/10 to-transparent pointer-events-none"></div>

      {/* 1. Header Segment */}
      <div className="h-16 border-b border-slate-900 bg-slate-950/60 backdrop-blur-sm px-6 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <Hash size={18} className="text-slate-500" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate font-sans">
              {activeChannel.name}
            </h2>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              {activeChannel.description}
            </p>
          </div>
        </div>

        {/* Search Bar & AI Helper Alert */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-600" size={13} />
            <input
              id="message-search-input"
              type="text"
              placeholder="Search feed..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="py-1 px-2.5 pl-8 text-xs bg-slate-900 border border-slate-800 rounded-lg text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 w-44 transition-all focus:w-56"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Messages List Scroll Area */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-6 py-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-900">
        <AnimatePresence initial={false}>
          {filteredMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-600 text-center select-none font-mono text-xs">
              {searchQuery ? 'No matched records found.' : '— [ LOBBY ACTIVE - CONNECTED TO CORE ] —'}
            </div>
          ) : (
            filteredMessages.map((msg, index) => {
              const isMe = msg.userId === currentUser?.uid;
              const isAIUnit = msg.userId === 'CoreAI';

              // Get first initials
              const initials = msg.userName ? msg.userName.charAt(0).toUpperCase() : '?';

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  onMouseEnter={() => setHoveredMessageId(msg.id)}
                  onMouseLeave={() => setHoveredMessageId(null)}
                  className={`flex gap-3 relative group/msg p-2 rounded-xl transition-colors ${
                    isAIUnit 
                      ? 'bg-indigo-950/20 border border-indigo-950/40' 
                      : hoveredMessageId === msg.id 
                        ? 'bg-slate-900/30' 
                        : 'bg-transparent'
                  }`}
                >
                  {/* Left Avatar Panel */}
                  <div className="shrink-0">
                    {isAIUnit ? (
                      <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20 antialiased">
                        <Cpu size={16} className="animate-pulse" />
                      </div>
                    ) : (
                      <div 
                        style={{ backgroundColor: msg.userAvatarColor }}
                        className="h-9 w-9 rounded-xl flex items-center justify-center font-bold text-slate-950 text-sm shadow-inner cursor-default antialiased"
                      >
                        {initials}
                      </div>
                    )}
                  </div>

                  {/* Message Bubble Column */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className={`text-xs font-bold font-sans ${isAIUnit ? 'text-indigo-400 font-extrabold flex items-center gap-1' : 'text-white'}`}>
                        {msg.userName}
                        {isAIUnit && (
                          <span className="text-[9px] px-1 bg-indigo-500/20 border border-indigo-500/40 rounded text-indigo-400 font-mono scale-90">ASSISTANT</span>
                        )}
                        {isMe && !isAIUnit && (
                          <span className="text-[8px] text-slate-500 ml-1 font-mono font-normal">[you]</span>
                        )}
                      </span>
                      <span className="text-[10px] text-slate-600 font-mono">
                        {msg.userEmail && `@${msg.userEmail.split('@')[0]}`}
                      </span>
                      <span className="text-[10px] text-slate-600 font-mono ml-auto opacity-0 group-hover/msg:opacity-100 transition-opacity">
                        {formatMessageTime(msg.timestamp)}
                      </span>
                    </div>

                    {/* Reply To Reference Context */}
                    {msg.replyTo && (
                      <div className="mt-1 flex items-center gap-1.5 px-2 py-1 bg-slate-900/50 rounded border border-slate-800 text-[11px] text-slate-400">
                        <CornerDownRight size={10} className="text-slate-500" />
                        <span className="font-bold text-indigo-400">{msg.replyTo.userName}:</span>
                        <span className="truncate">{msg.replyTo.text}</span>
                      </div>
                    )}

                    {/* True formatted text block */}
                    <div className="mt-1 text-slate-300 text-xs sm:text-sm font-sans leading-relaxed break-words whitespace-pre-wrap select-text">
                      {msg.text}
                    </div>

                    {/* Emoji Reaction badge row */}
                    {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {Object.entries(msg.reactions).map(([emoji, uids]) => {
                          if (uids.length === 0) return null;
                          const hasReacted = uids.includes(currentUser?.uid);
                          return (
                            <button
                              id={`reaction-badge-${msg.id}-${emoji}`}
                              key={emoji}
                              onClick={() => onReactToMessage(msg.id, emoji)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-xs font-semibold transition-all ${
                                hasReacted 
                                  ? 'bg-indigo-950/40 border-indigo-500 text-indigo-300 shadow-sm' 
                                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              <span>{emoji}</span>
                              <span className="font-mono text-[9px]">{uids.length}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Hover Actions Controller bar (Visible on message hover) */}
                  {hoveredMessageId === msg.id && (
                    <div className="absolute right-4 top-2 bg-slate-950 border border-slate-800 rounded-lg shadow-xl flex items-center p-0.5 z-20 animate-in fade-in duration-100">
                      
                      {/* Quick Emojis selection */}
                      <div className="flex border-r border-slate-800 pr-1.5 mr-1.5 pl-1 gap-1">
                        {QUICK_EMOJIS.map((emoji) => (
                          <button
                            id={`quick-react-btn-${msg.id}-${emoji}`}
                            key={emoji}
                            onClick={() => onReactToMessage(msg.id, emoji)}
                            className="hover:scale-125 transition-transform px-0.5 text-xs"
                            title={`React ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>

                      {/* Reply action button */}
                      <button
                        id={`reply-msg-btn-${msg.id}`}
                        onClick={() => {
                          setReplyTarget(msg);
                          // Auto focus text input area
                          document.getElementById('chat-text-area')?.focus();
                        }}
                        className="p-1 text-slate-400 hover:text-indigo-400 rounded hover:bg-slate-800 transition-colors mr-1"
                        title="Reply to message"
                      >
                        <Reply size={13} />
                      </button>

                      {/* Delete action button (Only visible if yours) */}
                      {(isMe && !isAIUnit) && (
                        <button
                          id={`delete-msg-btn-${msg.id}`}
                          onClick={() => onDeleteMessage(msg.id)}
                          className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-rose-950/40 transition-colors"
                          title="Delete message"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })
          )}
        </AnimatePresence>

        {aiLoading && (
          <div className="flex gap-3 bg-indigo-950/10 border border-indigo-950/20 p-2.5 rounded-xl animate-pulse">
            <div className="shrink-0 h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
              <Loader2 size={15} className="animate-spin text-white" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold text-indigo-400 font-sans">CoreAI Workspace Assistant</p>
              <p className="text-xs text-slate-500 font-mono mt-1">Processing context logs matching Gemini flash-3.0...</p>
            </div>
          </div>
        )}

        <div ref={feedEndRef} />
      </div>

      {/* 3. Bottom Text Input area */}
      <div className="p-4 border-t border-slate-900 bg-slate-950/60 backdrop-blur-sm relative z-10">
        
        {/* Reply Indicator Preview Box */}
        {replyTarget && (
          <div className="flex items-center justify-between px-3 py-1.5 bg-indigo-950/30 border border-indigo-900/40 rounded-t-lg text-xs text-indigo-300 gap-2 mb-2 animate-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center gap-1.5 truncate">
              <Reply size={12} className="text-indigo-400" />
              <span>Replying to <strong className="text-indigo-400">{replyTarget.userName}</strong>:</span>
              <span className="truncate italic text-slate-400 font-normal">"{replyTarget.text}"</span>
            </div>
            <button 
              onClick={() => setReplyTarget(null)}
              className="text-slate-500 hover:text-white p-0.5 rounded hover:bg-slate-800 transition-colors shrink-0"
            >
              <X size={12} />
            </button>
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-2">
          <div className="relative bg-slate-900/60 border border-slate-800 rounded-xl focus-within:border-indigo-600 focus-within:ring-1 focus-within:ring-indigo-600 transition-all">
            
            {/* Input area text container */}
            <textarea
              id="chat-text-area"
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isBotMode ? "Ask CoreAI Workspace Assistant... (Press Enter to trigger models)" : `Message #${activeChannel.name}... (Type @bot to trigger intelligence)`}
              className="w-full bg-transparent text-white text-xs sm:text-sm p-3 pr-24 outline-none resize-none placeholder-slate-600 block leading-relaxed"
            />

            {/* AI Assistant Mode Badge & Controls */}
            <div className="absolute right-3 bottom-2.5 flex items-center gap-2">
              <button
                id="bot-mode-toggle"
                type="button"
                onClick={() => setIsBotMode(!isBotMode)}
                className={`py-1 px-2 border rounded-lg text-[10px] sm:text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                  isBotMode 
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-inner font-bold' 
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-indigo-400'
                }`}
                title="Toggle AI assistance direct prompt"
              >
                <Bot size={13} className={isBotMode ? 'animate-bounce' : ''} />
                <span>Ask CoreAI</span>
              </button>

              <button
                id="send-message-btn"
                type="submit"
                disabled={!inputText.trim()}
                className="p-1 px-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-30 disabled:pointer-events-none text-white font-medium text-xs rounded-lg shadow-md hover:shadow-indigo-500/20 transition-all flex items-center justify-center gap-1 cursor-pointer"
              >
                <Send size={12} />
              </button>
            </div>

          </div>
          
          <div className="flex justify-between items-center text-[10px] text-slate-500 px-1 font-mono">
            <span>Press <kbd className="bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">Enter</kbd> to submit | <kbd className="bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">Shift + Enter</kbd> for carriage newline</span>
            {inputText.trim().startsWith('@bot') && (
              <span className="text-indigo-400 font-bold animate-pulse flex items-center gap-1">
                <Sparkles size={10} />
                Gemini Workspace Command Active
              </span>
            )}
          </div>
        </form>
      </div>

    </div>
  );
}
