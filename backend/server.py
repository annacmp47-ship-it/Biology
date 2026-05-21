from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Form
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import re
import asyncio
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, date, timezone, timedelta
from io import BytesIO

from pypdf import PdfReader
import docx as docx_lib

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
LLM_MODEL = ("anthropic", "claude-sonnet-4-5-20250929")

app = FastAPI(title="BioStudio API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ============================ MODELS ============================

class Course(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    color: str = "#A7D4B6"
    cfu: int = 6
    year: int = 1
    semester: int = 1
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class CourseCreate(BaseModel):
    name: str
    color: str = "#A7D4B6"
    cfu: int = 6
    year: int = 1
    semester: int = 1

class CourseUpdate(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None
    cfu: Optional[int] = None
    year: Optional[int] = None
    semester: Optional[int] = None


class Document(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    course_id: Optional[str] = None
    title: str
    filename: str
    text: str = ""
    summary: str = ""
    topics: List[str] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class Exam(BaseModel):
    """Libretto - lista esami da dare/dati"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    cfu: int = 6
    year: int = 1
    semester: int = 1
    course_id: Optional[str] = None
    is_passed: bool = False
    grade: Optional[int] = None  # 18-30
    lode: bool = False
    date_passed: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ExamCreate(BaseModel):
    name: str
    cfu: int = 6
    year: int = 1
    semester: int = 1
    course_id: Optional[str] = None

class ExamUpdate(BaseModel):
    name: Optional[str] = None
    cfu: Optional[int] = None
    year: Optional[int] = None
    semester: Optional[int] = None
    course_id: Optional[str] = None
    is_passed: Optional[bool] = None
    grade: Optional[int] = None
    lode: Optional[bool] = None
    date_passed: Optional[str] = None


class StudyTopic(BaseModel):
    topic: str
    study_date: str  # ISO date


class ExamEvent(BaseModel):
    """Esame in calendario con piano studio"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    course_id: str
    course_name: str
    course_color: str
    exam_date: str  # ISO date
    topics: List[str] = []
    study_plan: List[StudyTopic] = []
    notes: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ExamEventCreate(BaseModel):
    course_id: str
    exam_date: str
    topics: List[str] = []
    notes: str = ""
    auto_plan: bool = True


class QuizQuestion(BaseModel):
    type: Literal["multiple_choice", "true_false", "open"]
    question: str
    options: List[str] = []
    correct_answer: str
    explanation: str = ""


class Quiz(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    document_id: Optional[str] = None
    course_id: Optional[str] = None
    questions: List[QuizQuestion] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class Flashcard(BaseModel):
    front: str
    back: str


class FlashcardDeck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    document_id: Optional[str] = None
    course_id: Optional[str] = None
    cards: List[Flashcard] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ============================ HELPERS ============================

def extract_text_from_pdf(content: bytes) -> str:
    reader = PdfReader(BytesIO(content))
    pages = []
    for page in reader.pages:
        try:
            pages.append(page.extract_text() or "")
        except Exception:
            continue
    return "\n\n".join(pages).strip()


def extract_text_from_docx(content: bytes) -> str:
    doc = docx_lib.Document(BytesIO(content))
    return "\n".join(p.text for p in doc.paragraphs).strip()


def extract_text_from_txt(content: bytes) -> str:
    try:
        return content.decode("utf-8", errors="ignore").strip()
    except Exception:
        return ""


async def call_llm(system: str, prompt: str, json_output: bool = False) -> str:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="EMERGENT_LLM_KEY non configurata")
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=str(uuid.uuid4()),
        system_message=system,
    ).with_model(LLM_MODEL[0], LLM_MODEL[1])
    if json_output:
        prompt = prompt + "\n\nRispondi SOLO con JSON valido, senza testo aggiuntivo, senza markdown code fences."
    response = await chat.send_message(UserMessage(text=prompt))
    return response


def parse_json_response(text: str):
    """Estrae JSON da una risposta LLM gestendo markdown fences."""
    if not text:
        raise ValueError("empty response")
    # remove fences
    cleaned = re.sub(r"^```(?:json)?\s*", "", text.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip()
    # find json
    try:
        return json.loads(cleaned)
    except Exception:
        # try to find first [ or {
        match = re.search(r"(\[.*\]|\{.*\})", cleaned, re.DOTALL)
        if match:
            return json.loads(match.group(1))
        raise


def truncate_text(text: str, max_chars: int = 18000) -> str:
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + "\n\n[... contenuto troncato ...]"


# ============================ ROUTES: COURSES ============================

@api_router.get("/courses", response_model=List[Course])
async def list_courses():
    docs = await db.courses.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Course(**d) for d in docs]

@api_router.post("/courses", response_model=Course)
async def create_course(payload: CourseCreate):
    course = Course(**payload.model_dump())
    await db.courses.insert_one(course.model_dump())
    return course

@api_router.patch("/courses/{course_id}", response_model=Course)
async def update_course(course_id: str, payload: CourseUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if update:
        await db.courses.update_one({"id": course_id}, {"$set": update})
    doc = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Corso non trovato")
    return Course(**doc)

@api_router.delete("/courses/{course_id}")
async def delete_course(course_id: str):
    await db.courses.delete_one({"id": course_id})
    return {"ok": True}


# ============================ ROUTES: DOCUMENTS ============================

@api_router.get("/documents", response_model=List[Document])
async def list_documents(course_id: Optional[str] = None):
    q = {"course_id": course_id} if course_id else {}
    docs = await db.documents.find(q, {"_id": 0, "text": 0}).sort("created_at", -1).to_list(500)
    return [Document(**{**d, "text": ""}) for d in docs]

@api_router.get("/documents/{doc_id}", response_model=Document)
async def get_document(doc_id: str):
    doc = await db.documents.find_one({"id": doc_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Documento non trovato")
    return Document(**doc)

@api_router.post("/documents/upload", response_model=Document)
async def upload_document(
    file: UploadFile = File(...),
    course_id: Optional[str] = Form(None),
    title: Optional[str] = Form(None),
):
    content = await file.read()
    name = (file.filename or "documento").lower()

    if name.endswith(".pdf"):
        text = extract_text_from_pdf(content)
    elif name.endswith(".docx"):
        text = extract_text_from_docx(content)
    elif name.endswith(".txt") or name.endswith(".md"):
        text = extract_text_from_txt(content)
    else:
        raise HTTPException(400, "Formato non supportato. Usa PDF, DOCX o TXT.")

    if not text or len(text) < 30:
        raise HTTPException(400, "Impossibile estrarre testo dal file (potrebbe essere un PDF scansionato).")

    # Generate summary + topics with LLM
    system = (
        "Sei un assistente accademico esperto in scienze biologiche. "
        "Crei riassunti chiari, ben strutturati e fedeli al contenuto, in italiano."
    )
    prompt = f"""Analizza i seguenti appunti universitari e produci:
1. Un riassunto strutturato e completo in Markdown (usa ##, ###, elenchi puntati, **grassetto** per termini chiave).
2. Una lista di 5-12 argomenti/topic principali coperti.

Restituisci JSON con questa struttura:
{{
  "summary": "...markdown...",
  "topics": ["topic 1", "topic 2", ...]
}}

APPUNTI:
{truncate_text(text)}
"""
    try:
        raw = await call_llm(system, prompt, json_output=True)
        data = parse_json_response(raw)
        summary = data.get("summary", "")
        topics = data.get("topics", [])
    except Exception as e:
        logger.exception("LLM summary failed")
        summary = f"Riassunto non disponibile: {str(e)}"
        topics = []

    document = Document(
        course_id=course_id,
        title=title or file.filename or "Documento senza titolo",
        filename=file.filename or "documento",
        text=text,
        summary=summary,
        topics=topics,
    )
    await db.documents.insert_one(document.model_dump())
    return document

@api_router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    await db.documents.delete_one({"id": doc_id})
    return {"ok": True}


# ============================ ROUTES: QUIZ ============================

class QuizGenerateRequest(BaseModel):
    document_id: Optional[str] = None
    course_id: Optional[str] = None
    num_questions: int = 8
    types: List[str] = ["multiple_choice", "true_false", "open"]
    title: Optional[str] = None


@api_router.post("/quizzes/generate", response_model=Quiz)
async def generate_quiz(payload: QuizGenerateRequest):
    # Build context from document or course
    context_text = ""
    title = payload.title or "Quiz"
    if payload.document_id:
        doc = await db.documents.find_one({"id": payload.document_id}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Documento non trovato")
        context_text = doc.get("text", "")
        title = payload.title or f"Quiz - {doc.get('title','Documento')}"
    elif payload.course_id:
        docs = await db.documents.find({"course_id": payload.course_id}, {"_id": 0, "text": 1, "title": 1}).to_list(50)
        context_text = "\n\n".join(d.get("text", "") for d in docs)
        title = payload.title or "Quiz Corso"
    else:
        raise HTTPException(400, "Specifica document_id o course_id")

    if not context_text.strip():
        raise HTTPException(400, "Nessun materiale disponibile per generare il quiz")

    types_str = ", ".join(payload.types)
    system = "Sei un docente universitario di scienze biologiche che crea esercizi formativi in italiano."
    prompt = f"""Crea un quiz di {payload.num_questions} domande basato sui seguenti appunti.
Tipi di domanda richiesti: {types_str}.

Distribuisci le domande tra i tipi richiesti.

Per multiple_choice: 4 opzioni, una sola corretta. correct_answer = testo esatto dell'opzione corretta.
Per true_false: correct_answer = "Vero" oppure "Falso". options = ["Vero","Falso"].
Per open: domanda aperta. correct_answer = risposta modello (1-3 frasi).

Aggiungi sempre un campo "explanation" con la motivazione (1-2 frasi).

Restituisci JSON con questa struttura ESATTA:
{{
  "questions": [
    {{"type":"multiple_choice","question":"...","options":["a","b","c","d"],"correct_answer":"...","explanation":"..."}},
    {{"type":"true_false","question":"...","options":["Vero","Falso"],"correct_answer":"Vero","explanation":"..."}},
    {{"type":"open","question":"...","options":[],"correct_answer":"...","explanation":"..."}}
  ]
}}

APPUNTI:
{truncate_text(context_text)}
"""
    raw = await call_llm(system, prompt, json_output=True)
    data = parse_json_response(raw)
    questions = [QuizQuestion(**q) for q in data.get("questions", [])]
    quiz = Quiz(
        title=title,
        document_id=payload.document_id,
        course_id=payload.course_id,
        questions=questions,
    )
    await db.quizzes.insert_one(quiz.model_dump())
    return quiz


@api_router.get("/quizzes", response_model=List[Quiz])
async def list_quizzes():
    docs = await db.quizzes.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [Quiz(**d) for d in docs]

@api_router.get("/quizzes/{quiz_id}", response_model=Quiz)
async def get_quiz(quiz_id: str):
    doc = await db.quizzes.find_one({"id": quiz_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Quiz non trovato")
    return Quiz(**doc)

@api_router.delete("/quizzes/{quiz_id}")
async def delete_quiz(quiz_id: str):
    await db.quizzes.delete_one({"id": quiz_id})
    return {"ok": True}


# ============================ ROUTES: FLASHCARDS ============================

class FlashcardGenerateRequest(BaseModel):
    document_id: Optional[str] = None
    course_id: Optional[str] = None
    num_cards: int = 12
    title: Optional[str] = None


@api_router.post("/flashcards/generate", response_model=FlashcardDeck)
async def generate_flashcards(payload: FlashcardGenerateRequest):
    context_text = ""
    title = payload.title or "Flashcard"
    if payload.document_id:
        doc = await db.documents.find_one({"id": payload.document_id}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Documento non trovato")
        context_text = doc.get("text", "")
        title = payload.title or f"Flashcard - {doc.get('title','Documento')}"
    elif payload.course_id:
        docs = await db.documents.find({"course_id": payload.course_id}, {"_id": 0, "text": 1, "title": 1}).to_list(50)
        context_text = "\n\n".join(d.get("text", "") for d in docs)
        title = payload.title or "Flashcard Corso"
    else:
        raise HTTPException(400, "Specifica document_id o course_id")

    if not context_text.strip():
        raise HTTPException(400, "Nessun materiale disponibile")

    system = "Sei un tutor universitario di biologia, crei flashcard concise ed efficaci in italiano."
    prompt = f"""Crea {payload.num_cards} flashcard di studio basate sugli appunti seguenti.
Ogni flashcard: front = domanda/termine breve; back = risposta/definizione chiara (1-3 frasi).
Privilegia concetti chiave, definizioni, processi.

Restituisci JSON:
{{
  "cards": [
    {{"front":"...","back":"..."}},
    ...
  ]
}}

APPUNTI:
{truncate_text(context_text)}
"""
    raw = await call_llm(system, prompt, json_output=True)
    data = parse_json_response(raw)
    cards = [Flashcard(**c) for c in data.get("cards", [])]
    deck = FlashcardDeck(
        title=title,
        document_id=payload.document_id,
        course_id=payload.course_id,
        cards=cards,
    )
    await db.flashcards.insert_one(deck.model_dump())
    return deck


@api_router.get("/flashcards", response_model=List[FlashcardDeck])
async def list_flashcards():
    docs = await db.flashcards.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [FlashcardDeck(**d) for d in docs]

@api_router.get("/flashcards/{deck_id}", response_model=FlashcardDeck)
async def get_flashcards(deck_id: str):
    doc = await db.flashcards.find_one({"id": deck_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Mazzo non trovato")
    return FlashcardDeck(**doc)

@api_router.delete("/flashcards/{deck_id}")
async def delete_flashcards(deck_id: str):
    await db.flashcards.delete_one({"id": deck_id})
    return {"ok": True}


# ============================ ROUTES: EXAM EVENTS (CALENDAR) ============================

def distribute_topics(topics: List[str], start: date, end: date) -> List[StudyTopic]:
    """Distribuisce equamente gli argomenti tra start (incluso) e end (escluso)."""
    if not topics:
        return []
    total_days = max((end - start).days, 1)
    n_topics = len(topics)
    plan = []
    for i, topic in enumerate(topics):
        # Distribute evenly across days
        day_offset = int(i * total_days / n_topics)
        day_offset = min(day_offset, total_days - 1)
        study_day = start + timedelta(days=day_offset)
        plan.append(StudyTopic(topic=topic, study_date=study_day.isoformat()))
    return plan


@api_router.post("/exam-events", response_model=ExamEvent)
async def create_exam_event(payload: ExamEventCreate):
    course = await db.courses.find_one({"id": payload.course_id}, {"_id": 0})
    if not course:
        raise HTTPException(404, "Corso non trovato")

    topics = payload.topics
    # If no topics provided, try to use topics from course documents
    if not topics:
        docs = await db.documents.find({"course_id": payload.course_id}, {"_id": 0, "topics": 1}).to_list(50)
        merged = []
        for d in docs:
            merged.extend(d.get("topics", []))
        # dedupe preserve order
        seen = set()
        topics = [t for t in merged if not (t in seen or seen.add(t))]

    try:
        exam_dt = datetime.fromisoformat(payload.exam_date).date()
    except Exception:
        raise HTTPException(400, "Data esame non valida (usa YYYY-MM-DD)")

    today = datetime.now(timezone.utc).date()
    start = today
    end = exam_dt
    if end <= start:
        end = start + timedelta(days=1)

    plan = distribute_topics(topics, start, end) if payload.auto_plan else []

    event = ExamEvent(
        course_id=payload.course_id,
        course_name=course.get("name", ""),
        course_color=course.get("color", "#A7D4B6"),
        exam_date=payload.exam_date,
        topics=topics,
        study_plan=plan,
        notes=payload.notes,
    )
    await db.exam_events.insert_one(event.model_dump())
    return event


@api_router.get("/exam-events", response_model=List[ExamEvent])
async def list_exam_events():
    docs = await db.exam_events.find({}, {"_id": 0}).sort("exam_date", 1).to_list(1000)
    return [ExamEvent(**d) for d in docs]


@api_router.delete("/exam-events/{event_id}")
async def delete_exam_event(event_id: str):
    await db.exam_events.delete_one({"id": event_id})
    return {"ok": True}


# ============================ ROUTES: LIBRETTO (EXAMS) ============================

@api_router.get("/exams", response_model=List[Exam])
async def list_exams():
    docs = await db.exams.find({}, {"_id": 0}).sort([("year", 1), ("semester", 1)]).to_list(1000)
    return [Exam(**d) for d in docs]

@api_router.post("/exams", response_model=Exam)
async def create_exam(payload: ExamCreate):
    exam = Exam(**payload.model_dump())
    await db.exams.insert_one(exam.model_dump())
    return exam

@api_router.patch("/exams/{exam_id}", response_model=Exam)
async def update_exam(exam_id: str, payload: ExamUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if update:
        await db.exams.update_one({"id": exam_id}, {"$set": update})
    doc = await db.exams.find_one({"id": exam_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Esame non trovato")
    return Exam(**doc)

@api_router.delete("/exams/{exam_id}")
async def delete_exam(exam_id: str):
    await db.exams.delete_one({"id": exam_id})
    return {"ok": True}


@api_router.get("/exams/stats")
async def exam_stats():
    docs = await db.exams.find({"is_passed": True}, {"_id": 0}).to_list(1000)
    if not docs:
        return {
            "average": 0.0,
            "weighted_average": 0.0,
            "total_cfu": 0,
            "passed_count": 0,
            "graduation_base": 0.0,
            "items": [],
        }
    items = []
    total_weighted = 0
    total_cfu = 0
    grades_sum = 0
    count = 0
    for e in docs:
        grade = e.get("grade") or 0
        cfu = e.get("cfu") or 0
        if grade < 18:
            continue
        # Lode counts as 30 for average
        effective = 30 if e.get("lode") else grade
        total_weighted += effective * cfu
        total_cfu += cfu
        grades_sum += effective
        count += 1
        items.append({
            "id": e["id"],
            "name": e.get("name"),
            "grade": grade,
            "lode": e.get("lode", False),
            "cfu": cfu,
            "date_passed": e.get("date_passed"),
            "year": e.get("year"),
        })
    avg = grades_sum / count if count else 0
    w_avg = total_weighted / total_cfu if total_cfu else 0
    # Graduation base = weighted average * 110 / 30
    graduation_base = (w_avg * 110 / 30) if w_avg else 0
    # Sort items by date_passed
    items.sort(key=lambda x: x.get("date_passed") or "")
    return {
        "average": round(avg, 2),
        "weighted_average": round(w_avg, 2),
        "total_cfu": total_cfu,
        "passed_count": count,
        "graduation_base": round(graduation_base, 2),
        "items": items,
    }


# ============================ ROUTES: DASHBOARD ============================

@api_router.get("/dashboard")
async def dashboard():
    today = datetime.now(timezone.utc).date()
    # Upcoming exams (calendar)
    events = await db.exam_events.find({"exam_date": {"$gte": today.isoformat()}}, {"_id": 0}).sort("exam_date", 1).to_list(20)
    # Today's study tasks
    today_iso = today.isoformat()
    today_tasks = []
    for ev in events:
        for st in ev.get("study_plan", []):
            if st.get("study_date") == today_iso:
                today_tasks.append({
                    "topic": st["topic"],
                    "course_name": ev["course_name"],
                    "course_color": ev["course_color"],
                    "exam_date": ev["exam_date"],
                })
    counts = {
        "courses": await db.courses.count_documents({}),
        "documents": await db.documents.count_documents({}),
        "quizzes": await db.quizzes.count_documents({}),
        "flashcards": await db.flashcards.count_documents({}),
        "exams_total": await db.exams.count_documents({}),
        "exams_passed": await db.exams.count_documents({"is_passed": True}),
    }
    return {
        "upcoming_events": events[:5],
        "today_tasks": today_tasks,
        "counts": counts,
    }


@api_router.get("/")
async def root():
    return {"app": "BioStudio", "ok": True}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
