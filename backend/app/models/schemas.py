from typing import List, Literal

from pydantic import BaseModel, Field


class Message(BaseModel):
    """Single normalized chat message extracted from a supported platform."""

    id: int = Field(..., ge=1)
    role: Literal["user", "assistant", "unknown"]
    content: str = Field(..., min_length=1, max_length=50000)


class ContextRequest(BaseModel):
    """Payload sent by the extension to generate a structured context summary."""

    conversationTitle: str = Field(..., min_length=1, max_length=300)
    messages: List[Message] = Field(..., min_length=1, max_length=500)
    compressionMode: Literal["compact", "balanced", "detailed", "maximum"]


class ContextResponse(BaseModel):
    """Structured continuation context returned by Gemini."""

    overview: List[str]
    requirements: List[str]
    techStack: List[str]
    architecture: List[str]
    decisions: List[str]
    constraints: List[str]
    completedWork: List[str]
    errors: List[str]
    pendingTasks: List[str]
    nextStep: str
