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
    if os.path.exists("static/index.html"):
        return FileResponse("static/index.html")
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
            <h1>🎓 GapFinder AI</h1>
            <p>AI-Powered Diagnostic Study Assistant</p>
            <form id="loginForm">
                <div class="form-group">
                    <label for="email">Email</label>
                    <input type="email" id="email" name="email" required placeholder="student@demo.com">
                </div>
                <div class="form-group">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password" required placeholder="demo123">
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
    return HTMLResponse("<h1>Dashboard</h1><p>Frontend static/index.html not found.</p>")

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
