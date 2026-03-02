import React, { useState, useEffect } from "react";
import { Radar, Zap, Activity } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface DatabaseEntry {
  id: string;
  category: string;
  label: string;
  details: string;
  timestamp: string;
}

interface NodeMapPaneProps {
  theme: any;
}

export const NodeMapPane: React.FC<NodeMapPaneProps> = ({ theme }) => {
  const [nodes, setNodes] = useState<DatabaseEntry[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanRange, setScanRange] = useState("10.10.6.0/24");
  const center = { x: 128, y: 128 };

  const fetchHostsFromDb = async () => {
    try {
      const data = await invoke<DatabaseEntry[]>("get_database");
      setNodes(data.filter(e => e.category === "host"));
    } catch (e) {}
  };

  useEffect(() => {
    fetchHostsFromDb();
    const interval = setInterval(fetchHostsFromDb, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleScan = async () => {
    if (!scanRange) return;
    setIsScanning(true);
    try {
      await invoke("scan_network", { ipRange: scanRange });
      await fetchHostsFromDb();
    } catch (e) {
      console.error("Scan failed", e);
    }
    setIsScanning(false);
  };

  return (
    <div className="w-full h-full flex flex-col p-4 bg-black/40 overflow-hidden">
      <div className="flex flex-col gap-2 mb-2 border-b pb-2" style={{ borderColor: theme.border }}>
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
            <Radar className="w-4 h-4" /> Radar_Matrix
          </span>
          <button 
            onClick={handleScan}
            disabled={isScanning}
            className="p-1 border hover:bg-opacity-20 rounded transition-all flex items-center gap-1 px-2"
            style={{ borderColor: theme.text, backgroundColor: `${theme.text}11` }}
          >
            {isScanning ? <Activity className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            <span className="text-[9px] font-bold uppercase">Execute_Scan</span>
          </button>
        </div>
        
        <div className="flex gap-2">
           <input 
             value={scanRange}
             onChange={(e) => setScanRange(e.target.value)}
             placeholder="IP_RANGE (e.g. 192.168.1.0/24)"
             className="flex-1 bg-black/40 border text-[10px] px-2 py-1 outline-none transition-all"
             style={{ borderColor: theme.border, color: theme.text }}
           />
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden">
        <svg width="100%" height="100%" viewBox="0 0 256 256" className="overflow-visible">
          <circle cx={center.x} cy={center.y} r="120" fill="none" stroke={theme.text} strokeOpacity="0.05" />
          <circle cx={center.x} cy={center.y} r="80" fill="none" stroke={theme.text} strokeOpacity="0.1" />
          <circle cx={center.x} cy={center.y} r="40" fill="none" stroke={theme.text} strokeOpacity="0.1" />
          
          <g className="animate-pulse">
             <circle cx={center.x} cy={center.y} r="6" fill={theme.text} />
             <circle cx={center.x} cy={center.y} r="12" fill="none" stroke={theme.text} strokeOpacity="0.3" />
          </g>
          <text x={center.x + 15} y={center.y + 5} fill={theme.text} fontSize="10" fontVariant="all-small-caps" fontWeight="bold" opacity="0.8">LOCAL_STATION</text>

          {nodes.map((node, i) => {
            const angle = (i / nodes.length) * 2 * Math.PI;
            const radius = 60 + (i % 3 * 20);
            const x = center.x + radius * Math.cos(angle);
            const y = center.y + radius * Math.sin(angle);
            
            return (
              <g key={node.id} className="animate-in fade-in duration-1000 group">
                <line 
                  x1={center.x} y1={center.y} x2={x} y2={y} 
                  stroke={theme.text} strokeOpacity="0.15" strokeWidth="0.5" 
                  strokeDasharray="2,2"
                />
                <circle cx={x} cy={y} r="4" fill={theme.bg} stroke={theme.text} strokeWidth="1.5" className="group-hover:r-6 transition-all" />
                <text x={x + 8} y={y + 4} fill={theme.text} fontSize="8" opacity="0.7" fontWeight="bold" className="group-hover:opacity-100">
                   {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
