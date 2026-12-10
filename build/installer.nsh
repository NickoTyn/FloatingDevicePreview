!macro customInstall
  nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\bin\user-path.ps1" -Mode Add'
  Pop $0
  ${If} $0 != 0
    DetailPrint "Could not register the CLI on the user PATH (exit $0)."
  ${EndIf}
!macroend
!macro customUnInstall
  nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\bin\user-path.ps1" -Mode Remove'
  Pop $0
!macroend