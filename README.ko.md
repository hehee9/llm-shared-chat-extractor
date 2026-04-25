# llm-shared-chat-extractor

ChatGPT, Gemini, Claude의 공개 공유 채팅 URL에서 사용자 입력과 최종 응답 중심의 대화 내용을 추출하는 표준 Python / JavaScript 레포입니다. 브라우저 자동화 없이 동작하는 것이 핵심입니다.

- 브라우저 자동화 없음: Playwright, Puppeteer, Selenium, headless Chrome, 브라우저 프로필 의존성이 없습니다.
- Python: 표준 라이브러리만 사용합니다.
- JavaScript: Node.js 18+ 내장 기능만 사용합니다.
- 출력 형식은 Python/JS 모두 같은 `service`, `share_id`, `title`, `messages` 구조입니다.
- 기본 정책은 보이는 사용자 메시지와 최종 답변 텍스트/코드만 가져오는 것입니다. 도구 호출, 추론 과정, 이미지 생성 결과 파일 다운로드는 기본 대화 메시지에서 제외합니다.

공유 페이지와 내부 웹 응답 구조는 각 서비스의 공개 웹 구현 세부사항이라 바뀔 수 있습니다. 구조가 바뀌면 명확한 오류를 내도록 만들었습니다.

## 주의 / 면책

이 프로젝트는 ChatGPT, Gemini, Claude가 제공하는 공식 내보내기 API나 공식 SDK가 아닙니다. 공개 공유 페이지와 웹 내부 응답 구조를 관찰해 대화 텍스트를 추출하는 비공식 구현입니다.

각 서비스의 약관, 접근 제한, robots 정책, 공유 링크 공개 범위, 개인정보·저작권 관련 책임은 사용하는 사람이 직접 확인해야 합니다. 이 코드의 사용으로 생기는 계정 제한, 데이터 손실, 법적 문제, 서비스 차단, 결과 부정확성에 대해서 프로젝트 작성자는 책임지지 않습니다.

이 레포는 학습·연구·상호운용성 확인용으로만 사용하세요. 실제 서비스 운영, 대량 수집, 제3자 대화 무단 수집 용도로 쓰는 것은 전제하지 않았습니다.

## Python 사용법

```powershell
cd llm-shared-chat-extractor
python -m llm_shared_chat "https://chatgpt.com/share/..." -o exports --pretty
python -m llm_shared_chat "https://gemini.google.com/share/..." --format markdown
python -m llm_shared_chat "https://claude.ai/share/..." --output exports/result.json
```

라이브러리로도 사용할 수 있습니다.

```python
from llm_shared_chat import extract_share

conversation = extract_share("https://chatgpt.com/share/...")
print(conversation["messages"])
```

## JavaScript 사용법

```powershell
node js/cli.mjs "https://chatgpt.com/share/..." -o exports/result.json --pretty
node js/cli.mjs "https://gemini.google.com/share/..." --format markdown
node js/cli.mjs "https://claude.ai/share/..."
```

라이브러리로도 사용할 수 있습니다.

```js
import { extractShare } from './js/src/index.mjs';

const conversation = await extractShare('https://claude.ai/share/...');
console.log(conversation.messages);
```


## 예제

라이브러리 사용 예제는 `examples/`에 있습니다.

```powershell
$env:PYTHONPATH = "src"
python examples/python_usage.py "https://chatgpt.com/share/..."
node examples/js-usage.mjs "https://chatgpt.com/share/..."
```

## 공통 출력 형식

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

## 지원 URL

- `https://chatgpt.com/share/{id}`
- `https://claude.ai/share/{id}`
- `https://gemini.google.com/share/{id}`

## 검증

```powershell
python -m compileall src tests
python -m unittest discover -s tests
node --check js/src/index.mjs
node --check js/cli.mjs
npm test
```






