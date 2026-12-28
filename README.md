<div align="center">

<img src="assets/hanul-icon.png" alt="한울 아이콘" width="112" />

# 한울 연결

**Mac과 Windows에 한울을 설치하고 휴대폰과 잇습니다.**

[한울 소개 사이트](https://hanul-cjh.pages.dev)

</div>

한울은 Mac과 Windows에서 여러 AI 에이전트가 한 방에서 함께 일하는 앱입니다. 에이전트는 컴퓨터에서 돌고, 휴대폰으로 지켜보고 결정합니다. 이 저장소에는 **Mac 설치 스크립트**와 **휴대폰 연결에 쓰는 코드**만 있습니다.

> **설치 파일이 공개되었습니다.** [Releases](https://github.com/Kairose-master/hanul-connect/releases/latest)에 Apple 실리콘(`arm64`)과 Intel(`x64`)용 `Hanul-<버전>-<칩>.dmg` 및 `SHA256SUMS`가 있습니다. Windows(`x64`)용 `Hanul-Setup-<버전>-x64.exe`와 `Hanul-Portable-<버전>-x64.exe`도 있습니다.
>
> 직접 받을 때는 Mac의 칩에 맞는 `.dmg` 파일 하나만 내려받으면 됩니다. `install.sh`는 칩에 맞는 파일을 골라 받고 `SHA256SUMS`와 견줍니다.
>
> 0.24.2부터 앱이 Apple Developer ID로 서명되고 Apple 공증(노터라이즈)을 받았습니다. 디스크 이미지 파일 자체는 서명되어 있지 않습니다.
>
> 위 서명은 Mac 앱에 해당하며, Windows 파일은 아직 코드 서명되지 않았습니다.

## Mac에 설치하기

스크립트를 먼저 내려받아 내용을 읽어 본 뒤 실행하세요.

```bash
curl -fsSLO https://raw.githubusercontent.com/Kairose-master/hanul-connect/main/install.sh
less install.sh
bash install.sh
```

스크립트가 하는 일은 이렇습니다.

1. Mac의 칩(Apple 실리콘 또는 Intel)에 맞는 최신 설치 파일을 이 저장소의 Releases에서 받습니다. 예전 버전처럼 파일이 조각(`.part1`, `.part2`, …)으로 나뉘어 있으면 차례대로 받아 하나로 잇습니다.
2. 받은 파일의 SHA-256 값을 `SHA256SUMS`와 견줍니다. 다르면 멈춥니다.
3. 앱의 Apple 공증을 확인합니다. 확인하지 못하면 설치할지 다시 묻습니다.
4. `/Applications/Hanul.app`에 복사합니다. 관리자 비밀번호는 묻지 않습니다.

지우려면 응용 프로그램 폴더에서 Hanul을 휴지통으로 옮기세요.

## Windows에 설치하기

Windows 10/11(`x64`)에서 쓸 수 있습니다. 아래 링크는 항상 최신 버전을 내려받습니다.

- [Windows 설치형 내려받기](https://hanul.kairose-master.workers.dev/download/win): `Hanul-Setup-<버전>-x64.exe`를 실행해 설치합니다. 설치 후에는 자동으로 업데이트됩니다.
- [Windows 포터블 내려받기](https://hanul.kairose-master.workers.dev/download/win-portable): 설치 없이 `Hanul-Portable-<버전>-x64.exe`를 바로 실행합니다.

Windows 파일은 아직 코드 서명되지 않아 SmartScreen 경고가 나타날 수 있습니다. 이 저장소의 릴리즈에서 받은 파일이라면 경고 창에서 **추가 정보 → 실행**을 누르세요.

## 휴대폰과 잇기

1. Mac에서 한울을 열고 **설정 > 모바일 동기화**로 갑니다.
2. **QR 코드 페어링 시작**을 누릅니다. 코드는 한 번만 쓸 수 있고 10분 뒤 사라집니다.
3. 휴대폰의 한울에서 **코드 찍기**를 누르고 화면을 비춥니다.

두 기기가 같은 와이파이, 핫스팟 또는 Tailscale 네트워크에 있어야 합니다.

### 연결되지 않을 때

- 두 기기가 같은 네트워크에 있는지 봅니다. 학교나 카페 와이파이는 기기끼리의 연결을 막는 경우가 많습니다. 그럴 때는 휴대폰 핫스팟을 써 보세요.
- Mac의 **시스템 설정 > 네트워크 > 방화벽**에서 Hanul로 들어오는 연결을 허용합니다.
- 휴대폰 설정에서 한울의 **로컬 네트워크** 권한을 켭니다.
- 10분이 지났다면 코드를 새로 만듭니다.

## 안전하게 쓰기

- 연결은 두 기기 사이에서 바로 이루어지고, 중간에 한울 서버가 없습니다.
- **실시간 연결은 종단간 암호화되지 않습니다.** 집처럼 믿을 수 있는 네트워크에서만 쓰세요.
- QR 코드를 화면 공유나 사진으로 남에게 보이지 마세요.
- 휴대폰을 잃어버리면 Mac의 모바일 동기화 화면에서 그 기기를 바로 끊으세요.

## 들어 있는 코드

| 경로 | 하는 일 |
| :--- | :--- |
| `install.sh` | Mac 설치 |
| `src/pairing/server.ts` | 연결 코드 발급, 기기 확인, 휴대폰과 주고받는 로컬 서버 |
| `src/pairing/crypto.ts` | 연결 코드와 오프라인 파일의 암호화 |
| `src/pairing/snapshotJson.ts` · `jsonFile.ts` | 화면 상태 묶기, 기기 목록 저장 |
| `src/shared/` | 휴대폰과 주고받는 데이터 형식 |

앱에서 쓰는 연결 코드를 떼어 온 것이라 이것만으로 한울 앱이 만들어지지는 않습니다. Node.js 22.18 이상에서 확인할 수 있습니다.

```bash
npm install
npm test
npm run typecheck
```

## 문의

문제는 [Issues](https://github.com/Kairose-master/hanul-connect/issues)에 남겨 주세요. 연결 코드, 토큰, 대화 내용은 적지 마세요. 보안 문제는 자세한 내용을 적지 말고 연락을 바란다고만 남겨 주시면 따로 답하겠습니다.

## 라이선스

[MIT](LICENSE). 한울은 오픈소스 [BotArk](https://github.com/qybaihe/botark)를 바탕으로 카이로즈(Kairose)가 만들며, 이 저장소의 `src/`도 BotArk에서 왔습니다. BotArk 프로젝트와 제휴 관계는 없습니다. 연결 주소가 `botark://`로 시작하는 것은 같은 형식을 쓰기 때문입니다.
