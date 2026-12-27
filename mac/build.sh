#!/bin/bash
set -euo pipefail
export COPYFILE_DISABLE=1
here="$(cd "$(dirname "$0")" && pwd -P)"
root="$(cd "$here/.." && pwd -P)"
html="$root/宣化漫游3D.html"
app="$root/宣化漫游3D.app"
if [[ ! -s "$html" ]]; then
    echo "请先生成 $html" >&2
    exit 1
fi
if [[ -e "$app" || -L "$app" ]]; then
    ident="$(/usr/bin/plutil -extract CFBundleIdentifier raw "$app/Contents/Info.plist" 2>/dev/null || true)"
    if [[ -L "$app" || "$ident" != cn.xuanhua.drive3d ]]; then
        echo "应用位置已被其他文件占用，已保留原文件。" >&2
        exit 1
    fi
fi
work="$(mktemp -d "$here/.build.XXXXXXXX")"
cleanup() {
    if [[ ! -e "$work/previous.app" ]]; then
        rm -rf -- "$work"
    fi
}
trap cleanup EXIT
stage="$work/宣化漫游3D.app"
contents="$stage/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources"
cp -X "$here/Info.plist" "$contents/Info.plist"
cp -X "$html" "$contents/Resources/宣化漫游3D.html"
if [[ -s "$here/Game.icns" ]]; then
    cp -X "$here/Game.icns" "$contents/Resources/Game.icns"
    /usr/bin/plutil -insert CFBundleIconFile -string 'Game.icns' "$contents/Info.plist"
fi
/usr/bin/plutil -lint "$contents/Info.plist"
/usr/bin/swiftc -O -target arm64-apple-macosx14.0 -module-cache-path "$work/modules" \
    "$here/main.swift" -o "$contents/MacOS/XuanhuaDrive"
/usr/bin/codesign --force --sign - "$stage"
/usr/bin/codesign --verify --strict --deep "$stage"
if [[ -e "$app" ]]; then mv "$app" "$work/previous.app"; fi
if ! mv "$stage" "$app"; then
    if [[ -e "$work/previous.app" ]]; then mv "$work/previous.app" "$app"; fi
    exit 1
fi
/usr/bin/codesign --verify --strict --deep "$app"
if [[ -e "$work/previous.app" ]]; then rm -rf -- "$work/previous.app"; fi
printf '已生成 %s\n' "$app"
