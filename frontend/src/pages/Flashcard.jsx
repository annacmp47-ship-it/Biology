import React, { useCallback, useEffect, useState } from "react";
import { api, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Layers3, Trash2, Loader2, Sparkles } from "lucide-react";

export default function Flashcard() {
  const [decks, setDecks] = useState([]);
  const [docs, setDocs] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ document_id: "", course_id: "", num_cards: 12 });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const [d, doc, c] = await Promise.all([api.get("/flashcards"), api.get("/documents"), api.get("/courses")]);
    setDecks(d.data); setDocs(doc.data); setCourses(c.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!form.document_id && !form.course_id) return toast.error("Seleziona documento o corso");
    setLoading(true);
    try {
      await api.post("/flashcards/generate", {
        document_id: form.document_id || null,
        course_id: form.document_id ? null : (form.course_id || null),
        num_cards: form.num_cards,
      });
      toast.success("Flashcard create!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Errore");
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Eliminare?")) return;
    await api.delete(`/flashcards/${id}`); load();
  };

  return (
    <div className="space-y-8 animate-fade-up" data-testid="flashcard-page">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-1 font-semibold uppercase tracking-wider">Memorizza</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700">Flashcard</h1>
          <p className="mt-2 text-[#5C6658] max-w-xl">Memorizza termini chiave, definizioni e processi con le carte generate dall'AI.</p>
        </div>
        <img src={ASSETS.snail} alt="" className="w-24 animate-float-slow"/>
      </header>

      <form onSubmit={handleGenerate} className="card-bio p-6 grid grid-cols-1 md:grid-cols-4 gap-3" data-testid="flashcard-form">
        <select value={form.document_id} onChange={(e) => setForm({ ...form, document_id: e.target.value, course_id: "" })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="flash-doc-select">
          <option value="">Da documento</option>
          {docs.map((d) => (<option key={d.id} value={d.id}>{d.title}</option>))}
        </select>
        <select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value, document_id: "" })} disabled={!!form.document_id} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 disabled:opacity-50" data-testid="flash-course-select">
          <option value="">...o dal corso</option>
          {courses.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
        <input type="number" min="4" max="30" value={form.num_cards} onChange={(e) => setForm({ ...form, num_cards: parseInt(e.target.value) || 12 })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="flash-num-input"/>
        <button type="submit" disabled={loading} className="btn-primary" data-testid="flash-generate-btn">
          {loading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Sparkles className="w-4 h-4"/>} Genera
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {decks.length === 0 && (
          <div className="col-span-full card-bio p-10 flex flex-col items-center text-center">
            <img src={ASSETS.fox} alt="" className="w-32 mb-3 animate-float"/>
            <div className="font-display font-bold text-leaf-700 text-xl">Nessun mazzo ancora</div>
          </div>
        )}
        {decks.map((d) => (
          <Link key={d.id} to={`/flashcard/${d.id}`} className="card-bio p-6 block" data-testid={`deck-card-${d.id}`}>
            <Layers3 className="w-7 h-7 text-leaf-600 mb-3"/>
            <div className="font-display font-bold text-lg text-leaf-700 line-clamp-2">{d.title}</div>
            <div className="text-xs text-[#5C6658] mt-1">{d.cards?.length || 0} carte · {new Date(d.created_at).toLocaleDateString("it-IT")}</div>
            <button onClick={(e) => { e.preventDefault(); handleDelete(d.id); }} className="mt-3 text-xs text-clay-500 hover:text-clay-600 inline-flex items-center gap-1"><Trash2 className="w-3 h-3"/> Elimina</button>
          </Link>
        ))}
      </div>
    </div>
  );
}
