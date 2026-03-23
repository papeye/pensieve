---
title: "Agentic Programming: Concepts, Current Approach, and Evolution"
date: 2026-03-23
last_updated: 2026-03-23
tags: [agentic-programming, ai-agents, llm, software-engineering, tool-use, mcp, multi-agent, prompt-engineering, paradigm-shift]
source: "claude code session - discussion of agentic programming concepts and evolution"
---

## Key Points

- Agentic programming = orchestrating LLM-powered agents that reason, use tools, and make decisions at runtime; control flow is partly emergent, not fully prescribed
- Core shift: specify *what* and *with what tools*, model figures out *how* (vs traditional: developer specifies *how*)
- Current best practice: thin orchestration loop (observe → think → act → observe), not heavy frameworks
- MCP (Model Context Protocol) is the standard for tool interoperability
- Multi-agent decomposition preferred over monolithic single-prompt agents
- Tradeoff: reliability vs flexibility — agents handle novel situations but can take unexpected paths

## Details

### The Evolution (2023–2024 → 2025–2026)

#### Previous era (2023–early 2024)
- **Prompt chains**: fixed sequences of LLM calls with hardcoded prompt templates; essentially deterministic pipelines with LLM steps
- **RAG-dominant**: most "AI apps" were retrieve-augment-generate — stuff context into prompt, get one-shot answer
- **Fragile tool use**: function calling existed but agents unreliable; developers added heavy guardrails, retry loops, output parsers
- **Framework-heavy**: LangChain, LlamaIndex, etc. — thick abstraction layers for chain-of-thought, memory management, tool routing

#### Current era (2025–2026)
- **Real agent autonomy**: models reliable enough to loop independently — given tools and a goal, not step-by-step scripts
- **Code-as-tool-use**: agents write and execute code as a reasoning step (e.g., Claude Code), not just generate text
- **Less framework, more protocol**: trend away from heavy frameworks toward thin orchestration; MCP standardizes tool exposure
- **Multi-agent patterns**: decompose work across specialized sub-agents (researcher, coder, reviewer) rather than one monolithic prompt
- **Computer use & real environments**: agents interact with browsers, terminals, APIs directly — not just curated tool sandboxes

### Current Recommended Approach

1. **Simplicity first**: an agent is a loop: `while not done: call model with messages + tools → execute tool calls → append results → repeat`. No framework needed for this.
2. **Invest in tools, not prompts**: agent quality depends more on well-scoped, reliable tools than prompt engineering. Each tool: one job, clear parameter descriptions, structured results.
3. **MCP for tool interop**: Model Context Protocol decouples tool implementation from the agent. Tools as servers, any MCP client can use them.
4. **Delegate, don't micromanage**: give agent a goal + constraints ("don't modify production data") rather than step-by-step instructions ("first do X, then Y, then Z").
5. **Sub-agents for parallelism/isolation**: spawn focused sub-agents for independent subtasks — keeps context windows clean, enables parallel work.
6. **Human-in-the-loop at trust boundaries**: agents run freely for reversible/local actions; require confirmation for destructive or externally-visible ones.

### The Mental Model Shift

- Traditional programming: developer specifies *how* → deterministic execution
- Agentic programming: developer specifies *what* + *tools* + *constraints* → model determines *how* → partly emergent execution
- Key tension: giving up fine-grained control feels uncomfortable for developers used to deterministic systems
- The art: scoping tools and permissions so agent has enough freedom to be useful but not enough to cause damage
- Reliability vs flexibility tradeoff: agents solve unanticipated problems but can take unexpected paths

### Design Patterns

- **Tool-first design**: define capabilities as tools before writing orchestration
- **Constraint-based guidance**: tell agents what NOT to do (boundaries) rather than exactly what to do (scripts)
- **Progressive autonomy**: start with human-in-the-loop, widen agent freedom as trust builds
- **Context window management**: sub-agents prevent context pollution; summarize rather than pass raw data

## Related

- [[2026-03-23-holographic-principle]] (unrelated, first entry in pensieve)
