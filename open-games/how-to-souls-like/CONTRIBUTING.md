# Contributing to How to Souls Like

Thanks for your interest. This is a small open-source Unity project, and every kind of help is welcome: bug reports, playtesting feedback, code, models, animations, docs and ideas.

## Ways to help

- **Playtest and report bugs.** Open an issue with what happened, how to reproduce it, and your Unity version and platform.
- **Suggest ideas.** Weapons, items, enemies and bosses fit the game's absurd-humor identity. Open an issue with the `idea` label.
- **Write code.** Pick an issue (look for `good first issue`) or propose one.
- **Make assets.** Low-poly models, animations, textures and sounds that match the art direction in the [README](./README.md).

## Workflow

1. **Open an issue first** for anything beyond a small fix, so we can agree on the approach.
2. **Fork** the repository and create a branch from `main`:
   - `feature/<short-name>` for new features
   - `fix/<short-name>` for bug fixes
   - `docs/<short-name>` for documentation
3. **Make small, focused changes.** One feature or fix per pull request.
4. **Test it in the editor** before opening the PR.
5. **Open a pull request** describing what changed, why, and how you tested it. Include a screenshot or short clip for visual or gameplay changes.
6. **Review.** The other maintainer reviews, and Gonza does QA and playtesting before merging into `main`. Nobody pushes directly to `main`.

## Commit messages

Short and descriptive, in the form `type(scope): description`:

```
feat(combat): add stamina drain on dodge roll
fix(camera): stop lock-on from snapping to dead enemies
docs(gdd): describe the first boss fight
```

Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

## Unity-specific rules

- **Asset Serialization must be `Force Text`** (Edit → Project Settings → Editor).
- **Do not commit** `Library/`, `Temp/`, `Logs/`, `Obj/`, `Builds/` or user settings. The `.gitignore` covers them.
- **Always commit `.meta` files** together with their assets. Never delete or regenerate a `.meta` file by hand: it breaks references.
- **Large binary files go through Git LFS** (models, textures, audio). Check `.gitattributes` before adding a new file type.
- **Avoid scene conflicts.** Two people should not edit the same scene at once. Build features as **prefabs** and keep scenes small. Tell the other maintainer before changing a shared scene.
- **Keep game data in ScriptableObjects** (weapon stats, items, enemy settings) instead of hardcoding values.

## C# style

- Classes, methods and properties in `PascalCase`; private fields in `_camelCase`; local variables and parameters in `camelCase`.
- One main class per file, and the file name matches the class name.
- Prefer small, single-purpose components over large scripts.
- Use `[SerializeField] private` instead of public fields for values edited in the Inspector.
- Add short comments where the *why* is not obvious.

## Assets

- Only submit assets you created or have the right to share.
- Record every third-party asset, tool or library in [`CREDITS.md`](./CREDITS.md) with its source and license.
- No ripped or extracted assets from existing commercial games.
- Follow the art direction: minimalist low-poly cartoon, simple humanoid characters, readable silhouettes.

## Pull request checklist

- [ ] The project opens and the scene runs with no new errors in the Console
- [ ] `.meta` files are included
- [ ] Large files are tracked by Git LFS
- [ ] No secrets, keys or personal data
- [ ] `CREDITS.md` is updated if anything third-party was added
- [ ] Docs or GDD updated if a system or rule changed
- [ ] Tested in Play mode, with notes on what was tested

## Code of conduct

Be respectful and constructive. We want this to be a friendly place to learn Unity and make a ridiculous game together.
