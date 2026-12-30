#!/bin/zsh
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
url=http://127.0.0.1:4177
if curl --silent --fail --max-time 2 "$url/review.html" | grep -q '四级日常复习'; then
  open "$url/"
  exit 0
fi
(sleep 1; open "$url/") &
exec node server.js
