import React, { useState, useEffect } from "react";
import { Database, Search, Trash2, Plus, Shield, Cpu, Wifi, Key } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

interface DatabaseEntry {
  id: string;
  category: string;
  label: string;
  details: string;
  timestamp: string;
}

interface DatabasePaneProps {
  theme: any;
}

export const DatabasePane: React.FC<DatabasePaneProps> = ({ theme }) => {
  const [entries, setEntries] = useState<DatabaseEntry[]>([]);
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddAddForm] = useState(false);
  const [newEntry, setNewEntry] = useState({ category: "credential", label: "", details: "" });

  const fetchDb = async () => {
    try {
      const data = await invoke<DatabaseEntry[]>("get_database");
      setEntries(data);
    } catch (e) {}
  };

  useEffect(() => {
    fetchDb();
    const interval = setInterval(fetchDb, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleAdd = async () => {
    if (!newEntry.label) return;
    await invoke("add_db_entry", newEntry);
    setNewEntry({ category: "credential", label: "", details: "" });
    setShowAddAddForm(false);
    fetchDb();
  };

  const handleClear = async () => {
    if (window.confirm("Purge all discovered data?")) {
      await invoke("clear_database");
      fetchDb();
    }
  };

  const filtered = entries.filter(e => 
    e.label.toLowerCase().includes(search.toLowerCase()) || 
    e.category.toLowerCase().includes(search.toLowerCase())
  );

  const getIcon = (cat: string) => {
    switch (cat) {
      case "host": return <Cpu className="w-3 h-3" />;
      case "network": return <Wifi className="w-3 h-3" />;
      case "credential": return <Key className="w-3 h-3" />;
      default: return <Shield className="w-3 h-3" />;
    }
  };

  return (
    <div className="w-full h-full p-4 flex flex-col gap-4 bg-black/40 overflow-hidden">
      {/* Header Controls */}
      <div className="flex justify-between items-center shrink-0 border-b pb-2" style={{ borderColor: theme.border }}>
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-widest">Vault Discovery</span>
        </div>
        <div className="flex gap-2">
           <button onClick={() => setShowAddAddForm(!showAddForm)} className="p-1 hover:text-white transition-all"><Plus className="w-4 h-4" /></button>
           <button onClick={handleClear} className="p-1 hover:text-red-500 transition-all opacity-50"><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative shrink-0">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 opacity-40" />
        <input 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="SEARCH_VAULT..."
          className="w-full bg-black/40 border text-[10px] pl-7 pr-2 py-1 outline-none focus:bg-white/5 transition-all"
          style={{ borderColor: theme.border, color: theme.text }}
        />
      </div>

      {/* Add Entry Form */}
      {showAddForm && (
        <div className="p-3 border rounded-md bg-black/60 space-y-2 shrink-0 animate-in fade-in slide-in-from-top-2" style={{ borderColor: theme.text }}>
           <div className="flex gap-2">
              <select 
                value={newEntry.category}
                onChange={(e) => setNewEntry({...newEntry, category: e.target.value})}
                className="bg-transparent text-[9px] border px-1 outline-none"
                style={{ borderColor: theme.border, color: theme.text }}
              >
                 <option value="credential">CRED</option>
                 <option value="host">HOST</option>
                 <option value="network">NET</option>
                 <option value="system">SYS</option>
              </select>
              <input 
                placeholder="LABEL"
                value={newEntry.label}
                onChange={(e) => setNewEntry({...newEntry, label: e.target.value})}
                className="bg-transparent border px-2 py-1 text-[10px] flex-1 outline-none"
                style={{ borderColor: theme.border, color: theme.text }}
              />
           </div>
           <textarea 
             placeholder="DETAILS/METADATA..."
             value={newEntry.details}
             onChange={(e) => setNewEntry({...newEntry, details: e.target.value})}
             className="w-full bg-transparent border p-2 text-[10px] h-12 outline-none resize-none"
             style={{ borderColor: theme.border, color: theme.text }}
           />
           <button 
             onClick={handleAdd}
             className="w-full py-1 text-[9px] font-bold border uppercase hover:bg-white/10 transition-all"
             style={{ borderColor: theme.text }}
           >
             Commit to Vault
           </button>
        </div>
      )}

      {/* Entries List */}
      <div className="flex-1 overflow-y-auto no-scrollbar pr-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="text-[9px] opacity-40 uppercase border-b" style={{ borderColor: theme.border }}>
              <th className="pb-1 font-bold">Cat</th>
              <th className="pb-1 font-bold">Target</th>
              <th className="pb-1 font-bold">Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => (
              <tr key={entry.id} className="group hover:bg-white/5 transition-all cursor-default">
                <td className="py-2 align-top shrink-0">
                   <div className="flex items-center gap-1 opacity-60">
                      {getIcon(entry.category)}
                   </div>
                </td>
                <td className="py-2 pr-2">
                   <div className="text-[10px] font-bold uppercase truncate">{entry.label}</div>
                   <div className="text-[9px] opacity-50 truncate leading-tight">{entry.details}</div>
                </td>
                <td className="py-2 text-[8px] opacity-30 text-right align-top whitespace-nowrap">
                   {entry.timestamp.split(' ')[1]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="mt-10 text-center text-[10px] opacity-20 italic font-mono uppercase tracking-widest">
             No vault data retrieved
          </div>
        )}
      </div>
    </div>
  );
};
