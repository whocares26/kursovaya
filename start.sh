#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

# Vite 8 требует Linux-версию Node.js внутри WSL.
if ! command -v npm >/dev/null || ! node -e '
  const [major, minor] = process.versions.node.split(".").map(Number)
  process.exit(process.platform === "linux" && (major > 22 ||
    (major === 22 && minor >= 12) || (major === 20 && minor >= 19)) ? 0 : 1)
' 2>/dev/null; then
  case "$(uname -m)" in
    x86_64) arch=x64; sha=d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2 ;;
    aarch64) arch=arm64; sha=2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152 ;;
    *) echo "Установите Node.js 22.12+ и npm для Linux." >&2; exit 1 ;;
  esac
  name="node-v22.24.0-linux-$arch"
  base="$HOME/.local/share/activation-coursework"
  if [[ ! -x "$base/$name/bin/node" ]]; then
    for tool in curl tar xz sha256sum; do
      command -v "$tool" >/dev/null || {
        echo "Установите утилиты в WSL командой sudo apt install curl tar xz-utils coreutils" >&2
        exit 1
      }
    done
    echo "Загружаю Node.js 22.24.0 в $base"
    mkdir -p "$base"
    tmp=$(mktemp -d "$base/.download.XXXXXX")
    trap 'rm -rf -- "$tmp"' EXIT
    curl -fsSL --retry 2 "https://nodejs.org/dist/v22.24.0/$name.tar.xz" -o "$tmp/node.tar.xz"
    (cd "$tmp" && printf '%s  node.tar.xz\n' "$sha" | sha256sum -c -)
    tar -xJf "$tmp/node.tar.xz" -C "$tmp"
    mv -T "$tmp/$name" "$base/$name"
    rm -rf -- "$tmp"
    trap - EXIT
  fi
  export PATH="$base/$name/bin:$PATH"
fi

fingerprint=$(sha256sum package.json package-lock.json; node -p 'process.version + process.arch')
stamp=node_modules/.activation-install
if [[ ! -x node_modules/.bin/vite || ! -f "$stamp" || "$(cat "$stamp")" != "$fingerprint" ]]; then
  echo "Устанавливаю зависимости проекта…"
  npm ci --include=dev --no-audit --no-fund
  printf '%s\n' "$fingerprint" > "$stamp"
fi
echo "Откройте адрес Local из вывода Vite. Для остановки нажмите Ctrl+C."
exec npm run dev -- --host 127.0.0.1 --port "${PORT:-5173}"
