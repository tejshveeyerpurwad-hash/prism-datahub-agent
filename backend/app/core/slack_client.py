import httpx
import json
from typing import Optional
from app.config import settings


class SlackClient:
    def __init__(self):
        self.webhook_url = settings.SLACK_WEBHOOK_URL
        self.token = settings.SLACK_TOKEN
        self.is_mock = not self.webhook_url and not self.token

    async def send_alert(self, title: str, message: str, severity: str = "info", channel: Optional[str] = None):
        if self.is_mock:
            print(f"[Mock Slack] Alert: {title} | {message}")
            return True

        color = "#6366f1"
        if severity == "critical":
            color = "#ef4444"
        elif severity == "high":
            color = "#f59e0b"

        blocks = {
            "attachments": [{
                "color": color,
                "title": title,
                "text": message,
                "footer": "PRISM Autonomous Intelligence",
                "ts": int(__import__("time").time())
            }]
        }

        if self.webhook_url:
            async with httpx.AsyncClient(timeout=10.0) as client:
                try:
                    res = await client.post(self.webhook_url, json=blocks)
                    return res.status_code == 200
                except Exception as e:
                    print(f"Slack webhook error: {e}")
                    return False
        return True

    async def send_message(self, channel: str, text: str):
        if self.is_mock or not self.token:
            print(f"[Mock Slack] Message to {channel}: {text}")
            return True

        url = "https://slack.com/api/chat.postMessage"
        headers = {"Authorization": f"Bearer {self.token}", "Content-Type": "application/json"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                res = await client.post(url, json={"channel": channel, "text": text}, headers=headers)
                return res.status_code == 200
            except Exception as e:
                print(f"Slack message error: {e}")
                return False


slack_client = SlackClient()
