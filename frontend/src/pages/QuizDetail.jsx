import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, ASSETS } from "@/lib/api";
import { ArrowLeft, Check, X, RotateCw, Sparkles } from "lucide-react";

export default function QuizDetail() {
  const { id } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    api.get(`/quizzes/${id}`).then((r) => setQuiz(r.data));
  }, [id]);

  if (!quiz) return <div className="text-[#5C6658]">Caricamento...</div>;

  const score = submitted ? quiz.questions.reduce((acc, q, i) => {
    const a = answers[i] || "";
    if (q.type === "open") return acc; // not auto-graded
    return acc + (a.trim().toLowerCase() === q.correct_answer.trim().toLowerCase() ? 1 : 0);
  }, 0) : 0;
  const autoTotal = quiz.questions.filter((q) => q.type !== "open").length;

  const reset = () => { setAnswers({}); setSubmitted(false); };

  return (
    <div className="space-y-6 animate-fade-up" data-testid="quiz-detail">
      <Link to="/quiz" className="inline-flex items-center gap-2 text-leaf-600 hover:underline"><ArrowLeft className="w-4 h-4"/> Quiz</Link>
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-leaf-700">{quiz.title}</h1>
          <div className="text-xs text-[#5C6658] mt-2">{quiz.questions.length} domande</div>
        </div>
        {submitted && (
          <div className="card-bio px-5 py-3 flex items-center gap-3" data-testid="quiz-result">
            <img src={ASSETS.frog} alt="" className="w-12"/>
            <div>
              <div className="font-display font-bold text-leaf-700">Punteggio: {score}/{autoTotal}</div>
              <div className="text-xs text-[#5C6658]">{quiz.questions.filter(q => q.type==="open").length} aperte da rivedere a mano</div>
            </div>
          </div>
        )}
      </header>

      <div className="space-y-4">
        {quiz.questions.map((q, i) => {
          const userA = answers[i] || "";
          const correct = q.correct_answer;
          const isOpen = q.type === "open";
          const isCorrect = submitted && !isOpen && userA.trim().toLowerCase() === correct.trim().toLowerCase();
          return (
            <div key={i} className="card-bio p-6" data-testid={`q-${i}`}>
              <div className="flex items-start gap-3 mb-3">
                <span className="pill bg-sand-100 text-[#5C6658] uppercase">{q.type === "multiple_choice" ? "Multipla" : q.type === "true_false" ? "V/F" : "Aperta"}</span>
                <span className="font-semibold text-leaf-700">Domanda {i + 1}</span>
              </div>
              <div className="font-semibold text-[#2D332A] mb-4">{q.question}</div>

              {q.type === "multiple_choice" && (
                <div className="space-y-2">
                  {q.options.map((opt, j) => {
                    const chosen = userA === opt;
                    const isRight = submitted && opt === correct;
                    const isWrong = submitted && chosen && opt !== correct;
                    return (
                      <button key={j} type="button" disabled={submitted}
                        onClick={() => setAnswers({ ...answers, [i]: opt })}
                        className={`w-full text-left px-4 py-3 rounded-2xl border transition-colors ${
                          isRight ? "bg-leaf-100 border-leaf-300" :
                          isWrong ? "bg-clay-50 border-clay-200" :
                          chosen ? "bg-leaf-50 border-leaf-200" : "bg-white border-[#E5E0D8] hover:bg-sand-50"
                        }`}
                        data-testid={`q-${i}-opt-${j}`}>
                        {opt}
                        {submitted && isRight && <Check className="inline w-4 h-4 ml-2 text-leaf-700"/>}
                        {submitted && isWrong && <X className="inline w-4 h-4 ml-2 text-clay-500"/>}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === "true_false" && (
                <div className="flex gap-3">
                  {["Vero", "Falso"].map((opt) => {
                    const chosen = userA === opt;
                    const isRight = submitted && opt === correct;
                    const isWrong = submitted && chosen && opt !== correct;
                    return (
                      <button key={opt} type="button" disabled={submitted}
                        onClick={() => setAnswers({ ...answers, [i]: opt })}
                        className={`px-6 py-3 rounded-full border font-semibold ${
                          isRight ? "bg-leaf-100 border-leaf-300 text-leaf-700" :
                          isWrong ? "bg-clay-50 border-clay-200 text-clay-500" :
                          chosen ? "bg-leaf-50 border-leaf-200 text-leaf-700" : "bg-white border-[#E5E0D8] hover:bg-sand-50"
                        }`}
                        data-testid={`q-${i}-${opt.toLowerCase()}`}>{opt}</button>
                    );
                  })}
                </div>
              )}

              {q.type === "open" && (
                <textarea value={userA} onChange={(e) => setAnswers({ ...answers, [i]: e.target.value })}
                  disabled={submitted}
                  placeholder="Scrivi la tua risposta..."
                  className="w-full px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 min-h-[100px]" data-testid={`q-${i}-open`}/>
              )}

              {submitted && (
                <div className="mt-4 p-4 rounded-2xl bg-sand-50 border border-[#E5E0D8] text-sm">
                  <div className="font-semibold text-leaf-700 mb-1 flex items-center gap-2"><Sparkles className="w-4 h-4 text-clay-400"/> {isOpen ? "Risposta modello" : isCorrect ? "Corretto!" : `Risposta corretta: ${correct}`}</div>
                  {isOpen && <div className="text-[#2D332A]">{correct}</div>}
                  {q.explanation && <div className="text-[#5C6658] mt-2">{q.explanation}</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end gap-3">
        {!submitted ? (
          <button onClick={() => setSubmitted(true)} className="btn-primary" data-testid="submit-quiz-btn">Controlla risposte</button>
        ) : (
          <button onClick={reset} className="btn-ghost border border-leaf-200" data-testid="reset-quiz-btn"><RotateCw className="w-4 h-4"/> Riprova</button>
        )}
      </div>
    </div>
  );
}
