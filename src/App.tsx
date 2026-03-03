import React, { useState, useEffect, useCallback } from "react";
import { 
  Search, 
  Trash2, 
  RefreshCw, 
  BookOpen, 
  CheckCircle2, 
  XCircle, 
  ChevronLeft, 
  ChevronRight,
  Download,
  Database,
  LogOut,
  User,
  MoreVertical
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Entity {
  vards: string;
  skaits?: number;
}

interface Stats {
  totalUnique: { count: number };
  totalMentions: { count: number };
}

export default function App() {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [counts, setCounts] = useState<Entity[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState({ column: "skaits", dir: "desc" });
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<Entity[]>([]);
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);
  const [modalType, setModalType] = useState<"action" | "correct" | "dictionary" | null>(null);
  const [inputValue, setInputValue] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [entRes, countRes, statsRes] = await Promise.all([
        fetch(`/api/entities?page=${page}`),
        fetch(`/api/counts?sort=${sort.column}&dir=${sort.dir}`),
        fetch("/api/stats")
      ]);
      
      const entData = await entRes.json();
      const countData = await countRes.json();
      const statsData = await statsRes.json();

      setEntities(entData.list);
      setTotalPages(entData.totalPages);
      setCounts(countData);
      setStats(statsData);
    } catch (error) {
      console.error("Failed to fetch data", error);
    } finally {
      setLoading(false);
    }
  }, [page, sort]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (searchTerm.length > 1) {
      const timer = setTimeout(async () => {
        const res = await fetch(`/api/search?q=${searchTerm}`);
        const data = await res.json();
        setSearchResults(data);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
    }
  }, [searchTerm]);

  const handleAction = async (action: string, extraData: any = {}) => {
    try {
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extraData })
      });
      const result = await res.json();
      
      if (result.status === "success") {
        if (result.report) {
          const blob = new Blob([result.report], { type: "text/plain" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${action}_report_${new Date().toISOString().slice(0,10)}.txt`;
          a.click();
          URL.revokeObjectURL(url);
        }
        fetchData();
        setModalType(null);
        setSelectedEntity(null);
        setInputValue("");
      } else {
        alert(result.message || "Action failed");
      }
    } catch (error) {
      alert("An error occurred");
    }
  };

  const toggleSort = (column: string) => {
    setSort(prev => ({
      column,
      dir: prev.column === column && prev.dir === "desc" ? "asc" : "desc"
    }));
  };

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-sans selection:bg-[#141414] selection:text-[#E4E3E0]">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-[#E4E3E0] border-b border-[#141414] z-40 flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <Database className="w-6 h-6" />
          <h1 className="font-serif italic text-xl">Entity Manager Pro</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#141414] text-[#E4E3E0] rounded-full text-sm">
            <User className="w-4 h-4" />
            <span>epicsh1t@gmail.com</span>
          </div>
          <button className="p-2 hover:bg-black/5 rounded-full transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-6 max-w-[1600px] mx-auto">
        {/* Stats Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="p-6 border border-[#141414] bg-white/50 backdrop-blur-sm">
            <span className="font-serif italic text-xs uppercase tracking-widest opacity-50 block mb-1">Unique Entities</span>
            <span className="text-4xl font-mono tracking-tighter">{stats?.totalUnique.count.toLocaleString() || "0"}</span>
          </div>
          <div className="p-6 border border-[#141414] bg-white/50 backdrop-blur-sm">
            <span className="font-serif italic text-xs uppercase tracking-widest opacity-50 block mb-1">Total Mentions</span>
            <span className="text-4xl font-mono tracking-tighter">{stats?.totalMentions.count.toLocaleString() || "0"}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Sort List */}
          <div className="lg:col-span-7">
            <div className="border border-[#141414] bg-white overflow-hidden flex flex-col h-[700px]">
              <div className="p-4 border-b border-[#141414] flex items-center justify-between bg-[#141414] text-[#E4E3E0]">
                <h2 className="font-serif italic">Pending Entities</h2>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleAction("sync_corrections")}
                    className="flex items-center gap-2 px-3 py-1 border border-[#E4E3E0]/30 hover:bg-[#E4E3E0] hover:text-[#141414] transition-all text-xs uppercase tracking-widest"
                  >
                    <RefreshCw className="w-3 h-3" /> Sync
                  </button>
                  <button 
                    onClick={() => { if(confirm("Clear database?")) handleAction("cleanup"); }}
                    className="flex items-center gap-2 px-3 py-1 border border-[#E4E3E0]/30 hover:bg-red-500 hover:text-white transition-all text-xs uppercase tracking-widest"
                  >
                    <Trash2 className="w-3 h-3" /> Cleanup
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b border-[#141414]">
                      <th className="p-4 font-serif italic text-xs uppercase tracking-widest opacity-50">Entity Name</th>
                      <th className="p-4 font-serif italic text-xs uppercase tracking-widest opacity-50 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entities.map((entity, idx) => (
                      <tr 
                        key={idx} 
                        className="border-b border-[#141414]/10 hover:bg-[#141414] hover:text-[#E4E3E0] transition-colors cursor-pointer group"
                        onClick={() => { setSelectedEntity(entity.vards); setModalType("action"); }}
                      >
                        <td className="p-4 font-mono text-sm">{entity.vards}</td>
                        <td className="p-4 text-right">
                          <MoreVertical className="w-4 h-4 inline-block opacity-0 group-hover:opacity-100 transition-opacity" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t border-[#141414] flex items-center justify-between bg-[#F5F5F3]">
                <span className="text-xs font-mono opacity-50">Page {page} of {totalPages}</span>
                <div className="flex gap-2">
                  <button 
                    disabled={page === 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="p-1 border border-[#141414] disabled:opacity-20 hover:bg-[#141414] hover:text-[#E4E3E0] transition-all"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button 
                    disabled={page === totalPages}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    className="p-1 border border-[#141414] disabled:opacity-20 hover:bg-[#141414] hover:text-[#E4E3E0] transition-all"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Stats & Search */}
          <div className="lg:col-span-5 space-y-8">
            {/* Search & Lookup */}
            <div className="border border-[#141414] bg-white p-6">
              <h2 className="font-serif italic text-lg mb-4">Lookup & Frequency</h2>
              <div className="relative mb-6">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30" />
                <input 
                  type="text" 
                  placeholder="Search entities..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-[#F5F5F3] border border-[#141414] focus:outline-none focus:ring-1 focus:ring-[#141414] font-mono text-sm"
                />
                <AnimatePresence>
                  {searchResults.length > 0 && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute top-full left-0 right-0 mt-2 bg-white border border-[#141414] shadow-xl z-20"
                    >
                      {searchResults.map((res, i) => (
                        <div 
                          key={i}
                          className="p-3 border-b border-[#141414]/10 hover:bg-[#141414] hover:text-[#E4E3E0] cursor-pointer flex justify-between items-center"
                          onClick={() => { setSelectedEntity(res.vards); setModalType("action"); setSearchTerm(""); setSearchResults([]); }}
                        >
                          <span className="font-mono text-sm">{res.vards}</span>
                          <span className="text-xs opacity-50">{res.skaits}</span>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-[#141414]/10 rounded-lg">
                <span className="text-6xl font-mono tracking-tighter mb-2">
                  {selectedEntity ? (counts.find(c => c.vards === selectedEntity)?.skaits || 0) : "0"}
                </span>
                <span className="font-serif italic text-xs uppercase tracking-widest opacity-50">Occurrences</span>
                <button 
                  className="mt-6 flex items-center gap-2 px-6 py-2 bg-[#141414] text-[#E4E3E0] hover:bg-[#333] transition-all text-xs uppercase tracking-widest rounded-full"
                >
                  <Download className="w-4 h-4" /> Export Report
                </button>
              </div>
            </div>

            {/* Frequency Table */}
            <div className="border border-[#141414] bg-white overflow-hidden flex flex-col h-[400px]">
              <div className="p-4 border-b border-[#141414] bg-[#F5F5F3] flex justify-between items-center">
                <h2 className="font-serif italic">Top Entities</h2>
                <div className="flex gap-4 text-[10px] uppercase tracking-widest font-bold">
                  <button onClick={() => toggleSort("vards")} className={sort.column === "vards" ? "underline" : "opacity-30"}>Name</button>
                  <button onClick={() => toggleSort("skaits")} className={sort.column === "skaits" ? "underline" : "opacity-30"}>Count</button>
                </div>
              </div>
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse">
                  <tbody>
                    {counts.map((row, idx) => (
                      <tr key={idx} className="border-b border-[#141414]/10 hover:bg-[#141414]/5 transition-colors">
                        <td className="p-3 font-mono text-xs">{row.vards}</td>
                        <td className="p-3 font-mono text-xs text-right opacity-50">{row.skaits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Modals */}
      <AnimatePresence>
        {modalType && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#141414]/80 backdrop-blur-sm"
              onClick={() => setModalType(null)}
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-[#E4E3E0] border border-[#141414] p-8 shadow-2xl"
            >
              <h3 className="font-serif italic text-2xl mb-2">{selectedEntity}</h3>
              <p className="text-xs uppercase tracking-widest opacity-50 mb-8">Choose an action for this entity</p>

              {modalType === "action" && (
                <div className="grid grid-cols-1 gap-3">
                  <button 
                    onClick={() => setModalType("correct")}
                    className="flex items-center justify-between p-4 border border-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="font-medium">Correct Form</span>
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all" />
                  </button>
                  <button 
                    onClick={() => handleAction("invalid", { word: selectedEntity })}
                    className="flex items-center justify-between p-4 border border-[#141414] hover:bg-red-500 hover:text-white transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <XCircle className="w-5 h-5" />
                      <span className="font-medium">Invalid / Blacklist</span>
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all" />
                  </button>
                  <button 
                    onClick={() => setModalType("dictionary")}
                    className="flex items-center justify-between p-4 border border-[#141414] hover:bg-[#141414] hover:text-[#E4E3E0] transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen className="w-5 h-5" />
                      <span className="font-medium">Add to Dictionary</span>
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all" />
                  </button>
                  <button 
                    onClick={() => setModalType(null)}
                    className="mt-4 py-2 text-xs uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {(modalType === "correct" || modalType === "dictionary") && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest font-bold mb-2 opacity-50">
                      {modalType === "correct" ? "Corrected Spelling" : "Latvian Translation"}
                    </label>
                    <input 
                      autoFocus
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder={modalType === "correct" ? "Enter correct form..." : "Enter translation..."}
                      className="w-full px-4 py-3 bg-white border border-[#141414] focus:outline-none font-mono text-sm"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          if (modalType === "correct") handleAction("correct", { original_word: selectedEntity, correct_word: inputValue });
                          else handleAction("dictionary", { original_word: selectedEntity, latvian_word: inputValue });
                        }
                      }}
                    />
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setModalType("action")}
                      className="flex-1 py-3 border border-[#141414] hover:bg-black/5 transition-all text-xs uppercase tracking-widest"
                    >
                      Back
                    </button>
                    <button 
                      onClick={() => {
                        if (modalType === "correct") handleAction("correct", { original_word: selectedEntity, correct_word: inputValue });
                        else handleAction("dictionary", { original_word: selectedEntity, latvian_word: inputValue });
                      }}
                      className="flex-1 py-3 bg-[#141414] text-[#E4E3E0] hover:bg-[#333] transition-all text-xs uppercase tracking-widest"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
