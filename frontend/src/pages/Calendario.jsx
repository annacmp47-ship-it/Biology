import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { Plus, Trash2, CalendarDays, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

function fmtISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function Calendario() {
  const [events, setEvents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ course_id: "", exam_date: "", topics: "", notes: "" });
  const [loading, setLoading] = useState(false);
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });

  const load = useCallback(async () => {
    const [e, c] = await Promise.all([api.get("/exam-events"), api.get("/courses")]);
    setEvents(e.data); setCourses(c.data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.course_id || !form.exam_date) return toast.error("Compila corso e data");
    setLoading(true);
    try {
      const topicsArr = form.topics.split("\n").map((s) => s.trim()).filter(Boolean);
      await api.post("/exam-events", {
        course_id: form.course_id, exam_date: form.exam_date,
        topics: topicsArr, notes: form.notes, auto_plan: true,
      });
      toast.success("Esame aggiunto, piano studio generato!");
      setForm({ course_id: "", exam_date: "", topics: "", notes: "" });
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Errore");
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Eliminare?")) return;
    await api.delete(`/exam-events/${id}`);
    load();
  };

  // Calendar grid
  const grid = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const startWeekDay = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(month.getFullYear(), month.getMonth(), d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [month]);

  // Map ISO date -> events of that day (exam or study tasks)
  const dayMap = useMemo(() => {
    const m = {};
    events.forEach((e) => {
      (m[e.exam_date] ||= []).push({ kind: "exam", event: e });
      e.study_plan?.forEach((s) => { (m[s.study_date] ||= []).push({ kind: "study", event: e, topic: s.topic }); });
    });
    return m;
  }, [events]);

  const monthName = month.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  const todayISO = fmtISO(new Date());

  return (
    <div className="space-y-8 animate-fade-up" data-testid="calendario-page">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-1 font-semibold uppercase tracking-wider">Pianificazione esami</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700">Calendario</h1>
          <p className="mt-2 text-[#5C6658] max-w-xl">Aggiungi una data esame e gli argomenti. Verranno distribuiti equamente tra oggi e l'esame.</p>
        </div>
        <img src={ASSETS.fox} alt="" className="w-28 animate-float"/>
      </header>

      <form onSubmit={handleCreate} className="card-bio p-6 grid grid-cols-1 md:grid-cols-4 gap-3" data-testid="event-form">
        <select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="event-course-select">
          <option value="">Seleziona corso</option>
          {courses.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
        <input type="date" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50" data-testid="event-date-input"/>
        <textarea placeholder="Argomenti (uno per riga). Lascia vuoto per usare quelli dai materiali del corso." value={form.topics} onChange={(e) => setForm({ ...form, topics: e.target.value })} className="md:col-span-2 px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 min-h-[80px]" data-testid="event-topics-input"/>
        <input type="text" placeholder="Note (facoltative)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="md:col-span-3 px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50"/>
        <button type="submit" disabled={loading} className="btn-primary md:col-span-1" data-testid="event-submit-btn">
          {loading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Plus className="w-4 h-4"/>} Aggiungi esame
        </button>
      </form>

      {/* Calendar */}
      <div className="card-bio p-6">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="p-2 rounded-full hover:bg-sand-100" data-testid="cal-prev"><ChevronLeft className="w-5 h-5"/></button>
          <div className="font-display font-bold text-xl text-leaf-700 capitalize">{monthName}</div>
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="p-2 rounded-full hover:bg-sand-100" data-testid="cal-next"><ChevronRight className="w-5 h-5"/></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#5C6658] mb-2">
          {["Lun","Mar","Mer","Gio","Ven","Sab","Dom"].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {grid.map((d, i) => {
            if (!d) return <div key={i} className="aspect-square"/>;
            const iso = fmtISO(d);
            const items = dayMap[iso] || [];
            const exams = items.filter((it) => it.kind === "exam");
            const studies = items.filter((it) => it.kind === "study");
            const isToday = iso === todayISO;
            return (
              <div key={i} className={`aspect-square rounded-xl p-1.5 border ${isToday ? "border-leaf-500 bg-leaf-50" : "border-[#E5E0D8] bg-white"} flex flex-col text-left text-[10px] overflow-hidden`} data-testid={`day-${iso}`}>
                <div className={`font-semibold ${isToday ? "text-leaf-700" : "text-[#2D332A]"}`}>{d.getDate()}</div>
                <div className="flex flex-wrap gap-0.5 mt-0.5">
                  {exams.map((e, j) => (
                    <span key={`e${j}`} className="px-1 py-0.5 rounded text-white text-[9px] font-bold truncate" style={{ background: e.event.course_color, color: "#2D332A" }} title={`Esame: ${e.event.course_name}`}>📌 {e.event.course_name.slice(0,8)}</span>
                  ))}
                  {studies.slice(0, 2).map((s, j) => (
                    <span key={`s${j}`} className="px-1 py-0.5 rounded text-[9px] truncate" style={{ background: s.event.course_color + "80" }} title={`${s.event.course_name}: ${s.topic}`}>{s.topic.slice(0,10)}</span>
                  ))}
                  {studies.length > 2 && <span className="text-[9px] text-[#5C6658]">+{studies.length - 2}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Events list */}
      <div className="space-y-3">
        <h2 className="font-display font-bold text-2xl text-leaf-700">Esami in programma</h2>
        {events.length === 0 && <div className="card-bio p-6 text-[#5C6658]">Nessun esame ancora. Aggiungine uno qui sopra.</div>}
        {events.map((e) => (
          <div key={e.id} className="card-bio p-6" data-testid={`event-${e.id}`}>
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full" style={{ background: e.course_color }}/>
                <div>
                  <div className="font-display font-bold text-lg text-leaf-700">{e.course_name}</div>
                  <div className="text-xs text-[#5C6658] flex items-center gap-1 mt-0.5"><CalendarDays className="w-3 h-3"/> {new Date(e.exam_date).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
                </div>
              </div>
              <button onClick={() => handleDelete(e.id)} className="text-xs text-clay-500 hover:text-clay-600 inline-flex items-center gap-1"><Trash2 className="w-3 h-3"/> Rimuovi</button>
            </div>
            {e.study_plan?.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold text-[#5C6658] uppercase tracking-wider mb-2">Piano studio</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {e.study_plan.map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <span className="text-xs text-[#5C6658] w-24 flex-shrink-0">{new Date(s.study_date).toLocaleDateString("it-IT", { day: "2-digit", month: "short" })}</span>
                      <span className="font-medium text-leaf-700">{s.topic}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
