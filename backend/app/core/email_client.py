import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import List, Optional
from app.config import settings
from app.database import get_session_local


class EmailClient:
    def __init__(self):
        self.smtp_host = settings.SMTP_HOST
        self.smtp_port = settings.SMTP_PORT
        self.smtp_user = settings.SMTP_USER
        self.smtp_password = settings.SMTP_PASSWORD
        self.from_addr = settings.SMTP_FROM
        self.is_mock = not self.smtp_host

    async def send_notification(self, user_id: str, subject: str, body: str):
        if self.is_mock:
            print(f"[Mock Email] To user {user_id}: {subject}")
            return True

        from app.models.user import User
        db = get_session_local()
        try:
            user = db.query(User).filter(User.id == user_id).first()
            if not user or not user.email:
                print(f"User {user_id} not found or has no email")
                return False

            return await self._send_email(user.email, subject, body)
        finally:
            db.close()

    async def send_email(self, to_email: str, subject: str, body: str):
        return await self._send_email(to_email, subject, body)

    async def _send_email(self, to_email: str, subject: str, body: str) -> bool:
        if self.is_mock:
            print(f"[Mock Email] To {to_email}: {subject}")
            return True

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = self.from_addr
        msg["To"] = to_email

        html_part = MIMEText(body, "html")
        msg.attach(html_part)

        try:
            with smtplib.SMTP(self.smtp_host, self.smtp_port) as server:
                server.starttls()
                server.login(self.smtp_user, self.smtp_password)
                server.sendmail(self.from_addr, [to_email], msg.as_string())
            return True
        except Exception as e:
            print(f"Email send error: {e}")
            return False

    async def send_alert(self, title: str, message: str, severity: str = "info"):
        if self.is_mock:
            print(f"[Mock Email Alert]: {title}")
            return True

        html = f"""<html><body style="font-family: sans-serif; background: #09090b; color: #fafafa; padding: 24px;">
<div style="max-width: 600px; margin: 0 auto; border: 1px solid #27272a; border-radius: 8px; padding: 24px;">
<div style="border-bottom: 1px solid #27272a; padding-bottom: 16px; margin-bottom: 16px;">
<h1 style="font-size: 18px; margin: 0;">{title}</h1>
</div>
<p style="font-size: 14px; line-height: 1.6;">{message}</p>
<div style="border-top: 1px solid #27272a; padding-top: 16px; margin-top: 16px; font-size: 11px; color: #71717a;">
<p>PRISM — Autonomous Enterprise Intelligence Operating System</p>
</div></div></body></html>"""
        to_email = settings.SMTP_FROM
        return await self._send_email(to_email, title, html)


email_client = EmailClient()
