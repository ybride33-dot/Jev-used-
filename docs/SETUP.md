# 폰으로 하는 설치·실행 가이드

전체 과정이 브라우저만으로 가능합니다. 터미널은 필요 없어요.

## 0. 사전 조건 (5분)

- GitHub 계정 (이미 있는 것으로 가정)
- 메타마스크 등 **Celo 메인넷 지원 지갑** (폰 앱)
- 암호화폐 수령만 가능하다고 하셨으니, 지갑 주소를 폰에서 복사할 수 있으면 됩니다

## 1. 해커톤 등록 (Loops House) — 마감 12월 7일

1. https://www.loops.house/agents-open-for-business 접속
2. **Register** → GitHub 로그인
3. 저장소로 `ybride33-dot/Jev-used-` 선택/입력 (공개 저장소 ✓)
4. 등록 완료 화면의 **attribution code**를 복사해두세요 (없으면 생략해도 됨)

## 2. 지갑 준비 + 파우셋 (2분)

1. 새 지갑(또는 전용 지갑)의 **Celo 메인넷 주소** 복사
2. 파우셋 두 개를 순서대로 방문 → 주소 붙여넣기 → 코드 입력:
   - **CELO 0.25개**: https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585 — 코드 `PM2M4C`
   - **USD₮ 0.10개**: https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654 — 코드 `QXO4ND` (세 번째 글자가 **문자 O**)
3. 두 파우셋 모두 **12월 7일까지** 유효, 선착순

> 0.10 USD₮이면 x402 테스트 수십 회분입니다. 0.25 CELO는 가스로 오래 씁니다.

## 3. API 키 2개 만들기 (폰 브라우저, 5분)

### TypeSafe (Jev 의사결정)

1. https://console.typesafe.ai 접속 → 가입 (신규 $5 크레딧)
2. **Keys** 탭 → 새 키 생성 → 복사

### Agent Vault (로그인 자동화)

1. https://app.agentvault.io 접속 → 가입
2. **Connected apps** 또는 저장 로그인: 시키는 사이트(예: figma.com)의 로그인을 저장
   - Agent Vault 대시보드에서 로그인 정보 추가하는 화면 그대로 진행
3. **API keys** → **New key** → 복사
4. 대시보드에서 "Pay from agent wallet"이 필요하면 켜두기 (x402 결제용)

## 4. GitHub 저장소 시크릿 등록 (폰 가능, 3분)

GitHub 앱/웹 → `ybride33-dot/Jev-used-` → **Settings → Secrets and variables → Actions → New repository secret**

| 이름 | 값 |
| --- | --- |
| `AGENT_PRIVATE_KEY` | 2번에서 만든 지갑의 개인키 (0x…) |
| `TYPESAFE_API_KEY` | 3번의 TypeSafe 키 |
| `AGENTVAULT_API_KEY` | 3번의 Agent Vault 키 |
| `VAULT_SITE_URL` | 저장한 로그인의 로그인 페이지 URL (예. `https://www.figma.com/login`) |
| `ATTRIBUTION_CODES` | 1번에서 받은 attribution code (없으면 생략) |

> 개인키는 이 폰 저장소에 올리지 마세요. GitHub 시크릿 창에만 붙여넣습니다.

## 5. 실행 — 전부 GitHub Actions에서 (2분)

1. 저장소 → **Actions** 탭 → 좌측 **errand** → **Run workflow**
2. `task` 입력: `Search X for posts about celo agents`
3. 처음 한 번은 **register** 체크박스를 켠 채로 실행 (ERC-8004 등록 포함)
4. 실행 끝나면 우측 **Summary**에서 결과 확인, 아래 **receipts** 아티팩트에서 `ledger.jsonl`·`agent-id.json` 내려받기

## 6. 제출 전 점검 (12월 7일 09:00 GMT = 18:00 KST 마감)

- [ ] Loops House 등록 완료
- [ ] 저장소가 **공개** 상태
- [ ] Actions에서 최소 1회 성공한 errand + 등록 tx
- [ ] 데모: Actions 요약 화면 + celoscan tx 링크 캡처/화면 녹화
- [ ] 제출 양식에 저장소 링크·tx 링크·attribution code 기재

## 문제 해결

| 증상 | 해결 |
| --- | --- |
| 파우셋 "already claimed" | 다른 지갑 시도 또는 대기 (선착순) |
| 등록 tx가 지갑 0 CELO에서 실패 | CELO 파우셋부터 |
| errand가 `sign_in skipped` | `VAULT_SITE_URL` 시크릿과 대시보드의 저장 로그인이 같은 사이트인지 |
| `search_x`가 402/네트워크 실패 | USD₮ 잔액 확인, allowlist는 `gateway.usebuy.ai`만 허용됨 |
