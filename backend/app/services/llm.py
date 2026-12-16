
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from app.core import config, form_secrets
from app.services import providers

RULE = "Reply with the rewritten prompt only: no preamble, no quotes, no explanation."


class LlmError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def _path() -> Path:
    return config.data_dir() / "llm.json"


def _settings() -> dict:
    try:
        s = json.loads(_path().read_text())
        return s if isinstance(s, dict) else {}
    except (OSError, ValueError):
        return {}


def _write(s: dict) -> None:
    path = _path()
    temp = path.with_suffix(".tmp")
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(s, f)
    os.replace(temp, path)
    os.chmod(path, 0o600)


def keys() -> form_secrets.Store:
    try:
        return form_secrets.store()
    except form_secrets.SecretsError:
        return form_secrets.configure(config.APP_NAME, config.data_dir())


def _migrated(raw: dict) -> tuple[dict, str | None]:
    """The stored setting in the C2 shape. The single address and model of formpath before 0.72.0 become the provider
    they name (a preset with that address, or "My provider"), which is made active; the Assistant stays on for them."""
    vision = bool(raw.get("vision"))
    if isinstance(raw.get("providers"), dict):
        on = raw.get("assistant")
        return {"providers": providers.normalised(raw["providers"]), "assistant": {"enabled": bool(isinstance(on, dict) and on.get("enabled"))}, "vision": vision}, None
    data = providers.normalised({})
    base, model = str(raw.get("baseUrl") or "").strip().rstrip("/"), str(raw.get("model") or "").strip()
    moved = None
    if base:
        row = providers.from_address(data, base)
        if row is None:
            row = {"id": providers.new_custom_id(data), "kind": "custom", "name": "My provider", "base_url": base, "model": model, "key_ref": ""}
            row["key_ref"] = providers.key_ref(row["id"])
            data["list"].append(row)
        else:
            if providers.editable(row):
                row["base_url"] = base
            row["model"] = model
        data["active"], moved = row["id"], row["id"]
    return {"providers": data, "assistant": {"enabled": bool(base and model)}, "vision": vision}, moved


def settings() -> dict:
    return _migrated(_settings())[0]


def open_keys() -> None:
    """Runs once at engine start: the setting moves into the C2 shape and a key kept the old way is sealed under its
    provider. A key that cannot be sealed stays where it was and the setting is left untouched."""
    store = keys()
    raw = _settings()
    data, moved = _migrated(raw)
    name = providers.key_ref(moved) if moved else "llm"
    plain = raw.get("key")
    if isinstance(plain, str) and plain:
        store.migrate_plain(name, plain)
    if moved:
        old = store.get("llm")
        if old:
            store.migrate_plain(name, old)
            store.delete("llm")
    if data != raw:
        _write(data)


def _key(pid: str) -> str | None:
    try:
        return keys().get(providers.key_ref(pid))
    except form_secrets.SecretsError as exc:
        raise LlmError(f"formpath cannot read the saved key: {exc}", 500) from None


def _row(s: dict, pid: str | None = None) -> dict:
    row = providers.find(s["providers"], pid)
    if row is None:
        raise LlmError(f"formpath has no provider called {pid}.", 404)
    return row


def status() -> dict:
    s = settings()
    problem, rows = "", []
    for row in s["providers"]["list"]:
        try:
            has = bool(keys().get(row["key_ref"]))
        except form_secrets.SecretsError as exc:
            has, problem = False, str(exc)
        rows.append({k: row[k] for k in ("id", "kind", "name", "base_url", "model")} | {"hasKey": has, "editable": providers.editable(row)})
    active = _row(s)
    try:
        store = keys().where()["store"]
    except form_secrets.SecretsError as exc:
        store, problem = "file", str(exc)
    return {"configured": bool(active["base_url"] and active["model"]), "active": active["id"], "baseUrl": active["base_url"], "model": active["model"],
            "hasKey": next(r["hasKey"] for r in rows if r["id"] == active["id"]), "keyError": problem, "store": store, "vision": s["vision"],
            "assistant": s["assistant"]["enabled"], "providers": rows}


def _address(base_url: str, row: dict) -> str:
    base = base_url.strip().rstrip("/")
    parsed = urllib.parse.urlparse(base)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise LlmError("The address must be an http:// or https:// address, such as http://127.0.0.1:11434/v1 for Ollama.", 422)
    if not providers.allowed(base, row):
        raise LlmError(f"{row['name']}'s address must start with https://.", 422)
    return base


