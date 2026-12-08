#!/bin/sh
# Share the app with colleagues: build it, serve it on :4000 behind a password, open an ngrok tunnel.
# Ctrl+C stops both.
set -eu
cd "$(dirname "$0")"

password=$(sed -n 's/^SHARE_PASSWORD=//p' server/.env)
if [ -z "$password" ]; then
  echo "Set SHARE_PASSWORD in server/.env first." >&2
  exit 1
fi
if lsof -nP -iTCP:4000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 4000 is already in use. Stop the other server first." >&2
  exit 1
fi

(cd client && npm run build)
(cd server && exec npm start) &
server=$!
trap 'kill $server 2>/dev/null' EXIT INT TERM

echo
echo "Sign in as:  team  /  $password"
echo "The link to send is the 'Forwarding' address on the next screen."
# ngrok's status screen covers everything above, so wait until the sign-in has been noted.
printf 'Copy the sign-in, then press Enter to open the tunnel. '
read -r _
# caffeinate keeps the Mac from idle-sleeping while the tunnel is open (closing the lid still sleeps it).
caffeinate -i ngrok http 4000
