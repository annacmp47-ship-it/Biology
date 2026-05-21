"""
BioStudio Backend Tests
Covers: health, courses CRUD, document upload + LLM summary, quiz/flashcard generation,
exam events (calendar with study_plan), libretto (exams) + stats, dashboard, deletions.
"""

import os
import io
import time
import pytest
import requests
from datetime import date, timedelta
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
    # fallback: read from frontend/.env
    fe_env = Path(__file__).resolve().parents[2] / "frontend" / ".env"
    for line in fe_env.read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().strip('"')
            break

BASE_URL = (BASE_URL or "").rstrip("/")
API = f"{BASE_URL}/api"

# Generous timeout for LLM calls
LLM_TIMEOUT = 90
HTTP_TIMEOUT = 30


# Shared state across tests in this module
state = {}


# ============================ HEALTH ============================

class TestHealth:
    def test_root(self):
        r = requests.get(f"{API}/", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("app") == "BioStudio"
        assert body.get("ok") is True


# ============================ COURSES CRUD ============================

class TestCourses:
    def test_create_course(self):
        payload = {"name": "TEST_Botanica", "color": "#A7D4B6", "cfu": 6, "year": 1, "semester": 1}
        r = requests.post(f"{API}/courses", json=payload, timeout=HTTP_TIMEOUT)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == "TEST_Botanica"
        assert data["color"] == "#A7D4B6"
        assert data["cfu"] == 6
        assert data["year"] == 1
        assert data["semester"] == 1
        assert isinstance(data["id"], str) and len(data["id"]) > 0
        state["course_id"] = data["id"]

    def test_list_courses(self):
        r = requests.get(f"{API}/courses", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200, r.text
        items = r.json()
        assert isinstance(items, list)
        assert any(c["id"] == state["course_id"] for c in items)

    def test_patch_course(self):
        r = requests.patch(
            f"{API}/courses/{state['course_id']}",
            json={"cfu": 9, "color": "#88B0F4"},
            timeout=HTTP_TIMEOUT,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["cfu"] == 9
        assert data["color"] == "#88B0F4"
        assert data["name"] == "TEST_Botanica"  # unchanged

    def test_patch_nonexistent_course_404(self):
        r = requests.patch(f"{API}/courses/does-not-exist", json={"cfu": 3}, timeout=HTTP_TIMEOUT)
        assert r.status_code == 404


# ============================ DOCUMENTS (LLM) ============================

ITALIAN_BIO_TEXT = (
    "La fotosintesi clorofilliana è il processo biochimico mediante il quale le piante, "
    "le alghe e alcuni batteri convertono l'energia luminosa in energia chimica, "
    "sintetizzando glucosio a partire da anidride carbonica e acqua, e rilasciando ossigeno. "
    "Il processo avviene nei cloroplasti, organelli che contengono clorofilla, ed è suddiviso "
    "in due fasi: la fase luminosa, che si svolge nei tilacoidi, e il ciclo di Calvin, che "
    "avviene nello stroma. Durante la fase luminosa, la luce solare viene assorbita dalla "
    "clorofilla e l'acqua viene scissa in ossigeno, protoni ed elettroni (fotolisi). "
    "Vengono prodotti ATP e NADPH, necessari per la fase oscura. Nel ciclo di Calvin, "
    "la CO2 viene fissata dall'enzima RuBisCO e trasformata in zuccheri attraverso una "
    "serie di reazioni che consumano ATP e NADPH. La fotosintesi è alla base della catena "
    "alimentare e del ciclo del carbonio sulla Terra."
)


class TestDocuments:
    def test_upload_txt_without_course(self):
        files = {"file": ("fotosintesi.txt", ITALIAN_BIO_TEXT.encode("utf-8"), "text/plain")}
        r = requests.post(f"{API}/documents/upload", files=files, timeout=LLM_TIMEOUT)
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data["id"], str)
        assert data["title"]
        assert data["filename"] == "fotosintesi.txt"
        assert isinstance(data["summary"], str) and len(data["summary"]) > 20
        assert "Riassunto non disponibile" not in data["summary"], f"LLM failed: {data['summary']}"
        assert isinstance(data["topics"], list)
        assert 5 <= len(data["topics"]) <= 12, f"topics count={len(data['topics'])}"
        state["doc_id_no_course"] = data["id"]

    def test_upload_txt_with_course(self):
        files = {"file": ("fotosintesi2.txt", ITALIAN_BIO_TEXT.encode("utf-8"), "text/plain")}
        data_form = {"course_id": state["course_id"], "title": "TEST_Appunti Fotosintesi"}
        r = requests.post(
            f"{API}/documents/upload", files=files, data=data_form, timeout=LLM_TIMEOUT
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["course_id"] == state["course_id"]
        assert data["title"] == "TEST_Appunti Fotosintesi"
        assert len(data["topics"]) >= 5
        state["doc_id"] = data["id"]

    def test_upload_unsupported_format(self):
        files = {"file": ("a.xyz", b"hello world content here", "application/octet-stream")}
        r = requests.post(f"{API}/documents/upload", files=files, timeout=HTTP_TIMEOUT)
        assert r.status_code == 400

    def test_list_documents(self):
        r = requests.get(f"{API}/documents", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        items = r.json()
        ids = [d["id"] for d in items]
        assert state["doc_id"] in ids
        # list endpoint excludes text content
        for d in items:
            assert d.get("text", "") == ""

    def test_get_document_full(self):
        r = requests.get(f"{API}/documents/{state['doc_id']}", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == state["doc_id"]
        assert len(data["text"]) > 50
        assert "fotosintesi" in data["text"].lower()


# ============================ QUIZ ============================

class TestQuiz:
    def test_generate_quiz_from_document(self):
        payload = {
            "document_id": state["doc_id"],
            "num_questions": 6,
            "types": ["multiple_choice", "true_false", "open"],
        }
        r = requests.post(f"{API}/quizzes/generate", json=payload, timeout=LLM_TIMEOUT)
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data["id"], str)
        qs = data["questions"]
        assert len(qs) == 6, f"expected 6 questions, got {len(qs)}"
        types_found = {q["type"] for q in qs}
        # Should cover all 3 requested types (at least mostly). Be lenient: require >=2 types.
        assert len(types_found) >= 2, f"types covered: {types_found}"
        for q in qs:
            assert q["type"] in ["multiple_choice", "true_false", "open"]
            assert q["question"]
            assert q["correct_answer"]
            if q["type"] == "multiple_choice":
                assert len(q["options"]) == 4, f"MC options={q['options']}"
                assert q["correct_answer"] in q["options"]
            elif q["type"] == "true_false":
                assert q["options"] == ["Vero", "Falso"], f"TF options={q['options']}"
                assert q["correct_answer"] in ["Vero", "Falso"]
            elif q["type"] == "open":
                assert q["options"] == [], f"open options should be empty, got {q['options']}"
        state["quiz_id"] = data["id"]

    def test_list_quizzes(self):
        r = requests.get(f"{API}/quizzes", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        ids = [q["id"] for q in r.json()]
        assert state["quiz_id"] in ids

    def test_get_quiz_404(self):
        r = requests.get(f"{API}/quizzes/missing-id", timeout=HTTP_TIMEOUT)
        assert r.status_code == 404


# ============================ FLASHCARDS ============================

class TestFlashcards:
    def test_generate_flashcards(self):
        payload = {"document_id": state["doc_id"], "num_cards": 8}
        r = requests.post(f"{API}/flashcards/generate", json=payload, timeout=LLM_TIMEOUT)
        assert r.status_code == 200, r.text
        data = r.json()
        cards = data["cards"]
        assert len(cards) == 8, f"expected 8 cards got {len(cards)}"
        for c in cards:
            assert c["front"] and isinstance(c["front"], str)
            assert c["back"] and isinstance(c["back"], str)
        state["deck_id"] = data["id"]

    def test_list_flashcards(self):
        r = requests.get(f"{API}/flashcards", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        ids = [d["id"] for d in r.json()]
        assert state["deck_id"] in ids


# ============================ EXAM EVENTS (CALENDAR) ============================

class TestExamEvents:
    def test_create_exam_event_with_autoplan(self):
        exam_date = (date.today() + timedelta(days=30)).isoformat()
        topics = ["Mitosi", "Meiosi", "Fotosintesi", "Respirazione", "DNA", "RNA"]
        payload = {
            "course_id": state["course_id"],
            "exam_date": exam_date,
            "topics": topics,
            "auto_plan": True,
        }
        r = requests.post(f"{API}/exam-events", json=payload, timeout=HTTP_TIMEOUT)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["course_id"] == state["course_id"]
        assert data["course_name"] == "TEST_Botanica"
        # course color was updated to #88B0F4 in PATCH test
        assert data["course_color"] == "#88B0F4"
        assert data["exam_date"] == exam_date
        assert data["topics"] == topics
        sp = data["study_plan"]
        assert len(sp) == len(topics)
        # Check each study_date is between today (inclusive) and exam_date (exclusive)
        today_iso = date.today().isoformat()
        for st in sp:
            assert "topic" in st and "study_date" in st
            assert today_iso <= st["study_date"] < exam_date, f"study_date out of range: {st}"
        # Topics covered match
        assert {st["topic"] for st in sp} == set(topics)
        # Distribution: at least 3 distinct dates for 6 topics over 30 days
        unique_dates = {st["study_date"] for st in sp}
        assert len(unique_dates) >= 3, f"poor distribution: {unique_dates}"
        state["event_id"] = data["id"]

    def test_create_event_invalid_course_404(self):
        exam_date = (date.today() + timedelta(days=10)).isoformat()
        r = requests.post(
            f"{API}/exam-events",
            json={"course_id": "nonexistent", "exam_date": exam_date, "topics": ["x"]},
            timeout=HTTP_TIMEOUT,
        )
        assert r.status_code == 404

    def test_create_event_invalid_date_400(self):
        r = requests.post(
            f"{API}/exam-events",
            json={"course_id": state["course_id"], "exam_date": "not-a-date", "topics": ["a"]},
            timeout=HTTP_TIMEOUT,
        )
        assert r.status_code == 400

    def test_list_exam_events(self):
        r = requests.get(f"{API}/exam-events", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        ids = [e["id"] for e in r.json()]
        assert state["event_id"] in ids


# ============================ LIBRETTO (EXAMS) ============================

class TestLibretto:
    def test_create_exam(self):
        r = requests.post(
            f"{API}/exams",
            json={"name": "TEST_Anatomia", "cfu": 8, "year": 1},
            timeout=HTTP_TIMEOUT,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == "TEST_Anatomia"
        assert data["cfu"] == 8
        assert data["is_passed"] is False
        assert data["grade"] is None
        state["exam_id"] = data["id"]

    def test_patch_exam_passed_with_grade_28(self):
        r = requests.patch(
            f"{API}/exams/{state['exam_id']}",
            json={"is_passed": True, "grade": 28, "lode": False, "date_passed": "2025-06-15"},
            timeout=HTTP_TIMEOUT,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["is_passed"] is True
        assert data["grade"] == 28
        assert data["lode"] is False
        assert data["date_passed"] == "2025-06-15"

    def test_create_second_exam_with_lode_and_stats(self):
        # Create second exam with grade=30 lode=True, cfu=6
        r = requests.post(
            f"{API}/exams",
            json={"name": "TEST_Biochimica", "cfu": 6, "year": 1},
            timeout=HTTP_TIMEOUT,
        )
        assert r.status_code == 200
        exam2_id = r.json()["id"]
        state["exam2_id"] = exam2_id

        r2 = requests.patch(
            f"{API}/exams/{exam2_id}",
            json={"is_passed": True, "grade": 30, "lode": True, "date_passed": "2025-07-10"},
            timeout=HTTP_TIMEOUT,
        )
        assert r2.status_code == 200
        assert r2.json()["lode"] is True
        assert r2.json()["grade"] == 30

        # Stats: weighted_avg = (28*8 + 30*6)/14 = (224+180)/14 = 404/14 ≈ 28.857
        # NOTE: there may be pre-existing passed exams in DB. Verify our 2 exams are present
        # and recompute expected on full passed set returned.
        rs = requests.get(f"{API}/exams/stats", timeout=HTTP_TIMEOUT)
        assert rs.status_code == 200
        stats = rs.json()
        items = stats["items"]
        ids = {i["id"] for i in items}
        assert state["exam_id"] in ids
        assert exam2_id in ids
        # Recompute expected from items returned (handles pre-existing data)
        total_w = 0
        total_cfu = 0
        count = 0
        grades_sum = 0
        for it in items:
            g = 30 if it.get("lode") else it.get("grade")
            cfu = it.get("cfu") or 0
            if not g or g < 18:
                continue
            total_w += g * cfu
            total_cfu += cfu
            grades_sum += g
            count += 1
        raw_w_avg = (total_w / total_cfu) if total_cfu else 0
        expected_w_avg = round(raw_w_avg, 2)
        expected_avg = round(grades_sum / count, 2) if count else 0
        # API computes graduation_base from RAW weighted_avg then rounds (not from rounded value)
        expected_grad = round(raw_w_avg * 110 / 30, 2)
        assert stats["weighted_average"] == expected_w_avg, (
            f"weighted_avg: api={stats['weighted_average']} expected={expected_w_avg}"
        )
        assert stats["average"] == expected_avg
        assert stats["graduation_base"] == expected_grad
        assert stats["total_cfu"] == total_cfu
        assert stats["passed_count"] == count


# ============================ DASHBOARD ============================

class TestDashboard:
    def test_dashboard(self):
        r = requests.get(f"{API}/dashboard", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "counts" in data and "upcoming_events" in data
        c = data["counts"]
        for key in ["courses", "documents", "quizzes", "flashcards", "exams_total", "exams_passed"]:
            assert key in c and isinstance(c[key], int)
        assert c["courses"] >= 1
        assert c["documents"] >= 1
        assert c["quizzes"] >= 1
        assert c["flashcards"] >= 1
        assert c["exams_passed"] >= 2
        # Upcoming events must include the one we just created
        upcoming_ids = [e["id"] for e in data["upcoming_events"]]
        assert state["event_id"] in upcoming_ids


# ============================ DELETE (CLEANUP) ============================

class TestDeletions:
    def test_delete_quiz(self):
        r = requests.delete(f"{API}/quizzes/{state['quiz_id']}", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        # verify
        r2 = requests.get(f"{API}/quizzes/{state['quiz_id']}", timeout=HTTP_TIMEOUT)
        assert r2.status_code == 404

    def test_delete_flashcards(self):
        r = requests.delete(f"{API}/flashcards/{state['deck_id']}", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        r2 = requests.get(f"{API}/flashcards/{state['deck_id']}", timeout=HTTP_TIMEOUT)
        assert r2.status_code == 404

    def test_delete_exam_event(self):
        r = requests.delete(f"{API}/exam-events/{state['event_id']}", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        # verify removed from list
        r2 = requests.get(f"{API}/exam-events", timeout=HTTP_TIMEOUT)
        ids = [e["id"] for e in r2.json()]
        assert state["event_id"] not in ids

    def test_delete_documents(self):
        for key in ["doc_id_no_course", "doc_id"]:
            r = requests.delete(f"{API}/documents/{state[key]}", timeout=HTTP_TIMEOUT)
            assert r.status_code == 200
            r2 = requests.get(f"{API}/documents/{state[key]}", timeout=HTTP_TIMEOUT)
            assert r2.status_code == 404

    def test_delete_exams(self):
        for key in ["exam_id", "exam2_id"]:
            r = requests.delete(f"{API}/exams/{state[key]}", timeout=HTTP_TIMEOUT)
            assert r.status_code == 200

    def test_delete_course(self):
        r = requests.delete(f"{API}/courses/{state['course_id']}", timeout=HTTP_TIMEOUT)
        assert r.status_code == 200
        # verify
        r2 = requests.get(f"{API}/courses", timeout=HTTP_TIMEOUT)
        ids = [c["id"] for c in r2.json()]
        assert state["course_id"] not in ids
