import React, { useState, useRef, useEffect } from "react";
import { 
  Bot, 
  X, 
  Send, 
  Loader2, 
  ChevronRight, 
  MessageSquare
} from "lucide-react";

interface Message {
  id: string;
  sender: "user" | "bot";
  text: string;
  details?: string[];
  timestamp: Date;
}

import { api } from "../../services/api";

const SUGGESTIONS = [
  "Database stock summary",
  "Top branches by sales",
  "Top categories by sales",
  "Grocery category sales",
  "Branch 101 sales summary"
];

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize with welcome message when first opened
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: "welcome",
          sender: "bot",
          text: "Hello! I am your Enterprise Database Assistant. 📊\n\nI can retrieve real-time summary statistics, sales trends, and inventory counts directly from your live database. Ask me anything or select a quick query below!",
          timestamp: new Date()
        }
      ]);
    }
  }, [isOpen]);

  // Autoscroll to bottom when messages list updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = async (textToSend = input) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    // Add user message
    const userMsg: Message = {
      id: Math.random().toString(),
      sender: "user",
      text: trimmed,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const json = await api.post("/reports/chatbot", { message: trimmed });

      if (json.success && json.data) {
        const botMsg: Message = {
          id: Math.random().toString(),
          sender: "bot",
          text: json.data.responseText,
          details: json.data.details,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, botMsg]);
      } else {
        throw new Error(json.message || "Failed to process query");
      }
    } catch (err: any) {
      const botErrorMsg: Message = {
        id: Math.random().toString(),
        sender: "bot",
        text: "Sorry, I couldn't run that query against the stock database. Please check your query terms.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botErrorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderTextContent = (text: string) => {
    return text.split("\n").map((line, idx) => {
      let content: React.ReactNode = line;
      const boldRegex = /\*\*(.*?)\*\*/g;
      
      if (boldRegex.test(line)) {
        const parts = line.split(boldRegex);
        content = parts.map((part, i) => (
          i % 2 === 1 ? <strong key={i} className="font-extrabold text-slate-800 dark:text-slate-100">{part}</strong> : part
        ));
      }
      
      return (
        <p key={idx} className="min-h-[16px] leading-relaxed text-[11px] text-slate-700 dark:text-slate-300">
          {content}
        </p>
      );
    });
  };

  return (
    <>
      {/* Floating Chat Trigger Bubble Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 h-12 w-12 rounded-full bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/25 hover:bg-primary-hover hover:scale-105 active:scale-95 transition-all duration-200 z-50 border border-primary/20 cursor-pointer"
        title="Database Assistant Chat"
      >
        {isOpen ? <X size={20} /> : <MessageSquare size={20} className="animate-pulse" />}
      </button>

      {/* Floating Chat Panel Widget */}
      {isOpen && (
        <div className="fixed bottom-20 right-6 w-80 sm:w-[350px] h-[480px] bg-white dark:bg-[#0d1424] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xl z-50 flex flex-col overflow-hidden animate-fadeIn font-sans">
          
          {/* Header Panel */}
          <div className="relative bg-slate-950 px-4 py-3.5 text-white border-b border-slate-900 shrink-0">
            {/* Absolute accent glows */}
            <div className="absolute top-0 right-0 -mr-10 -mt-10 w-24 h-24 bg-primary/20 rounded-full blur-xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 -ml-10 -mb-10 w-24 h-24 bg-primary/10 rounded-full blur-xl pointer-events-none" />
            
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center text-primary">
                  <Bot size={15} />
                </div>
                <div>
                  <h4 className="text-xs font-black tracking-tight text-white leading-none">Market99 Assistant</h4>
                  <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Online • Connected to database
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Messages Stream Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f8fafc] dark:bg-[#070a13]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[85%] ${
                  msg.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                {/* Message Bubble */}
                <div
                  className={`p-3 rounded-xl shadow-3xs border text-[11px] ${
                    msg.sender === "user"
                      ? "bg-primary text-white border-primary rounded-br-none"
                      : "bg-white dark:bg-[#121b2d] text-slate-800 dark:text-slate-200 border-slate-200/60 dark:border-slate-800/60 rounded-bl-none"
                  }`}
                >
                  <div className="space-y-1">
                    {msg.sender === "bot" ? renderTextContent(msg.text) : <p className="leading-relaxed">{msg.text}</p>}
                  </div>
                  
                  {/* Detailed markdown list items if present */}
                  {msg.details && msg.details.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-slate-700 dark:text-slate-350 text-[10px] font-medium font-sans">
                      {msg.details.map((detail, idx) => (
                        <div key={idx} className="flex items-start gap-1">
                          <ChevronRight size={10} className="text-primary shrink-0 mt-0.5" />
                          <span>{renderTextContent(detail)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Timestamp */}
                <span className="text-[8px] text-slate-400 dark:text-slate-500 mt-1 px-1 font-semibold">
                  {msg.timestamp.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}

            {/* Waiting indicator */}
            {isLoading && (
              <div className="mr-auto flex items-center gap-1.5 max-w-[85%] bg-white dark:bg-[#121b2d] border border-slate-200/60 dark:border-slate-800/60 p-3 rounded-xl rounded-bl-none shadow-3xs text-slate-500 dark:text-slate-400 text-[10px] font-bold">
                <Loader2 size={12} className="animate-spin text-primary" />
                <span>Running database query...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Chips Drawer */}
          {messages.length > 0 && (
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#0a0f1d] border-t border-slate-100 dark:border-slate-800 flex gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleSend(suggestion)}
                  disabled={isLoading}
                  className="shrink-0 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 hover:border-primary dark:hover:border-primary bg-white dark:bg-[#121b2d] hover:bg-primary/5 dark:hover:bg-primary/10 text-[9px] font-bold text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-primary transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {/* Footer Input Row */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0a0f1d] flex items-center gap-1.5 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Ask for stock, sales, top branch..."
              className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 bg-slate-50 dark:bg-slate-900 focus:bg-white dark:focus:bg-[#121b2d] focus:outline-none focus:border-primary transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="h-8 w-8 rounded-lg bg-primary hover:bg-primary-hover text-white flex items-center justify-center transition-colors disabled:opacity-50 disabled:pointer-events-none shrink-0 cursor-pointer shadow-3xs"
            >
              <Send size={13} />
            </button>
          </form>
          
        </div>
      )}
    </>
  );
}
