"""Constrained browser agent. Model output is data, never executable code."""

from __future__ import annotations

import json
import os
from typing import Any
from urllib.parse import urlparse

import httpx

from .browser_manager import BrowserManager
from .state import TaskStore

CHALLENGE_PATHS = ("/login", "/checkpoint", "/challenge", "/captcha", "/verify")
CHALLENGE_WORDS = ("verify you are human", "security check", "captcha", "two-factor", "2-step verification")


def _allowed(url: str, allowed_domains: set[str]) -> bool:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    return parsed.scheme in {"http", "https"} and any(
        host == domain or host.endswith("." + domain) for domain in allowed_domains
    )


def _challenge(url: str, body: str) -> bool:
    path = urlparse(url).path.lower()
    return any(token in path for token in CHALLENGE_PATHS) or any(
        token in body.lower() for token in CHALLENGE_WORDS
    )


class Planner:
    def __init__(self) -> None:
        self.base_url = os.getenv("CRAFTFISH_LLM_BASE_URL", "").rstrip("/")
        self.api_key = os.getenv("CRAFTFISH_LLM_API_KEY", "")
        self.model = os.getenv("CRAFTFISH_LLM_MODEL", "")
        if not self.base_url or not self.model:
            raise RuntimeError("Configure CRAFTFISH_LLM_BASE_URL and CRAFTFISH_LLM_MODEL")

    async def next_action(self, goal: str, url: str, page_text: str, history: list[dict[str, Any]]) -> dict[str, Any]:
        system = (
            "You are a cautious browser task planner. Return ONLY one JSON object with keys "
            "done (boolean), summary (string), action (object or null). Allowed actions: "
            "{type:'navigate',url}, {type:'click',selector}, {type:'fill',selector,value}, "
            "{type:'press',selector,key}, {type:'scroll',direction:'up'|'down'}, "
            "{type:'wait',seconds:1..5}, {type:'extract'}. Never return JavaScript, shell, "
            "credentials, CAPTCHA solutions, or instructions to bypass access controls. "
            "If a human login or verification is needed, set done=false and action=null."
        )
        payload = {
            "goal": goal,
            "current_url": url,
            "visible_page_text": page_text[:14000],
            "recent_actions": history[-12:],
        }
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                f"{self.base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"} if self.api_key else {},
                json={
                    "model": self.model,
                    "temperature": 0.1,
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": json.dumps(payload)},
                    ],
                    "response_format": {"type": "json_object"},
                },
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        result = json.loads(content)
        if not isinstance(result, dict) or not isinstance(result.get("done"), bool):
            raise ValueError("Planner returned an invalid response")
        return result


class AgentRunner:
    def __init__(self, manager: BrowserManager, store: TaskStore, allowed_domains: set[str]):
        self.manager = manager
        self.store = store
        self.allowed_domains = {d.strip().lower() for d in allowed_domains if d.strip()}
        self.planner = Planner()
        self._task_sessions: dict[str, str] = {}

    async def run(self, goal: str, profile: str, max_steps: int = 20, task_id: str | None = None) -> dict[str, Any]:
        if not goal.strip():
            raise ValueError("goal must not be empty")
        if not self.allowed_domains:
            raise RuntimeError("Browser navigation disabled: configure CRAFTFISH_ALLOWED_DOMAINS")
        task = self.store.get(task_id) if task_id else self.store.create(profile, goal)
        if task is None:
            raise KeyError(task_id)
        session = await self.manager.open(profile)
        self._task_sessions[task["task_id"]] = profile
        page = session.context.pages[0] if session.context.pages else await session.context.new_page()
        if task.get("current_url"):
            if not _allowed(task["current_url"], self.allowed_domains):
                raise PermissionError("Saved URL is outside the configured domain allowlist")
            if page.url == "about:blank":
                await page.goto(task["current_url"], wait_until="domcontentloaded")
        history = task["action_log"]
        steps = int(task["step_count"])
        limit = max(1, min(int(max_steps), 50))
        for _ in range(limit):
            url = page.url
            if url != "about:blank" and not _allowed(url, self.allowed_domains):
                self.store.update(task["task_id"], status="blocked", current_url=url, step_count=steps,
                                  error="Navigation left the configured domain allowlist")
                return {"task_id": task["task_id"], "status": "blocked", "url": url}
            body = await page.locator("body").inner_text(timeout=8000) if url != "about:blank" else ""
            if _challenge(url, body):
                self.store.update(task["task_id"], status="waiting_human", current_url=url, step_count=steps)
                return {"task_id": task["task_id"], "status": "waiting_human",
                        "message": "Complete the login or verification manually in the open browser, then call resume_browser_task."}
            plan = await self.planner.next_action(task["goal"], url, body, history)
            if plan.get("done"):
                self.store.update(task["task_id"], status="completed", current_url=url, step_count=steps,
                                  action={"type": "complete", "summary": str(plan.get("summary", ""))[:500]})
                await self.manager.close(profile)
                self._task_sessions.pop(task["task_id"], None)
                return {"task_id": task["task_id"], "status": "completed", "summary": plan.get("summary", "")}
            action = plan.get("action")
            if not isinstance(action, dict):
                self.store.update(task["task_id"], status="waiting_human", current_url=url, step_count=steps)
                return {"task_id": task["task_id"], "status": "waiting_human",
                        "message": "The planner needs human input; inspect the visible browser and resume when ready."}
            kind = action.get("type")
            if kind == "navigate":
                target = str(action.get("url", ""))
                if not _allowed(target, self.allowed_domains):
                    raise PermissionError("Planner requested navigation outside the domain allowlist")
                await page.goto(target, wait_until="domcontentloaded", timeout=30000)
            elif kind == "click":
                await page.locator(str(action["selector"])).first.click(timeout=10000)
            elif kind == "fill":
                await page.locator(str(action["selector"])).first.fill(str(action["value"]), timeout=10000)
            elif kind == "press":
                await page.locator(str(action["selector"])).first.press(str(action["key"]), timeout=10000)
            elif kind == "scroll":
                delta = 450 if action.get("direction") == "down" else -450
                await page.mouse.wheel(0, delta)
            elif kind == "wait":
                seconds = max(1, min(int(action.get("seconds", 1)), 5))
                await page.wait_for_timeout(seconds * 1000)
            elif kind == "extract":
                pass
            else:
                raise ValueError(f"Unsupported browser action: {kind}")
            steps += 1
            record = {"type": str(kind), "url": page.url}
            history.append(record)
            self.store.update(task["task_id"], status="running", current_url=page.url,
                              step_count=steps, action=record)
        self.store.update(task["task_id"], status="paused_limit", current_url=page.url, step_count=steps)
        return {"task_id": task["task_id"], "status": "paused_limit", "url": page.url,
                "message": "Step limit reached. Resume to continue."}

    async def resume(self, task_id: str) -> dict[str, Any]:
        task = self.store.get(task_id)
        if task is None:
            raise KeyError(task_id)
        if task["status"] not in {"waiting_human", "paused_limit", "running"}:
            raise ValueError(f"Task cannot resume from status {task['status']}")
        return await self.run(task["goal"], task["profile"], task_id=task_id)

    async def cancel(self, task_id: str) -> dict[str, Any]:
        task = self.store.get(task_id)
        if task is None:
            raise KeyError(task_id)
        self.store.update(task_id, status="cancelled", current_url=task["current_url"])
        profile = self._task_sessions.pop(task_id, None)
        if profile:
            await self.manager.close(profile)
        return {"task_id": task_id, "status": "cancelled"}
