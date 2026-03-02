import React, { useState, useEffect } from "react";
import { Cpu, Database, Globe, Wifi } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface NetInterface {
  name: string;
  ip: string;
  mac: string;
}

interface SysStats {
  cpu_usage: number;
  ram_usage: number;
  net_info: NetInterface[];
}

interface StatsPaneProps {
  theme: any;
}

export const StatsPane: React.FC<StatsPaneProps> = ({ theme }) => {
  const [stats, setStats] = useState<SysStats>({ cpu_usage: 0, ram_usage: 0, net_info: [] });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const newStats = await invoke<SysStats>("get_sys_stats");
        setStats(newStats);
      } catch (e) {}
    };
    fetchStats();
    const interval = setInterval(fetchStats, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full h-full p-4 flex flex-col gap-6 bg-black/40 overflow-y-auto no-scrollbar">
      <div className="space-y-4">
        <StatBox theme={theme} icon={<Cpu className="w-4 h-4" />} label="CPU" value={`${stats.cpu_usage.toFixed(1)}%`} barWidth={stats.cpu_usage} />
        <StatBox theme={theme} icon={<Database className="w-4 h-4" />} label="RAM" value={`${stats.ram_usage.toFixed(1)}%`} barWidth={stats.ram_usage} />
      </div>

      <div className="flex-1 flex flex-col gap-2 min-h-0">
        <div className="flex items-center gap-2 border-b pb-1 opacity-70" style={{ borderColor: theme.border }}>
          <Globe className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-widest">Network Interfaces</span>
        </div>
        <div className="flex-1 space-y-3">
          {stats.net_info.map((net, i) => (
            <div key={i} className="text-xs space-y-1">
              <div className="font-bold flex justify-between uppercase">
                <span>{net.name}</span>
                <Wifi className="w-3 h-3 opacity-50" />
              </div>
              <div className="opacity-60 truncate">IP: {net.ip}</div>
              <div className="opacity-40">MAC: {net.mac}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ icon: any, label: string, value: string, barWidth: number, theme: any }> = ({ icon, label, value, barWidth, theme }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-xs font-bold items-center uppercase">
      <span className="flex items-center gap-1 opacity-70">{icon} {label}</span>
      <span>{value}</span>
    </div>
    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: theme.border }}>
      <div className="h-full transition-all duration-500" style={{ width: `${barWidth}%`, backgroundColor: theme.text }}></div>
    </div>
  </div>
);
