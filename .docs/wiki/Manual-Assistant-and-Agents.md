# Manual: the Assistant, generative features and agents

formpath works with AI in four ways: the **Assistant**, the **generative features**, the **terminal dock** with Claude Code and other agent programs, and **outside agents** that draw through MCP. The developer side is on [[Agents-and-MCP]] and [[Terminal]]; the long form is "Agents and the assistant" and "Plugins" in `docs/MANUAL.md`.

## The Assistant

1. Preferences, **Plugins**, Prompts: tick **Use the Assistant**, pick a **Provider** (OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio or your own), its **Model** and **API key**. Tick **The model reads images** when your model accepts pictures.
2. Window, **Assistant** (Alt+Ctrl+I). Say what you want drawn or changed. It uses the same tools as outside agents on the open document, and **Undo This Turn** reverses all of its changes at once.

## Generative features

Shown only while Preferences, General, **Show generative features** is on (or Window, **Generative Features**). They use the Assistant's provider.

- Object, **Generative**, **AI Vector from Text**: Subject, Scene, Icon or Pattern, a detail level from 1 to 10, up to three variations, placed as editable paths.
- Object, Generative, **Shape Fill...**: fills a selected closed path with vector art.
- Object, Pattern, **AI Patterns**: pattern swatches from a prompt and a palette.
- Edit, Edit Colors, **Generative Recolor**, and Type, **Font Match**.

Each shares Detail, a Style preset (Flat, Line Art, Isometric, Hand drawn, Gradient, Retro, Minimal), a Style reference, Effects and Color and Tone, and the result is remapped into your palette.

## The terminal dock

Window, **Terminal** (Alt+Shift+Ctrl+T), or the Terminal button in the title bar, opens a dock at the foot of the window (it can also sit on the right):

- **Shell** tabs on this computer (Window, **New Terminal**).
- **Claude Code** (Alt+Shift+Ctrl+C): your own Claude Code, already connected to formpath's tools, drawing in the open document without asking first.
- **Chat with Claude** (Alt+Shift+Ctrl+H): Claude Code behind a plain conversation; From Claude Code... and Open in Claude Code move a conversation between the two.
- Tabs for **Codex**, **OpenCode**, **Grok Build**, **Cursor**, **Antigravity** and **Ollama** when they are installed, and an **Install** button that runs the maker's installer in a tab when one is missing.
- The line under the dock sends a message to the active Chat or Claude Code tab with the document name and selection added.

formpath never bundles or signs in to these programs; they are yours.

## Outside agents over MCP

An outside agent (Claude Code, Claude Desktop, Codex, Cursor, Antigravity, Grok Build and others) draws in the open window through formpath's MCP server, with 93 tools: reading the document, drawing, paint, structure, transforms, Pathfinder, effects, blends, envelopes, repeats, symbols, brushes, image trace, graphs, variables, actions, opening, saving, exporting and any menu command. Every change is one undo step.

1. Preferences, **Plugins**, **Outside agents (MCP)**: Ask each time (the default), Allowed, or Blocked.
2. Connect the client to `./formpath mcp` (a stdio bridge; `formpath.bat mcp` on Windows), or run `./formpath agents install` to write the entries for Claude Code (whose file Grok Build reads too), Codex, Cursor, Antigravity and OpenCode for your user account. `./formpath claude` starts Claude Code with formpath's tools attached. The installed app answers the same way with `formpath-engine mcp`.
3. The first call asks in the window. The question names the agent, the tool and everything it sent, with **Deny**, **Allow once** and **Always allow this tool** (until formpath restarts).

Writing a file on your computer always asks, even after Always: saving, exporting, batch, exporting data sets and unembedding. Saving and exporting never replace an existing file unless the agent says so, and then the question says it will be replaced. If formpath is open in two windows, the newest one takes the agents' requests.

`./formpath cli list`, `./formpath cli describe <command>` and `./formpath cli run <command> key=value` run the same command catalogue from a terminal.

## Plugins

Plugins add commands to the Plugins menu and can read the document, place SVG and call the same tools agents use. They run in sandboxed frames. Plugins, **Manage Plugins...** installs and removes them.

## On Android

The dock has a **Termux agents** tab: Claude Code, Codex, OpenCode and Grok Build installed in Termux, started there once Termux allows formpath to run commands. Ollama is reached by its address. Terminals inside formpath, Cursor, Antigravity, Install and the stdio MCP bridge stay on the desktop. See [[Manual-Desktop-and-Android]].

Related: [[User-Manual]] · [[Agents-and-MCP]] · [[Terminal]]
