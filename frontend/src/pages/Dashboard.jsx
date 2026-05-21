import React, { useEffect, useState } from "react";
import { api, ASSETS } from "@/lib/api";
import { Link } from "react-router-dom";
import { CalendarDays, FileText, BrainCircuit, Layers3, BookOpen, GraduationCap, Sparkles, ArrowRight } from "lucide-react";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/dashboard");
        setData(res.data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const counts = data?.counts || {};
  const tiles = [
    { label: "Corsi", value: counts.courses || 0, to: "/corsi", icon: BookOpen, color: "bg-leaf-50 text-leaf-700" },
    { label: "Materiali", value: counts.documents || 0, to: "/materiali", icon: FileText, color: "bg-clay-50 text-clay-500" },
    { label: "Quiz", value: counts.quizzes || 0, to: "/quiz", icon: BrainCircuit, color: "bg-[#A3C4D9]/20 text-[#3a6a87]" },
    { label: "Flashcard", value: counts.flashcards || 0, to: "/flashcard", icon: Layers3, color: "bg-[#F7E1A0]/40 text-[#8a6d10]" },
  ];

  return (
    <div className="space-y-10 animate-fade-up" data-testid="dashboard-page">
      <header className="flex items-end justify-between gap-6 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-2 font-semibold uppercase tracking-wider">Benvenuta nel tuo studio</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700 tracking-tight">Buono studio,<br/>biologa <span className="text-clay-400">in erba</span>.</h1>
          <p className="mt-3 text-[#5C6658] max-w-xl">Carica gli appunti, ricevi riassunti, esercitati con quiz e flashcard e tieni il libretto sempre aggiornato.</p>
        </div>
        <img src={ASSETS.fox} alt="" className="w-28 sm:w-40 animate-float" />
      </header>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
        {tiles.map((t) => (
          <Link key={t.label} to={t.to} className="card-bio p-6 group" data-testid={`stat-${t.label.toLowerCase()}`}>
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${t.color} mb-4`}>
              <t.icon className="w-5 h-5" />
            </div>
            <div className="text-3xl font-display font-extrabold text-leaf-700">{loading ? "—" : t.value}</div>
            <div className="text-sm text-[#5C6658] mt-1 flex items-center gap-1">{t.label} <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity"/></div>
          </Link>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-bio p-7 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display font-bold text-2xl text-leaf-700 flex items-center gap-2"><Sparkles className="w-5 h-5 text-clay-400"/> Da studiare oggi</h2>
            <Link to="/calendario" className="text-sm text-leaf-600 hover:underline">Vai al calendario</Link>
          </div>
          {data?.today_tasks?.length ? (
            <ul className="space-y-3">
              {data.today_tasks.map((t, i) => (
                <li key={i} className="flex items-center gap-3 p-3 rounded-2xl bg-sand-50 border border-[#E5E0D8]" data-testid={`today-task-${i}`}>
                  <span className="w-3 h-3 rounded-full" style={{ background: t.course_color }} />
                  <span className="font-semibold text-leaf-700">{t.topic}</span>
                  <span className="text-xs text-[#5C6658] ml-auto">{t.course_name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-4 p-6 bg-sand-50 rounded-2xl">
              <img src={ASSETS.frog} alt="" className="w-20 animate-sway"/>
              <div>
                <div className="font-display font-bold text-leaf-700">Nessun argomento per oggi</div>
                <div className="text-sm text-[#5C6658] mt-1">Aggiungi un esame in calendario per generare il piano studio.</div>
              </div>
            </div>
          )}
        </div>

        <div className="card-bio p-7">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display font-bold text-2xl text-leaf-700 flex items-center gap-2"><CalendarDays className="w-5 h-5 text-clay-400"/> Prossimi esami</h2>
          </div>
          {data?.upcoming_events?.length ? (
            <ul className="space-y-3">
              {data.upcoming_events.map((e) => (
                <li key={e.id} className="flex items-center gap-3 p-3 rounded-2xl border border-[#E5E0D8]">
                  <span className="w-3 h-3 rounded-full" style={{ background: e.course_color }} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-leaf-700 truncate">{e.course_name}</div>
                    <div className="text-xs text-[#5C6658]">{new Date(e.exam_date).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-sm text-[#5C6658]">Nessun esame in programma.</div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/materiali" className="card-bio p-6 flex items-center gap-4">
          <FileText className="w-7 h-7 text-leaf-600"/>
          <div><div className="font-display font-bold text-leaf-700">Carica appunti</div><div className="text-xs text-[#5C6658]">PDF, DOCX, TXT → riassunto</div></div>
        </Link>
        <Link to="/quiz" className="card-bio p-6 flex items-center gap-4">
          <BrainCircuit className="w-7 h-7 text-clay-400"/>
          <div><div className="font-display font-bold text-leaf-700">Genera quiz</div><div className="text-xs text-[#5C6658]">multipla, V/F, aperte</div></div>
        </Link>
        <Link to="/libretto" className="card-bio p-6 flex items-center gap-4">
          <GraduationCap className="w-7 h-7 text-[#3a6a87]"/>
          <div><div className="font-display font-bold text-leaf-700">Libretto & media</div><div className="text-xs text-[#5C6658]">Tutti gli esami, grafico media</div></div>
        </Link>
      </section>
    </div>
  );
}
