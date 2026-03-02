import React, { useState, useCallback, useRef } from "react";
import { 
  ShieldCheck, 
  Settings, 
  Maximize2, 
  MoreVertical,
  MoreHorizontal,
  X
} from "lucide-react";

import { TerminalPane } from "./components/TerminalPane";
import { StatsPane } from "./components/StatsPane";
import { NodeMapPane } from "./components/NodeMapPane";
import { FileExplorerPane } from "./components/FileExplorerPane";
import { DatabasePane } from "./components/DatabasePane";
import { BrowserPane } from "./components/BrowserPane";

import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";

// --- Types ---
type PaneType = "terminal" | "stats" | "file-explorer" | "node-map" | "keyboard" | "database" | "browser";

interface AreaNode {
  id: string;
  type: "leaf" | "split";
  splitDirection?: "horizontal" | "vertical";
  splitPercentage: number;
  paneType?: PaneType;
  first?: AreaNode;
  second?: AreaNode;
}

interface Theme {
  name: string;
  text: string;
  bg: string;
  border: string;
  accent: string;
  uiBg: string;
}

const themes: Record<string, Theme> = {
  green: { name: "Matrix", text: "#00ff41", bg: "#000000", border: "#003b11", accent: "rgba(0, 255, 65, 0.2)", uiBg: "#0a0a0a" },
  orange: { name: "Amber", text: "#ffb347", bg: "#000000", border: "#4a3000", accent: "rgba(255, 179, 71, 0.2)", uiBg: "#0a0800" },
  blue: { name: "Cyber", text: "#7dd3fc", bg: "#000000", border: "#002a4a", accent: "rgba(125, 211, 252, 0.2)", uiBg: "#00080a" },
  whiteOnBlack: { name: "Mono Light", text: "#ffffff", bg: "#000000", border: "#333333", accent: "rgba(255, 255, 255, 0.1)", uiBg: "#0f0f0f" },
  blackOnWhite: { name: "Mono Dark", text: "#000000", bg: "#ffffff", border: "#cccccc", accent: "rgba(0, 0, 0, 0.1)", uiBg: "#f5f5f5" },
};

const shiftMap: Record<string, string> = {
  "1": "!", "2": "@", "3": "#", "4": "$", "5": "%", "6": "^", "7": "&", "8": "*", "9": "(", "0": ")",
  "[": "{", "]": "}", "\\": "|", ";": ":", "'": "\"", ",": "<", ".": ">", "/": "?"
};

