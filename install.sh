#!/bin/bash
# Installs Hanul for Mac from this repository's latest release.
# Usage: bash install.sh
set -euo pipefail

REPO="Kairose-master/hanul-connect"
APP="Hanul.app"
DEST="/Applications"

say() { printf '%s\n' "$*"; }
fail() { printf '설치를 멈췄습니다: %s\n' "$*" >&2; exit 1; }

[ "$(uname -s)" = "Darwin" ] || fail "이 스크립트는 Mac에서만 쓸 수 있습니다."
case "$(uname -m)" in
  arm64) ARCH="arm64" ;;
  x86_64) ARCH="x64" ;;
  *) fail "지원하지 않는 Mac입니다: $(uname -m)" ;;
esac

WORK="$(mktemp -d)"
MOUNT="$WORK/mount"
cleanup() {
  [ -d "$MOUNT" ] && hdiutil detach "$MOUNT" -quiet 2>/dev/null || true
  rm -rf "$WORK"
}
trap cleanup EXIT

# The "latest" page redirects to the newest tag, or back to the list when there is none.
LATEST="$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/$REPO/releases/latest")" \
  || fail "GitHub에 연결하지 못했습니다. 인터넷 연결을 확인하세요."
case "$LATEST" in
  */releases/tag/v*) TAG="${LATEST##*/}" ;;
  *) fail "아직 공개된 설치 파일이 없습니다. https://github.com/$REPO/releases 에서 소식을 확인하세요." ;;
esac

DMG="Hanul-${TAG#v}-$ARCH.dmg"
BASE="https://github.com/$REPO/releases/download/$TAG"
say "한울 ${TAG#v} ($ARCH)를 내려받습니다."

# Some release assets are split into $DMG.part1, $DMG.part2, ... pieces because
# one uploaded file is capped in size. When the whole image is not there, fetch
# the pieces in order and join them; SHA256SUMS below checks the joined file.
fetch_dmg() {
  if curl -fsSL -o "$WORK/$DMG" "$BASE/$DMG" 2>/dev/null; then
    return 0
  fi
  : > "$WORK/$DMG"
  part=1
  while :; do
    piece="$BASE/$DMG.part$part"
    curl -fsSL --progress-bar -o "$WORK/piece" "$piece" 2>/dev/null || break
    cat "$WORK/piece" >> "$WORK/$DMG"
    part=$((part + 1))
  done
  rm -f "$WORK/piece"
  [ "$part" -gt 1 ]
}
fetch_dmg || fail "$DMG 파일을 받지 못했습니다."
curl -fsSL -o "$WORK/SHA256SUMS" "$BASE/SHA256SUMS" || fail "확인용 파일(SHA256SUMS)을 받지 못했습니다."

EXPECTED="$(awk -v f="$DMG" '$2 == f || $2 == "*" f { print $1 }' "$WORK/SHA256SUMS")"
ACTUAL="$(shasum -a 256 "$WORK/$DMG" | awk '{ print $1 }')"
[ -n "$EXPECTED" ] || fail "SHA256SUMS에 $DMG 항목이 없습니다."
[ "$EXPECTED" = "$ACTUAL" ] || fail "내려받은 파일이 원본과 다릅니다. 다시 시도하세요."

mkdir -p "$MOUNT"
hdiutil attach "$WORK/$DMG" -nobrowse -readonly -mountpoint "$MOUNT" -quiet || fail "디스크 이미지를 열지 못했습니다."
[ -d "$MOUNT/$APP" ] || fail "디스크 이미지에 $APP이 없습니다."

if ! spctl --assess --type execute "$MOUNT/$APP" 2>/dev/null; then
  say ""
  say "주의: 이 버전은 Apple의 공증을 받지 않았거나 확인할 수 없습니다."
  say "파일이 이 레포의 릴리스와 같다는 것까지만 확인했습니다."
  printf '그래도 설치할까요? [y/N] '
  read -r ANSWER </dev/tty || ANSWER=""
  case "$ANSWER" in y|Y) ;; *) fail "설치하지 않았습니다." ;; esac
fi

if pgrep -xq "Hanul"; then fail "한울이 켜져 있습니다. 종료한 뒤 다시 실행하세요."; fi

# Copy next to the target first, so a failed copy never removes a working install.
NEW="$DEST/.Hanul-new.app"
rm -rf "$NEW"
ditto "$MOUNT/$APP" "$NEW" || fail "$DEST 폴더에 쓸 수 없습니다."
rm -rf "${DEST:?}/$APP"
mv "$NEW" "$DEST/$APP"

say ""
say "설치했습니다. 응용 프로그램에서 Hanul을 여세요."
say "휴대폰 연결: 설정 > 모바일 동기화 > QR 코드 페어링 시작"
