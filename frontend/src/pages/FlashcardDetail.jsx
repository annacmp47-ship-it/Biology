import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, ASSETS } from "@/lib/api";
import { ArrowLeft, ChevronLeft, ChevronRight, RotateCw } from "lucide-react";

export default function FlashcardDetail() {
  const { id } = useParams();
  const [deck, setDeck] = useState(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    api.get(`/flashcards/${id}`).then((r) => setDeck(r.data));
  }, [id]);

  if (!deck) return <div className="text-[#5C6658]">Caricamento...</div>;
  const card = deck.cards?.[idx];
  if (!card) return <div className="text-[#5C6658]">Nessuna carta.</div>;

  const prev = () => { setIdx((i) => (i - 1 + deck.cards.length) % deck.cards.length); setFlipped(false); };
  const next = () => { setIdx((i) => (i + 1) % deck.cards.length); setFlipped(false); };

  return (
    <div className="space-y-6 animate-fade-up" data-testid="flashcard-detail">
      <Link to="/flashcard" className="inline-flex items-center gap-2 text-leaf-600 hover:underline"><ArrowLeft className="w-4 h-4"/> Flashcard</Link>
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-leaf-700">{deck.title}</h1>
          <div className="text-xs text-[#5C6658] mt-2">Carta {idx + 1} di {deck.cards.length}</div>
        </div>
        <img src={ASSETS.snail} alt="" className="w-20 animate-sway"/>
      </header>

      <div className="flex flex-col items-center gap-6">
        <button onClick={() => setFlipped(!flipped)} className="relative w-full max-w-2xl aspect-[4/3] perspective-1000 group" style={{ perspective: "1000px" }} data-testid="flashcard-flip">
          <div className={`relative w-full h-full transition-transform duration-500 ${flipped ? "[transform:rotateY(180deg)]" : ""}`} style={{ transformStyle: "preserve-3d" }}>
            {/* front */}
            <div className="absolute inset-0 card-bio p-8 flex items-center justify-center text-center [backface-visibility:hidden]" data-testid="flashcard-front">
              <div>
                <div className="text-xs text-[#5C6658] uppercase tracking-wider mb-3">Domanda</div>
                <div className="font-display font-bold text-2xl text-leaf-700">{card.front}</div>
                <div className="text-xs text-[#5C6658] mt-6">Tocca per girare</div>
              </div>
            </div>
            {/* back */}
            <div className="absolute inset-0 card-bio p-8 flex items-center justify-center text-center bg-leaf-50 [transform:rotateY(180deg)] [backface-visibility:hidden]" data-testid="flashcard-back">
              <div>
                <div className="text-xs text-leaf-600 uppercase tracking-wider mb-3">Risposta</div>
                <div className="font-body text-lg text-[#2D332A]">{card.back}</div>
              </div>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-4">
          <button onClick={prev} className="btn-ghost border border-leaf-200" data-testid="prev-card-btn"><ChevronLeft className="w-4 h-4"/> Precedente</button>
          <button onClick={() => setFlipped(!flipped)} className="btn-primary" data-testid="flip-card-btn"><RotateCw className="w-4 h-4"/> Gira</button>
          <button onClick={next} className="btn-ghost border border-leaf-200" data-testid="next-card-btn">Successiva <ChevronRight className="w-4 h-4"/></button>
        </div>
      </div>
    </div>
  );
}
