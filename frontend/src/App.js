import "@/App.css";
import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Corsi from "@/pages/Corsi";
import Materiali from "@/pages/Materiali";
import DocumentoDetail from "@/pages/DocumentoDetail";
import Calendario from "@/pages/Calendario";
import Quiz from "@/pages/Quiz";
import QuizDetail from "@/pages/QuizDetail";
import Flashcard from "@/pages/Flashcard";
import FlashcardDetail from "@/pages/FlashcardDetail";
import Libretto from "@/pages/Libretto";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/corsi" element={<Corsi />} />
            <Route path="/materiali" element={<Materiali />} />
            <Route path="/materiali/:id" element={<DocumentoDetail />} />
            <Route path="/calendario" element={<Calendario />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/quiz/:id" element={<QuizDetail />} />
            <Route path="/flashcard" element={<Flashcard />} />
            <Route path="/flashcard/:id" element={<FlashcardDetail />} />
            <Route path="/libretto" element={<Libretto />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
