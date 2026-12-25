# 🏝️ 샌드 아일랜드 (Sand Island)

> 모래, 물, 눈, 용암이 알갱이 하나하나 움직이는 무료 입자 물리 퍼즐
> 모래를 파서 물길을 내고, 돌담과 둑을 쌓아 마을을 지키세요. 설치도 API 키도 필요 없습니다.

**🔗 바로 플레이:** https://djai32521.github.io/Sand_Island/

![샌드 아일랜드 게임 화면](docs/game_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| ⏳ 알갱이 물리 | 240×160칸에서 모래가 흘러내리고, 물이 수평을 찾고, 눈이 녹고, 용암이 식는 과정을 직접 계산 |
| 🖼️ 여덟 폭 스테이지 | 첫 물길, 지붕 위 물길, 눈 녹이기, 소나기, 두 연못, 불의 산, 눈사태, 큰 파도 |
| 🏠 마을 지키기 | 집마다 젖은 정도를 재고, 물이나 용암에 잠기면 실패 |
| ⭐ 별 3개 목표 | 해결, 집을 거의 적시지 않기, 만진 모래를 기준 이하로 줄이기. 폭마다 최고 기록 저장 |
| 🧰 도구 | 파기, 모래 붓기, 돌담, 햇볕. 파낸 모래는 주머니에 담겨 다시 쓸 수 있음 |
| 🎨 자유 모래판 | 모래·물·눈·용암을 무제한으로 붓는 모드 |
| 🤖 도전 지형 | 주제를 적으면 Gemini가 새 지형을 설계(선택, 본인 API 키). 준비된 예시는 키 없이 플레이 |
| 📱 터치 지원 | 화면을 직접 문질러 조작, 세로·가로 화면 모두 지원, 한국어·영어 |

## 조작

- 도구를 고르고 화면을 문지르면 됩니다. 준비가 끝나면 `수문 열기` 같은 빨간 버튼을 누르세요.
- PC 단축키: `1`~`7` 도구, `[` `]` 굵기, `Space` 시작 신호, `R` 다시, `M` 목록

## AI 도전 지형 (선택)

Gemini가 바위 높이와 모래 두께, 집 자리를 구조화 출력(JSON)으로 만들면, 앱이 바위 높이를 제한해 돌담 물길로 풀 수 있는 지형으로 바꿉니다. API 키는 이 브라우저의 localStorage에만 저장됩니다. `?demo`에서는 **사전 준비된 예시**가 나옵니다.

## 로컬 실행

```bash
git clone https://github.com/djai32521/Sand_Island.git
cd Sand_Island
npx serve .
```

## 파일 구조

```
index.html   화면 구조
sim.js       입자 물리와 스테이지 데이터 (순수 로직, Node에서도 실행됨)
app.js       그리기, 입력, 진행, AI 도전 지형
core.js      한/영 문구, Gemini REST 호출, 키 대화상자, 효과음
```

## 라이선스

MIT

---

**English** — A free falling-sand puzzle. Every grain of sand, drop of water, snowflake and blob of lava is simulated. Dig channels, pour dykes and build stone roofs to fill ponds and protect the village across eight stages, plus a free sandbox. Works with mouse or touch and needs no API key; Gemini-made terrain is optional.
