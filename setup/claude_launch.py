#!/usr/bin/env python3
import hashlib
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def config() -> str:
    server = {"type": "stdio", "command": sys.executable, "args": [os.path.join(ROOT, "setup", "mcp_stdio.py")]}
    return json.dumps({"mcpServers": {"formpath": server}})


def config_file(text: str) -> str:
    """The server list as a file, for a program started through the Windows command interpreter, which cannot pass quotes."""
    path = os.path.join(tempfile.gettempdir(), f"formpath-claude-mcp-{hashlib.sha256(text.encode()).hexdigest()[:16]}.json")
    part = f"{path}.{os.getpid()}.part"
    with open(part, "w", encoding="utf-8") as out:
        out.write(text)
    os.replace(part, path)
    return path


def lookup():
    import importlib.util
    spec = importlib.util.spec_from_file_location("formpath_agent_lookup", os.path.join(ROOT, "backend", "app", "services", "agent_lookup.py"))
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def via_cmd(finder, path: str, env: dict) -> bool:
    if not finder.windows() or not finder.batch_file(path):
        return False
    direct = finder.shim_target(path, env)
    return not direct or finder.batch_file(direct[0])


def main(argv: list[str]) -> int:
    finder = lookup()
    found = finder.check(finder.find("claude", override_vars=("FORMPATH_CLAUDE_BIN",)))
    if found.state != "runs":
        print("[formpath] " + finder.sentence(found, finder.install("claude")), file=sys.stderr)
        return 1
    if "--print-config" in argv:
        print(config())
        return 0
    env = finder.child_env(found.path, keep=frozenset(k for k in os.environ if k.startswith("CLAUDE")))
    try:
        servers = config_file(config()) if via_cmd(finder, found.path, env) else config()
    except OSError as exc:
        print(f"[formpath] Could not write the MCP server list to a file: {exc.strerror or exc}", file=sys.stderr)
        return 1
    try:
        cmd = finder.start_argv([found.path, "--mcp-config", servers, "--allowedTools", "mcp__formpath", *argv], env)
    except finder.CommandLineRefused as exc:
        print(f"[formpath] {exc}", file=sys.stderr)
        return 1
    return subprocess.call(cmd, env=env)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
