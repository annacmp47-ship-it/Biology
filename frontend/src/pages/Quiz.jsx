import React, { useCallback, useEffect, useState } from "react";
import { api, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { BrainCircuit, Trash2, Loader2, Sparkles } from "lucide-react";

export default function Quiz() {
  const [quizzes, setQuizzes] = useState([]);
  const [docs, setDocs] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ document_id: "", course_id: "", num_questions: 8, mc: true, tf: true, open: true });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const [q, d, c] = await Promise.all([api.get("/quizzes"), api.get("/documents"), api.get("/courses")]);
    setQuizzes(q.data); setDocs(d.data); setCourses(c.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    const types = [form.mc && "multiple_choice", form.tf && "true_false", form.open && "open"].filter(Boolean);
    if (!types.length) return toast.error("Seleziona almeno un tipo di domanda");
    if (!form.document_id && !form.course_id) return toast.error("Seleziona un documento o un corso");
    setLoading(true);
    try {
      await api.post("/quizzes/generate", {
        document_id: form.document_id || null,
        course_id: form.document_id ? null : (form.course_id || null),
        num_questions: form.num_questions,
        types,
      });
      toast.success("Quiz creato!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Errore");
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Eliminare?")) return;
    await api.delete(`/quizzes/${id}`);
    load();
  };

  return (
    <div className="space-y-8 animate-fade-up" data-testid="quiz-page">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-1 font-semibold uppercase tracking-wider">Esercitati</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700">Quiz</h1>
          <p className="mt-2 text-[#5C6658] max-w-xl">Risposte multiple, vero/falso e aperte — generati dai tuoi appunti.</p>
        </div>
        <img src={ASSETS.frog} alt="" className="w-24 animate-sway"/>
      </header>

      <form onSubmit={handleGenerate} className="card-bio p-6 space-y-4" data-testid="quiz-form">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select value={form.document_id} onChange={(e) => setForm({ ...form, document_id: e.target.value, course_id: "" })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="quiz-doc-select">
            <option value="">Da documento (opzionale)</option>
            {docs.map((d) => (<option key={d.id} value={d.id}>{d.title}</option>))}
          </select>
          <select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value, document_id: "" })} disabled={!!form.document_id} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 disabled:opacity-50" data-testid="quiz-course-select">
            <option value="">...oppure dal corso intero</option>
            {courses.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
          <input type="number" min="3" max="20" value={form.num_questions} onChange={(e) => setForm({ ...form, num_questions: parseInt(e.target.value) || 8 })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="quiz-num-input"/>
        </div>
        <div className="flex flex-wrap gap-3">
          {[{ k: "mc", l: "Risposte multiple" }, { k: "tf", l: "Vero/Falso" }, { k: "open", l: "Risposte aperte" }].map((t) => (
            <label key={t.k} className={`pill cursor-pointer border ${form[t.k] ? "bg-leaf-100 text-leaf-700 border-leaf-200" : "bg-white border-[#E5E0D8] text-[#5C6658]"}`}>
              <input type="checkbox" className="hidden" checked={form[t.k]} onChange={(e) => setForm({ ...form, [t.k]: e.target.checked })} data-testid={`quiz-type-${t.k}`}/>
              {t.l}
            </label>
          ))}
        </div>
        <button type="submit" disabled={loading} className="btn-primary" data-testid="quiz-generate-btn">
          {loading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Sparkles className="w-4 h-4"/>} Genera quiz
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {quizzes.length === 0 && (
          <div className="col-span-full card-bio p-10 flex flex-col items-center text-center">
            <img src={ASSETS.snail} alt="" className="w-32 mb-3 animate-sway"/>
            <div className="font-display font-bold text-leaf-700 text-xl">Nessun quiz ancora</div>
          </div>
        )}
        {quizzes.map((q) => (
          <Link key={q.id} to={`/quiz/${q.id}`} className="card-bio p-6 block" data-testid={`quiz-card-${q.id}`}>
            <BrainCircuit className="w-7 h-7 text-clay-400 mb-3"/>
            <div className="font-display font-bold text-lg text-leaf-700 line-clamp-2">{q.title}</div>
            <div className="text-xs text-[#5C6658] mt-1">{q.questions?.length || 0} domande · {new Date(q.created_at).toLocaleDateString("it-IT")}</div>
            <button onClick={(e) => { e.preventDefault(); handleDelete(q.id); }} className="mt-3 text-xs text-clay-500 hover:text-clay-600 inline-flex items-center gap-1"><Trash2 className="w-3 h-3"/> Elimina</button>
          </Link>
        ))}
      </div>
    </div>
  );
}
