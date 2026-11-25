#!/bin/bash
# Runs tools/browser/webkit.js: the page in a real WebKit engine (WebKitGTK), with real clicks, and with the sound
# the browser puts out recorded from a PulseAudio null sink.
# usage: tools/browser/webkit.sh <site dir (pest-study.html + audio/ for Chapter 1)> [scenario]
# Once per container (about 250 MB, not installed by this script):
#   apt-get update && apt-get install -y --no-install-recommends webkit2gtk-driver libwebkit2gtk-4.1-0 \
#     gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad gstreamer1.0-libav \
#     gstreamer1.0-pulseaudio pulseaudio pulseaudio-utils dbus-x11 openbox
cd "$(dirname "$0")/../.." || exit 1
for b in WebKitWebDriver pulseaudio pactl parec xvfb-run; do
  command -v $b > /dev/null || { echo "SKIP: $b is not installed (see the top of tools/browser/webkit.sh)"; exit 3; }
done
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/tmp/webkit-test-runtime}
mkdir -p "$XDG_RUNTIME_DIR" && chmod 700 "$XDG_RUNTIME_DIR"
# A sound server with no sound card: it makes a null sink ("auto_null") by itself, and its monitor is what the test records.
pactl info > /dev/null 2>&1 || pulseaudio --daemonize=yes --exit-idle-time=-1 --log-target=file:"$XDG_RUNTIME_DIR/pulse.log" > /dev/null 2>&1
for i in 1 2 3 4 5 6 7 8 9 10; do pactl info > /dev/null 2>&1 && break; sleep 0.5; done
pactl info > /dev/null 2>&1 || { echo "SKIP: PulseAudio did not start (log: $XDG_RUNTIME_DIR/pulse.log)"; exit 3; }
pactl list short sinks | grep -q auto_null || pactl load-module module-null-sink sink_name=auto_null > /dev/null
pactl set-default-sink auto_null
# No GPU, no user namespaces and no accessibility bus in a container.
export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 WEBKIT_DISABLE_COMPOSITING_MODE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1
export LIBGL_ALWAYS_SOFTWARE=1 NO_AT_BRIDGE=1 GTK_A11Y=none
# A window manager, so that a window can be minimised (that is how the test puts the page in the background).
WM=$(command -v openbox || true)
exec xvfb-run -a -s "-screen 0 1280x1100x24" bash -c '[ -n "$0" ] && { "$0" > /dev/null 2>&1 & sleep 1; }; exec node tools/browser/webkit.js "$@"' "$WM" "$@"
