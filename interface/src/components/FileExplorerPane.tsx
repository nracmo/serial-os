import React, { useState, useEffect } from "react";
import { Folder, File, ChevronRight } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface FileInfo {
  name: string;
  is_dir: boolean;
  path: string;
}

interface FileExplorerPaneProps {
  theme: any;
}

export const FileExplorerPane: React.FC<FileExplorerPaneProps> = ({ theme }) => {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [currentPath, setCurrentPath] = useState<string | null>(null);

  useEffect(() => {
    const syncCwd = async () => {
      try {
        const shellCwd = await invoke<string>("get_pty_cwd", { id: "main" });
        if (shellCwd && shellCwd !== currentPath) {
          setCurrentPath(shellCwd);
        }
      } catch (e) {}
    };
    const interval = setInterval(syncCwd, 1500);
    return () => clearInterval(interval);
  }, [currentPath]);

  useEffect(() => {
    const fetchFiles = async () => {
      try {
        const fileList = await invoke<FileInfo[]>("read_dir", { path: currentPath });
        setFiles(fileList);
      } catch (e) {}
    };
    fetchFiles();
    const interval = setInterval(fetchFiles, 3000);
    return () => clearInterval(interval);
  }, [currentPath]);

  return (
    <div className="w-full h-full p-4 flex flex-col bg-black/40 overflow-hidden">
      <div className="flex items-center gap-2 border-b pb-2 mb-2 opacity-70" style={{ borderColor: theme.border }}>
        <Folder className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-widest truncate">
          FS_{currentPath?.split('/').pop() || 'ROOT'}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-1">
        {files.map((file, i) => (
          <div 
            key={i} 
            className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-opacity-10 cursor-default transition-all group"
            style={{ color: theme.text }}
          >
            {file.is_dir ? <Folder className="w-4 h-4 opacity-50 text-blue-400" /> : <File className="w-4 h-4 opacity-30" />}
            <span className="text-xs truncate opacity-80 group-hover:opacity-100">{file.name}</span>
            {file.is_dir && <ChevronRight className="w-3 h-3 ml-auto opacity-20" />}
          </div>
        ))}
      </div>
    </div>
  );
};
