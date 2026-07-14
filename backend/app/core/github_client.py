import httpx
from typing import Dict, Any, Optional
from app.config import settings

class GitHubClient:
    """
    Automates GitHub operations such as checking files, committing code changes, 
    and generating pull requests for data pipeline and schema fixes.
    """
    def __init__(self):
        self.token = settings.GITHUB_TOKEN
        self.headers = {
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        }
        if self.token:
            self.headers["Authorization"] = f"Bearer {self.token}"
        
        self.is_mock = not self.token

    async def create_branch(self, repo: str, base_branch: str, new_branch: str) -> bool:
        """Creates a new branch from a base branch in GitHub."""
        if self.is_mock:
            print(f"[Mock Git] Created branch '{new_branch}' from '{base_branch}' on repo '{repo}'")
            return True

        # 1. Get SHA of base branch
        url_ref = f"https://api.github.com/repos/{repo}/git/ref/heads/{base_branch}"
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                res = await client.get(url_ref, headers=self.headers)
                if res.status_code != 200:
                    return False
                sha = res.json()["object"]["sha"]

                # 2. Post new ref
                url_create = f"https://api.github.com/repos/{repo}/git/refs"
                payload = {
                    "ref": f"refs/heads/{new_branch}",
                    "sha": sha
                }
                create_res = await client.post(url_create, json=payload, headers=self.headers)
                return create_res.status_code == 201
            except Exception as e:
                print(f"Git branching error: {e}")
                return False

    async def commit_file_change(self, repo: str, branch: str, path: str, content: str, message: str) -> Optional[str]:
        """Commits a file modification directly to a branch."""
        if self.is_mock:
            print(f"[Mock Git] Committed '{path}' to branch '{branch}' on '{repo}' with message: {message}")
            return "mock-commit-sha-abc123xyz"

        url_file = f"https://api.github.com/repos/{repo}/contents/{path}?ref={branch}"
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                # 1. Fetch file if it exists to get its current blob SHA
                sha = None
                res = await client.get(url_file, headers=self.headers)
                if res.status_code == 200:
                    sha = res.json()["sha"]
                
                # 2. Put file contents
                url_put = f"https://api.github.com/repos/{repo}/contents/{path}"
                import base64
                encoded_content = base64.b64encode(content.encode("utf-8")).decode("utf-8")
                
                payload = {
                    "message": message,
                    "content": encoded_content,
                    "branch": branch
                }
                if sha:
                    payload["sha"] = sha

                put_res = await client.put(url_put, json=payload, headers=self.headers)
                if put_res.status_code in [200, 201]:
                    return put_res.json()["commit"]["sha"]
                return None
            except Exception as e:
                print(f"Git commit error: {e}")
                return None

    async def create_pull_request(self, repo: str, title: str, body: str, head: str, base: str) -> Optional[str]:
        """Creates a Pull Request on GitHub, returning the PR URL."""
        if self.is_mock:
            print(f"[Mock Git] Created PR: '{title}' from '{head}' into '{base}'")
            return f"https://github.com/{repo}/pull/mock-1"

        url_pulls = f"https://api.github.com/repos/{repo}/pulls"
        payload = {
            "title": title,
            "body": body,
            "head": head,
            "base": base
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                res = await client.post(url_pulls, json=payload, headers=self.headers)
                if res.status_code == 201:
                    return res.json()["html_url"]
                return None
            except Exception as e:
                print(f"Git PR generation error: {e}")
                return None

github_client = GitHubClient()
