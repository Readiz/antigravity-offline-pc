# 인터넷이 없는 PC에서 Antigravity 쓰기

인터넷이 되는 PC1을 거쳐서, 랜으로만 연결된 PC2에서 Antigravity를 쓰는 방법입니다.

Antigravity CLI(`agy`)를 PC2에서 직접 실행하므로 파일 수정과 테스트가 모두 PC2에서 돌아갑니다. PC1은 `agy`의 통신만 구글로 넘겨줍니다.

```
PC2 [브라우저 화면 + agy + 코드/테스트]  →  PC1 [중계 프로그램]  →  Google
```

중계 프로그램은 HTTP 프록시입니다. 두 PC의 Windows 인터넷 설정과 인증서 설정은 바꾸지 않습니다. PC2에서 이 저장소의 실행 파일로 켠 `agy`, 전용 Edge 창, 데스크톱 앱에만 적용됩니다. T3 Code를 쓴다면 앱 안에 넣은 설정에만 적용됩니다.

## 전제

| PC | 주소 | 인터넷 |
|---|---|---|
| PC1 | `192.168.251.1` | 됨 |
| PC2 | `192.168.251.251` | 안 됨 |

- 두 PC 모두 Windows라고 가정합니다.
- 주소가 다르면 아래 방화벽 명령과 [`pc1/relay.cmd`](pc1/relay.cmd), [`pc1/make-certs.cmd`](pc1/make-certs.cmd), [`pc2/antigravity.cmd`](pc2/antigravity.cmd), [`pc2/antigravity-app.cmd`](pc2/antigravity-app.cmd)의 주소를 바꾸세요. T3 Code를 쓴다면 7번의 `HTTPS_PROXY`도 바꿉니다.
- 인터넷 선만 없는 PC를 위한 구성입니다. 보안 때문에 분리한 망에서는 쓰지 마세요.

## 1. PC1 준비 (처음 한 번)

