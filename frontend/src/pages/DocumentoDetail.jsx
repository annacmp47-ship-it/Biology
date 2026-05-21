import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { ArrowLeft, BrainCircuit, Layers3, Loader2, Sparkles } from "lucide-react";

// Tiny markdown renderer (handles ## headings, ### subheadings, **bold**, lists, paragraphs)
function MD({ text }) {
  if (!text) return null;
  const blocks = text.split(/\n\n+/);
  const renderInline = (s) => {
    // bold
    const parts = s.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((p, i) =>
      p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <React.Fragment key={i}>{p}</React.Fragment>
    );
  };
  return (
    <div className="prose-bio">
      {blocks.map((b, i) => {
        if (b.startsWith("### ")) return <h3 key={i}>{renderInline(b.slice(4))}</h3>;
        if (b.startsWith("## ")) return <h2 key={i}>{renderInline(b.slice(3))}</h2>;
        if (b.startsWith("# ")) return <h2 key={i}>{renderInline(b.slice(2))}</h2>;
        if (/^[-*]\s/m.test(b)) {
          const items = b.split(/\n/).filter((l) => l.match(/^[-*]\s/)).map((l) => l.replace(/^[-*]\s/, ""));
          return <ul key={i}>{items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ul>;
        }
        if (/^\d+\.\s/m.test(b)) {
          const items = b.split(/\n/).filter((l) => l.match(/^\d+\.\s/)).map((l) => l.replace(/^\d+\.\s/, ""));
          return <ol key={i}>{items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ol>;
        }
        return <p key={i}>{renderInline(b)}</p>;
      })}
    </div>
  );
}

export default function DocumentoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [genLoading, setGenLoading] = useState(null);

  useEffect(() => {
    api.get(`/documents/${id}`).then((r) => setDoc(r.data)).catch(() => toast.error("Documento non trovato"));
  }, [id]);

  const genQuiz = async () => {
    setGenLoading("quiz");
    try {
      const res = await api.post("/quizzes/generate", { document_id: id, num_questions: 8, types: ["multiple_choice", "true_false", "open"] });
      toast.success("Quiz generato!");
      navigate(`/quiz/${res.data.id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Errore generazione");
    } finally { setGenLoading(null); }
  };

  const genFlash = async () => {
    setGenLoading("flash");
    try {
      const res = await api.post("/flashcards/generate", { document_id: id, num_cards: 12 });
      toast.success("Flashcard generate!");
      navigate(`/flashcard/${res.data.id}`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Errore generazione");
    } finally { setGenLoading(null); }
  };

  if (!doc) return <div className="text-[#5C6658]">Caricamento...</div>;

  return (
    <div className="space-y-6 animate-fade-up" data-testid="documento-detail">
      <Link to="/materiali" className="inline-flex items-center gap-2 text-leaf-600 hover:underline"><ArrowLeft className="w-4 h-4"/> Materiali</Link>
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-leaf-700">{doc.title}</h1>
          <div className="text-xs text-[#5C6658] mt-2">{new Date(doc.created_at).toLocaleDateString("it-IT")}</div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={genQuiz} disabled={genLoading} className="btn-primary" data-testid="generate-quiz-btn">
            {genLoading === "quiz" ? <Loader2 className="w-4 h-4 animate-spin"/> : <BrainCircuit className="w-4 h-4"/>} Genera Quiz
          </button>
          <button onClick={genFlash} disabled={genLoading} className="btn-ghost border border-leaf-200" data-testid="generate-flashcards-btn">
            {genLoading === "flash" ? <Loader2 className="w-4 h-4 animate-spin"/> : <Layers3 className="w-4 h-4"/>} Genera Flashcard
          </button>
        </div>
      </header>

      {doc.topics?.length > 0 && (
        <div className="card-bio p-6">
          <div className="text-sm font-semibold text-[#5C6658] uppercase tracking-wider mb-3 flex items-center gap-2"><Sparkles className="w-4 h-4 text-clay-400"/> Argomenti chiave</div>
          <div className="flex flex-wrap gap-2">
            {doc.topics.map((t, i) => (<span key={i} className="pill bg-leaf-50 text-leaf-700 border border-leaf-100" data-testid={`topic-${i}`}>{t}</span>))}
          </div>
        </div>
      )}

      <div className="card-bio p-7 md:p-10 relative overflow-hidden">
        <img src={ASSETS.leaf} alt="" className="absolute -top-6 -right-6 w-32 opacity-20 animate-float"/>
        <h2 className="font-display font-extrabold text-2xl text-leaf-700 mb-4">Riassunto</h2>
        <MD text={doc.summary}/>
      </div>
    </div>
  );
}
