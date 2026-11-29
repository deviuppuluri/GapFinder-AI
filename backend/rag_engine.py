"""
RAG Engine - Separated Retrieval and Generation logic
"""
import os
import json
from typing import List, Dict, Any
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from ingestion import query_user_documents

# Initialize LLM
def get_llm():
    """Get configured LLM instance"""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        # Fallback for demo - use a mock or raise error
        raise ValueError("GEMINI_API_KEY not set in environment")
    return ChatGoogleGenerativeAI(
        model="gemini-1.5-flash",
        google_api_key=api_key,
        temperature=0.3
    )


# STAGE 1: RETRIEVAL ONLY (No LLM generation here)
def retrieve_topic_context(topic_name: str, user_id: int, top_k: int = 4) -> List[Dict[str, Any]]:
    """
    Retrieve relevant context from user's study materials for a given topic.
    This is the retrieval stage - NO LLM CALLS.
    """
    retrieved_blocks = query_user_documents(user_id, topic_name, doc_type="notes", top_k=top_k)

    # Add citation field for easy reference
    for block in retrieved_blocks:
        block["citation"] = f"{block['metadata']['filename']}, Page {block['metadata']['page']}"

    return retrieved_blocks


def retrieve_syllabus_context(user_id: int) -> List[Dict[str, Any]]:
    """Retrieve all syllabus content"""
    return query_user_documents(user_id, "", doc_type="syllabus", top_k=50)


def retrieve_past_paper_context(user_id: int) -> List[Dict[str, Any]]:
    """Retrieve all past paper content"""
    return query_user_documents(user_id, "", doc_type="past_paper", top_k=50)


# STAGE 2: GROUNDED GENERATION (Uses strictly the output of Stage 1)
def build_grounded_quiz_prompt(topic_name: str, retrieved_blocks: List[Dict[str, Any]]) -> str:
    """
    Build a grounded prompt for quiz generation using only retrieved context.
    """
    if not retrieved_blocks:
        context_str = "No relevant study material found for this topic."
    else:
        context_str = "\n\n".join(
            [f"[Source: {b['citation']}]\n{b['content']}" for b in retrieved_blocks]
        )

    prompt = f"""
You are a diagnostic exam generator. Create 2-3 diagnostic questions on "{topic_name}".

STRICT RULES:
1. Base your questions ONLY on the Context provided below. Do not use outside knowledge.
2. Include the exact citation for every question.
3. Return valid JSON with the following structure:
{{
    "topic": "{topic_name}",
    "quiz_type": "mcq",
    "questions": [
        {{
            "question": "Question text",
            "options": ["A", "B", "C", "D"],
            "correct_answer": "A",
            "explanation": "Why this is correct and others are wrong",
            "citation": "filename, Page X"
        }}
    ]
}}

Context:
{context_str}
"""
    return prompt


def build_grounded_explanation(topic_name: str, retrieved_blocks: List[Dict[str, Any]]) -> str:
    """
    Generate a grounded explanation for a topic using only retrieved context.
    """
    if not retrieved_blocks:
        return f"No study material found for '{topic_name}'. Please upload relevant notes or textbook chapters."

    context_str = "\n\n".join(
        [f"[Source: {b['citation']}]\n{b['content']}" for b in retrieved_blocks]
    )

    prompt = f"""
You are a study tutor. Explain the topic "{topic_name}" using ONLY the provided context.

STRICT RULES:
1. Use ONLY the provided context. Do not use outside knowledge.
2. If the answer is not in the context, state: "The uploaded material does not cover this topic."
3. Cite sources using the format: [Source: filename, Page X]
4. Write a clear, structured explanation with headings if appropriate.

Context:
{context_str}
"""
    return prompt


def build_gap_analysis_prompt(topic_name: str, wrong_answers: List[Dict[str, Any]], retrieved_blocks: List[Dict[str, Any]]) -> str:
    """
    Generate diagnostic reason for why a topic is weak.
    """
    if not wrong_answers:
        return f"No incorrect answers to analyze for '{topic_name}'."

    wrong_str = "\n".join([
        f"- Q: {w['question']}\n  Your answer: {w['user_answer']}\n  Correct: {w['correct_answer']}\n  Explanation: {w['explanation']}"
        for w in wrong_answers
    ])

    context_str = "\n\n".join(
        [f"[Source: {b['citation']}]\n{b['content']}" for b in retrieved_blocks]
    )

    prompt = f"""
Analyze the student's incorrect answers for topic "{topic_name}" and provide a concise diagnostic reason
explaining what specific concepts they are struggling with.

STRICT RULES:
1. Base analysis ONLY on the provided context and wrong answers.
2. Identify specific subtopics or concepts the student missed.
3. Return a single paragraph diagnostic reason.
4. Mention the citation sources where these concepts are covered.

Wrong Answers:
{wrong_str}

Reference Context:
{context_str}
"""
    return prompt


