import React, { useCallback, useEffect, useState } from "react";
import { api, SUBJECT_COLORS, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { Plus, Trash2, BookOpen } from "lucide-react";

export default function Corsi() {
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ name: "", color: SUBJECT_COLORS[0], cfu: 6, year: 1, semester: 1 });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const res = await api.get("/courses");
    setCourses(res.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Inserisci il nome del corso");
    setLoading(true);
    try {
      await api.post("/courses", form);
      toast.success("Corso creato");
      setForm({ ...form, name: "" });
      await load();
    } catch (err) {
      toast.error("Errore nella creazione");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Eliminare questo corso?")) return;
    await api.delete(`/courses/${id}`);
    toast.success("Corso eliminato");
    load();
  };

  return (
    <div className="space-y-8 animate-fade-up" data-testid="corsi-page">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-1 font-semibold uppercase tracking-wider">I tuoi corsi</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700">Materie & colori</h1>
          <p className="mt-2 text-[#5C6658] max-w-xl">Assegna un colore distintivo a ogni materia. Sarà usato in calendario, quiz e flashcard.</p>
        </div>
        <img src={ASSETS.leaf} alt="" className="w-24 animate-float opacity-80"/>
      </header>

      <form onSubmit={handleCreate} className="card-bio p-6 grid grid-cols-1 md:grid-cols-6 gap-3" data-testid="course-form">
        <input
          type="text" placeholder="Nome corso (es. Botanica)"
          className="md:col-span-2 px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 focus:outline-none focus:ring-2 focus:ring-leaf-400"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          data-testid="course-name-input"
        />
        <input type="number" min="1" max="20" placeholder="CFU" className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 focus:outline-none focus:ring-2 focus:ring-leaf-400"
          value={form.cfu} onChange={(e) => setForm({ ...form, cfu: parseInt(e.target.value) || 6 })} data-testid="course-cfu-input"/>
        <select className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" value={form.year} onChange={(e) => setForm({ ...form, year: parseInt(e.target.value) })} data-testid="course-year-select">
          <option value={1}>1° anno</option><option value={2}>2° anno</option><option value={3}>3° anno</option>
        </select>
        <div className="flex items-center gap-2 px-4 py-2 rounded-2xl border border-[#E5E0D8] bg-sand-50">
          {SUBJECT_COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setForm({ ...form, color: c })}
              className={`w-6 h-6 rounded-full transition-transform ${form.color === c ? "ring-2 ring-leaf-600 scale-110" : ""}`}
              style={{ background: c }} aria-label={`color ${c}`} data-testid={`color-${c}`}/>
          ))}
        </div>
        <button type="submit" disabled={loading} className="btn-primary" data-testid="course-submit-btn">
          <Plus className="w-4 h-4"/> Aggiungi
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {courses.length === 0 && (
          <div className="col-span-full card-bio p-10 flex flex-col items-center text-center">
            <img src={ASSETS.snail} alt="" className="w-32 mb-3 animate-sway"/>
            <div className="font-display font-bold text-leaf-700 text-xl">Nessun corso ancora</div>
            <div className="text-sm text-[#5C6658] mt-1">Crea il primo corso qui sopra.</div>
          </div>
        )}
        {courses.map((c) => (
          <div key={c.id} className="card-bio p-6 relative overflow-hidden" data-testid={`course-card-${c.id}`}>
            <div className="absolute top-0 left-0 right-0 h-2" style={{ background: c.color }}/>
            <div className="flex items-start justify-between gap-3 mt-2">
              <div>
                <div className="font-display font-bold text-xl text-leaf-700">{c.name}</div>
                <div className="text-xs text-[#5C6658] mt-1">{c.cfu} CFU · {c.year}° anno · sem. {c.semester}</div>
              </div>
              <BookOpen className="w-5 h-5 text-leaf-400"/>
            </div>
            <button onClick={() => handleDelete(c.id)} className="mt-4 text-xs text-clay-500 hover:text-clay-600 inline-flex items-center gap-1" data-testid={`delete-course-${c.id}`}>
              <Trash2 className="w-3.5 h-3.5"/> Elimina
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
