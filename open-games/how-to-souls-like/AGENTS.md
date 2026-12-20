# AGENTS.md

Instructions for Claude Code and other AI coding agents working on **How to Souls Like**.

## Project summary

An open-source 3D souls-like action RPG made with **Unity 6 and C#**. Challenging Souls-inspired combat (Dark Souls, Elden Ring) in a minimalist low-poly cartoon world with absurd humor. The world and weapons are ridiculous; the combat must feel serious, responsive and fair.

Read these files before working:

- `README.md`: project overview and roadmap
- `GDD.md`: game design document, the source of truth for design decisions
- `CONTRIBUTING.md`: workflow and conventions
- `CREDITS.md`: record of third-party assets

## How to work

- **Work in small steps.** One system or feature per task. Plan before implementing, and explain the plan briefly.
- **Explain what you build.** This project is educational: leave short comments on non-obvious decisions and summarize how each system works, so the maintainers understand the code.
- **Do not claim a system works unless it has been tested** in Play mode. If you cannot run Unity, say so and list what must be tested manually.
- **Do not describe unimplemented features as available** in any README or documentation. The roadmap is a plan.
- **Ask when the design is unclear.** Check `GDD.md` first; if it is not covered, propose an option and ask.

## Tech stack

- Unity 6, C#
- Unity Input System (not the legacy Input Manager)
- Cinemachine for cameras
- Animator for character animation
- ScriptableObjects for configurable data (weapons, items, enemies)

## Code conventions

- `PascalCase` for classes, methods and properties; `_camelCase` for private fields; `camelCase` for locals and parameters.
- One main class per file; file name equals class name.
- Use `[SerializeField] private` for Inspector values; avoid public fields.
- Prefer composition and small components (for example `Health`, `Stamina`, `LockOnTarget`) over large monolithic scripts.
- Use C# events or ScriptableObject channels for communication between systems, not tight references or `Find` calls.
- Never use `GameObject.Find` or `FindObjectOfType` in per-frame code.
- Avoid allocations in `Update` (no `new` collections, no LINQ, no string concatenation).
- Keep numbers (damage, stamina costs, speeds) in ScriptableObjects or serialized fields, not hardcoded.

## Suggested folder layout

```
Assets/
└── _Project/
    ├── Scripts/        # Player, Combat, Enemies, UI, Core
    ├── ScriptableObjects/
    ├── Prefabs/
    ├── Scenes/
    ├── Art/            # Models, Materials, Textures, Animations
    └── Audio/
```

## Unity rules

- **Never delete, rename or regenerate `.meta` files by hand.** Move assets inside the Unity Editor, or keep the `.meta` with the file when moving it.
- Do not hand-edit scene (`.unity`) or prefab (`.prefab`) YAML unless the maintainer asks. Prefer changes in scripts and ScriptableObjects, and explain which editor steps are needed.
- Asset Serialization is `Force Text`. Do not change project settings without telling the maintainers.
- Do not commit `Library/`, `Temp/`, `Logs/`, `Obj/` or `Builds/`.
- Large binaries (models, textures, audio) are tracked with Git LFS; check `.gitattributes`.

## Things you must never do

- Never commit secrets, API keys, tokens or personal data.
- Never use ripped, extracted or copied assets, code or names from existing commercial games.
- Never add a third-party asset, package or font without recording its source and license in `CREDITS.md`.
- Never push directly to `main`; work on a branch and open a pull request.
- Never add dependencies or change the engine version without asking.

## Collaboration

- **Marcos** handles programming, architecture, 3D assets and animations.
- **Gonza** handles creative direction, QA and playtesting. Make changes easy to test: say how to reproduce and verify each feature.
- When you finish a task, summarize what changed, how to test it, and anything left undone.
