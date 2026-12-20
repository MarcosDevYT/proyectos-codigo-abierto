# How to Souls Like ⚔️

An open-source 3D souls-like action RPG built with **Unity and C#**, developed by [Marcos](https://github.com/MarcosDevYT) and [Gonza](https://github.com/pmyasync-tech).

The project combines challenging Souls-inspired combat with minimalist low-poly cartoon visuals, absurd humor, unconventional weapons and references to internet memes and everyday culture.

Inspired by the combat and progression systems of **Dark Souls** and **Elden Ring**, and by the simple character aesthetics of **Schedule I** and **How to Fish**.

We're building the game step by step with the help of **Claude Code**, documenting the development process so anyone can explore the code, understand the systems and learn how a game like this is made.

> **Status:** Idea / Early Prototype  
> **Working title:** How to Souls Like

---

## 🎯 Vision

Create a complete, small-scale souls-like experience with a ridiculous world and serious combat.

The core idea is simple: the world, characters and weapons can be absurd, but the gameplay should feel like a real Soulslike.

Imagine:

- A simple low-poly character fighting with a giant improvised sword.
- A microwave that launches containers of hot food.
- An empanada or choripán used as a healing item.
- Medieval weapons mixed with everyday objects.
- Unexpected encounters, strange characters and absurd situations.
- Challenging bosses with recognizable attack patterns and mechanics.

The humor is part of the game's identity, but the combat should remain challenging, responsive and satisfying.

## 🎨 Art Direction

The visual style is **minimalist low-poly / stylized cartoon 3D**.

Our main visual references are Schedule I and How to Fish.

Art direction principles:

- Simple humanoid characters.
- Clean, low-complexity geometry.
- Simplified facial features and expressive textures.
- Basic clothing and recognizable silhouettes.
- Simple materials and stylized environments.
- Readable animations and combat effects.
- A world mixing modern, medieval and absurd elements.

We are not aiming for realistic graphics or highly detailed fantasy characters. Simplicity is an intentional part of the visual identity.

## ⚔️ Gameplay

The combat and progression systems are inspired by traditional Soulslike games.

Planned core mechanics:

- Third-person character controller.
- Camera follow and lock-on targeting.
- Stamina management.
- Light and heavy attacks.
- Weapon-specific attack animations and combos.
- Dodge rolls with temporary invulnerability frames.
- Blocking and parrying.
- Health and damage systems.
- Enemy AI and boss encounters.
- Checkpoints and respawning.
- Character attributes and leveling.
- Weapons, equipment and inventory.
- Shops, NPCs and consumable items.
- Exploration, secrets and rewards.

## 🗡️ Weapons & Items

One of the game's main features is its unconventional arsenal.

Weapons will combine traditional medieval equipment with absurd improvised objects.

Examples:

- Concrete hammer.
- Traffic sign scythe.
- Construction rebar katana.
- Frozen fish club.
- Rubber duck bomb.
- PVC harpoon.
- Improvised firearms.
- Microwave launcher that throws food containers.

Healing items will also reflect the game's humor and cultural references.

Examples:

- Choripán.
- Empanadas.
- Pritty Limón.
- Mate.
- Alfajores.
- Boxed wine.

Weapons and consumables will have their own models, animations, statistics and gameplay effects.

## 🧩 Roadmap

The following systems represent the development roadmap, not necessarily implemented features.

- [ ] Third-person character controller
- [ ] Camera follow and lock-on targeting
- [ ] Character animation integration
- [ ] Health and stamina systems
- [ ] Light and heavy attacks
- [ ] Dodge roll and invulnerability frames
- [ ] Weapon system and weapon-specific movesets
- [ ] Blocking and parrying
- [ ] Hit detection and damage
- [ ] Enemy AI
- [ ] Boss combat framework
- [ ] Checkpoints and respawning
- [ ] Character progression and attributes
- [ ] Inventory and equipment
- [ ] Shops and NPC interactions
- [ ] Consumables and healing items
- [ ] Save and load system
- [ ] First playable area
- [ ] First complete boss encounter

See [`GDD.md`](./GDD.md) for the full game design document.

## 🛠️ Tech Stack

- **Unity 6**: game engine.
- **C#**: gameplay programming.
- **Unity Input System**: keyboard, mouse and controller input.
- **Cinemachine**: camera systems.
- **Animator**: character animation.
- **ScriptableObjects**: configurable game data.
- **Blender**: 3D asset workflow.
- **Git / GitHub**: version control.
- **Claude Code**: AI-assisted development.

## 👥 Team

### Marcos

[GitHub](https://github.com/MarcosDevYT)

- Game development and architecture.
- Unity and C# programming.
- Gameplay systems.
- Character and weapon models.
- 3D assets and animations.

### Gonza

[GitHub](https://github.com/pmyasync-tech)

- Creative direction.
- Quality assurance.
- Combat testing and playtesting.
- Gameplay feedback.
- Bug reporting and validation.

## 🚀 Getting Started

### Requirements

- Unity Hub.
- The Unity Editor version specified in `ProjectSettings/ProjectVersion.txt`.
- Git.
- Git LFS (large assets such as models, textures and audio are tracked with it).

### Installation

1. Clone the repository:
   ```
   git clone <repo-url>
   ```
2. Enter the project directory:
   ```
   cd how-to-souls-like
   ```
3. Download the tracked large assets:
   ```
   git lfs install
   git lfs pull
   ```
4. Open the project folder in Unity Hub.
5. Wait for Unity to import the assets and packages.
6. Open the available development scene and press Play.

> The project is under active development. Scene names, controls and setup instructions may change as development progresses.

## 🤖 Development with Claude Code

We use Claude Code as a development assistant throughout the project. The conventions it follows are in [`AGENTS.md`](./AGENTS.md).

The goal is not simply to generate code, but to build and understand the game step by step.

Our workflow includes:

- Breaking features into small, manageable tasks.
- Planning systems before implementation.
- Reviewing generated code.
- Testing gameplay and fixing bugs.
- Documenting technical decisions.
- Keeping project documentation updated.

All changes are reviewed and tested by the team before being considered complete.

The development process is intended to be transparent and useful for other developers who want to learn Unity and C#.

## 🎨 Assets & Credits

The project includes original character models, weapons, props, animations and other game assets created specifically for this game.

Third-party tools, assets, animations, libraries and other resources are documented in [`CREDITS.md`](./CREDITS.md), including their respective licenses and attribution requirements.

We do not use ripped or extracted assets from existing commercial games.

## 🤝 Contributing

Contributions, bug reports, playtesting feedback and suggestions are welcome.

Before making major changes:

1. Open an issue describing the proposed change.
2. Discuss the implementation with the team.
3. Submit a pull request with a clear description.
4. Include testing information when relevant.

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) and the [main repository README](../README.md#-contributing) for the full guidelines.

## 📜 License

The source code is licensed under the MIT License (see [`../LICENSE`](../LICENSE)).

Game assets may have separate licenses. See [`CREDITS.md`](./CREDITS.md) for details.
