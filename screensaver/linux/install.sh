#!/bin/sh
# Installs Night City as a screen saver for the current user, with nothing outside your home folder.
#   ./install.sh                      install, and on GNOME start Half Court after 5 minutes idle
#   ./install.sh --scene room         the scene to show, or shuffle for a different one each time
#   ./install.sh --minutes 10         how long GNOME waits before starting it
#   ./install.sh --no-idle            install without the GNOME idle service
#   ./install.sh --uninstall          remove it again
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
BIN="$HOME/.local/bin"
SHARE="$HOME/.local/share/nightcity-saver"
UNITS="$HOME/.config/systemd/user"
IDLE=1
SCENE=basketball-court
MINUTES=5

while [ $# -gt 0 ]; do
  case "$1" in
    --no-idle) IDLE=0 ;;
    --scene) SCENE="${2:?--scene needs a name}"; shift ;;
    --minutes) MINUTES="${2:?--minutes needs a number}"; shift ;;
    --uninstall)
      systemctl --user disable --now nightcity-saver-idle.service 2>/dev/null || true
      rm -f "$BIN/nightcity-saver" "$BIN/nightcity-saver-idle" "$UNITS/nightcity-saver-idle.service"
      rm -rf "$SHARE"
      systemctl --user daemon-reload 2>/dev/null || true
      echo "Night City is uninstalled. Remove its line from ~/.xscreensaver if you added one."
      exit 0 ;;
    *) echo "Unknown option: $1"; exit 2 ;;
  esac
  shift
done
case "$SCENE" in *[!a-z0-9-]*|"") echo "Not a scene name: $SCENE"; exit 2 ;; esac
case "$MINUTES" in *[!0-9.]*|"") echo "Not a number of minutes: $MINUTES"; exit 2 ;; esac
if [ "$SCENE" != shuffle ] && ! grep -q "\"folder\": \"$SCENE\"" "$HERE/web/scenes.json"; then
  echo "No scene called $SCENE. These are the scenes, and shuffle:"
  sed -n 's/.*"folder": "\(.*\)".*/  \1/p' "$HERE/web/scenes.json"; exit 2
fi

# The scenes run in WebKitGTK through PyGObject.
if ! python3 -c "import gi
try: gi.require_version('WebKit2','4.1')
except ValueError: gi.require_version('WebKit2','4.0')
gi.require_version('Gtk','3.0')
from gi.repository import WebKit2, Gtk" 2>/dev/null; then
  echo "Night City needs Python 3 with PyGObject, GTK 3 and WebKit2GTK. Install them first:"
  echo "  Debian, Ubuntu:  sudo apt install python3-gi gir1.2-webkit2-4.1"
  echo "  Fedora:          sudo dnf install python3-gobject webkit2gtk4.1"
  echo "  Arch:            sudo pacman -S python-gobject webkit2gtk-4.1"
  exit 1
fi

mkdir -p "$BIN" "$SHARE"
install -m 755 "$HERE/nightcity-saver" "$HERE/nightcity-saver-idle" "$BIN/"
rm -rf "$SHARE/web"
cp -R "$HERE/web" "$SHARE/web"
cp "$HERE/nightcity.xml" "$SHARE/nightcity.xml"
echo "Installed nightcity-saver in $BIN and the scenes in $SHARE."
echo "Try it now with: $BIN/nightcity-saver --window"
echo

case "${XDG_CURRENT_DESKTOP:-}" in
  *GNOME*)
    if [ "$IDLE" = 1 ]; then
      mkdir -p "$UNITS"
      sed -e "s/^Environment=NIGHTCITY_IDLE_MINUTES=.*/Environment=NIGHTCITY_IDLE_MINUTES=$MINUTES/" \
          -e "s/^Environment=NIGHTCITY_SCENE=.*/Environment=NIGHTCITY_SCENE=$SCENE/" \
          "$HERE/nightcity-saver-idle.service" > "$UNITS/nightcity-saver-idle.service"
      systemctl --user daemon-reload
      systemctl --user enable nightcity-saver-idle.service
      systemctl --user restart nightcity-saver-idle.service
      echo "GNOME: Night City now starts after $MINUTES minutes idle. Set Settings, Power, Screen Blank longer than that"
      echo "to watch it for a while before the screen goes dark. To change the minutes or the scene, run install.sh"
      echo "again with --minutes and --scene."
      echo
    fi ;;
esac

if command -v xscreensaver >/dev/null 2>&1; then
  echo "XScreenSaver: add this line to the programs list in ~/.xscreensaver, then pick Night City in xscreensaver-settings:"
  printf '%s\n' "  \"Night City\"  $BIN/nightcity-saver --root --scene $SCENE \\n\\"
  echo "For its options in the settings window, copy the settings file where XScreenSaver looks for it:"
  echo "  sudo cp $SHARE/nightcity.xml /usr/share/xscreensaver/config/"
  echo
fi

echo "On sway, Hyprland or other Wayland desktops, start it from your idle tool, for example swayidle:"
echo "  swayidle -w timeout 300 '$BIN/nightcity-saver --kiosk --scene $SCENE' resume 'pkill -f nightcity-saver'"
echo "or in hypridle.conf:"
echo "  listener { timeout = 300; on-timeout = $BIN/nightcity-saver --kiosk --scene $SCENE; on-resume = pkill -f nightcity-saver }"
