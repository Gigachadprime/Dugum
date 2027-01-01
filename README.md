# Düğüm

Düğüm is a Windows desktop app for working on a local codebase with multiple AI assistants. Explore file dependencies, assign agents to roles, review proposed edits and send selected Luau scripts to Roblox Studio.

**Windows x64 · Electron · English and Turkish**

## Start from source

Use Node.js 26 and npm on Windows. Run these commands from the folder containing package.json.

    npm ci
    npm start

The first launch may download the Electron runtime. To build a portable executable and a Windows installer, run `npm run dist`. Output goes to `release/`. Local builds are unsigned unless you configure signing.

## First project

1. Choose **New project** for a template or **Open project** for an existing folder. **Open file** also scans its parent directory.
2. Select files on the map. Ctrl-click to select several. With no selection, the conversation is chat-only.
3. Choose a provider and model. **Team** runs enabled roles in order. Each call may consume quota.
4. Review the drafts and apply or reject them. **Auto apply** writes selected edits to disk after a successful round. Keep a separate backup or version control.
5. If a role fails, check the error, change the model if necessary and use **Retry from** with the same selection, message and reference. **Stop round** requests cancellation. A provider may still bill a request. Reopening the project restores pending drafts whose original files still match. Retry state itself lasts only for the current session.

## Connections

| Connection | Setup |
| --- | --- |
| Codex, Claude Code, Antigravity | Install and sign in to each CLI separately. Connections can locate agy.exe manually. |
| OpenAI, Gemini, Grok | Supply a provider key in Connections or set OPENAI_API_KEY, GEMINI_API_KEY or XAI_API_KEY in your environment. |
| Roblox Studio | Enable Studio MCP, open a place in Edit mode, select saved Luau scripts and choose the target. Auto sync is separate from Auto apply. Verify in Play mode. No automatic publishing. |
| Blender | With Blender installed, open a Blender template and use Apps to generate a new .blend from scene.json. |

Model availability depends on the account. The signed-in indicator does not guarantee model access. Reference images are sent directly to Codex or compatible vision APIs. Other roles may see descriptions in the handoff.

## Data and limits

- The project scanner uses local file names and static patterns. It can miss aliases, generated imports and dynamic relationships. It skips hidden entries, some build folders and files over 512000 bytes.
- Keys entered in the UI stay in the app session. Agents receive selected code, relevant history, pending proposals and optional images. CLI tools can use their own settings and retain their own logs. Only open trusted workspaces and review content before sending.
- Local history, paths, roles, draft source and backups are stored in plain text under `%LOCALAPPDATA%\Dugum`. New projects are placed in `%USERPROFILE%\DugumProjects`. Do not publish either directory. Avoid posting screenshots containing project names, IDs, prompts or credentials.
- Syntax checks cover JSON, classic JavaScript and inline scripts. They do not prove runtime correctness. HTML preview is static. Batch writes are checked before starting but a disk failure may still cause a partial write.
- Studio sync creates scripts with generated names. Moving a project changes the generated names. Check existing scripts before syncing a moved copy.

## Tests

    npm test
    npm run test:desktop

These use temporary data and mocked provider responses. The Electron smoke test opens a window and may query local CLI and Studio status. It does not submit a model task. The test-only HTTP server is not included in the packaged desktop application.

## Türkçe

Windows üzerinde Node.js 26 ile önce `npm ci`, ardından `npm start` çalıştır. Sağ üstten Türkçeyi seç. Dosyaları seçerek görev ver. **Oto uygula** diske kaydeder. **Oto aktar** seçtiğin Studio oturumuna gönderir. Bir ajan durursa önceki taslakları inceleyebilir veya hatalı rolden tekrar deneyebilirsin. Gönderilen içerik ve yerel kayıtlar için yukarıdaki gizlilik açıklamalarını incele.
