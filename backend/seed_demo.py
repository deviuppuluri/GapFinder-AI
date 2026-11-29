"""
Seed demo data for testing
"""
from database import SessionLocal, init_db
from models import User, Document, Topic
from datetime import datetime

def seed_demo_data():
    """Create demo user and sample topics"""
    db = SessionLocal()
    try:
        # Create demo user
        demo_user = db.query(User).filter(User.email == "student@demo.com").first()
        if not demo_user:
            demo_user = User(
                email="student@demo.com",
                password="demo123",
                name="Demo Student"
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)

        user_id = demo_user.id

        # Sample topics for a typical CS/Math syllabus
        sample_topics = [
            {
                "name": "Data Structures",
                "subtopics": ["Arrays", "Linked Lists", "Stacks", "Queues", "Trees", "Graphs", "Hash Tables"],
                "exam_frequency": 8
            },
            {
                "name": "Algorithms",
                "subtopics": ["Sorting", "Searching", "Dynamic Programming", "Greedy Algorithms", "Divide and Conquer"],
                "exam_frequency": 10
            },
            {
                "name": "Database Systems",
                "subtopics": ["ER Model", "Relational Model", "SQL", "Normalization", "Transactions", "Indexing"],
                "exam_frequency": 6
            },
            {
                "name": "Operating Systems",
                "subtopics": ["Processes", "Scheduling", "Memory Management", "File Systems", "Deadlocks"],
                "exam_frequency": 7
            },
            {
                "name": "Computer Networks",
                "subtopics": ["OSI Model", "TCP/IP", "Routing", "Switching", "HTTP/HTTPS", "Security"],
                "exam_frequency": 5
            },
            {
                "name": "Calculus",
                "subtopics": ["Limits", "Derivatives", "Integrals", "Series", "Multivariable Calculus"],
                "exam_frequency": 4
            },
            {
                "name": "Probability & Statistics",
                "subtopics": ["Probability Distributions", "Hypothesis Testing", "Regression", "Bayesian Inference"],
                "exam_frequency": 3
            }
        ]

        for topic_data in sample_topics:
            existing = db.query(Topic).filter(
                Topic.user_id == user_id,
                Topic.name == topic_data["name"]
            ).first()

            if not existing:
                topic = Topic(
                    user_id=user_id,
                    name=topic_data["name"],
                    subtopics=topic_data["subtopics"],
                    exam_frequency=topic_data["exam_frequency"],
                    accuracy=0.0,
                    correct_answers=0,
                    quiz_attempts_count=0,
                    status="Unattempted"
                )
                db.add(topic)

        db.commit()
        print(f"Demo data seeded for user_id: {user_id}")
        print("Demo login: student@demo.com / demo123")

    except Exception as e:
        print(f"Error seeding demo data: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    init_db()
    seed_demo_data()