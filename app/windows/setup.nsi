Unicode true
Target amd64-unicode
Name "OPTIMUS Notebook"
OutFile "../dist/OPTIMUS-Setup-x64.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\OptimusNotebook"
SetCompressor /SOLID lzma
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
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Remove.exe"
  CreateShortcut "$SMPROGRAMS\OPTIMUS.lnk" "$INSTDIR\OPTIMUS.exe"
  WriteRegStr HKCU "${APPKEY}" "DisplayName" "OPTIMUS Notebook"
  WriteRegStr HKCU "${APPKEY}" "DisplayVersion" "0.1.0"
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
  Delete "$INSTDIR\web\app.js"
  Delete "$INSTDIR\web\index.html"
  Delete "$INSTDIR\web\style.css"
  Delete "$INSTDIR\web\inter.woff2"
  Delete "$INSTDIR\web\noto-sans-arabic.woff2"
  Delete "$INSTDIR\web\inter-license.txt"
  Delete "$INSTDIR\web\noto-sans-arabic-license.txt"
  RMDir "$INSTDIR\web"
  Delete "$INSTDIR\Remove.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${APPKEY}"
SectionEnd
