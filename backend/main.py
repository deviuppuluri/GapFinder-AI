"""
FastAPI main entry point for GapFinder AI - AI-Powered Diagnostic Study Assistant
"""
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
import os
from datetime import datetime

from database import engine, SessionLocal, init_db
from models import User, Document, Topic, QuizAttempt, RevisionPlan
from rag_engine import retrieve_topic_context, build_grounded_quiz_prompt, build_grounded_explanation
from diagnostic import generate_diagnostic_quiz, evaluate_answer, classify_topic_gap, generate_mock_revision_plan
from ingestion import process_uploaded_file

app = FastAPI(title="GapFinder AI", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for frontend
os.makedirs("static", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Database initialization
init_db()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class LoginRequest(BaseModel):
    email: str
    password: str


@app.get("/", response_class=HTMLResponse)
async def root():
    return """
    <!DOCTYPE html>
    <html>
    <head>
        <title>GapFinder AI - AI-Powered Diagnostic Study Assistant</title>
        <style>
            body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                min-height: 100vh;
                margin: 0;
                padding: 20px;
                display: flex;
                justify-content: center;
                align-items: center;
            }
            .login-card {
                background: white;
                padding: 40px;
                border-radius: 16px;
                box-shadow: 0 20px 60px rgba(0,0,0,0.3);
                max-width: 400px;
                width: 100%;
            }
            .login-card h1 {
                color: #667eea;
                text-align: center;
                margin-bottom: 10px;
            }
            .login-card p {
                color: #666;
                text-align: center;
                margin-bottom: 30px;
            }
            .form-group {
                margin-bottom: 20px;
            }
            .form-group label {
                display: block;
                margin-bottom: 8px;
                color: #333;
                font-weight: 500;
            }
            .form-group input {
                width: 100%;
                padding: 12px;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                box-sizing: border-box;
                font-size: 16px;
            }
            .form-group input:focus {
                outline: none;
                border-color: #667eea;
            }
            .btn {
                width: 100%;
                padding: 14px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 600;
                cursor: pointer;
                transition: transform 0.2s;
            }
            .btn:hover {
                transform: translateY(-2px);
            }
            .demo-creds {
                background: #f5f5f5;
                padding: 15px;
                border-radius: 8px;
                margin-top: 20px;
                font-size: 14px;
            }
            .demo-creds strong {
                color: #667eea;
            }
        </style>
    </head>
    <body>
        <div class="login-card">
            <h1>GapFinder AI</h1>
            <p>AI-Powered Diagnostic Study Assistant</p>
            <form id="loginForm">
                <div class="form-group">
                    <label for="email">Email</label>
                    <input type="email" id="email" name="email" required value="student@demo.com">
                </div>
                <div class="form-group">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password" required value="demo123">
                </div>
                <button type="submit" class="btn">Login</button>
            </form>
            <div class="demo-creds">
                <strong>Demo Credentials:</strong><br>
                Email: student@demo.com<br>
                Password: demo123
            </div>
        </div>
        <script>
            document.getElementById('loginForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const email = document.getElementById('email').value;
                const password = document.getElementById('password').value;
                try {
                    const response = await fetch('/api/login', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({email, password})
                    });
                    const data = await response.json();
                    if (data.success) {
                        localStorage.setItem('user', JSON.stringify(data.user));
                        window.location.href = '/dashboard';
                    } else {
                        alert(data.detail || data.message || 'Login failed');
                    }
                } catch (error) {
                    alert('Login error: ' + error.message);
                }
            });
        </script>
    </body>
    </html>
    """


@app.get("/dashboard", response_class=HTMLResponse)
async def dashboard():
    if os.path.exists("static/index.html"):
        return FileResponse("static/index.html")
    if os.path.exists("../frontend/dist/index.html"):
        return FileResponse("../frontend/dist/index.html")
    return HTMLResponse("""
    <!DOCTYPE html>
    <html>
    <head>
        <title>GapFinder AI - Dashboard</title>
        <style>
            body { font-family: 'Segoe UI', sans-serif; background: #f4f6fb; margin: 0; color: #222; }
            header { background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 18px 32px; display: flex; justify-content: space-between; align-items: center; }
            .container { max-width: 1100px; margin: 24px auto; padding: 0 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            .card { background: white; padding: 22px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
            .full { grid-column: 1 / -1; }
            h2 { margin-top: 0; color: #4c51bf; font-size: 18px; }
            .badge { padding: 4px 10px; border-radius: 99px; font-size: 12px; font-weight: 600; color: white; }
            .Weak { background: #e53e3e; } .Medium { background: #dd6b20; } .Strong { background: #38a169; }
            .topic-item { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid #eee; }
            button { background: #667eea; color: white; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: 600; }
            button:hover { background: #5a67d8; }
            input, select { padding: 8px; border: 1px solid #ccc; border-radius: 6px; margin-right: 8px; }
            pre { background: #f8fafc; padding: 12px; border-radius: 8px; white-space: pre-wrap; font-size: 13px; }
        </style>
    </head>
    <body>
        <header>
            <div><strong>GapFinder AI</strong> — Diagnostic Study Assistant</div>
            <div><span id="userName">Demo Student</span> &nbsp;|&nbsp; <a href="/" style="color:white;">Logout</a></div>
        </header>
        <div class="container">
            <div class="card">
                <h2>1. Upload Study Material (PDF/TXT)</h2>
                <form id="uploadForm">
                    <select id="docType"><option value="notes">Notes</option><option value="syllabus">Syllabus</option><option value="past_paper">Past Paper</option></select>
                    <input type="file" id="docFile" required>
                    <button type="submit">Upload</button>
                </form>
                <div id="docList" style="margin-top:12px;font-size:14px;"></div>
            </div>
            <div class="card">
                <h2>2. Knowledge Gap Report</h2>
                <div id="gapSummary">Loading report...</div>
            </div>
            <div class="card">
                <h2>3. Topics & Diagnostic Quiz</h2>
                <div id="topicList">Loading topics...</div>
            </div>
            <div class="card">
                <h2>4. Active Quiz / AI Explanation</h2>
                <div id="quizBox">Click "Take Quiz" or "Explain" on any topic.</div>
            </div>
            <div class="card full">
                <h2>5. Personalized Revision Plan</h2>
                Days: <input type="number" id="days" value="7" min="1" max="60" style="width:60px;">
                Hours/Day: <input type="number" id="hours" value="3" min="1" max="16" style="width:60px;">
                <button onclick="generatePlan()">Generate Plan</button>
                <div id="planBox" style="margin-top:14px;"></div>
            </div>
        </div>
        <script>
            const user = JSON.parse(localStorage.getItem('user') || '{"id":1,"name":"Demo Student"}');
            document.getElementById('userName').textContent = user.name || 'Demo Student';
            const uid = user.id || 1;

            async function loadAll() {
                const [tRes, gRes, dRes, pRes] = await Promise.all([
                    fetch(`/api/topics/${uid}`), fetch(`/api/gap-report/${uid}`),
                    fetch(`/api/documents/${uid}`), fetch(`/api/revision-plan/${uid}`)
                ]);
                const topics = (await tRes.json()).topics || [];
                const gap = await gRes.json();
                const docs = (await dRes.json()).documents || [];
                const planData = await pRes.json();

                document.getElementById('docList').innerHTML = docs.map(d => `<div>• ${d.filename} (${d.doc_type})</div>`).join('') || 'No documents uploaded yet.';
                document.getElementById('gapSummary').innerHTML = `
                    <p><strong>Total Topics:</strong> ${gap.summary?.total_topics || 0} |
                    <span class="badge Weak">Weak: ${gap.summary?.weak_count || 0}</span>
                    <span class="badge Medium">Medium: ${gap.summary?.medium_count || 0}</span>
                    <span class="badge Strong">Strong: ${gap.summary?.strong_count || 0}</span></p>
                    ${(gap.weak_topics || []).map(t => `<div>• <strong>${t.name}</strong> (${t.accuracy}% accuracy)</div>`).join('')}
                `;
                document.getElementById('topicList').innerHTML = topics.map(t => `
                    <div class="topic-item">
                        <div><strong>${t.name}</strong> <span class="badge ${t.status}">${t.status}</span></div>
                        <div>
                            <button onclick="startQuiz(${t.id}, '${t.name}')">Quiz</button>
                            <button onclick="explainTopic('${t.name}')" style="background:#38a169;">Explain</button>
                        </div>
                    </div>
                `).join('') || 'No topics found.';
                if (planData.plan) document.getElementById('planBox').innerHTML = `<pre>${JSON.stringify(planData.plan, null, 2)}</pre>`;
            }

            document.getElementById('uploadForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const fd = new FormData();
                fd.append('user_id', uid);
                fd.append('doc_type', document.getElementById('docType').value);
                fd.append('file', document.getElementById('docFile').files[0]);
                const res = await fetch('/api/documents', { method: 'POST', body: fd });
                if (res.ok) { alert('Uploaded!'); loadAll(); }
            });

            async function startQuiz(topicId, name) {
                const res = await fetch(`/api/quiz/${uid}/${topicId}`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({}) });
                const data = await res.json();
                const q = (data.quiz?.questions || [])[0] || {};
                document.getElementById('quizBox').innerHTML = `
                    <p><strong>${name}:</strong> ${q.question || JSON.stringify(data.quiz)}</p>
                    <input id="ansInput" placeholder="Enter your answer (e.g. A)">
                    <button onclick="submitQuiz(${topicId})">Submit Answer</button>
                `;
            }

            async function submitQuiz(topicId) {
                const answer = document.getElementById('ansInput').value;
                const res = await fetch(`/api/quiz/${uid}/${topicId}`, {
                    method: 'POST', headers: {'Content-Type':'application/json'},
                    body: JSON.stringify({ answers: { answer } })
                });
                const data = await res.json();
                document.getElementById('quizBox').innerHTML += `<pre>${JSON.stringify(data.evaluation, null, 2)}</pre>`;
                loadAll();
            }

            async function explainTopic(name) {
                document.getElementById('quizBox').innerHTML = 'Generating explanation...';
                const res = await fetch(`/api/explain/${uid}/${encodeURIComponent(name)}`);
                const data = await res.json();
                document.getElementById('quizBox').innerHTML = `<pre>${data.explanation}</pre>`;
            }

            async function generatePlan() {
                const fd = new FormData();
                fd.append('user_id', uid);
                fd.append('days_available', document.getElementById('days').value);
                fd.append('hours_per_day', document.getElementById('hours').value);
                const res = await fetch('/api/revision-plan', { method: 'POST', body: fd });
                const data = await res.json();
                document.getElementById('planBox').innerHTML = `<pre>${JSON.stringify(data.plan, null, 2)}</pre>`;
            }

            loadAll();
        </script>
    </body>
    </html>
    """)


@app.post("/api/login")
async def login(payload: LoginRequest):
    """Demo login endpoint accepting JSON"""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == payload.email).first()
        if not user:
            user = User(
                email=payload.email,
                password=payload.password,
                name="Demo Student"
            )
            db.add(user)
            db.commit()
            db.refresh(user)

        if user.password != payload.password:
            raise HTTPException(status_code=401, detail="Invalid credentials")

        return {
            "success": True,
            "user": {
                "id": user.id,
                "email": user.email,
                "name": user.name
            }
        }
    finally:
        db.close()


@app.get("/api/user/{user_id}")
async def get_user(user_id: int, db: Session = Depends(get_db)):
    """Get user profile"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {"user": {
        "id": user.id,
        "email": user.email,
        "name": user.name
    }}


@app.post("/api/documents")
async def upload_document(
    user_id: int = Form(...),
    doc_type: str = Form(...),
    file: UploadFile = File(...)
):
    """Upload a document (PDF or text)"""
    try:
        os.makedirs("storage/uploads", exist_ok=True)
        file_path = f"storage/uploads/{user_id}_{file.filename}"
        with open(file_path, "wb") as buffer:
            buffer.write(await file.read())

        chunks = process_uploaded_file(file_path, file.filename, doc_type, user_id)

        doc = Document(
            user_id=user_id,
            filename=file.filename,
            doc_type=doc_type,
            file_path=file_path,
            upload_date=datetime.now()
        )
        db = SessionLocal()
        try:
            db.add(doc)
            db.commit()
            db.refresh(doc)

            return {
                "success": True,
                "document": {
                    "id": doc.id,
                    "filename": doc.filename,
                    "doc_type": doc.doc_type,
                    "upload_date": doc.upload_date.isoformat()
                },
                "chunks_processed": len(chunks)
            }
        finally:
            db.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/documents/{user_id}")
async def get_documents(user_id: int, db: Session = Depends(get_db)):
    """Get all documents for a user"""
    docs = db.query(Document).filter(Document.user_id == user_id).all()
    return {"documents": [
        {
            "id": d.id,
            "filename": d.filename,
            "doc_type": d.doc_type,
            "upload_date": d.upload_date.isoformat()
        } for d in docs
    ]}


@app.get("/api/topics/{user_id}")
async def get_topics(user_id: int, db: Session = Depends(get_db)):
    """Get all topics for a user"""
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()
    return {"topics": [
        {
            "id": t.id,
            "name": t.name,
            "subtopics": t.subtopics,
            "exam_frequency": t.exam_frequency,
            "accuracy": t.accuracy,
            "status": t.status
        } for t in topics
    ]}


@app.post("/api/quiz/{user_id}/{topic_id}")
async def take_quiz(
    user_id: int,
    topic_id: int,
    body: dict = Body(default=None),
    db: Session = Depends(get_db)
):
    """Generate diagnostic quiz and evaluate answers"""
    try:
        topic = db.query(Topic).filter(Topic.id == topic_id, Topic.user_id == user_id).first()
        if not topic:
            raise HTTPException(status_code=404, detail="Topic not found")

        quiz_data = generate_diagnostic_quiz(topic.name, user_id)

        evaluation = None
        answers = {}
        if body:
            answers = body.get("answers", {}) if isinstance(body.get("answers"), dict) else {}
            user_answer = answers.get("answer", "")
            if user_answer:
                evaluation = evaluate_answer(
                    question=quiz_data["questions"] if quiz_data.get("questions") else {},
                    user_answer=user_answer,
                    retrieved_context=quiz_data.get("retrieved_context", ""),
                    quiz_type=quiz_data.get("quiz_type", "mcq")
                )

        attempt = QuizAttempt(
            user_id=user_id,
            topic_id=topic_id,
            quiz_data=quiz_data,
            user_answers=answers,
            evaluation=evaluation,
            score=evaluation["score"] if evaluation else None,
            attempted_at=datetime.now()
        )
        db.add(attempt)
        db.commit()
        db.refresh(attempt)

        if evaluation:
            total_attempts = topic.quiz_attempts_count + 1
            correct = topic.correct_answers + (1 if evaluation["score"] > 0 else 0)
            topic.accuracy = (correct / total_attempts) if total_attempts > 0 else 0
            topic.correct_answers = correct
            topic.quiz_attempts_count = total_attempts
            topic.status = classify_topic_gap(
                correct, total_attempts, topic.exam_frequency
            )["status"]

        db.commit()

        return {
            "success": True,
            "quiz": quiz_data,
            "evaluation": evaluation,
            "attempt_id": attempt.id
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/gap-report/{user_id}")
async def get_gap_report(user_id: int, db: Session = Depends(get_db)):
    """Get comprehensive gap report with weak/medium/strong topics"""
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()

    weak_topics = []
    medium_topics = []
    strong_topics = []

    for topic in topics:
        classification = classify_topic_gap(
            topic.correct_answers if topic.correct_answers else 0,
            topic.quiz_attempts_count if topic.quiz_attempts_count else 0,
            topic.exam_frequency
        )

        topic_data = {
            "id": topic.id,
            "name": topic.name,
            "subtopics": topic.subtopics,
            "accuracy": classification["accuracy_pct"],
            "status": classification["status"],
            "badge_color": classification["badge_color"],
            "exam_frequency": topic.exam_frequency,
            "quiz_attempts_count": topic.quiz_attempts_count,
            "correct_answers": topic.correct_answers
        }

        if classification["status"] == "Weak":
            weak_topics.append(topic_data)
        elif classification["status"] == "Medium":
            medium_topics.append(topic_data)
        else:
            strong_topics.append(topic_data)

    weak_topics.sort(key=lambda x: x["exam_frequency"], reverse=True)
    medium_topics.sort(key=lambda x: x["accuracy"], reverse=True)

    return {
        "weak_topics": weak_topics,
        "medium_topics": medium_topics,
        "strong_topics": strong_topics,
        "summary": {
            "total_topics": len(topics),
            "weak_count": len(weak_topics),
            "medium_count": len(medium_topics),
            "strong_count": len(strong_topics)
        }
    }


@app.post("/api/revision-plan")
async def create_revision_plan(
    user_id: int = Form(...),
    days_available: int = Form(...),
    hours_per_day: int = Form(...),
    db: Session = Depends(get_db)
):
    """Generate personalized revision plan"""
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()

    priority_topics = []
    for topic in topics:
        classification = classify_topic_gap(
            topic.correct_answers if topic.correct_answers else 0,
            topic.quiz_attempts_count if topic.quiz_attempts_count else 0,
            topic.exam_frequency
        )

        priority_score = (
            (1.0 - classification["accuracy_pct"] / 100) *
            (1 + topic.exam_frequency * 0.2)
        )

        priority_topics.append({
            "topic_id": topic.id,
            "name": topic.name,
            "subtopics": topic.subtopics,
            "accuracy": classification["accuracy_pct"],
            "status": classification["status"],
            "exam_frequency": topic.exam_frequency,
            "priority_score": round(priority_score, 2)
        })

    priority_topics.sort(key=lambda x: x["priority_score"], reverse=True)
    plan = generate_mock_revision_plan(priority_topics, days_available, hours_per_day)

    revision_plan = RevisionPlan(
        user_id=user_id,
        plan_json=plan,
        days_available=days_available,
        hours_per_day=hours_per_day,
        created_at=datetime.now()
    )
    db.add(revision_plan)
    db.commit()
    db.refresh(revision_plan)

    return {
        "success": True,
        "plan": plan,
        "plan_id": revision_plan.id
    }


@app.get("/api/revision-plan/{user_id}")
async def get_revision_plan(user_id: int, db: Session = Depends(get_db)):
    """Get the latest revision plan for a user"""
    plan = db.query(RevisionPlan).filter(RevisionPlan.user_id == user_id).order_by(
        RevisionPlan.created_at.desc()
    ).first()

    if not plan:
        return {"plan": None}

    return {"plan": plan.plan_json}


@app.get("/api/progress/{user_id}")
async def get_progress(user_id: int, db: Session = Depends(get_db)):
    """Get progress data for dashboard"""
    attempts = db.query(QuizAttempt).filter(QuizAttempt.user_id == user_id).order_by(
        QuizAttempt.attempted_at.asc()
    ).all()

    topic_progress = {}
    for attempt in attempts:
        if attempt.topic_id not in topic_progress:
            topic_progress[attempt.topic_id] = []
        topic_progress[attempt.topic_id].append({
            "attempt_id": attempt.id,
            "score": attempt.score,
            "attempted_at": attempt.attempted_at.isoformat()
        })

    topic_avg_scores = {}
    for topic_id, scores in topic_progress.items():
        if scores:
            topic_avg_scores[topic_id] = sum(s["score"] for s in scores) / len(scores)

    return {
        "attempts": [
            {
                "id": a.id,
                "topic_id": a.topic_id,
                "score": a.score,
                "attempted_at": a.attempted_at.isoformat()
            } for a in attempts
        ],
        "topic_progress": topic_avg_scores
    }


@app.get("/api/explain/{user_id}/{topic_name}")
async def explain_topic(user_id: int, topic_name: str):
    """Explain a topic using only the uploaded material"""
    try:
        retrieved_blocks = retrieve_topic_context(topic_name, user_id, top_k=4)
        explanation = build_grounded_explanation(topic_name, retrieved_blocks)
        return {
            "success": True,
            "topic": topic_name,
            "explanation": explanation,
            "sources": [
                {"citation": b["citation"], "content": b["content"]}
                for b in retrieved_blocks
            ]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
    
