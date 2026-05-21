import React, { useCallback, useEffect, useState } from "react";
import { api, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { Plus, Trash2, GraduationCap, Check, Edit2, X, Save } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

export default function Libretto() {
  const [exams, setExams] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState({ name: "", cfu: 6, year: 1, semester: 1 });
  const [editing, setEditing] = useState(null);
  const [editData, setEditData] = useState({});

  const load = useCallback(async () => {
    const [e, s] = await Promise.all([api.get("/exams"), api.get("/exams/stats")]);
    setExams(e.data); setStats(s.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Nome esame obbligatorio");
    await api.post("/exams", form);
    setForm({ name: "", cfu: 6, year: 1, semester: 1 });
    toast.success("Esame aggiunto");
    load();
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Eliminare?")) return;
    await api.delete(`/exams/${id}`); load();
  };

  const startEdit = (e) => {
    setEditing(e.id);
    setEditData({
      name: e.name, cfu: e.cfu, year: e.year, semester: e.semester,
      is_passed: e.is_passed, grade: e.grade || 30, lode: e.lode, date_passed: e.date_passed || "",
    });
  };

  const saveEdit = async (id) => {
    await api.patch(`/exams/${id}`, editData);
    setEditing(null);
    toast.success("Aggiornato");
    load();
  };

  const togglePassed = async (e) => {
    const newState = !e.is_passed;
    await api.patch(`/exams/${e.id}`, {
      is_passed: newState,
      grade: newState ? (e.grade || 30) : null,
      date_passed: newState ? (e.date_passed || new Date().toISOString().slice(0, 10)) : null,
    });
    load();
  };

  // Build chart data: running weighted average over time
  const chartData = (() => {
    if (!stats?.items?.length) return [];
    const data = [];
    let weighted = 0, cfu = 0;
    stats.items.forEach((it) => {
      const eff = it.lode ? 30 : it.grade;
      weighted += eff * it.cfu;
      cfu += it.cfu;
      data.push({
        name: it.name.slice(0, 14),
        media: cfu ? Math.round((weighted / cfu) * 100) / 100 : 0,
        voto: eff,
        date: it.date_passed,
      });
    });
    return data;
  })();

  const byYear = [1, 2, 3].map((y) => ({ year: y, items: exams.filter((e) => e.year === y) }));

  return (
    <div className="space-y-8 animate-fade-up" data-testid="libretto-page">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-1 font-semibold uppercase tracking-wider">Il tuo libretto</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700">Libretto Universitario</h1>
          <p className="mt-2 text-[#5C6658] max-w-xl">Inserisci tutti gli esami del piano di studi, segna quelli dati e visualizza la tua media.</p>
        </div>
        <img src={ASSETS.fox} alt="" className="w-28 animate-float"/>
      </header>

      {/* Stats cards */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-bio p-6"><div className="text-xs text-[#5C6658] uppercase tracking-wider">Media aritmetica</div><div className="font-display font-extrabold text-3xl text-leaf-700 mt-1" data-testid="stat-avg">{stats?.average?.toFixed(2) || "—"}</div></div>
        <div className="card-bio p-6"><div className="text-xs text-[#5C6658] uppercase tracking-wider">Media ponderata</div><div className="font-display font-extrabold text-3xl text-leaf-700 mt-1" data-testid="stat-wavg">{stats?.weighted_average?.toFixed(2) || "—"}</div></div>
        <div className="card-bio p-6"><div className="text-xs text-[#5C6658] uppercase tracking-wider">CFU acquisiti</div><div className="font-display font-extrabold text-3xl text-leaf-700 mt-1" data-testid="stat-cfu">{stats?.total_cfu || 0}</div></div>
        <div className="card-bio p-6"><div className="text-xs text-[#5C6658] uppercase tracking-wider">Base laurea (su 110)</div><div className="font-display font-extrabold text-3xl text-clay-400 mt-1" data-testid="stat-base">{stats?.graduation_base?.toFixed(1) || "—"}</div></div>
      </section>

      {/* Chart */}
      <div className="card-bio p-6">
        <h2 className="font-display font-bold text-2xl text-leaf-700 mb-4">Andamento media</h2>
        {chartData.length === 0 ? (
          <div className="flex items-center gap-4 p-6 bg-sand-50 rounded-2xl">
            <img src={ASSETS.frog} alt="" className="w-20 animate-sway"/>
            <div className="text-[#5C6658]">Segna almeno un esame come "dato" per vedere il grafico.</div>
          </div>
        ) : (
          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D8"/>
                <XAxis dataKey="name" stroke="#5C6658" fontSize={11}/>
                <YAxis domain={[18, 30]} stroke="#5C6658" fontSize={11}/>
                <Tooltip contentStyle={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #E5E0D8" }}/>
                <ReferenceLine y={stats?.weighted_average} stroke="#D9734E" strokeDasharray="5 5" label={{ value: "Media", fill: "#D9734E", fontSize: 11 }}/>
                <Line type="monotone" dataKey="voto" stroke="#A7D4B6" strokeWidth={2} dot={{ r: 4, fill: "#A7D4B6" }}/>
                <Line type="monotone" dataKey="media" stroke="#4A6741" strokeWidth={3} dot={{ r: 5, fill: "#4A6741" }}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Add exam */}
      <form onSubmit={handleCreate} className="card-bio p-6 grid grid-cols-1 md:grid-cols-5 gap-3" data-testid="exam-form">
        <input type="text" placeholder="Nome esame" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="md:col-span-2 px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="exam-name-input"/>
        <input type="number" min="1" max="20" value={form.cfu} onChange={(e) => setForm({ ...form, cfu: parseInt(e.target.value) || 6 })} placeholder="CFU" className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="exam-cfu-input"/>
        <select value={form.year} onChange={(e) => setForm({ ...form, year: parseInt(e.target.value) })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="exam-year-select">
          <option value={1}>1° anno</option><option value={2}>2° anno</option><option value={3}>3° anno</option>
        </select>
        <button type="submit" className="btn-primary" data-testid="exam-submit-btn"><Plus className="w-4 h-4"/> Aggiungi</button>
      </form>

      {/* Exam list by year */}
      <div className="space-y-6">
        {byYear.map(({ year, items }) => (
          <div key={year}>
            <h3 className="font-display font-bold text-xl text-leaf-700 mb-3">{year}° anno <span className="text-sm text-[#5C6658] font-normal">({items.length} esami)</span></h3>
            <div className="space-y-2">
              {items.length === 0 && <div className="text-sm text-[#5C6658] pl-2">Nessun esame.</div>}
              {items.map((e) => (
                <div key={e.id} className="card-bio p-4" data-testid={`exam-${e.id}`}>
                  {editing === e.id ? (
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-2 items-center">
                      <input value={editData.name} onChange={(ev) => setEditData({ ...editData, name: ev.target.value })} className="md:col-span-2 px-3 py-2 rounded-xl border border-[#E5E0D8] bg-sand-50 text-sm"/>
                      <input type="number" value={editData.cfu} onChange={(ev) => setEditData({ ...editData, cfu: parseInt(ev.target.value) || 0 })} className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-sand-50 text-sm" placeholder="CFU"/>
                      <select value={editData.year} onChange={(ev) => setEditData({ ...editData, year: parseInt(ev.target.value) })} className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-sand-50 text-sm">
                        <option value={1}>1°</option><option value={2}>2°</option><option value={3}>3°</option>
                      </select>
                      {editData.is_passed && <input type="number" min="18" max="30" value={editData.grade} onChange={(ev) => setEditData({ ...editData, grade: parseInt(ev.target.value) || 0 })} className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-sand-50 text-sm" placeholder="Voto"/>}
                      {editData.is_passed && <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={editData.lode} onChange={(ev) => setEditData({ ...editData, lode: ev.target.checked })}/> e lode</label>}
                      {editData.is_passed && <input type="date" value={editData.date_passed || ""} onChange={(ev) => setEditData({ ...editData, date_passed: ev.target.value })} className="px-3 py-2 rounded-xl border border-[#E5E0D8] bg-sand-50 text-sm md:col-span-2"/>}
                      <div className="flex gap-2 md:col-span-6">
                        <button onClick={() => saveEdit(e.id)} className="btn-primary"><Save className="w-4 h-4"/> Salva</button>
                        <button onClick={() => setEditing(null)} className="btn-ghost border border-[#E5E0D8]"><X className="w-4 h-4"/> Annulla</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 flex-wrap">
                      <button onClick={() => togglePassed(e)} className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${e.is_passed ? "bg-leaf-600 text-white" : "bg-sand-100 border border-[#E5E0D8]"}`} data-testid={`toggle-passed-${e.id}`}>
                        {e.is_passed && <Check className="w-4 h-4"/>}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-leaf-700">{e.name}</div>
                        <div className="text-xs text-[#5C6658]">{e.cfu} CFU{e.is_passed && e.date_passed ? ` · ${new Date(e.date_passed).toLocaleDateString("it-IT")}` : ""}</div>
                      </div>
                      {e.is_passed && (
                        <div className="px-3 py-1.5 rounded-full bg-leaf-100 text-leaf-700 font-display font-bold text-sm">
                          {e.grade}{e.lode && <span className="text-clay-400 ml-1">L</span>}
                        </div>
                      )}
                      <button onClick={() => startEdit(e)} className="text-[#5C6658] hover:text-leaf-700 p-2" data-testid={`edit-exam-${e.id}`}><Edit2 className="w-4 h-4"/></button>
                      <button onClick={() => handleDelete(e.id)} className="text-clay-500 hover:text-clay-600 p-2" data-testid={`delete-exam-${e.id}`}><Trash2 className="w-4 h-4"/></button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {exams.length === 0 && (
        <div className="card-bio p-10 flex flex-col items-center text-center">
          <GraduationCap className="w-16 h-16 text-leaf-300 mb-3"/>
          <div className="font-display font-bold text-leaf-700 text-xl">Costruisci il tuo libretto</div>
          <div className="text-sm text-[#5C6658] mt-1">Inserisci tutti gli esami dei tre anni di laurea qui sopra.</div>
        </div>
      )}
    </div>
  );
}
