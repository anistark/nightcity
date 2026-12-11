Night City screen saver for Linux

Generative scenes that run forever and never repeat, as a screen saver.
https://anistark.github.io/nightcity/

Install

  ./install.sh                     Half Court
  ./install.sh --scene room        another scene, or --scene shuffle for a different one each time

It installs into your home folder only, in ~/.local/bin and ~/.local/share/nightcity-saver. It needs Python 3 with PyGObject, GTK 3 and WebKit2GTK, and tells you the package names if they are missing.

Try it

  nightcity-saver --window                  in a window
  nightcity-saver --kiosk                   full screen on every monitor, any key, click or movement closes it
  nightcity-saver --list                    the scenes
  nightcity-saver --scene shuffle --kiosk   a different scene each time

Desktops

GNOME, on Wayland or X11: install.sh adds a small service that starts the scene after 5 minutes idle. GNOME still blanks and locks the screen at its usual time, so set Settings, Power, Screen Blank longer than that. Change the minutes or the scene by running install.sh again, for example ./install.sh --scene shuffle --minutes 10

XScreenSaver, on X11: add nightcity-saver --root to the programs list in ~/.xscreensaver. install.sh prints the exact line.

sway, Hyprland, KDE and other Wayland desktops: run nightcity-saver --kiosk from swayidle or hypridle. install.sh prints an example. This is a best effort: Wayland has no standard way for a screen saver to sit above the lock screen, so the scene runs as a full-screen window until you touch the keyboard or mouse.

Remove it

  ./install.sh --uninstall

MIT License, Copyright 2026 Kumar Anirudha.
