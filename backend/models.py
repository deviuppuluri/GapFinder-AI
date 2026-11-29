"""
Pydantic models and SQLAlchemy ORM models
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, JSON, Float, Boolean
from sqlalchemy.orm import relationship
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
from database import Base

# SQLAlchemy Models
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    password = Column(String)
    name = Column(String)
    created_at = Column(DateTime, default=datetime.now)

    documents = relationship("Document", back_populates="owner")
    topics = relationship("Topic", back_populates="owner")
    quiz_attempts = relationship("QuizAttempt", back_populates="owner")
    revision_plans = relationship("RevisionPlan", back_populates="owner")


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    filename = Column(String)
    doc_type = Column(String)  # syllabus, notes, past_paper
    file_path = Column(String)
    upload_date = Column(DateTime, default=datetime.now)

    owner = relationship("User", back_populates="documents")


class Topic(Base):
    __tablename__ = "topics"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    name = Column(String)
    subtopics = Column(JSON)  # List of subtopic strings
    exam_frequency = Column(Integer, default=0)
    accuracy = Column(Float, default=0.0)
    correct_answers = Column(Integer, default=0)
    quiz_attempts_count = Column(Integer, default=0)
    status = Column(String, default="Unattempted")  # Weak, Medium, Strong, Unattempted

    owner = relationship("User", back_populates="topics")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    topic_id = Column(Integer, ForeignKey("topics.id"))
    quiz_data = Column(JSON)
    user_answers = Column(JSON)
    evaluation = Column(JSON)
    score = Column(Float)
    attempted_at = Column(DateTime, default=datetime.now)

    owner = relationship("User", back_populates="quiz_attempts")


class RevisionPlan(Base):
    __tablename__ = "revision_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    plan_json = Column(JSON)
    days_available = Column(Integer)
    hours_per_day = Column(Integer)
    created_at = Column(DateTime, default=datetime.now)

    owner = relationship("User", back_populates="revision_plans")


# Pydantic Schemas
class UserCreate(BaseModel):
    email: str
    password: str
    name: str


class UserResponse(BaseModel):
    id: int
    email: str
    name: str

    class Config:
        from_attributes = True


class DocumentCreate(BaseModel):
    user_id: int
    doc_type: str
    filename: str


class DocumentResponse(BaseModel):
    id: int
    user_id: int
    filename: str
    doc_type: str
    upload_date: datetime

    class Config:
        from_attributes = True


class TopicCreate(BaseModel):
    user_id: int
    name: str
    subtopics: List[str]
    exam_frequency: int = 0


class TopicResponse(BaseModel):
    id: int
    user_id: int
    name: str
    subtopics: List[str]
    exam_frequency: int
    accuracy: float
    status: str

    class Config:
        from_attributes = True


class QuizAttemptCreate(BaseModel):
    user_id: int
    topic_id: int
    quiz_data: Dict[str, Any]
    user_answers: Optional[Dict[str, Any]] = None


class QuizAttemptResponse(BaseModel):
    id: int
    user_id: int
    topic_id: int
    quiz_data: Dict[str, Any]
    user_answers: Optional[Dict[str, Any]]
    evaluation: Optional[Dict[str, Any]]
    score: Optional[float]
    attempted_at: datetime

    class Config:
        from_attributes = True


class RevisionPlanCreate(BaseModel):
    user_id: int
    plan_json: Dict[str, Any]
    days_available: int
    hours_per_day: int


class RevisionPlanResponse(BaseModel):
    id: int
    user_id: int
    plan_json: Dict[str, Any]
    days_available: int
    hours_per_day: int
    created_at: datetime

    class Config:
        from_attributes = True