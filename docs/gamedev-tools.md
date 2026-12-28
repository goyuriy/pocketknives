# Game development tools, services and pipelines

Things we could use to build the game or the clips that advertise it. This is a
list of options: nothing here is installed, and being listed is not a
recommendation.

An **MCP server** is a small program that lets an AI assistant operate another
program, such as Blender, through a fixed set of commands.

**Checked** means that on 2026-12-28 the repository, package or site was found.
It does not mean the tool was tried. Everything marked "as noted" comes from
the original notes and has not been confirmed.

---

## What fits this project

The game is TypeScript and Babylon.js in a browser, with models made by scripts.

| Need | Look at first | Why |
| --- | --- | --- |
| Better models | MCP for Blender | Blender exports glTF, which Babylon.js loads |
| Quick prop drafts | Meshy, Tripo, Hunyuan3D | They generate meshes; check the licence and triangle count before using one |
| Shader work | ShaderEye | Handles GLSL and WGSL, the two languages Babylon.js uses |
| Checking looks | The contact-sheet pipeline (10) | Close to what `apps/web/scripts/shots.mjs` is for |
| Clips for sharing | Pipelines 1, 2 and 10 | Start from Blender scenes, so the game's own models can be reused |

The Unity, Unreal and Godot tools only help if the game moves to that engine.

---

## 3D and Blender

