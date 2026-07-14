import httpx
from app.config import settings


class TeamsClient:
    def __init__(self):
        self.webhook_url = settings.TEAMS_WEBHOOK_URL
        self.is_mock = not self.webhook_url

    async def send_alert(self, title: str, message: str, severity: str = "info"):
        if self.is_mock:
            print(f"[Mock Teams] Alert: {title} | {message}")
            return True

        color = "6366f1"
        if severity == "critical":
            color = "ef4444"
        elif severity == "high":
            color = "f59e0b"

        card = {
            "@type": "MessageCard",
            "@context": "http://schema.org/extensions",
            "themeColor": color,
            "title": title,
            "text": message,
            "sections": [{
                "activityTitle": "PRISM Autonomous Intelligence",
                "activitySubtitle": "Enterprise AI Operating System",
                "facts": [{"name": "Severity", "value": severity.upper()}],
                "markdown": True
            }]
        }

        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                res = await client.post(self.webhook_url, json=card)
                return res.status_code == 200
            except Exception as e:
                print(f"Teams webhook error: {e}")
                return False


teams_client = TeamsClient()