def build_topic_map_prompt(syllabus_chunks: List[Dict[str, Any]]) -> str:
    """
    Generate a structured topic map from syllabus content.
    """
    context_str = "\n\n".join(
        [f"[Source: {b['citation']}]\n{b['content']}" for b in syllabus_chunks]
    )

    prompt = f"""
Extract a hierarchical syllabus topic map from the provided syllabus documents.

STRICT RULES:
1. Use ONLY the provided context.
2. Return valid JSON with this structure:
{{
    "topics": [
        {{
            "name": "Main Topic Name",
            "subtopics": ["Subtopic 1", "Subtopic 2", "Subtopic 3"]
        }}
    ]
}}
3. Include all major topics and subtopics found in the syllabus.

Context:
{context_str}
"""
    return prompt


def build_past_paper_weightage_prompt(past_paper_chunks: List[Dict[str, Any]], topic_names: List[str]) -> str:
    """
    Match past paper questions to syllabus topics to calculate exam weightage.
    """
    context_str = "\n\n".join(
        [f"[Source: {b['citation']}]\n{b['content']}" for b in past_paper_chunks]
    )

    topics_str = ", ".join(topic_names)

    prompt = f"""
Analyze the past exam papers and count how many questions relate to each syllabus topic.

SYLLABUS TOPICS: {topics_str}

STRICT RULES:
1. Use ONLY the provided past paper content.
2. Match each question to the most relevant syllabus topic.
3. Return valid JSON with this structure:
{{
    "topic_weightage": {{
        "Topic Name 1": frequency_count,
        "Topic Name 2": frequency_count
    }}
}}
4. Only include topics that appear in the past papers.

Context:
{context_str}
"""
    return prompt


def build_revision_plan_prompt(priority_topics: List[Dict[str, Any]], days_available: int, hours_per_day: int) -> str:
    """
    Generate an adaptive revision plan.
    """
    topics_str = "\n".join([
        f"- {t['name']}: Accuracy {t['accuracy']}%, Status {t['status']}, Exam Frequency {t['exam_frequency']}, Priority {t['priority_score']}"
        for t in priority_topics
    ])

    total_hours = days_available * hours_per_day

    prompt = f"""
Generate a day-by-day revision plan for a student with {days_available} days and {hours_per_day} hours per day (total {total_hours} hours).

TOPICS PRIORITIZED BY WEAKNESS AND EXAM IMPORTANCE:
{topics_str}

STRICT RULES:
1. Prioritize weak topics with high exam frequency first.
2. Allocate more time to weaker topics.
3. Include specific subtopics to focus on each day.
4. Return valid JSON with this structure:
{{
    "total_days": {days_available},
    "hours_per_day": {hours_per_day},
    "daily_schedule": [
        {{
            "day": 1,
            "date": "2024-01-15",
            "topics": [
                {{
                    "topic": "Topic Name",
                    "subtopics": ["subtopic1", "subtopic2"],
                    "hours": 1.5,
                    "focus": "Specific focus areas"
                }}
            ],
            "total_hours": 2.0
        }}
    ]
}}
5. Ensure total hours per day equals {hours_per_day}.
6. Cover all topics by the end of the schedule.
"""
    return prompt


# LLM Generation Functions
async def generate_with_llm(prompt: str) -> str:
    """Generate response from LLM"""
    try:
        llm = get_llm()
        response = await llm.ainvoke(prompt)
        return response.content
    except Exception as e:
        return f"Error generating response: {str(e)}"


async def generate_topic_map(syllabus_chunks: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Generate topic map from syllabus"""
    prompt = build_topic_map_prompt(syllabus_chunks)
    response = await generate_with_llm(prompt)
    try:
        return json.loads(response)
    except:
        return {"topics": []}


async def generate_past_paper_weightage(past_paper_chunks: List[Dict[str, Any]], topic_names: List[str]) -> Dict[str, Any]:
    """Generate topic weightage from past papers"""
    prompt = build_past_paper_weightage_prompt(past_paper_chunks, topic_names)
    response = await generate_with_llm(prompt)
    try:
        return json.loads(response)
    except:
        return {"topic_weightage": {}}


async def generate_revision_plan(priority_topics: List[Dict[str, Any]], days_available: int, hours_per_day: int) -> Dict[str, Any]:
    """Generate revision plan"""
    prompt = build_revision_plan_prompt(priority_topics, days_available, hours_per_day)
    response = await generate_with_llm(prompt)
    try:
        return json.loads(response)
    except:
        return {
            "total_days": days_available,
            "hours_per_day": hours_per_day,
            "daily_schedule": []
        }


async def generate_gap_reason(topic_name: str, wrong_answers: List[Dict[str, Any]], retrieved_blocks: List[Dict[str, Any]]) -> str:
    """Generate diagnostic reason for gap"""
    prompt = build_gap_analysis_prompt(topic_name, wrong_answers, retrieved_blocks)
    return await generate_with_llm(prompt)


async def explain_topic_grounded(topic_name: str, retrieved_blocks: List[Dict[str, Any]]) -> str:
    """Generate grounded explanation for topic"""
    prompt = build_grounded_explanation(topic_name, retrieved_blocks)
    return await generate_with_llm(prompt)