def _keep_key(pid: str, key: str | None, forget: bool) -> None:
    try:
        if forget:
            keys().delete(providers.key_ref(pid))
        elif key is not None and key.strip():
            if len(key.strip()) > 4096 or any(c.isspace() for c in key.strip()):
                raise LlmError("That does not look like an API key.", 422)
            keys().set(providers.key_ref(pid), key.strip())
    except form_secrets.SecretsError as exc:
        raise LlmError(f"formpath could not keep the key: {exc}", 500) from None


def save(pid: str | None, base_url: str | None, model: str, key: str | None = None, forget_key: bool = False, vision: bool | None = None,
         name: str | None = None, activate: bool = True, assistant: bool | None = None) -> dict:
    s = settings()
    row = _row(s, pid or None)
    model = model.strip()
    if len(model) > 200:
        raise LlmError("The model name is too long.", 422)
    if base_url is not None and base_url.strip() and providers.editable(row):
        row["base_url"] = _address(base_url, row)
    if name is not None and row["kind"] == "custom" and name.strip():
        row["name"] = name.strip()[:80]
    row["model"] = model
    if activate:
        s["providers"]["active"] = row["id"]
    if vision is not None:
        s["vision"] = bool(vision)
    if assistant is not None:
        s["assistant"]["enabled"] = bool(assistant)
    _keep_key(row["id"], key, forget_key)
    _write(s)
    return status()


def add_custom(name: str, base_url: str, model: str = "", key: str | None = None) -> dict:
    s = settings()
    pid = providers.new_custom_id(s["providers"])
    row = {"id": pid, "kind": "custom", "name": (name or "").strip()[:80] or "My provider", "base_url": "", "model": (model or "").strip()[:200], "key_ref": providers.key_ref(pid)}
    row["base_url"] = _address(base_url, row)
    _keep_key(pid, key, False)
    s["providers"]["list"].append(row)
    s["providers"]["active"] = pid
    _write(s)
    return status()


def remove(pid: str) -> dict:
    s = settings()
    row = _row(s, pid)
    if row["kind"] != "custom":
        raise LlmError(f"{row['name']} is one of formpath's presets and stays in the list.", 422)
    _keep_key(pid, None, True)
    s["providers"]["list"] = [r for r in s["providers"]["list"] if r["id"] != pid]
    s["providers"] = providers.normalised(s["providers"])
    _write(s)
    return status()


def _call(row: dict, path: str, body: dict | None = None, timeout: float = 120) -> dict:
    if not row["base_url"]:
        raise LlmError(f"{row['name']} has no address yet: set it in Preferences > Plugins.", 428)
    url = providers.address(row, path)
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=providers.headers(row, path, _key(row["id"])),
                                 method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise LlmError(f"{row['name']} refused the key.", 502)
        if exc.code == 404:
            raise LlmError(f"{row['name']} at {row['base_url']} has no such model or path.", 502)
        raise LlmError(f"{row['name']} answered with an error ({exc.code}).", 502)
    except (urllib.error.URLError, OSError) as exc:
        raise LlmError(f"Nothing answers at {row['base_url']}. Start the service, or check its address. ({exc.__class__.__name__})", 502)
    except ValueError:
        raise LlmError(f"{row['name']} did not answer in the expected form.", 502)


def _ready() -> dict:
    row = _row(settings())
    if not row["base_url"] or not row["model"]:
        raise LlmError("Set a language model first, in Preferences > Plugins.", 428)
    return row


_messages_models: dict[str, set[str]] = {}


def _wire(row: dict) -> str:
    if row["id"] == "opencode-zen" and row["base_url"] not in _messages_models and not row["model"].startswith("gpt-"):
        try:
            models(row["id"])
        except LlmError:
            _messages_models[row["base_url"]] = set()
    return providers.wire(row, row["model"], _messages_models.get(row["base_url"], set()))


def _text(content) -> str:
    if isinstance(content, str):
        return content
    return "\n".join(str(p.get("text") or "") for p in content or [] if isinstance(p, dict) and p.get("type") == "text")