1. [Python](https://www.python.org/downloads/)을 설치합니다. 설치 화면에서 "Add python.exe to PATH"를 켭니다.
2. 관리자 PowerShell에서 아래 명령을 실행합니다. 둘째 줄은 PC2의 접속만 허용하는 방화벽 규칙입니다.

   ```powershell
   pip install proxy.py
   New-NetFirewallRule -DisplayName "PC2 relay" -Direction Inbound -Protocol TCP -LocalPort 8899 -RemoteAddress 192.168.251.251 -Action Allow
   irm https://antigravity.google/cli/install.ps1 | iex
   ```

3. 이 저장소의 [`pc1/relay.cmd`](pc1/relay.cmd)와 [`pc1/make-certs.cmd`](pc1/make-certs.cmd)를 내려받습니다.
4. `relay.cmd`를 실행해 창을 켜 두고, `make-certs.cmd`를 실행합니다. "모두 성공했습니다"가 나오면 같은 폴더에 생긴 `certs.pem`을 씁니다.

`certs.pem`은 PC2의 `agy`가 믿을 인증서 목록입니다. PC2에 구글 인증서나 회사망의 검사용 인증서가 없으면 로그인 중에 `x509: certificate signed by unknown authority` 오류가 납니다. 그래서 PC1이 믿는 인증서 목록을 `agy`에만 알려 줍니다.

## 2. PC2 준비 (처음 한 번)

1. PC2에 `C:\tools` 폴더를 만들고 세 파일을 복사합니다.
   - `agy.exe`: 보통 PC1의 `%LOCALAPPDATA%\agy\bin`에 있습니다.
   - `certs.pem`: PC1에서 만든 파일입니다.
   - [`antigravity.cmd`](pc2/antigravity.cmd): 이 저장소에서 내려받습니다.
2. 메모장으로 `antigravity.cmd`를 열고 `PROJECT`를 실제 작업 폴더로 바꿉니다.

## 3. 실행 (쓸 때마다)

1. PC1에서 `relay.cmd`를 실행하고 창을 켜 둡니다.
2. PC2에서 `antigravity.cmd`를 실행합니다. 전용 Edge 창이 열리고, 명령 창에 `http://localhost:4400/#t=...` 주소가 나옵니다.
3. 그 주소를 전용 Edge 창에 붙여 넣습니다. 로그인 토큰이 들어 있으니 공유하지 마세요.

## 4. 회사 프로젝트로 로그인 (처음 한 번)

1. 회사 Google 계정이면 **Continue with Google**을, Okta나 Microsoft Entra 같은 회사 SSO면 **Use enterprise SSO**를 누릅니다.
2. **Select plan**에서 회사 프로젝트 ID가 붙은 플랜을 고릅니다.
3. 목록에 없으면 **Use a Google Cloud project ID**에 프로젝트 ID와 위치를 직접 넣습니다. 라이선스로 쓰면 **Gemini Enterprise**, 종량제면 **Gemini platform API**를 고릅니다.

PC1에서 이미 Antigravity 앱을 쓰고 있다면, 앱의 **Settings > Account**에서 **Your plan**을 확인하고 똑같이 맞추세요.

## 5. 데스크톱 앱으로 쓰기 (선택)

`antigravity.cmd`가 여는 웹 화면은 데스크톱 앱과 거의 같은 작업 화면입니다. 앱에만 있는 내장 브라우저, 예약 자동화, SSH 연결이 필요할 때만 설치하면 됩니다.

1. PC1에서 [다운로드 페이지](https://antigravity.google/download/?os=windows)의 `Antigravity-x64.exe`를 받아 PC2에 복사하고 설치합니다. 앱 전체가 들어 있는 파일이라 인터넷이 없어도 됩니다.
2. 설치 후 앱이 저절로 켜지면 트레이 아이콘까지 완전히 종료합니다. 이미 켜진 앱에는 중계 설정이 적용되지 않습니다.
3. [`antigravity-app.cmd`](pc2/antigravity-app.cmd)를 PC2의 `C:\tools`에 `certs.pem`과 함께 둡니다.
4. PC1에서 `relay.cmd`를 켜 둔 채 PC2에서 `antigravity-app.cmd`를 실행합니다. 앱은 항상 시작 메뉴 대신 이 파일로 켭니다.
5. 같은 PC에서 `agy`로 로그인해 두었다면 앱도 그 로그인을 같이 씁니다. 로그인 화면이 나오면 4번에서 누른 버튼을 누르고, **Copy sign-in link**로 복사한 주소를 `antigravity.cmd`가 여는 전용 Edge 창에 붙여 넣습니다.

앱의 내장 브라우저와 자동 업데이트는 Windows 프록시 설정을 따르므로 중계를 거치지 않습니다. 내장 브라우저에서는 PC2가 직접 접속할 수 있는 주소만 열립니다. 새 버전은 PC1에서 받아 다시 설치합니다.

## 6. 명령 자동 검토 (선택)

에이전트가 실행하려는 명령을 먼저 검토해서, 안전하면 묻지 않고 실행합니다. Antigravity의 **Auto** 권한과 비슷한 기능입니다. 공식 Auto는 [Windows 11 24H2(2026년 8월 업데이트) 이상](https://antigravity.google/docs/sandbox/)이 필요하고, Google Cloud 콘솔로 관리하는 Gemini Enterprise 계정에서는 [나오지 않습니다](https://antigravity.google/docs/permissions/). 권한 메뉴에 **Auto**가 보이면 그쪽을 쓰세요.

| 명령 | 처리 |
|---|---|
| 프로젝트 안을 보기만 하는 명령 (`git status`, `dir` 등) | 바로 실행합니다. |
| 삭제, `git push`, 외부 전송, 다른 장비 접속, Windows 설정 변경, 인증 정보를 다루는 명령 | 항상 물어봅니다. |
| 나머지 (테스트, 빌드, 패키지 설치 등) | 검토용 AI가 판단합니다. 안전하다고 할 때만 바로 실행합니다. |

검토가 실패하거나 45초를 넘기면 평소처럼 물어봅니다.

1. PC2에서 `agy` 로그인을 마쳐 둡니다. 검토용 AI를 `C:\tools\agy.exe`로 부릅니다. 다른 위치에 있으면 `auto-review.js`의 `AGY`를 바꿉니다.
2. [`pc2/auto-review`](pc2/auto-review) 폴더 **안에 있는 것**을 모두 PC2의 `%USERPROFILE%\.gemini\config`에 복사합니다. 이 주소를 탐색기 주소창에 붙여 넣으면 폴더가 열립니다. 이미 `hooks.json`이 있으면 덮어쓰지 말고 `auto-review` 항목만 합칩니다.
3. 앱을 완전히 종료하고 `antigravity-app.cmd`로 다시 켭니다. 권한은 기본값인 **Request Review**로 둡니다. **Turbo**에서는 검토 결과와 상관없이 모두 실행됩니다.

검토 스크립트는 5번에서 설치한 데스크톱 앱에 들어 있는 Node.js로 돌아갑니다. 앱을 설치하지 않았다면 Node.js가 필요합니다.

- 공식 Auto와 달리 명령을 격리된 공간(샌드박스)에서 실행하지 않습니다. 검토용 AI도 틀릴 수 있습니다.
- 항상 물어봐야 하는 명령은 앱의 **Settings > Permissions > Tool permissions > Terminal commands**에 **Ask**로 추가합니다. 이 규칙이 자동 승인보다 우선합니다. 테스트 스크립트가 장비를 움직인다면 꼭 추가하세요. `regex:python run_device.*`처럼 `regex:`를 붙여 적습니다.
- 회사 관리자가 명령마다 확인하도록 정했다면 계속 물어봅니다. 이 스크립트로는 바꿀 수 없습니다.
- 무엇을 승인했는지는 `%USERPROFILE%\.gemini\config\auto-review.log`에 남습니다.
- T3 Code(7번) 안에서는 작동하지 않습니다.

## 7. T3 Code로 쓰기 (선택)

[T3 Code](https://github.com/pingdotgg/t3code)는 `agy`를 뒤에서 실행하고 자기 화면에 보여 주는 앱입니다. PC2에 설치하므로 파일 수정과 테스트는 똑같이 PC2에서 돌아갑니다. 중계 주소와 인증서를 T3 Code 설정에 저장하기 때문에 실행 파일이 따로 없고, 시작 메뉴에서 켜면 됩니다.

1. PC2에서 4번대로 `agy`에 회사 계정으로 로그인해 둡니다. T3 Code가 이 로그인을 이어받습니다.
2. PC1에서 [릴리스 페이지](https://github.com/pingdotgg/t3code/releases/latest)의 `T3-Code-버전-x64.exe`를 받아 PC2에 복사하고 설치합니다. 이름이 `t3-`로 시작하는 zip은 Node.js가 따로 필요하니 받지 않습니다.
3. PC1에서 `relay.cmd`를 켜 둔 채 PC2에서 T3 Code를 켭니다. 첫 화면에서 **Start without an agent**를 누릅니다. **Set up**은 개인 Google 계정용이니 누르지 않습니다.
4. 왼쪽 아래 톱니바퀴 > **Providers** > **Add provider** > **Antigravity** > **Next** > **Advanced**를 열고, 아래처럼 채운 뒤 **Add provider**를 누릅니다.

   | 칸 | 값 |
   |---|---|
   | Sign-in method | `Gemini Enterprise` |
   | Google Cloud project | 회사 프로젝트 ID |
   | Google Cloud region | 프로젝트 위치 (모르면 `global`) |
   | Command | `C:\tools\agy.exe` |

   프로젝트와 위치를 비워 두면 오류가 납니다. 실제 요청은 `agy`에 로그인할 때 고른 프로젝트로 나갑니다.

5. 추가된 Antigravity 화면의 **Environment variables**에서 **Add variable**을 눌러 세 개를 넣습니다. 저장된 값은 가려져서 보이지 않습니다.

   | 이름 | 값 |
   |---|---|
   | `HTTPS_PROXY` | `http://192.168.251.1:8899` |
   | `NO_PROXY` | `localhost,127.0.0.1` |
   | `SSL_CERT_FILE` | `C:\tools\certs.pem` |

6. **Sign in**을 누릅니다. 브라우저가 열리지 않고 몇 초 안에 `Signed in · Gemini Enterprise`로 바뀌면 끝입니다.
7. **Add project** > **Local folder**에서 작업 폴더를 고릅니다.

쓰기 전에 알아둘 점입니다.

- 권한 기본값이 **Full access**라서 명령을 묻지 않고 실행합니다. 물어보게 하려면 **Settings > Threads > New threads > Permissions**를 **Supervised**로 바꿉니다.
- 6번의 자동 검토는 작동하지 않습니다. T3 Code가 `agy`에 전용 폴더를 지정해서 `%USERPROFILE%\.gemini\config`의 훅을 읽지 않기 때문입니다.
- T3 Code에서 **Sign out**을 누르면 `agy`도 함께 로그아웃됩니다.

## 안 될 때

| 증상 | 해결 |
|---|---|
| 전용 Edge 창에서 인터넷이 안 열림 | PC1의 `relay.cmd` 창이 켜져 있는지, 방화벽 규칙의 주소가 PC2의 주소와 같은지 확인합니다. |
| PC1이 회사 프록시를 거쳐 인터넷을 씀 | `relay.cmd`에서 `python`으로 시작하는 줄 끝에 `--plugins proxy.plugin.ProxyPoolPlugin --proxy-pool 회사프록시주소:포트`를 붙입니다. |
| 로그인 중 `x509: certificate signed by unknown authority`가 나옴 | PC1에서 `make-certs.cmd`를 다시 실행하고, 새 `certs.pem`을 `antigravity.cmd`와 같은 폴더에 복사합니다. `agy.exe`를 직접 실행한다면 같은 창에서 먼저 `set SSL_CERT_FILE=C:\tools\certs.pem`을 실행합니다. PowerShell 창이면 `$env:SSL_CERT_FILE="C:\tools\certs.pem"`입니다. |
| `x509: certificate has expired or is not yet valid`가 나옴 | PC2의 날짜나 시간이 틀린 경우입니다. PC1과 맞춥니다. |
| `make-certs.cmd`에 "실패"가 나옴 | 괄호 안이 연결 오류면 `relay.cmd`가 켜져 있는지 확인합니다. `issuer certificate`가 들어 있으면 PC1에도 없는 인증서이니, 회사 IT 담당자에게 검사용 루트 인증서가 PC1에 설치되어 있는지 물어봅니다. |
| 전용 Edge 창에 `NET::ERR_CERT_AUTHORITY_INVALID` 경고가 나옴 | 회사망이 통신을 검사하는 경우입니다. `certs.pem`은 Edge에는 적용되지 않습니다. `antigravity.cmd`의 `--hub`를 `login --no-browser`로 바꿔 실행하고, 나온 주소를 PC1 브라우저에서 열어 로그인합니다. 받은 코드를 PC2 창에 넣은 뒤 `--hub`로 되돌립니다. |
| `agy --hub`가 안 켜짐 | `antigravity.cmd`의 `--hub`를 `login --no-browser`로 바꿔 한 번 로그인합니다. 그다음 `--hub`를 지우고 실행하면 터미널 화면으로 쓸 수 있습니다. |
| 에이전트가 PC2 쪽 테스트 장비에 접속하지 못함 | 에이전트가 실행한 프로그램도 중계를 거치려고 합니다. 장비 주소를 `antigravity.cmd`의 `NO_PROXY`에 추가합니다. 데스크톱 앱을 쓴다면 `antigravity-app.cmd`에도, T3 Code를 쓴다면 7번에서 넣은 `NO_PROXY`에도 추가합니다. |
| 데스크톱 앱에서만 로그인이나 응답이 안 됨 | 시작 메뉴로 켰거나 이미 켜져 있던 앱에는 중계 설정이 적용되지 않습니다. 완전히 종료하고 `antigravity-app.cmd`로 다시 켭니다. |
| `antigravity-app.cmd`에 `Not found`가 나옴 | `certs.pem`이 같은 폴더에 있는지 확인합니다. 앱을 다른 위치에 설치했다면 `antigravity-app.cmd`의 `APP`을 그 위치로 바꿉니다. |
| 자동 검토를 넣었는데 `dir` 같은 명령도 물어봄 | `auto-review.log`를 봅니다. 파일이 없으면 복사한 위치를 확인하고 앱을 완전히 껐다 켭니다. `approve`로 남았는데도 물어보면 회사 관리자가 정한 것이니 관리자에게 문의합니다. |
| 자동 검토 기록에 `none`만 남음 | 검토용 AI를 부르지 못한 경우입니다. `C:\tools\agy.exe`가 있는지, `agy`에 로그인되어 있는지 확인합니다. |
| T3 Code의 로그인이 `Starting Google sign-in.`에서 멈추거나 `Google sign-in failed`가 나옴 | PC2의 `agy`에 로그인되어 있지 않은 경우입니다. `antigravity.cmd`로 로그인한 뒤 T3 Code에서 다시 **Sign in**을 누릅니다. |
| T3 Code에 모델이 안 보이거나 `did not accept the model`이 나옴 | PC1의 `relay.cmd`가 켜져 있는지, 7번에서 넣은 환경 변수 세 개가 맞는지 확인합니다. 그다음 **Providers** 화면의 새로 고침(↻)을 누릅니다. |

## 되돌리기

- PC1: 관리자 PowerShell에서 `Remove-NetFirewallRule -DisplayName "PC2 relay"`와 `pip uninstall proxy.py`를 실행하고, `certs.pem`을 지웁니다.
- PC2: `C:\tools`에 복사한 파일과 `%LOCALAPPDATA%\agy-edge` 폴더를 지웁니다. 데스크톱 앱을 설치했다면 Windows 설정의 앱 목록에서 제거합니다.
- 자동 검토: `%USERPROFILE%\.gemini\config`에서 `hooks.json`, 이름이 `auto-review`로 시작하는 파일, `agents\auto-reviewer.md`를 지웁니다. `hooks.json`에 다른 항목이 있으면 `auto-review` 항목만 지웁니다.
- T3 Code: Windows 설정의 앱 목록에서 제거합니다. 대화 기록과 설정까지 지우려면 `%USERPROFILE%\.t3` 폴더도 지웁니다.

## 확인한 것과 못 한 것

2026-12-31과 2027-01-01에 `agy` 1.6.7, 데스크톱 앱 2.43.1, T3 Code 0.1.18, proxy.py 2.4.10으로 시험했습니다. 계정 없이 빈 프로필, 가짜 로그인 코드, 가짜 API 키를 썼습니다.

- **확인함: Windows용 프로그램 (Linux의 Wine에서 실행)**
  - 회사망처럼 통신을 검사하거나 PC2에 구글 인증서가 없으면, `agy.exe` 로그인이 `x509: certificate signed by unknown authority`로 실패합니다.
  - `make-certs.cmd`로 만든 `certs.pem`을 넣으면 이 오류가 사라지고, 구글이 로그인 코드를 검사하는 단계까지 갑니다.
  - `antigravity.cmd`로 `agy --hub`가 켜지고, 실행한 PC에서만 열립니다.
  - `antigravity-app.cmd`로 데스크톱 앱을 켜면 앱의 통신이 중계를 거칩니다. `certs.pem`이 없으면 구글 연결이 인증서 오류로 끊기고, 있으면 연결됩니다. ARM64용 앱으로 시험했습니다.
  - 앱의 백엔드(`language_server.exe`)만 따로 켜서 로그인하면, `certs.pem`이 있을 때 구글이 로그인 코드를 검사하는 단계까지 갑니다.
  - 자동 검토는 `agy.exe`에 넣어 시험했습니다. 앱의 Node.js로 돌아가고, 승인, 질문, 삭제 차단이 의도대로 됩니다. 그 뒤에 고친 규칙과 검토 기록 정리는 macOS에서만 확인했습니다.
  - T3 Code를 7번대로 설정하면 `agy` 로그인을 이어받고, 대화와 파일 만들기까지 됩니다. 가짜 구글 서버와 가짜 회사 계정을 썼습니다. 앱 창은 Wine에서 뜨지 않아, 앱의 실행 파일로 서버를 켜고 브라우저로 화면을 열었습니다. ARM64용 앱으로 시험했습니다.
- **확인함: Linux용 데스크톱 앱 (인터넷 차단)**
  - 로그인 화면이 뜨고, 가짜 로그인 코드를 넣으면 구글이 잘못된 코드라고 답합니다.
- **확인함: macOS (인터넷 차단)**
  - 중계를 거치면 `agy`가 구글 AI 서버의 응답을 받습니다. 중계가 없으면 응답 없이 멈춥니다.
  - proxy.py는 기본값으로 10초 동안 데이터가 없으면 연결을 끊습니다. `--timeout 3600`을 주면 유지됩니다.
  - 자동 검토를 `agy`에 넣으면 검토 실패, 시간 초과, 파일 누락일 때 모두 평소처럼 물어봅니다. 직접 정한 **Ask**, **Deny** 규칙은 자동 승인보다 우선합니다.
  - T3 Code와 같은 방식으로 `agy`를 켜면 `~/.gemini/config`의 훅이 실행되지 않습니다.
- **확인하지 못함**
  - 실제 Windows PC에서 실제 회사 계정으로 로그인을 끝까지 해 보지는 못했습니다.
  - 실제 Windows PC에 데스크톱 앱을 설치해 보지는 못했습니다. `agy`와 로그인을 같이 쓴다는 내용은 공식 문서를 따랐습니다.
  - 자동 검토의 검토용 AI는 가짜 서버로 대신했습니다. 실제 모델이 얼마나 잘 판단하는지, 데스크톱 앱에서도 똑같이 되는지는 보지 못했습니다.
  - 실제 Windows PC에 T3 Code를 설치해 보지는 못했습니다. 회사 SSO로 로그인한 `agy`를 T3 Code가 이어받는지도 보지 못했습니다.
  - 공식 문서는 Windows의 `--hub`를 WSL2 기준으로만 설명합니다.

## 참고

- [Antigravity 웹 화면(`--hub`)](https://antigravity.google/docs/cli/hub/)
- [Antigravity 회사 계정 로그인](https://antigravity.google/docs/business/authentication/)
- [Antigravity 네트워크 요구 사항](https://antigravity.google/docs/business/networking/)
- [Antigravity 훅](https://antigravity.google/docs/hooks/): 자동 검토가 쓰는 기능입니다.
- T3 Code 문서: [Antigravity 설정](https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/providers-antigravity.md), [권한 모드](https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/permission-modes.md)
- [Go 1.27 릴리스 노트](https://go.dev/doc/go1.27): `agy`를 만든 Go가 Windows에서도 `SSL_CERT_FILE`을 쓰기 시작한 버전입니다.
- [proxy.py](https://github.com/abhinavsingh/proxy.py)
