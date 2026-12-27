# 한울 최신 릴리즈 자동 링크

새 릴리즈가 `Kairose-master/hanul-connect`에 올라오면 페이지를 고치지 않아도 최신 버전과 다운로드 링크가 자동으로 바뀝니다.

## 주소

| 용도 | 주소 |
| :--- | :--- |
| 대표 링크 (Cloudflare Worker, 서버에서 최신 릴리즈를 미리 채움) | https://hanul.kairose-master.workers.dev/ |
| 같은 페이지 | https://hanul.kairose-master.workers.dev/latest |
| Apple Silicon(arm64) 최신 dmg로 바로 이동 | https://hanul.kairose-master.workers.dev/download/arm64 |
| Intel(x64) 최신 dmg로 바로 이동 | https://hanul.kairose-master.workers.dev/download/x64 |
| Windows 10/11(x64) 설치형 최신 exe로 바로 이동 | https://hanul.kairose-master.workers.dev/download/win |
| Windows 10/11(x64) 포터블 최신 exe로 바로 이동 | https://hanul.kairose-master.workers.dev/download/win-portable |
| 최신 릴리즈 JSON (Mac·Windows) | https://hanul.kairose-master.workers.dev/api/latest |
| GitHub Pages (브라우저에서 GitHub Releases API를 읽음) | https://kairose-master.github.io/hanul-connect/ |

## 동작

- 워커는 공개 GitHub Releases API(`/releases?per_page=8`)를 90초 동안 캐시합니다. 새 릴리즈는 길어도 약 2분 안에 반영됩니다.
- GitHub API가 실패하거나 요청 한도에 걸리면 최대 24시간 안의 이전 값을 쓰고, 그것도 없으면 GitHub 최신 릴리즈 페이지로 안내합니다.
- 사전 공개(prerelease)와 초안(draft)은 최신 버전으로 고르지 않습니다.
- 읽는 곳은 이 공개 저장소의 Releases뿐입니다.

## 고치는 법

- `site/`는 `gh-pages` 브랜치에 그대로 올라가는 정적 페이지입니다.
- `worker/`는 Cloudflare Worker 소스입니다. `worker.js`는 파일을 import하고, `worker-single.js`는 같은 내용을 한 파일로 묶은 배포용입니다.
- `site/`를 고치면 `worker/`에도 같은 파일을 복사한 뒤 워커를 다시 배포합니다.