def _image(part: dict) -> tuple[str, str] | None:
    url = str((part.get("image_url") or {}).get("url") or "")
    if not url.startswith("data:") or ";base64," not in url:
        return None
    head, data = url[5:].split(";base64,", 1)
    return head, data


def _to_anthropic(messages: list) -> tuple[str, list]:
    system, out = [], []
    for m in messages:
        role, content = m.get("role"), m.get("content")
        if role == "system":
            system.append(_text(content))
            continue
        if role == "tool":
            block = {"type": "tool_result", "tool_use_id": str(m.get("tool_call_id") or ""), "content": _text(content)}
            if out and out[-1]["role"] == "user" and isinstance(out[-1]["content"], list) and all(b.get("type") == "tool_result" for b in out[-1]["content"]):
                out[-1]["content"].append(block)
            else:
                out.append({"role": "user", "content": [block]})
            continue
        blocks: list = []
        if isinstance(content, list):
            for part in content:
                if part.get("type") == "text" and part.get("text"):
                    blocks.append({"type": "text", "text": part["text"]})
                elif part.get("type") == "image_url" and (img := _image(part)):
                    blocks.append({"type": "image", "source": {"type": "base64", "media_type": img[0], "data": img[1]}})
        elif content:
            blocks.append({"type": "text", "text": str(content)})
        for call in m.get("tool_calls") or []:
            fn = call.get("function") or {}
            try:
                args = json.loads(fn.get("arguments") or "{}")
            except ValueError:
                args = {}
            blocks.append({"type": "tool_use", "id": str(call.get("id") or ""), "name": str(fn.get("name") or ""), "input": args if isinstance(args, dict) else {}})
        out.append({"role": "assistant" if role == "assistant" else "user", "content": blocks or [{"type": "text", "text": ""}]})
    return "\n\n".join(s for s in system if s), out


def _to_responses(messages: list) -> tuple[str, list]:
    system, out = [], []
    for m in messages:
        role, content = m.get("role"), m.get("content")
        if role == "system":
            system.append(_text(content))
        elif role == "tool":
            out.append({"type": "function_call_output", "call_id": str(m.get("tool_call_id") or ""), "output": _text(content)})
        elif role == "assistant":
            if content:
                out.append({"role": "assistant", "content": _text(content)})
            for call in m.get("tool_calls") or []:
                fn = call.get("function") or {}
                out.append({"type": "function_call", "call_id": str(call.get("id") or ""), "name": str(fn.get("name") or ""), "arguments": str(fn.get("arguments") or "{}")})
        else:
            parts = [{"type": "input_text", "text": p["text"]} if p.get("type") == "text" else {"type": "input_image", "image_url": (p.get("image_url") or {}).get("url", "")}
                     for p in content if isinstance(p, dict) and p.get("type") in ("text", "image_url")] if isinstance(content, list) else [{"type": "input_text", "text": str(content or "")}]
            out.append({"role": "user", "content": parts})
    return "\n\n".join(s for s in system if s), out


def _complete(messages: list, tools: list, temperature: float, max_tokens: int, timeout: float) -> dict:
    row = _ready()
    way = _wire(row)
    if way == "messages":
        system, conv = _to_anthropic(messages)
        body = {"model": row["model"], "max_tokens": max_tokens, "temperature": min(1.0, temperature), "messages": conv, **({"system": system} if system else {}),
                **({"tools": [{"name": t["function"]["name"], "description": t["function"]["description"], "input_schema": t["function"]["parameters"]} for t in tools]} if tools else {})}
        blocks = _call(row, "/messages", body, timeout).get("content") or []
        return {"content": "".join(str(b.get("text") or "") for b in blocks if b.get("type") == "text"),
                "tool_calls": [{"id": str(b.get("id") or f"call_{i}"), "name": str(b.get("name") or ""), "arguments": json.dumps(b.get("input") or {})}
                               for i, b in enumerate(blocks) if b.get("type") == "tool_use"]}
    if way == "responses":
        system, conv = _to_responses(messages)
        body = {"model": row["model"], "input": conv, "max_output_tokens": max_tokens, **({"instructions": system} if system else {}),
                **({"tools": [{"type": "function", "name": t["function"]["name"], "description": t["function"]["description"], "parameters": t["function"]["parameters"]} for t in tools]} if tools else {})}
        items = _call(row, "/responses", body, timeout).get("output") or []
        text = "".join(str(c.get("text") or "") for it in items if it.get("type") == "message" for c in it.get("content") or [] if c.get("type") == "output_text")
        return {"content": text, "tool_calls": [{"id": str(it.get("call_id") or it.get("id") or f"call_{i}"), "name": str(it.get("name") or ""), "arguments": str(it.get("arguments") or "{}")}
                                                for i, it in enumerate(items) if it.get("type") == "function_call"]}
    body = {"model": row["model"], "messages": messages, "temperature": temperature, "max_tokens": max_tokens, **({"tools": tools, "tool_choice": "auto"} if tools else {})}
    choices = _call(row, "/chat/completions", body, timeout).get("choices") or []
    message = (choices[0] if choices else {}).get("message") or {}
    calls = [c for c in (message.get("tool_calls") or []) if isinstance(c, dict) and isinstance(c.get("function"), dict)]
    return {"content": message.get("content") or "", "tool_calls": [{"id": str(c.get("id") or f"call_{i}"), "name": str(c["function"].get("name") or ""),
            "arguments": str(c["function"].get("arguments") or "{}")} for i, c in enumerate(calls)]}


