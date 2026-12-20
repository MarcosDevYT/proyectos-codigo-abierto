# Taller 🛠️

An open-source workshop by **[Marcos](https://github.com/MarcosDevYT)** and **[Gonza](https://github.com/pmyasync-tech)**: free web tools, mobile apps and games that solve small, real problems, built in public so anyone can read, learn from, fork and improve them.

Every project in this repo is open source under the **[MIT](./LICENSE)** license.

## 👥 Who we are

|                                                                | Role                                                    | Focus                                                                                                                               |
| -------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Marcos** ([@MarcosDevYT](https://github.com/MarcosDevYT))    | Freelance full-stack and mobile dev, Argentina          | Next.js, React, React Native / Expo, TypeScript, animation (Motion, GSAP), scrapers, game development (Unity, C#, Godot), 3D assets |
| **Gonza** ([@pmyasync-tech](https://github.com/pmyasync-tech)) | QA, testing, project supervision and creative direction | Test plans, bug reporting, playtesting, quality review, creative and product direction                                              |

## 📦 Projects

| Project                                                               | What it does                                                                                                                                                                                                                                                         | Stack                                                               | Status                 | Maintainer         |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------- | ------------------ |
| [`/scrapers/tech-scraper`](./scrapers/tech-scraper)                   | Full web product search engine: compares prices of computer peripherals and tech products across online stores                                                                                                                                                       | Node.js, TypeScript, Playwright, Next.js, Prisma, PostgreSQL, Redis | In development         | [@Marcos]          |
| [`open-games/how-to-souls-like`](./how-to-souls-like)                 | An open-source 3D souls-like action RPG with minimalist low-poly cartoon visuals, absurd humor, unconventional weapons and challenging Souls-inspired combat. Built step by step with Unity and Claude Code, with the process documented for everyone to learn from. | Unity, C#                                                           | Idea / Early prototype | [@Marcos] [@Gonza] |

> Each project has its own README with install, usage and contribution notes.

## 🧭 How this repo is organized

```
.
├── scrapers/
│   └── tech-scraper/            # price comparison for tech products
├── open-games/
│   └── how-to-souls-like/       # open-source 3D souls-like game (Unity)
├── LICENSE
└── README.md
```

## 🤝 How we work together

- **One folder per project**, each with its own README and an owner who reviews its PRs.
- **No direct pushes to `main`.** We work on branches (`feature/...`, `fix/...`) and open pull requests, and the other person reviews before merging.
- **Clear commits.** Short, descriptive messages, e.g. `feat(tracker): add store parser for X`.
- **Issues first.** New ideas are opened as issues, so the work is visible and anyone can join.
- **QA before merge.** Gonza reviews and tests changes before they land in `main`.

## 🌍 Contributing

Contributions of any size are welcome: bug reports, new store scrapers, game feedback and playtesting, mobile features, docs, translations, tests.

1. Fork this repo
2. Create a branch: `git checkout -b feature/my-change`
3. Commit and push your changes
4. Open a pull request describing what you changed and why

Look for issues labeled `good first issue` if you're new to open source.

## 🔐 Environment variables & secrets

No API keys, tokens or credentials are ever committed to this repo. Each project reads its configuration from a local `.env` file (ignored by git). Copy `.env.example` to `.env` and fill in your own values.

## 🔍 Responsible scraping

Our scrapers respect each site's `robots.txt` and terms of service, use rate limiting, and don't collect personal data. We only work with publicly available information. If a site asks us to stop, we stop.

## 🛠️ Tech

**Languages & web**

![JavaScript](https://img.shields.io/badge/-JavaScript-F7DF1E?logo=javascript&logoColor=black)
![TypeScript](https://img.shields.io/badge/-TypeScript-3178C6?logo=typescript&logoColor=white)
![CSS](https://img.shields.io/badge/-CSS-1572B6?logo=css3&logoColor=white)
![React](https://img.shields.io/badge/-React-20232A?logo=react&logoColor=61DAFB)
![Next.js](https://img.shields.io/badge/-Next.js-000000?logo=nextdotjs&logoColor=white)
![Node.js](https://img.shields.io/badge/-Node.js-339933?logo=nodedotjs&logoColor=white)

**UI & styling**

![Tailwind CSS](https://img.shields.io/badge/-Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![shadcn/ui](https://img.shields.io/badge/-shadcn/ui-000000?logo=shadcnui&logoColor=white)

**Animation**

![Motion](<https://img.shields.io/badge/-Motion_(Framer_Motion)-0055FF?logo=framer&logoColor=white>)
![GSAP](https://img.shields.io/badge/-GSAP-88CE02?logo=greensock&logoColor=white)

**Backend, data & auth**

![Prisma](https://img.shields.io/badge/-Prisma-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/-PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/-Redis-DC382D?logo=redis&logoColor=white)
![Auth.js](https://img.shields.io/badge/-Auth.js-8A2BE2)
![Better Auth](https://img.shields.io/badge/-Better_Auth-1F2937)

**Mobile**

![React Native](https://img.shields.io/badge/-React_Native-20232A?logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/-Expo-000020?logo=expo&logoColor=white)

**Game development & 3D**

![Unity](https://img.shields.io/badge/-Unity-000000?logo=unity&logoColor=white)
![C#](https://img.shields.io/badge/-C%23-239120?logo=csharp&logoColor=white)
![Godot](https://img.shields.io/badge/-Godot-478CBF?logo=godotengine&logoColor=white)
![Blender](https://img.shields.io/badge/-Blender-E87D0D?logo=blender&logoColor=white)

## 📜 License

[MIT](./LICENSE) © Marcos and Gonza

## 📫 Contact

- Marcos: [@MarcosDevYT](https://github.com/MarcosDevYT) · marcosmoruadev@gmail.com
- Gonza: [@pmyasync-tech](https://github.com/pmyasync-tech) · pmy.async@gmail.com