const App: React.FC = () => {
  const [activeTheme, setActiveTheme] = useState<Theme>(themes.green);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [lastActiveTerminalId, setLastActiveTerminalId] = useState<string>("root");
  const [isShifted, setIsShifted] = useState(false);
  const [workspace, setWorkspace] = useState<AreaNode>({
    id: "root",
    type: "leaf",
    paneType: "terminal",
    splitPercentage: 100
  });

  const toggleFullscreen = async () => {
    try {
      const appWindow = getCurrentWindow();
      const isFullscreen = await appWindow.isFullscreen();
      await appWindow.setFullscreen(!isFullscreen);
    } catch (e) {}
  };

  const updateArea = (root: AreaNode, id: string, updater: (node: AreaNode) => AreaNode): AreaNode => {
    if (root.id === id) return updater(root);
    if (root.type === "split" && root.first && root.second) {
      return {
        ...root,
        first: updateArea(root.first, id, updater),
        second: updateArea(root.second, id, updater)
      };
    }
    return root;
  };

  const splitArea = (id: string, direction: "horizontal" | "vertical") => {
    setWorkspace(prev => updateArea(prev, id, (node) => ({
      ...node,
      type: "split",
      splitDirection: direction,
      splitPercentage: 50,
      first: { id: `${node.id}-1`, type: "leaf", paneType: node.paneType, splitPercentage: 100 },
      second: { id: `${node.id}-2`, type: "leaf", paneType: node.paneType, splitPercentage: 100 }
    })));
  };

  const setPaneType = (id: string, type: PaneType) => {
    setWorkspace(prev => updateArea(prev, id, (node) => ({ ...node, paneType: type })));
  };

  const closeArea = (id: string) => {
    if (workspace.id === id) return;
    const removeNode = (node: AreaNode): AreaNode | null => {
      if (node.type === "split") {
        if (node.first?.id === id) return node.second || null;
        if (node.second?.id === id) return node.first || null;
        const newFirst = removeNode(node.first!);
        const newSecond = removeNode(node.second!);
        if (newFirst && newSecond) return { ...node, first: newFirst, second: newSecond };
        return newFirst || newSecond;
      }
      return node;
    };
    const newRoot = removeNode(workspace);
    if (newRoot) setWorkspace(newRoot);
  };

  const setSplitPercentage = (id: string, percentage: number) => {
    setWorkspace(prev => updateArea(prev, id, (node) => ({ ...node, splitPercentage: percentage })));
  };

  const handleKeyPress = (key: string) => {
    if (key === "SHIFT") { setIsShifted(!isShifted); return; }
    let data = key;
    if (key === "ENTER") data = "\r";
    else if (key === "BACK") data = "\x7f";
    else if (key === "TAB") data = "\t";
    else if (key === "ESC") data = "\x1b";
    else if (key === "SPACE") data = " ";
    else if (key === "UP") data = "\x1b[A";
    else if (key === "DOWN") data = "\x1b[B";
    else if (key === "LEFT") data = "\x1b[D";
    else if (key === "RIGHT") data = "\x1b[C";
    else if (key.length === 1) {
      data = isShifted ? (shiftMap[key] || key.toUpperCase()) : key.toLowerCase();
    } else return;

    invoke("write_to_pty", { id: lastActiveTerminalId, data }).catch(() => {
        invoke("write_to_pty", { id: "main", data });
    });
    if (isShifted) setIsShifted(false);
  };

  const getDisplayLabel = (key: string) => {
    if (key.length > 1) return key;
    return isShifted ? (shiftMap[key] || key.toUpperCase()) : key.toLowerCase();
  };

  return (
    <div 
      className="flex flex-col h-screen w-screen font-mono overflow-hidden select-none border-4 transition-colors duration-500"
      style={{ color: activeTheme.text, backgroundColor: activeTheme.bg, borderColor: activeTheme.border }}
    >
      <header 
        className="h-12 border-b-2 flex items-center justify-between px-6 shrink-0 z-50 transition-colors duration-500"
        style={{ borderColor: activeTheme.border, backgroundColor: activeTheme.uiBg }}
      >
        <div className="flex items-center gap-4">
          <ShieldCheck className="w-5 h-5" />
          <h1 className="text-lg font-bold uppercase tracking-widest text-nowrap">Serial OS</h1>
        </div>
        <div className="flex gap-4 relative items-center">
           <div className="relative">
              <Settings className="w-5 h-5 cursor-pointer hover:opacity-70" onClick={() => setShowThemeMenu(!showThemeMenu)} />
              {showThemeMenu && (
                <div className="absolute right-0 mt-2 w-48 border-2 p-2 z-50 shadow-2xl" style={{ backgroundColor: activeTheme.uiBg, borderColor: activeTheme.border }}>
                  {Object.entries(themes).map(([key, theme]) => (
                    <button key={key} onClick={() => { setActiveTheme(theme); setShowThemeMenu(false); }} className="w-full text-left px-2 py-1.5 text-[10px] uppercase font-bold hover:opacity-70 flex items-center justify-between" style={{ color: activeTheme.text }}>
                      {theme.name}
                      <div className="w-3 h-3 border" style={{ backgroundColor: theme.text, borderColor: theme.border }}></div>
                    </button>
                  ))}
                </div>
              )}
           </div>
           <Maximize2 className="w-5 h-5 cursor-pointer" onClick={toggleFullscreen} />
        </div>
      </header>

      <main className="flex-1 min-h-0 relative p-1" style={{ backgroundColor: activeTheme.bg }}>
        <WorkspaceArea 
          node={workspace} 
          theme={activeTheme} 
          onSplit={splitArea} 
          onSetType={setPaneType} 
          onClose={closeArea}
          onResize={setSplitPercentage}
          onTerminalFocus={(id) => setLastActiveTerminalId(id)}
          onKeyPress={handleKeyPress}
          getDisplayLabel={getDisplayLabel}
          isShifted={isShifted}
        />
      </main>
    </div>
  );
};

interface WorkspaceAreaProps {
  node: AreaNode;
  theme: Theme;
  onSplit: (id: string, direction: "horizontal" | "vertical") => void;
  onSetType: (id: string, type: PaneType) => void;
  onClose: (id: string) => void;
  onResize: (id: string, percentage: number) => void;
  onTerminalFocus: (id: string) => void;
  onKeyPress: (key: string) => void;
  getDisplayLabel: (key: string) => string;
  isShifted: boolean;
}

