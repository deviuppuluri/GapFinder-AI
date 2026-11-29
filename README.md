# GapFinder AI - AI-Powered Diagnostic Study Assistant

A full-stack web application that acts like a "study doctor" — it ingests your course materials, tests your understanding using grounded questions, diagnoses exact knowledge gaps, and generates an adaptive, time-bound revision plan.

## Features

- **📁 Material Upload**: Upload syllabus, study notes, and past papers (PDF/Text)
- **🗺️ Topic Map**: Automatic extraction of hierarchical topics from syllabus
- **📝 Diagnostic Quiz**: AI-generated questions grounded in your materials with citations
- **🔍 Gap Report**: Visual breakdown of Weak/Medium/Strong topics with data-backed reasons
- **📅 Adaptive Revision Plan**: Prioritized daily schedule based on weakness and exam importance
- **💬 Grounded Tutor Chat**: "Explain this topic" assistant using only your uploaded materials
- **📊 Progress Dashboard**: Track improvement across quiz attempts
- **🔐 Demo Login**: Pre-seeded demo credentials for immediate testing

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + Tailwind CSS + Vite |
| Backend | FastAPI + Uvicorn |
| Database | SQLite (SQLAlchemy) |
| Vector Store | ChromaDB |
| AI | Google Gemini API (via LangChain) |
| Document Parsing | PyMuPDF (fitz) |

## Project Structure

```
GapFinder AI/
├── backend/
│   ├── main.py              # FastAPI app & API endpoints
│   ├── database.py          # Database configuration
│   ├── models.py            # SQLAlchemy & Pydantic models
│   ├── ingestion.py         # Document parsing & chunking
│   ├── rag_engine.py        # RAG: Retrieval + Generation
│   ├── diagnostic.py        # Quiz, evaluation, gap analysis
│   └── seed_demo.py         # Demo data seeding
├── frontend/
│   ├── src/
│   │   ├── pages/           # Page components
│   │   │   ├── Login.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Upload.jsx
│   │   │   ├── Quiz.jsx
│   │   │   ├── GapReport.jsx
│   │   │   └── RevisionPlan.jsx
│   │   ├── components/
│   │   │   └── TopicChat.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
├── storage/
│   ├── uploads/             # Uploaded files
│   ├── chroma_db/           # Vector database
│   └── study_app.db         # SQLite database
├── requirements.txt
├── .env
├── start.py                 # Startup script
└── README.md
```

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 18+
- Google Gemini API Key (get one at https://makersuite.google.com/app/apikey)

### Installation

1. **Clone and navigate to the project:**
   ```bash
   cd "GapFinder AI"
   ```

2. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment:**
   ```bash
   # Edit .env file and add your Gemini API key
   GEMINI_API_KEY=your_actual_api_key_here
   ```

4. **Install frontend dependencies:**
   ```bash
   cd frontend
   npm install
   cd ..
   ```

5. **Run the application:**
   ```bash
   python start.py
   ```

   This starts both backend (port 8000) and frontend (port 5173).

### Demo Login

- **Email**: `student@demo.com`
- **Password**: `demo123`

## Usage Flow

1. **Login** with demo credentials
2. **Upload Materials**:
   - Upload your syllabus (creates topic map)
   - Add study notes/textbook chapters
   - Upload past exam papers (calculates exam weightage)
3. **Take Diagnostic Quiz**: Select a topic, answer AI-generated questions with citations
4. **View Gap Report**: See Weak/Medium/Strong topics with visual charts
5. **Generate Revision Plan**: Enter available days/hours, get prioritized schedule
6. **Use Tutor Chat**: Ask about any topic — answers cite your materials
7. **Track Progress**: Dashboard shows improvement over time

## Architecture: RAG Pipeline

The app enforces strict separation between **Retrieval** and **Generation**:

```
┌─────────────────────────────────────────────────────────┐
│                    STAGE 1: RETRIEVAL                    │
│  • Query ChromaDB with topic name                        │
│  • Filter by user_id and doc_type="notes"               │
│  • Return top 3-5 chunks with metadata (filename, page) │
└────────────────────────┬────────────────────────────────┘
                         │ Retrieved Context
                         ▼
┌─────────────────────────────────────────────────────────┐
│                    STAGE 2: GENERATION                   │
│  • Pass ONLY retrieved chunks to LLM                    │
│  • Prompt: "Use ONLY provided context. Cite sources."  │
│  • Output: Quiz questions, explanations, plans          │
└─────────────────────────────────────────────────────────┘
```

This ensures **no hallucination** — every AI output is grounded in your uploaded materials.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/login` | User login |
| POST | `/api/documents` | Upload document |
| GET | `/api/documents/{user_id}` | List user documents |
| GET | `/api/topics/{user_id}` | List user topics |
| POST | `/api/quiz/{user_id}/{topic_id}` | Generate/Submit quiz |
| GET | `/api/gap-report/{user_id}` | Get gap analysis |
| POST | `/api/revision-plan` | Generate revision plan |
| GET | `/api/revision-plan/{user_id}` | Get latest plan |
| GET | `/api/progress/{user_id}` | Get progress data |
| GET | `/api/explain/{user_id}/{topic}` | Grounded topic explanation |

## Development

### Run Backend Only
```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Run Frontend Only
```bash
cd frontend
npm run dev
```

### Seed Demo Data Manually
```bash
python -m backend.seed_demo
```

## Key Implementation Details

### Document Ingestion
- PDFs parsed with PyMuPDF (page-level text extraction)
- Text split into ~600-char chunks with 100-char overlap
- Metadata: filename, doc_type, page_number stored with each chunk
- Embeddings stored in ChromaDB per user

### Topic Map Generation
- Syllabus chunks → LLM → Structured JSON (topics + subtopics)
- Past paper chunks → Vector similarity → Match to syllabus topics
- Exam frequency calculated per topic

### Gap Classification
- **Weak (🔴)**: Accuracy < 50%
- **Medium (🟡)**: Accuracy 50-79%
- **Strong (🟢)**: Accuracy ≥ 80%
- Priority = (1 - Accuracy) × (1 + Exam_Frequency × 0.2)

### Revision Plan Algorithm
1. Calculate priority score for each topic
2. Sort by priority (highest first)
3. Allocate hours proportionally to priority
4. Generate day-by-day schedule with subtopic focus

## Customization

### Add New Document Types
Edit `ingestion.py` and `main.py` to handle new `doc_type` values.

### Modify Gap Thresholds
Edit `diagnostic.py` → `classify_topic_gap()` function.

### Change LLM Provider
Edit `rag_engine.py` → `get_llm()` function to use OpenAI, Anthropic, etc.

## License

MIT License — Built for NxtWave Hackathon PS 2026

## Acknowledgments

- Built with FastAPI, React, ChromaDB, and Google Gemini
- Inspired by the need for diagnostic, not just generative, study tools