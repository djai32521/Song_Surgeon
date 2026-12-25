# 🩺 송 서전 (Song Surgeon)

> **Google AI Studio · Gemini API**를 붙인 무료 웹 곡 편집기
> 파형을 드래그해 **그 구간만 새 테이크로 교체**하고, 끝을 당겨 **5분까지 연장**하고, **가사 한 줄**만 고치고, **장르를 전환**합니다. 바뀐 마디만 다시 합성해 이어 붙입니다.

**🔗 바로 사용:** https://djai32521.github.io/Song_Surgeon/
**🧪 데모 모드(사전 준비된 예시, API 키 불필요):** https://djai32521.github.io/Song_Surgeon/?demo

![송 서전 작업 화면](docs/studio_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| ✂️ 구간 교체 | 파형을 드래그(마디 스냅)하고 "잔잔하게", "간주로", "드럼만"처럼 요청 → 원본·새 테이크 2개를 비교해 고르기 |
| ⟷ 연장 | 파형 오른쪽 끝 손잡이를 당기면 최대 5:00까지. 아웃트로는 그대로 두고 그 앞에 새 구간을 삽입 |
| 🎤 가사 수정 | 줄 단위로 고치면 그 줄의 보컬만 다시 합성. 음절 수를 맞춘 대안 제안(Gemini) |
| 🎸 장르 전환 | 선택 구간 또는 곡 전체를 9개 장르로. 템포와 가사는 유지 |
| 🧵 봉합 자국 | 잘라 붙인 자리를 파형 위에 표시 |
| 📂 내 오디오 열기 | WAV·MP3 등을 열어 BPM·조성·마디별 코드를 추정하고 마디 단위로 편집 |
| 🗒️ 수술 기록 | 단계별 되돌리기/다시 실행, 몇 조각을 새로 합성했는지 표시 |
| 💾 저장 | WAV, 시간이 붙은 가사 LRC |
| 📱 모바일 · 🌐 한/영 | 터치 드래그, `?lang=en` |

## 할 수 있는 것과 없는 것

| | 기본 곡(합성) | 불러온 녹음 |
|---|---|---|
| 구간 교체·자르기·복제·연장 | ✅ | ✅ (새 구간은 합성음) |
| 가사 수정 | ✅ 보컬까지 바뀜 | 보컬 신스를 원음 위에 얹음. 녹음 속 목소리는 바꿀 수 없음 |
| 장르 전환 | ✅ 악기·드럼·코드가 바뀜 | 드럼·베이스를 원음 위에 덧입힘 |

- 음원 분리나 음성 복제는 하지 않습니다.
- BPM·조성·코드는 추정값이라 틀릴 수 있어, 시작 전에 고칠 수 있게 했습니다.
- 보컬 신스는 모음을 흉내 낼 뿐 가사를 또렷이 발음하지 않습니다.
- `?demo`의 계획과 가사 제안은 **손으로 준비한 예시**이며 실시간 AI 생성이 아닙니다.

## Gemini의 역할

키를 넣으면 Gemini가 **수술 계획**을 세웁니다. 앞뒤 4마디의 코드와 가사를 함께 보고, 바꿀 구간의 코드·장르·세기·가사·멜로디 윤곽을 JSON으로 돌려줍니다. **오디오 자체는 전송하지 않습니다.** 키가 없으면 규칙 엔진이 같은 형식의 계획을 만듭니다.

```js
const PLAN = { type: "OBJECT", properties: {
  comment: { type: "STRING" }, genre: { type: "STRING", enum: GENRES }, energy: { type: "NUMBER" },
  chords:  { type: "ARRAY", items: { type: "STRING" } },   // 마디마다 하나
  lines:   { type: "ARRAY", items: { type: "OBJECT", properties: {
    text: { type: "STRING" }, melody: { type: "ARRAY", items: { type: "INTEGER" } } } } }
}, required: ["comment", "genre", "energy"] };
```

## 핵심 코드 — 바뀐 마디만 다시 합성

```js
const keys = bars.map((_, i) => JSON.stringify(spec(project, i))); // 마디 내용이 곧 캐시 키
const need = [...new Set(keys)].filter((k) => !cache.has(k));
for (const k of need) cache.set(k, await renderBar(JSON.parse(k))); // OfflineAudioContext, 잔향 꼬리 포함
keys.forEach((k, i) => mixAdd(master, cache.get(k), i * barSamples));
```

## 사용 방법

1. 기본 곡으로 바로 시작하거나 **내 오디오 열기**(파일은 브라우저 안에서만 처리)를 누릅니다.
2. 파형을 드래그해 구간을 고릅니다. 더블클릭하면 섹션 전체가 잡힙니다.
3. 아래 도구(구간 교체·장르 전환·가사 수정·연장·자르기)를 씁니다.
4. Gemini를 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 키를 발급해 **API 키**에 넣습니다. 기본 `gemini-4-neon`, 최고 성능 `gemini-4-carbon`, 가벼운 `gemini-helium`.
5. **WAV 저장**.

단축키: 스페이스 재생 · Delete 잘라내기 · Ctrl+Z 되돌리기 · 파형에 포커스 후 ←→ 구간 이동, Shift+←→ 길이 조절

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그
app.js       파형 그리기·드래그, 도구, Gemini 호출, 재생, 기록
surgery.js   마디 조각 모델, 부분 렌더와 캐시, 편집 연산, BPM·조성·코드 분석
band.js      장르 프리셋, 음절 분해, 가사→멜로디, 한 마디 편곡
synth.js     WebAudio 신시사이저, WAV 쓰기
i18n.js      한국어/영어 문구 + 데모 예시
```

## 로컬 실행

```bash
git clone https://github.com/djai32521/Song_Surgeon.git
cd Song_Surgeon
npx serve .
```

## 시리즈: AI Studio 신작 10선

4번째 도구입니다. 3번째 [AI 송 메이커](https://github.com/djai32521/AI_Song_Maker)가 대화로 곡 전체를 만드는 도구라면, 송 서전은 이미 있는 곡을 파형 위에서 고치는 도구입니다.

## 라이선스

MIT

---

### English

**Song Surgeon** edits a song on its waveform. Drag to select whole bars, replace only that part and compare two new takes with the original, pull the right edge to extend up to 5:00, rewrite one lyric line, or switch genre for a region or the whole song. Only changed bars are re-synthesized. You can open your own audio (processed locally; BPM, key and chords are estimates you can correct), but it does not separate stems or clone voices: on recordings, genre change layers drums and bass, and new lyrics are sung by a simple vowel-imitating synth on top. With your own Gemini key (default `gemini-4-neon`) the model writes the surgery plan as JSON; audio is never sent. `?demo` shows hand-prepared example plans.
