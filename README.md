# llm-shared-chat-extractor

Extract visible conversation text from public shared ChatGPT, Gemini, and Claude chat URLs with standard Python and JavaScript implementations, without browser automation.

Korean documentation is available in `README.ko.md`.

- No browser automation: no Playwright, Puppeteer, Selenium, headless Chrome, or browser profile dependency.
- Python uses only the standard library.
- JavaScript uses only Node.js 18+ built-ins.
- Python and JavaScript return the same core shape: `service`, `share_id`, `source_url`, `title`, `messages`, and `metadata`.
- By default, the extractor keeps visible user messages and final assistant text/code responses. Tool calls, reasoning traces, and generated image file downloads are excluded from the main conversation messages.

Shared pages and internal web response shapes are implementation details of each public web service and may change without notice. This project tries to fail clearly when an expected structure is missing.

## Notice / Disclaimer

This project is not an official export API, official SDK, or official integration for ChatGPT, Gemini, or Claude. It is an unofficial implementation that observes public shared pages and internal web response structures to extract conversation text.

You are responsible for checking each service's terms, access limits, robots policies, share-link visibility rules, privacy requirements, and copyright obligations. The project author is not responsible for account restrictions, data loss, legal issues, service blocking, or inaccurate output caused by using this code.

Nominally, this repository is intended only for learning, research, and interoperability experiments. It is not designed for production service operation, bulk scraping, or unauthorized collection of third-party conversations.

## Python usage

```powershell
cd llm-shared-chat-extractor
python -m llm_shared_chat "https://chatgpt.com/share/..." -o exports --pretty
python -m llm_shared_chat "https://gemini.google.com/share/..." --format markdown
python -m llm_shared_chat "https://claude.ai/share/..." --output exports/result.json
```

Library usage:

```python
from llm_shared_chat import extract_share

conversation = extract_share("https://chatgpt.com/share/...")
print(conversation["messages"])
```

## JavaScript usage

```powershell
node js/cli.mjs "https://chatgpt.com/share/..." -o exports/result.json --pretty
node js/cli.mjs "https://gemini.google.com/share/..." --format markdown
node js/cli.mjs "https://claude.ai/share/..."
```

Library usage:

```js
import { extractShare } from './js/src/index.mjs';

const conversation = await extractShare('https://claude.ai/share/...');
console.log(conversation.messages);
```

## Examples

Library examples are available in `examples/`.

```powershell
$env:PYTHONPATH = "src"
python examples/python_usage.py "https://chatgpt.com/share/..."
node examples/js-usage.mjs "https://chatgpt.com/share/..."
```

## Common output shape

```json
{
  "service": "chatgpt",
  "share_id": "...",
  "source_url": "https://...",
  "title": "...",
  "messages": [
    {
      "role": "user",
      "content": "...",
      "timestamp": "2026-04-25T00:00:00+00:00",
      "id": "...",
      "model": null
    },
    {
      "role": "assistant",
      "content": "...",
      "timestamp": "2026-04-25T00:00:01+00:00",
      "id": "...",
      "model": "..."
    }
  ],
  "metadata": {}
}
```

## Supported URLs

- `https://chatgpt.com/share/{id}`
- `https://claude.ai/share/{id}`
- `https://gemini.google.com/share/{id}`

## Verification

```powershell
python -m compileall src tests
python -m unittest discover -s tests
node --check js/src/index.mjs
node --check js/cli.mjs
npm test
```


