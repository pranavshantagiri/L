# Coach — Local LLM setup (Ollama)

The **Coach** view in L talks to a local LLM on your machine. Nothing is sent to the cloud. This guide walks you through installing Ollama, pulling a model, connecting it to L, and troubleshooting common issues.

---

## What Coach does

- Reads your **weekly metrics** from L (execution score, focus minutes, DSA problems, mood).
- Includes your **top goals** in the system prompt.
- Sends your question to Ollama’s `/api/chat` endpoint.
- Displays the reply in the Coach panel.

You configure the **URL** and **model name** in Coach → Connection (saved in Settings).

---

## 1. Install Ollama

### Windows

1. Go to [https://ollama.com/download](https://ollama.com/download)
2. Download and run the Windows installer.
3. After install, Ollama runs in the system tray (llama icon).
4. Open **PowerShell** or **Command Prompt** and verify:

```powershell
ollama --version
```

### macOS / Linux

Follow the install instructions on [ollama.com](https://ollama.com). On Linux you can also use:

```bash
curl -fsSL https://ollama.com/install.sh | sh
```

---

## 2. Pull a model

L defaults to **`llama3.2`** (good balance of speed and quality on most PCs). Pull it once:

```powershell
ollama pull llama3.2
```

### Other models you can try

| Model | Command | Notes |
|-------|---------|-------|
| Llama 3.2 (default) | `ollama pull llama3.2` | Fast, general coaching |
| Llama 3.1 8B | `ollama pull llama3.1:8b` | Slightly larger |
| Mistral | `ollama pull mistral` | Good reasoning |
| Phi-3 | `ollama pull phi3` | Small, runs on weak GPUs |
| Qwen 2.5 | `ollama pull qwen2.5:7b` | Strong for planning |

List installed models:

```powershell
ollama list
```

In L, set **Model name** to exactly what `ollama list` shows (e.g. `llama3.2`, `mistral`, `qwen2.5:7b`).

---

## 3. Confirm Ollama is running

Ollama must be running in the background before Coach can connect.

**Quick test in browser:** open [http://127.0.0.1:11434](http://127.0.0.1:11434) — you should see “Ollama is running”.

**API test in PowerShell:**

```powershell
curl http://127.0.0.1:11434/api/tags
```

You should get JSON listing your models.

**In L:** open **Coach** → click **Test connection**. You should see “Connected” and a list of models.

---

## 4. Configure L

1. Open **Coach** in the sidebar.
2. Under **Connection**:
   - **Ollama URL:** `http://127.0.0.1:11434` (default)
   - **Model name:** e.g. `llama3.2`
3. Click **Save settings**.
4. Click **Test connection**.
5. Type a question and click **Ask coach**.

Settings are stored in your local L data (`lifeOS.v1` / IndexedDB) under `settings.ollamaUrl` and `settings.ollamaModel`.

---

## 5. Custom URL or port

If you run Ollama on another machine or port:

- **Same PC, different port:** set URL to `http://127.0.0.1:PORT`
- **Another PC on LAN:** `http://192.168.x.x:11434` (Ollama must allow remote — see Ollama docs for `OLLAMA_HOST`)

On Windows, remote access often requires setting environment variable `OLLAMA_HOST=0.0.0.0` and restarting Ollama.

---

## 6. Using Coach effectively

**Good prompts:**

- “Given my execution score and goals, what are the top 3 things I should do tomorrow?”
- “I keep missing DSA — suggest a realistic 45-minute daily plan.”
- “Review my week and tell me one habit to drop and one to double down on.”

Coach only sees **summary metrics**, not your full journal or finance data. For deeper context, paste relevant notes into your prompt.

---

## 7. Troubleshooting

### “Could not reach Ollama”

| Check | Fix |
|-------|-----|
| Ollama not running | Start Ollama from Start menu / tray |
| Wrong URL | Use `http://127.0.0.1:11434` (not `https`) |
| Firewall | Allow Ollama on private networks |
| Model not pulled | Run `ollama pull llama3.2` |

### “HTTP 404” or model errors

- Model name must match `ollama list` exactly.
- Pull the model: `ollama pull YOUR_MODEL`

### Slow replies

- Use a smaller model (`phi3`, `llama3.2`).
- Close other GPU-heavy apps.
- First request after idle can be slow (model loading).

### Tauri desktop app can’t connect

- Ollama runs on the host OS; URL stays `http://127.0.0.1:11434`.
- If you use a strict CSP later, allow connect to `127.0.0.1:11434`.

### Browser/PWA blocked by CORS

Ollama allows browser requests from local apps in most setups. If Coach fails only in the browser but works in curl, try the **Tauri desktop build** or run L via `npx serve` on localhost (not `file://`).

---

## 8. API reference (for advanced users)

L uses Ollama’s chat API:

```http
POST http://127.0.0.1:11434/api/chat
Content-Type: application/json

{
  "model": "llama3.2",
  "stream": false,
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "Your question" }
  ]
}
```

Test manually:

```powershell
curl http://127.0.0.1:11434/api/chat -d "{\"model\":\"llama3.2\",\"stream\":false,\"messages\":[{\"role\":\"user\",\"content\":\"Hello\"}]}"
```

---

## 9. Privacy

- All inference runs **on your machine** via Ollama.
- L does not upload coach conversations to any server.
- Backups (Export / sync) **will include** your settings; they do **not** store coach chat history unless you add that feature later.

---

## Quick checklist

- [ ] Ollama installed and in tray
- [ ] `ollama pull llama3.2` (or your chosen model)
- [ ] `ollama list` shows the model
- [ ] Browser opens http://127.0.0.1:11434
- [ ] L Coach → Test connection succeeds
- [ ] Ask coach returns a reply

If you’re stuck, note the exact error text from the Coach panel and whether `curl http://127.0.0.1:11434/api/tags` works — that narrows it down to Ollama vs L configuration.
