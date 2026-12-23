"""The contact page's form: anyone can write; only the site's owner reads.

``POST /contact`` keeps the message and, when an SMTP server is set up,
emails it to ``DOCMIND_CONTACT_TO``. ``GET /contact/messages`` lists them for
an account whose email is in ``DOCMIND_ADMIN_EMAILS``.

Spam is kept down without a CAPTCHA: a hidden field that people leave empty
(a filled one is accepted and dropped), and at most a few messages an hour
from one network address, which is stored only as a salted hash.
"""

from __future__ import annotations

import hashlib
import logging
import os
import smtplib
from email.message import EmailMessage

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from src.api.dependencies import get_principal
from src.db import repos
from src.db.repos import Principal

logger = logging.getLogger("docmind.contact")

contact_router = APIRouter(prefix="/contact", tags=["contact"])

PER_HOUR = 5
TOPICS = ("A question", "A demo for my team", "Pricing or hosting", "A problem", "Something else")


class ContactIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=200)
    organisation: str = Field(default="", max_length=160)
    topic: str = Field(default="", max_length=60)
    message: str = Field(min_length=10, max_length=5000)
    # the hidden field: a person never sees it, so it stays empty
    website: str = Field(default="", max_length=200)

    @field_validator("name", "organisation", "topic", "message", mode="before")
    @classmethod
    def _strip(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip()
        local, _, domain = v.partition("@")
        if not local or "." not in domain or " " in v:
            raise ValueError("Enter an email address such as name@company.com.")
        return v


class ContactOut(BaseModel):
    ok: bool = True


def admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.getenv("DOCMIND_ADMIN_EMAILS", "").split(",") if e.strip()}


def is_admin(email: str | None) -> bool:
    return bool(email) and email.strip().lower() in admin_emails()


def _sender_hash(request: Request) -> str:
    host = request.client.host if request.client else ""
    salt = os.getenv("JWT_SECRET_KEY", "") or "docmind"
    return hashlib.sha256(f"{salt}|{host}".encode()).hexdigest()


def _email_owner(m: ContactIn) -> None:
    """Send the message on by email, when an SMTP server is set up; never raises."""
    host, to = os.getenv("DOCMIND_SMTP_HOST", ""), os.getenv("DOCMIND_CONTACT_TO", "")
    if not host or not to:
        return
    mail = EmailMessage()
    mail["Subject"] = f"DocMind contact: {m.topic or 'a message'} from {m.name}"
    mail["From"] = os.getenv("DOCMIND_SMTP_FROM", "") or os.getenv("DOCMIND_SMTP_USER", "") or to
    mail["To"] = to
    mail["Reply-To"] = m.email
    lines = [f"From: {m.name} <{m.email}>"]
    if m.organisation:
        lines.append(f"Organisation: {m.organisation}")
    if m.topic:
        lines.append(f"About: {m.topic}")
    mail.set_content("\n".join(lines) + "\n\n" + m.message + "\n")
    try:
        with smtplib.SMTP(host, int(os.getenv("DOCMIND_SMTP_PORT", "587")), timeout=20) as s:
            s.starttls()
            user = os.getenv("DOCMIND_SMTP_USER", "")
            if user:
                s.login(user, os.getenv("DOCMIND_SMTP_PASSWORD", ""))
            s.send_message(mail)
    except Exception:  # the message is already kept; email is a courtesy
        logger.exception("contact email not sent")


@contact_router.post("", response_model=ContactOut)
def send(payload: ContactIn, request: Request, background: BackgroundTasks) -> ContactOut:
    """Keep a message from the contact page (and email it on, when set up)."""
    if payload.website:
        logger.info("contact message dropped: hidden field filled")
        return ContactOut()
    sender = _sender_hash(request)
    if repos.recent_contact_count(sender) >= PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many messages from this network in the last hour. Please try again later, or write by email.",
        )
    repos.save_contact_message(
        name=payload.name,
        email=payload.email,
        organisation=payload.organisation,
        topic=payload.topic,
        message=payload.message,
        sender_hash=sender,
    )
    background.add_task(_email_owner, payload)
    return ContactOut()


def _admin(principal: Principal = Depends(get_principal)) -> Principal:
    user = repos.get_user(principal.user_id)
    if not user or not is_admin(user.get("email")):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the site's owner can read messages.")
    return principal


@contact_router.get("/messages")
def messages(principal: Principal = Depends(_admin)) -> dict:  # noqa: ARG001 - the owner only
    """Messages from the contact page, newest first."""
    return {"messages": repos.list_contact_messages()}


@contact_router.post("/messages/{message_id}/read", response_model=ContactOut)
def mark_read(message_id: str, principal: Principal = Depends(_admin)) -> ContactOut:  # noqa: ARG001
    if not repos.mark_contact_message_read(message_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No such message.")
    return ContactOut()
