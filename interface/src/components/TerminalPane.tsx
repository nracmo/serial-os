import React, { useEffect, useRef } from "react";
import { Terminal } from "xterm";
import { FitAddon } from "xterm-addon-fit";
import "xterm/css/xterm.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

interface TerminalPaneProps {
  id: string;
  theme: any;
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({ id, theme }) => {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    if (!terminalRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", monospace',
      fontSize: 14,
      theme: {
        background: theme.bg, // FORCE THEME BACKGROUND
        foreground: theme.text,
        cursor: theme.text,
        selectionBackground: theme.accent,
      },
      allowProposedApi: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    
    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    const resizeObserver = new ResizeObserver(() => {
      if (terminalRef.current && terminalRef.current.offsetWidth > 0) {
        fitAddon.fit();
        invoke("resize_pty", { id, rows: term.rows, cols: term.cols });
      }
    });
    resizeObserver.observe(terminalRef.current);

    invoke("spawn_pty", { id }).catch(console.error);

    const unlistenPromise = listen(`pty-data-${id}`, (event) => {
      term.write(event.payload as string);
    });

    term.onData((data) => {
      invoke("write_to_pty", { id, data });
    });

    setTimeout(() => fitAddon.fit(), 100);

    return () => {
      resizeObserver.disconnect();
      unlistenPromise.then(u => u());
      term.dispose();
    };
  }, [id]);

  // Update theme dynamically
  useEffect(() => {
    if (xtermRef.current) {
      xtermRef.current.options.theme = {
        background: theme.bg, // FORCE UPDATE
        foreground: theme.text,
        cursor: theme.text,
        selectionBackground: theme.accent,
      };
    }
  }, [theme]);

  return <div ref={terminalRef} className="w-full h-full p-2 overflow-hidden" style={{ backgroundColor: theme.bg }} />;
};