def chat(messages: list, tools: list) -> dict:
    if not isinstance(messages, list) or not 0 < len(messages) <= 200:
        raise LlmError("The conversation is empty or too long.", 400)
    if not settings()["assistant"]["enabled"]:
        raise LlmError("The Assistant is off. Turn it on in Preferences > Plugins.", 428)
    return _complete(messages, tools, 0.3, 4000, 180)


def generate(system: str, prompt: str, image: str | None = None, temperature: float = 0.8, max_tokens: int = 6000) -> dict:
    s = settings()
    prompt, system = (prompt or "").strip(), (system or "").strip()
    if not prompt:
        raise LlmError("Nothing to ask the model.", 400)
    if image is not None:
        if not s["vision"]:
            raise LlmError("The configured model is not marked as reading images. Turn on 'The model reads images' in Preferences > Plugins if it does.", 428)
        if not isinstance(image, str) or not image.startswith("data:image/") or len(image) > 8_000_000:
            raise LlmError("The image must be a PNG or JPEG data URL under 6 MB.", 400)
    content = [{"type": "text", "text": prompt[:12000]}, {"type": "image_url", "image_url": {"url": image}}] if image else prompt[:12000]
    temperature = float(temperature) if isinstance(temperature, (int, float)) else 0.8
    max_tokens = int(max_tokens) if isinstance(max_tokens, (int, float)) else 6000
    messages = [*([{"role": "system", "content": system[:12000]}] if system else []), {"role": "user", "content": content}]
    text = _complete(messages, [], max(0.0, min(1.5, temperature)), max(64, min(16000, max_tokens)), 240)["content"]
    if not text.strip():
        raise LlmError("The model answered with nothing.", 502)
    return {"text": text[:400000], "model": _row(s)["model"]}


def models(pid: str | None = None, timeout: float = 20) -> list[str]:
    row = _row(settings(), pid or None)
    body = _call(row, "/models", timeout=timeout)
    data = body.get("data") or body.get("models") or []
    rows = [m for m in data if isinstance(m, dict) and (m.get("id") or m.get("name"))] if isinstance(data, list) else []
    ids = [str(m.get("id") or m.get("name")).removeprefix("models/") for m in rows]
    _messages_models[row["base_url"]] = {i for i, m in zip(ids, rows) if row["id"] == "anthropic" or providers.says_anthropic(m)}
    return sorted(dict.fromkeys(ids))[:500]


def improve(prompt: str, instructions: str) -> str:
    prompt, instructions = prompt.strip(), instructions.strip()
    if not prompt:
        raise LlmError("Write a prompt to improve first.", 400)
    messages = [{"role": "system", "content": f"{instructions[:8000]}\n\n{RULE}"}, {"role": "user", "content": prompt[:4000]}]
    text = str(_complete(messages, [], 0.7, 600, 120)["content"] or "").strip()
    for prefix in ("prompt:", "rewritten prompt:", "improved prompt:"):
        if text.lower().startswith(prefix):
            text = text[len(prefix):].strip()
    text = text.strip().strip('"').strip("\u201c\u201d").strip()
    if not text:
        raise LlmError("The model answered with nothing.", 502)
    return text[:4000]
