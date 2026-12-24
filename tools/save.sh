#!/bin/bash
# 共有フォルダへ、コミットした分を履歴ごと写す
set -e
from=$(cd "$(dirname "$0")/.." && pwd)
to=/mnt/project-files/amizu-app/app
[ -d "$to/.git" ] || git clone -q "$from" "$to"
git -C "$to" pull -q --ff-only "$from" HEAD
