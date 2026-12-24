"""Emails, through any SMTP server. Without one, dev writes them to the log."""
import logging
import smtplib
import ssl
from email.headerregistry import Address
from email.message import EmailMessage
from email.utils import localtime, make_msgid

from app.config import settings

log = logging.getLogger(__name__)

# On these ports the connection is encrypted from the start; on others it becomes so.
# 2465 is what providers offer where a host blocks 465.
TLS_PORTS = {465, 2465}
TIMEOUT_SECONDS = 15


class MailError(Exception):
    """The mail server didn't take the message."""


def available() -> bool:
    return bool(settings.smtp_host) or settings.is_dev


def send(to: str, subject: str, text: str) -> None:
    if not settings.smtp_host:
        if not settings.is_dev:
            raise MailError("SMTP_HOST is not set")
        log.info("No SMTP_HOST, so this email is only here.\nTo: %s\n%s\n\n%s", to, subject, text)
        return
    sender = Address(display_name="PokerNight", addr_spec=settings.mail_from)
    message = EmailMessage()
    message["From"] = sender
    message["To"] = to
    message["Subject"] = subject
    message["Date"] = localtime()
    message["Message-ID"] = make_msgid(domain=sender.domain)
    message["Auto-Submitted"] = "auto-generated"  # no "I'm on holiday" in return
    message.set_content(text)
    try:
        with _connect() as server:
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(message)
    except (smtplib.SMTPException, OSError) as exc:
        raise MailError(_reason(exc)) from exc


def _connect() -> smtplib.SMTP:
    host, port = settings.smtp_host, settings.smtp_port
    tls = ssl.create_default_context()
    if port in TLS_PORTS:
        return smtplib.SMTP_SSL(host, port, timeout=TIMEOUT_SECONDS, context=tls)
    server = smtplib.SMTP(host, port, timeout=TIMEOUT_SECONDS)
    try:
        server.ehlo()
        if server.has_extn("starttls"):
            server.starttls(context=tls)
        elif settings.smtp_user:
            raise MailError("The mail server offers no encryption, so it doesn't get the password")
    except BaseException:
        server.close()
        raise
    return server


def _reason(exc: Exception) -> str:
    if isinstance(exc, smtplib.SMTPRecipientsRefused):  # its text is people's addresses
        return f"SMTPRecipientsRefused {[code for code, _ in exc.recipients.values()]}"
    return f"{type(exc).__name__}: {exc}"
