import React, { useState } from "react";
import { Globe, ChevronLeft, ChevronRight, RotateCw, ExternalLink, Activity, ShieldCheck } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface BrowserPaneProps {
  theme: any;
}

export const BrowserPane: React.FC<BrowserPaneProps> = ({ theme }) => {
  const defaultUrl = "https://duckduckgo.com";
  const [url, setUrl] = useState(defaultUrl);
  const [inputUrl, setInputUrl] = useState(defaultUrl);
  const [history, setHistory] = useState<string[]>([defaultUrl]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const getProxiedUrl = (rawUrl: string) => {
    if (!rawUrl) return "";
    return rawUrl.replace("https://", "proxy://").replace("http://", "proxy://");
  };

  const navigate = (newUrl: string) => {
    let formatted = newUrl;
    if (!newUrl.startsWith("http")) {
      formatted = `https://${newUrl}`;
    }
    setUrl(formatted);
    setInputUrl(formatted);
    const newHistory = history.slice(0, currentIndex + 1);
    newHistory.push(formatted);
    setHistory(newHistory);
    setCurrentIndex(newHistory.length - 1);
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      const prev = history[currentIndex - 1];
      setCurrentIndex(currentIndex - 1);
      setUrl(prev);
      setInputUrl(prev);
    }
  };

  const handleForward = () => {
    if (currentIndex < history.length - 1) {
      const next = history[currentIndex + 1];
      setCurrentIndex(currentIndex + 1);
      setUrl(next);
      setInputUrl(next);
    }
  };

  const handleRefresh = () => {
    const current = url;
    setUrl(""); // Force unmount
    setTimeout(() => setUrl(current), 10);
  };

  const handlePopOut = () => {
    invoke("launch_firefox", { url }).catch(console.error);
  };

  return (
    <div className="w-full h-full flex flex-col bg-black/20 overflow-hidden">
      {/* URL BAR */}
      <div className="flex items-center gap-2 p-2 border-b shrink-0" style={{ borderColor: theme.border, backgroundColor: `${theme.bg}88` }}>
        <div className="flex gap-1">
           <button onClick={handleBack} disabled={currentIndex === 0} className="p-1 opacity-50 hover:opacity-100 disabled:opacity-10 transition-all">
             <ChevronLeft className="w-4 h-4" />
           </button>
           <button onClick={handleForward} disabled={currentIndex === history.length - 1} className="p-1 opacity-50 hover:opacity-100 disabled:opacity-10 transition-all">
             <ChevronRight className="w-4 h-4" />
           </button>
           <button onClick={handleRefresh} className="p-1 opacity-50 hover:opacity-100 transition-all">
             <RotateCw className="w-3 h-3" />
           </button>
        </div>
        
        <div className="flex-1 relative">
           <Globe className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 opacity-30" />
           <input 
             value={inputUrl}
             onChange={(e) => setInputUrl(e.target.value)}
             onKeyDown={(e) => e.key === "Enter" && navigate(inputUrl)}
             className="w-full bg-black/40 border text-[10px] pl-7 pr-2 py-1 outline-none transition-all"
             style={{ borderColor: theme.border, color: theme.text }}
           />
        </div>

        <button 
          onClick={handlePopOut}
          className="px-2 py-1 flex items-center gap-2 text-[8px] font-bold border uppercase hover:bg-white/10 transition-all shrink-0"
          style={{ borderColor: theme.text, color: theme.text }}
        >
           <ExternalLink className="w-3 h-3" /> POP_OUT
        </button>
      </div>

      {/* WEBVIEW AREA */}
      <div className="flex-1 bg-white relative">
        {url ? (
          <iframe 
            src={getProxiedUrl(url)} 
            className="w-full h-full border-none"
            title="Serial Browser"
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-black">
             <Activity className="w-8 h-8 animate-spin opacity-20" />
          </div>
        )}
        
        {/* Proxy Indicator */}
        <div className="absolute inset-x-0 bottom-0 p-4 pointer-events-none flex flex-col items-center gap-2">
           <div className="bg-black/90 px-4 py-1.5 rounded-full border border-green-500/50 text-[9px] text-green-400 flex items-center gap-2 shadow-2xl opacity-80 backdrop-blur-md">
              <ShieldCheck className="w-3 h-3" />
              <span className="font-bold uppercase tracking-widest">Header-Stripping Proxy Active</span>
           </div>
        </div>
      </div>
    </div>
  );
};
