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


def lookup(name: str = "agent_lookup"):
    import importlib.util
    spec = importlib.util.spec_from_file_location("formpath_" + name, os.path.join(ROOT, "backend", "app", "services", name + ".py"))
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def main(argv: list[str]) -> int:
    finder, shim = lookup(), lookup("agent_shim")
    found = finder.find("claude", override_vars=("FORMPATH_CLAUDE_BIN",))
    said = shim.refusal([found.path, "--version"]) if found.path else None
    if said:
        print("[formpath] " + said, file=sys.stderr)
        return 1
    found = finder.check(found)
    if found.state != "runs":
        print("[formpath] " + finder.sentence(found, finder.install("claude")), file=sys.stderr)
        return 1
    if "--print-config" in argv:
        print(config())
        return 0
    env = finder.child_env(found.path, keep=frozenset(k for k in os.environ if k.startswith("CLAUDE")))
    direct = shim.unshim([found.path], env.get("PATH"))
    try:
        servers = config_file(config()) if shim.through_cmd(direct) else config()
    except OSError as exc:
        print(f"[formpath] Could not write the MCP server list to a file: {exc.strerror or exc}", file=sys.stderr)
        return 1
    cmd = direct + ["--mcp-config", servers, "--allowedTools", "mcp__formpath", *argv]
    said = shim.refusal(cmd)
    if said:
        print("[formpath] " + said, file=sys.stderr)
        return 1
    return subprocess.call(finder.start_argv(cmd, env), env=env)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
