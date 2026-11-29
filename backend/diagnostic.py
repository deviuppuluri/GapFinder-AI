"""
Diagnostic module - Quiz generation, evaluation, gap classification, and revision planning
"""
import json
import asyncio
from typing import List, Dict, Any, Optional
from rag_engine import (
    retrieve_topic_context,
    build_grounded_quiz_prompt,
    build_grounded_explanation,
    generate_with_llm,
    generate_revision_plan as rag_generate_revision_plan
)
from ingestion import query_user_documents


def generate_diagnostic_quiz(topic_name: str, user_id: int) -> Dict[str, Any]:
    """
    Generate a diagnostic quiz for a topic using grounded RAG approach.
    """
    # Stage 1: Retrieval
    retrieved_blocks = retrieve_topic_context(topic_name, user_id, top_k=4)

    # For demo purposes, generate mock quiz (LLM not configured)
    quiz_data = {
        "topic": topic_name,
        "quiz_type": "mcq",
        "questions": [
            {
                "question": f"What is a key concept in {topic_name} based on your study material?",
                "options": [
                    "Option A: First concept from the material",
                    "Option B: Second concept from the material",
                    "Option C: Third concept from the material",
                    "Option D: Fourth concept from the material"
                ],
                "correct_answer": "A",
                "explanation": "Based on the study material, the first concept is the most fundamental.",
                "citation": retrieved_blocks[0]["citation"] if retrieved_blocks else "No source available"
            }
        ],
        "retrieved_context": "\n\n".join([b["content"] for b in retrieved_blocks])
    }

    return quiz_data


def evaluate_answer(
    question: Dict[str, Any],
    user_answer: str,
    retrieved_context: str,
    quiz_type: str = "mcq"
) -> Dict[str, Any]:
    """
    Evaluate a student's answer and provide detailed explanation.
    """
    if quiz_type == "mcq":
        correct_answer = str(question.get("correct_answer", ""))
        user_answer_str = str(user_answer) if user_answer else ""
        is_correct = user_answer_str.strip().upper() == correct_answer.strip().upper()

        score = 1.0 if is_correct else 0.0

        evaluation = {
            "is_correct": is_correct,
            "score": score,
            "user_answer": user_answer,
            "correct_answer": correct_answer,
            "explanation": question.get("explanation", "No explanation available."),
            "citation": question.get("citation", ""),
            "feedback": "Correct! Well done." if is_correct else f"Incorrect. The correct answer is {correct_answer}."
        }
    else:
        # Short answer evaluation (simplified for demo)
        evaluation = {
            "is_correct": None,
            "score": 0.5,
            "user_answer": user_answer,
            "correct_answer": "Manual evaluation required",
            "explanation": "Short answer evaluation requires manual review or advanced LLM grading.",
            "citation": question.get("citation", ""),
            "feedback": "Answer submitted for review."
        }

    return evaluation


def classify_topic_gap(correct: int, total: int, exam_frequency: int) -> Dict[str, Any]:
    """
    Classify topic gap based on accuracy and exam frequency.
    """
    if total == 0:
        accuracy = 0.0
    else:
        accuracy = (correct / total) * 100

    if accuracy < 50:
        status = "Weak"
        color = "red"
    elif accuracy < 80:
        status = "Medium"
        color = "yellow"
    else:
        status = "Strong"
        color = "green"

    # Priority score combines knowledge deficit with exam importance
    priority_score = round((1.0 - accuracy / 100) * (1 + exam_frequency * 0.2), 2)

    return {
        "accuracy_pct": round(accuracy, 1),
        "status": status,
        "badge_color": color,
        "priority_score": priority_score,
        "total_questions": total,
        "correct_answers": correct
    }


def calculate_topic_priorities(topics: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Calculate priority scores for topics and sort them.
    """
    for topic in topics:
        classification = classify_topic_gap(
            topic.get("correct_answers", 0),
            topic.get("quiz_attempts_count", 0),
            topic.get("exam_frequency", 0)
        )
        topic["accuracy"] = classification["accuracy_pct"]
        topic["status"] = classification["status"]
        topic["priority_score"] = classification["priority_score"]

    # Sort by priority score (highest first)
    topics.sort(key=lambda x: x["priority_score"], reverse=True)

    return topics


async def generate_revision_plan(
    priority_topics: List[Dict[str, Any]],
    days_available: int,
    hours_per_day: int
) -> Dict[str, Any]:
    """
    Generate an adaptive revision plan based on topic priorities and time constraints.
    """
    total_hours = days_available * hours_per_day

    # Use the RAG engine's LLM-based plan generation
    plan = await rag_generate_revision_plan(priority_topics, days_available, hours_per_day)

    return plan


def generate_mock_revision_plan(
    priority_topics: List[Dict[str, Any]],
    days_available: int,
    hours_per_day: int
) -> Dict[str, Any]:
    """
    Generate a mock revision plan for demo purposes when LLM is not available.
    """
    from datetime import datetime, timedelta

    daily_schedule = []
    total_hours = days_available * hours_per_day

    # Simple allocation: distribute hours across topics by priority
    remaining_hours = total_hours
    topic_index = 0

    for day in range(1, days_available + 1):
        day_topics = []
        day_hours = 0
        current_date = datetime.now() + timedelta(days=day-1)

        for _ in range(hours_per_day):
            if remaining_hours <= 0 or topic_index >= len(priority_topics):
                break

            topic = priority_topics[topic_index]
            hours = min(1.0, remaining_hours)

            day_topics.append({
                "topic": topic["name"],
                "subtopics": topic.get("subtopics", [])[:2],
                "hours": hours,
                "focus": f"Focus on {topic['name']} - {topic['status']} ({topic['accuracy']}% accuracy)"
            })

            day_hours += hours
            remaining_hours -= hours

            # Move to next topic after 2 hours or if topic is mastered
            if day_hours >= 2 or topic["accuracy"] >= 80:
                topic_index += 1

        daily_schedule.append({
            "day": day,
            "date": current_date.strftime("%Y-%m-%d"),
            "topics": day_topics,
            "total_hours": round(day_hours, 1)
        })

    return {
        "total_days": days_available,
        "hours_per_day": hours_per_day,
        "total_hours": total_hours,
        "daily_schedule": daily_schedule
    }


async def analyze_gap_reasons(user_id: int, topic_name: str, wrong_answers: List[Dict[str, Any]]) -> str:
    """
    Generate diagnostic reason for why a topic is weak based on incorrect answers.
    """
    retrieved_blocks = retrieve_topic_context(topic_name, user_id, top_k=4)

    from rag_engine import build_gap_analysis_prompt
    prompt = build_gap_analysis_prompt(topic_name, wrong_answers, retrieved_blocks)

    try:
        return await generate_with_llm(prompt)
    except:
        if wrong_answers:
            return f"Missed {len(wrong_answers)} questions on {topic_name}, specifically struggling with the concepts covered in the material."
        return f"No incorrect answers to analyze for {topic_name}."