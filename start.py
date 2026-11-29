#!/usr/bin/env python3
"""
GapFinder AI - Startup Script
Run this script to start both backend and frontend servers
"""
import os
import sys
import subprocess
import time
import signal
import threading

def check_dependencies():
    """Check if required dependencies are installed"""
    try:
        import fastapi
        import uvicorn
        import sqlalchemy
        import chromadb
        import pypdf
        import langchain
        import langchain_google_genai
        print("✓ Python dependencies found")
        return True
    except ImportError as e:
        print(f"✗ Missing Python dependency: {e}")
        print("Run: pip install -r requirements.txt")
        return False

def check_env():
    """Check if .env file exists and has API key"""
    if not os.path.exists('.env'):
        print("✗ .env file not found")
        print("Create .env file with GEMINI_API_KEY")
        return False

    from dotenv import load_dotenv
    load_dotenv()

    if not os.getenv('GEMINI_API_KEY') or os.getenv('GEMINI_API_KEY') == 'your_gemini_api_key_here':
        print("⚠ GEMINI_API_KEY not set in .env")
        print("The app will run in demo mode with mock data")
        return True

    print("✓ GEMINI_API_KEY found")
    return True

def init_database():
    """Initialize database and seed demo data"""
    print("Initializing database...")
    try:
        from backend.seed_demo import seed_demo_data
        from backend.database import init_db
        init_db()
        seed_demo_data()
        print("✓ Database initialized with demo data")
        return True
    except Exception as e:
        print(f"✗ Database initialization failed: {e}")
        return False

def run_backend():
    """Run FastAPI backend server"""
    os.chdir('backend')
    subprocess.run([sys.executable, '-m', 'uvicorn', 'main:app', '--reload', '--host', '0.0.0.0', '--port', '8000'])

def run_frontend():
    """Run Vite frontend dev server"""
    os.chdir('frontend')
    # Check if node_modules exists
    if not os.path.exists('node_modules'):
        print("Installing frontend dependencies...")
        subprocess.run(['npm', 'install'], check=True)
    subprocess.run(['npm', 'run', 'dev'])

def main():
    print("=" * 50)
    print("GapFinder AI - AI-Powered Diagnostic Study Assistant")
    print("=" * 50)

    # Check dependencies
    if not check_dependencies():
        sys.exit(1)

    if not check_env():
        sys.exit(1)

    # Initialize database
    if not init_database():
        sys.exit(1)

    print("\nStarting servers...")
    print("Backend: http://localhost:8000")
    print("Frontend: http://localhost:5173")
    print("\nPress Ctrl+C to stop both servers\n")

    # Start backend in a thread
    backend_thread = threading.Thread(target=run_backend, daemon=True)
    backend_thread.start()

    # Wait a moment for backend to start
    time.sleep(3)

    # Start frontend (this will block)
    try:
        run_frontend()
    except KeyboardInterrupt:
        print("\n\nShutting down...")
    except Exception as e:
        print(f"\nError: {e}")

if __name__ == '__main__':
    main()