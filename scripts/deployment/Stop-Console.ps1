param([Parameter(Mandatory=$true)][int]$OwnedProcessId)
# This short-lived helper has its own console; never detach the user's shell.
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class DemoConsole {
 [DllImport("kernel32.dll")] public static extern bool FreeConsole();
 [DllImport("kernel32.dll")] public static extern bool AttachConsole(uint id);
 [DllImport("kernel32.dll")] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
 [DllImport("kernel32.dll")] public static extern bool GenerateConsoleCtrlEvent(uint signal,uint group);
}
'@
[DemoConsole]::FreeConsole() | Out-Null
if(![DemoConsole]::AttachConsole($OwnedProcessId)){exit 1}
[DemoConsole]::SetConsoleCtrlHandler([IntPtr]::Zero,$true) | Out-Null
$sent=[DemoConsole]::GenerateConsoleCtrlEvent(0,0)
Start-Sleep -Milliseconds 200
[DemoConsole]::FreeConsole() | Out-Null
if(!$sent){exit 1}