const WorkspaceArea: React.FC<WorkspaceAreaProps> = ({ 
  node, theme, onSplit, onSetType, onClose, onResize, onTerminalFocus, onKeyPress, getDisplayLabel, isShifted 
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.pageX;
    const startY = e.pageY;
    const startPercentage = node.splitPercentage;
    const container = containerRef.current;
    if (!container) return;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.pageX - startX;
      const deltaY = moveEvent.pageY - startY;
      const dimension = node.splitDirection === "vertical" ? container.offsetWidth : container.offsetHeight;
      const delta = node.splitDirection === "vertical" ? deltaX : deltaY;
      const percentageDelta = (delta / dimension) * 100;
      const newPercentage = Math.max(10, Math.min(90, startPercentage + percentageDelta));
      onResize(node.id, newPercentage);
    };

    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }, [node, onResize]);

  if (node.type === "split" && node.first && node.second) {
    const isRow = node.splitDirection === "vertical";
    return (
      <div ref={containerRef} className={`flex w-full h-full min-h-0 min-w-0 ${isRow ? "flex-row" : "flex-col"}`}>
        <div style={{ flex: `0 0 ${node.splitPercentage}%` }} className="relative min-h-0 min-w-0">
          <WorkspaceArea {...{node: node.first, theme, onSplit, onSetType, onClose, onResize, onTerminalFocus, onKeyPress, getDisplayLabel, isShifted}} />
        </div>
        <div 
          onMouseDown={startResizing}
          style={{ 
            [isRow ? "width" : "height"]: "4px", 
            backgroundColor: theme.border, 
            cursor: isRow ? "col-resize" : "row-resize" 
          }} 
          className="shrink-0 hover:bg-opacity-100 transition-colors opacity-30" 
        />
        <div style={{ flex: `1 1 auto` }} className="relative min-h-0 min-w-0">
          <WorkspaceArea {...{node: node.second, theme, onSplit, onSetType, onClose, onResize, onTerminalFocus, onKeyPress, getDisplayLabel, isShifted}} />
        </div>
      </div>
    );
  }

  return (
    <div 
      className="w-full h-full p-1 group relative overflow-hidden flex flex-col min-h-0 min-w-0"
      onMouseDown={() => node.paneType === "terminal" && onTerminalFocus(node.id)}
    >
      <div className="flex items-center justify-between h-6 px-2 border-b opacity-40 group-hover:opacity-100 transition-opacity shrink-0" 
           style={{ borderColor: theme.border, backgroundColor: `${theme.text}11` }}>
         <div className="flex gap-2 items-center">
            <select 
              value={node.paneType} 
              onChange={(e) => onSetType(node.id, e.target.value as PaneType)}
              className="bg-transparent text-[9px] font-bold uppercase outline-none border-none cursor-pointer"
              style={{ color: theme.text }}
            >
               <option value="terminal">Console</option>
               <option value="stats">System</option>
               <option value="file-explorer">Files</option>
               <option value="node-map">Radar</option>
               <option value="keyboard">Keyboard</option>
               <option value="database">Vault</option>
               <option value="browser">Web View</option>
            </select>
         </div>
         <div className="flex gap-2">
            <button onClick={() => onSplit(node.id, "horizontal")} title="Split Horizontally"><MoreHorizontal className="w-3 h-3 hover:text-white" /></button>
            <button onClick={() => onSplit(node.id, "vertical")} title="Split Vertical"><MoreVertical className="w-3 h-3 hover:text-white" /></button>
            <button onClick={() => onClose(node.id)}><X className="w-3 h-3 hover:text-red-500" /></button>
         </div>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden" style={{ backgroundColor: theme.bg }}>
        {node.paneType === "terminal" && <TerminalPane id={node.id} theme={theme} />}
        {node.paneType === "stats" && <StatsPane theme={theme} />}
        {node.paneType === "file-explorer" && <FileExplorerPane theme={theme} />}
        {node.paneType === "node-map" && <NodeMapPane theme={theme} />}
        {node.paneType === "database" && <DatabasePane theme={theme} />}
        {node.paneType === "browser" && <BrowserPane theme={theme} />}
        {node.paneType === "keyboard" && (
          <div className="w-full h-full p-2 flex flex-col gap-1 justify-center overflow-y-auto no-scrollbar" style={{ backgroundColor: theme.bg }}>
             {[
               ["ESC", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "BACK"],
               ["TAB", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
               ["CTRL", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "ENTER"],
               ["SHIFT", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "UP"],
               ["ALT", "CMD", "SPACE", "LEFT", "DOWN", "RIGHT"]
             ].map((row, ri) => (
               <div key={ri} className="flex gap-1 h-8 w-full">
                  {row.map(k => (
                    <button
                      key={k}
                      onClick={() => onKeyPress(k)}
                      className={`border text-[8px] flex items-center justify-center font-bold transition-all active:scale-95 flex-1 min-w-0`}
                      style={{ 
                        borderColor: theme.text, 
                        backgroundColor: (k === "SHIFT" && isShifted) ? theme.text : `${theme.text}11`, 
                        color: (k === "SHIFT" && isShifted) ? theme.bg : theme.text,
                        flexGrow: k === "SPACE" ? 6 : (k === "ENTER" || k === "CTRL" || k === "SHIFT" || k === "BACK" || k === "ESC" ? 1.5 : 1)
                      }}
                    >
                      {getDisplayLabel(k)}
                    </button>
                  ))}
               </div>
             ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
