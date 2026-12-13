#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${WEBVIEW_SDK:?Set WEBVIEW_SDK to the extracted Microsoft.Web.WebView2 1.0.2903.40 package}"
mkdir -p dist/win
cp "$WEBVIEW_SDK"/lib/net462/Microsoft.Web.WebView2.Core.dll "$WEBVIEW_SDK"/lib/net462/Microsoft.Web.WebView2.WinForms.dll "$WEBVIEW_SDK"/runtimes/win-x64/native/WebView2Loader.dll dist/win/
mcs -target:winexe -platform:x64 -optimize+ -out:dist/win/OPTIMUS.exe -r:System.Drawing -r:System.Windows.Forms \
    -r:dist/win/Microsoft.Web.WebView2.Core.dll -r:dist/win/Microsoft.Web.WebView2.WinForms.dll -r:System.Web.Extensions -r:"${SPEECH_REF:-System.Speech}" windows/*.cs
makensis windows/setup.nsi
if [ -n "${MODEL_CACHE:-}" ]; then
    python3 windows/prepare_model.py "$MODEL_CACHE"
    makensis -DOFFLINE windows/setup.nsi
fi
