[Setup]
AppId=Optimus.WindowsPreview05
AppName=OPTIMUS AI
AppVersion=3.2.1
AppVerName=OPTIMUS AI 3.2.1 preview ({#Edition})
AppPublisher=OPTIMUS project
AppPublisherURL=https://github.com/syedayaan110/OPTIMUS
DefaultDirName={localappdata}\Programs\OptimusWindows05
PrivilegesRequired=lowest
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
MinVersion=10.0
DisableWelcomePage=yes
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=no
DisableFinishedPage=yes
OutputDir=..\dist
OutputBaseFilename=OPTIMUS-AI-3.2.1-Windows-{#Edition}-x64
SetupIconFile=..\dist\optimus.ico
UninstallDisplayIcon={app}\OPTIMUS.exe
Compression=none
WizardStyle=modern
AppMutex=Local\Ayaan.Optimus.Windows05
[Files]
Source: "..\dist\win\OPTIMUS.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist\win\*.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "WebView2-license.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\workspace\*"; DestDir: "{app}\workspace"; Flags: ignoreversion
Source: "..\web\*"; DestDir: "{app}\web"; Flags: ignoreversion
Source: "..\dist\model\*"; DestDir: "{app}\model"; Flags: ignoreversion
Source: "..\training\MASSIVE-*"; DestDir: "{app}\notices"; Flags: ignoreversion
[Icons]
Name: "{userprograms}\OPTIMUS AI"; Filename: "{app}\OPTIMUS.exe"
Name: "{userdesktop}\OPTIMUS AI"; Filename: "{app}\OPTIMUS.exe"
[Run]
Filename: "{app}\OPTIMUS.exe"; Flags: nowait skipifsilent