| Tool | What it does | Licence | Status |
| --- | --- | --- | --- |
| [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) | Meshes, materials, Python, viewport renders, asset libraries (Poly Haven, Sketchfab, Poly Pizza), 3D generators. Community project, not Blender's own | GPL-3.0 | Checked, active |
| [zorak1103/blender-mcp](https://github.com/zorak1103/blender-mcp) | Shader nodes, modifiers, lighting, animation keyframes | GPL-3.0 | Checked, active, very small (3 stars) |
| [Official Blender MCP server](https://www.blender.org/lab/mcp-server/) | Blender Lab's server for scene analysis and modifier debugging | As noted | Site refused an automated check |
| [sceneview-mcp](https://www.npmjs.com/package/sceneview-mcp) | Helps an assistant write SceneView code: 3D and AR for Android and the web | MIT | Checked, 4.14.0 |
| [gaming-3d-mcp](https://www.npmjs.com/package/gaming-3d-mcp) | SceneView for games: character viewers, level editors, particles | Apache-2.0 | Checked, 1.0.0 |

## Shaders and rendering

| Tool | What it does | Licence | Status |
| --- | --- | --- | --- |
| [ShaderEye](https://github.com/zajalist/shadereye) | Validates, translates (GLSL, WGSL, HLSL, SPIR-V) and renders shaders without a window, with logs and screenshots | MIT | Checked, very small (1 star), last push May 2026 |
| [Slang](https://github.com/shader-slang/slang) | Shading language that compiles to D3D12, Vulkan, Metal, CUDA and CPU | See repository | Checked, active |
| Project Island | Experimental hot-reloading C/C++ Vulkan renderer for GLSL, HLSL and Slang | As noted | **Not found**; needs a link |

## Engines and their MCP servers

| Tool | Engine | What it does | Licence | Status |
| --- | --- | --- | --- | --- |
| Unreal MCP (official) | Unreal 5.8 | Built-in experimental plugin at `127.0.0.1:8000/mcp` | As noted | Not checked |
| [EngineWire](https://github.com/ChiR24/Unreal_mcp) | Unreal 5.0–5.9 | 400+ tools (as noted) for levels, Blueprints, UMG, materials | MIT | Checked, active |
| Unity CLI MCP (official) | Unity 6.0 LTS+ | Set up with `unity mcp configure claude` | As noted | Not checked |
| [MCP for Unity](https://github.com/CoplayDev/unity-mcp) | Unity | About 50 tools (as noted) for scenes, objects, scripts, assets, builds | MIT | Checked, active |
| [Godot AI](https://github.com/hi-godot/godot-ai) | Godot 4.7+ | 46 tools (as noted) for a live editor | MIT | Checked, active |
| [godot-mcp](https://github.com/Coding-Solo/godot-mcp) | Godot | Opens the editor, runs projects, reads debug output, edits scenes. On npm as `@coding-solo/godot-mcp` | MIT | Checked, last push April 2026 |
| [Bevy](https://github.com/bevyengine/bevy) | Itself | Rust 2D/3D engine, modular render graph, WGSL shaders | Apache-2.0 | Checked, active |
| [Prowl](https://github.com/ProwlEngine/Prowl) | Itself | C# 3D engine, PBR, Vulkan | MIT | Checked, active |

## Companies and generation services

| Service | What it makes | Access | Status |
| --- | --- | --- | --- |
| [Higgsfield MCP](https://mcp.higgsfield.ai/mcp) | Images, video, audio | Hosted, needs sign-in | Checked: answers, asks for sign-in |
| [Higgsfield skills](https://github.com/higgsfield-ai/skills) and [CLI](https://www.npmjs.com/package/@higgsfield/cli) | The same from a terminal; Meshy hook for 3D (as noted) | MIT code, their service | Checked |
| [Layer AI](https://layer.ai) | 2D art and textures for game studios | Commercial | Site checked |
| [Pixmax](https://pixmax.ai) | Video and images; Seedance 2.5, Kling 3.0, Veo 3.1 (as noted) | Commercial | Site checked |
| [Luma AI](https://lumalabs.ai) (Dream Machine) | Video, lighting, materials | Commercial | Site checked |
| [Meshy](https://www.meshy.ai) | 3D models | Commercial | Site refused an automated check |
| [Tripo](https://www.tripo3d.ai) | 3D models | Commercial | Site refused an automated check |
| Hunyuan3D | 3D models | As noted | Not checked |

### Community projects around Higgsfield

| Project | What it does | Status |
| --- | --- | --- |
| [genmedia-mcp](https://github.com/Hikhakk/genmedia-mcp) | Local MCP server for 85 Higgsfield models, with cost estimates and Soul ID training (as noted). Was `higgsfield-mcp-unified` | Checked, MIT, active |
| [higgsfield-unlimited-mcp](https://github.com/nukIeer/higgsfield-unlimited-mcp) | Unofficial bridge to 34 tools (as noted) | Checked, MIT, last push July 2026. **See the warning** |
| Open Higgsfield AI | Self-hosted generation with Flux and SDXL | Several repositories use this name, for example [ClabstreamTeam's](https://github.com/ClabstreamTeam/Open-Higgsfield-AI). Which one was meant is unknown |

> **Warning.** `higgsfield-unlimited-mcp` works through the cookies of a
> signed-in browser. A cookie like that gives access to the whole account, and
> using it this way may break the service's terms. Prefer the official server.

---

## Pipelines

Creators, models and view counts are as noted. Only the title and channel of
the first video were checked.

| # | Video, creator or workflow | Tools and models | Steps | What it is for |
| --- | --- | --- | --- | --- |
| 1 | [How to Make Viral 3D Shorts in ANY Style With Claude + Blender (100% FREE)](https://youtube.com/watch?v=AoqjPC924Bg), `@MoneyDegree` (tutorial) | Claude, Blender | Ask Claude for scene and animation scripts → run them in Blender → render the Short | Recreating a viral 3D Shorts style (25M+ views in 5 weeks) for free |
| 2 | I Turned Claude Into a 3D Animation Studio Using Blender MCP, Vivek Shetye (tutorial) | Claude Desktop, Blender MCP, Hyperframes | Claude builds and renders scenes through Blender MCP → Hyperframes adds captions, voiceover sync, transitions, sound effects | An educational Short, "Asteroid Hits Earth", from start to finish |
| 3 | Stefan 3D AI, `@stefan_3d_ai` (creator) | GPT-6 Astra, Claude, Gemini, Blender, Unity | Compare generated scripts and assets inside Blender and Unity → build animated sequences | Testing language models inside 3D and game tools |
| 4 | AI News Vortex (creator) | GPT-6 Astra, Three.js, WebGL, Blender MCP, Meshy MCP | Concept in GPT-6 Astra → meshes from Meshy MCP → scene in Blender MCP → playable web build in Three.js | "I Tried Making GTA 6 With AI" style shooters and open-world prototypes |
| 5 | Minimunch, `@Minimunchdev`, and The Commands Man, `@TheCommandsMan` (creators) | Claude, GPT, Gemini, Grok, Kimi | One prompt or a timed contest → compile and playtest live | Model-against-model contests: Minecraft mods, shaders, horror dimensions, Mario, Fortnite and GTA clones |
| 6 | OpenAI GPT-Ada for 3D films (workflow) | GPT-Ada | Prompt → 3D world and camera paths written as code → rendered film, with no 2D video diffusion | Animated shorts backed by real 3D worlds |
| 7 | Higgsfield MCP + Claude game studio (workflow) | Higgsfield MCP, Claude | Claude calls Higgsfield MCP for 2D and video assets, cutscenes, neon racing prototypes | Prompt-to-game work: assets, cutscenes, arcade racers |
| 8 | Godot MCP + video model showdowns (workflow) | Godot MCP, Kling 4.0, Seedance 2.5, MiniMax H3, Wan 3.0, FLUX 3, Grok Imagine 1.5, Gemini Omni 1.1 | Build the scene in Godot through MCP → generate cinematics with several models side by side | In-game cinematics and assets |
| 9 | UEFN and Roblox MCP agents (workflow) | MCP, UEFN, Roblox | Agent connects by MCP → reads the scene hierarchy → places and configures assets in the editor | Agents that work in a live editor instead of only writing scripts |
| 10 | Headless Blender + contact sheet (workflow) | Claude Code, Blender (EEVEE), Python | Claude Code writes Blender Python → renders test frames into one sheet → looks for floating props and bad poses, notes fixes in a lessons file → final EEVEE render | Reliable automatic 3D Shorts that check themselves |
| 11 | AI "passthrough mod" mashups (workflow) | Claude agents | Agents inspect and hook two games at once → bridge input and rendering into one | Two games in one clip: Minecraft in Elden Ring, Skate in Call of Duty, Spider-Man in Gotham |
| 12 | One-prompt Shorts by MCP (workflow) | Mirr's MCP, [yt-empire](https://github.com/aegntic/yt-empire), Claude Desktop, Cursor, Windsurf | `yt-empire` finds a trend → one prompt starts Mirr's MCP (7 tools: script, scenes, regeneration, music, MP4 render) | Shorts from topic to file with one prompt |
| 13 | AI short dramas (workflow) | Higgsfield, Kling 3.0, ElevenLabs | Script and characters → clips in Higgsfield or Kling 3.0 → voices in ElevenLabs → final edit | Cartoon series and short dramas with synced voices |

Pipeline 11 uses other companies' games and characters, so look at the rights
before publishing anything made that way.
