# BioStudio - PRD

## Problem Statement (original, Italian)
> Crea un'app gratuita dove posso caricare file (documenti e PDF) degli appunti dell'università di scienze biologiche così che ne faccia riassunti.
> Nella stessa app crea una sezione con un calendario dove mettere tutte le date degli esami e che divida equamente gli argomenti di ciascun corso con colori diversi corrispondenti alla materia.
> Crea quiz, sia a risposta multipla, sia risposte aperte e veri o falsi.
> Crea delle flash cards in base ai file del corso caricati.
> Infine crea una sezione dove poter inserire tutti gli esami da dare durante tutti i tre anni di laurea e poter contrassegnare gli esami dati con i voti di ciascuno. Nella stessa sezione crea un grafico con la media generale di tutti gli esami.

## User Choices
- **LLM**: Claude Sonnet 4.5 (anthropic/claude-sonnet-4-5-20250929) via Emergent Universal Key
- **Auth**: nessun login (single-user personal app)
- **Lingua**: Italiano
- **Stile**: minimal animato con piante e animali

## Architecture
- Backend: FastAPI + Motor (MongoDB), single-file `/app/backend/server.py`
- Frontend: React 19 + React Router 7 + Tailwind + shadcn + Recharts
- LLM: `emergentintegrations.llm.chat.LlmChat` (anthropic/claude-sonnet-4-5-20250929)
- PDF/DOCX extraction: `pypdf` + `python-docx`
- DB: MongoDB `biostudio_db`, collections: courses, documents, exams, exam_events, quizzes, flashcards
- No auth — single anonymous user

## User Personas
- Studentessa universitaria di scienze biologiche, primo-terzo anno

## Core Requirements (static)
1. Upload file (PDF/DOCX/TXT) → riassunto markdown + topics
2. Calendario esami con piano studio auto-distribuito
3. Quiz: multiple_choice, true_false, open (generato da AI)
4. Flashcard generate da AI
5. Libretto: lista esami su 3 anni + voti + lode
6. Grafico media (aritmetica, ponderata, base di laurea)
7. Colori per materia (calendario, dashboard)

## Implemented (Feb 2026 - v1)
- [x] CRUD Corsi con colore, CFU, anno, semestre
- [x] Upload documenti (PDF/DOCX/TXT) con estrazione testo + riassunto AI markdown + topics
- [x] Generazione quiz multi-tipo (multipla, V/F, aperte) con motivazione
- [x] Generazione flashcard (front/back) con flip animation
- [x] Calendario esami con distribuzione equa argomenti (today → exam_date)
- [x] Libretto: CRUD esami, segna come passato, voto, lode, data
- [x] Stats: media aritmetica, ponderata, base laurea su 110
- [x] Grafico Recharts con andamento media e riferimento media globale
- [x] Dashboard con counts, "da studiare oggi", prossimi esami
- [x] Design botanico (foglie, volpe, rana, lumaca, Manrope/Nunito, palette leaf/clay/sand)
- [x] Responsive con bottom-nav mobile
- [x] Tests: 29/29 backend, 7/7 frontend e2e

## Backlog (P1/P2)
- P1: shadcn Calendar/Popover al posto di `<input type=date>` (consistenza UI)
- P1: data-testid mancanti sui campi inline-edit del libretto
- P1: cascade su DELETE corso (rimuovi documents/exams/events collegati)
- P1: loading skeleton su QuizDetail/FlashcardDetail durante prima fetch
- P2: cap su num_questions/num_cards (1-30)
- P2: validazione exam_date >= today
- P2: split server.py in routers (courses, documents, ai_gen, calendar, libretto)
- P2: filtro / paginazione exam-events
- P2: OCR per PDF scansionati (Tesseract o LLM vision)
- P2: condivisione mazzi flashcard / esportazione PDF riassunto
- P2: PWA + sync offline

## Next Tasks
- Eventuale aggiunta di OCR per PDF scansionati
- Possibile aggiunta di "ripeti carte sbagliate" nelle flashcard (Spaced Repetition - SM2)
