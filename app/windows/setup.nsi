Unicode true
Target amd64-unicode
Name "OPTIMUS Notebook"
!ifdef OFFLINE
OutFile "../dist/OPTIMUS-Offline-x64.exe"
SetCompressor zlib
!else
OutFile "../dist/OPTIMUS-Setup-x64.exe"
SetCompressor /SOLID lzma
!endif
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\OptimusNotebook"
ManifestDPIAware true
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
!define APPKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OptimusNotebook"
Section
  SetOutPath "$INSTDIR"
  File "../dist/win/OPTIMUS.exe"
  File "WebView2-license.txt"
  File "../dist/win/*.dll"
  SetOutPath "$INSTDIR\web"
  File "../web/*.*"
  SetOutPath "$INSTDIR\workspace"
  File "../workspace/*.*"
  SetOutPath "$INSTDIR"
!ifdef OFFLINE
  SetOutPath "$INSTDIR\model"
  File "../dist/model/*.*"
  SetOutPath "$INSTDIR"
!endif
  WriteUninstaller "$INSTDIR\Remove.exe"
  CreateShortcut "$SMPROGRAMS\OPTIMUS.lnk" "$INSTDIR\OPTIMUS.exe"
  WriteRegStr HKCU "${APPKEY}" "DisplayName" "OPTIMUS Notebook"
  WriteRegStr HKCU "${APPKEY}" "DisplayVersion" "3.3.0"
  WriteRegStr HKCU "${APPKEY}" "UninstallString" '$\"$INSTDIR\Remove.exe$\"'
  WriteRegDWORD HKCU "${APPKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${APPKEY}" "NoRepair" 1
  IfSilent +2
  Exec '"$INSTDIR\OPTIMUS.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\OPTIMUS.lnk"
  Delete "$INSTDIR\OPTIMUS.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\WebView2-license.txt"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\web\engine.js"
  Delete "$INSTDIR\web\vault.js"
  Delete "$INSTDIR\web\replica.js"
  Delete "$INSTDIR\web\pairing.js"
  Delete "$INSTDIR\web\app.js"
  Delete "$INSTDIR\web\desktop.js"
  Delete "$INSTDIR\web\weights.js"
  Delete "$INSTDIR\web\assistant.js"
  Delete "$INSTDIR\web\talk.js"
  Delete "$INSTDIR\web\index.html"
  Delete "$INSTDIR\web\style.css"
  Delete "$INSTDIR\web\inter.woff2"
  Delete "$INSTDIR\web\noto-sans-arabic.woff2"
  Delete "$INSTDIR\web\inter-license.txt"
  Delete "$INSTDIR\web\noto-sans-arabic-license.txt"
  RMDir "$INSTDIR\web"
  Delete "$INSTDIR\workspace\app.js"
  Delete "$INSTDIR\workspace\assistant.js"
  Delete "$INSTDIR\workspace\companion.css"
  Delete "$INSTDIR\workspace\companion.js"
  Delete "$INSTDIR\workspace\compat.js"
  Delete "$INSTDIR\workspace\guide.js"
  Delete "$INSTDIR\workspace\handoff.js"
  Delete "$INSTDIR\workspace\icon.svg"
  Delete "$INSTDIR\workspace\icons.js"
  Delete "$INSTDIR\workspace\index.html"
  Delete "$INSTDIR\workspace\intelligence.js"
  Delete "$INSTDIR\workspace\manrope-license.txt"
  Delete "$INSTDIR\workspace\manrope.woff2"
  Delete "$INSTDIR\workspace\native.js"
  Delete "$INSTDIR\workspace\orb.js"
  Delete "$INSTDIR\workspace\providers.js"
  Delete "$INSTDIR\workspace\routines.js"
  Delete "$INSTDIR\workspace\skills.js"
  Delete "$INSTDIR\workspace\workspace-ui.js"
  Delete "$INSTDIR\workspace\style.css"
  RMDir "$INSTDIR\workspace"
!ifdef OFFLINE
  !include "../dist/remove-model.nsh"
  RMDir "$INSTDIR\model"
!endif
  Delete "$INSTDIR\Remove.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${APPKEY}"
SectionEnd
