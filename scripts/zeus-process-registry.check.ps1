param([string]$Verify)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'zeus-process-registry.ps1')
if($Verify){
  if(!(Get-OwnedZeusProcess $Verify 'Puerta')){throw 'La segunda ventana no recuperó el proceso registrado.'}
  return
}
$directory=Join-Path ([IO.Path]::GetTempPath()) ('zeus-registry-test-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($directory)
$entry=Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList @('-e','"setTimeout(() => {}, 60000)"') -WindowStyle Hidden -PassThru
try{
  $actual=Get-ZeusProcessIdentity $entry
  Save-ZeusProcessRecord $directory 'Puerta' $actual
  & (Get-Command pwsh.exe).Source -NoProfile -File $PSCommandPath -Verify $directory
  if($LASTEXITCODE -ne 0){throw 'No se recuperó la identidad desde otro proceso.'}
  $actual.startTicks=([long]$actual.startTicks - 1).ToString()
  Save-ZeusProcessRecord $directory 'Puerta' $actual
  if(Get-OwnedZeusProcess $directory 'Puerta'){throw 'Se aceptó un PID con fecha de inicio incorrecta.'}
  $actual=Get-ZeusProcessIdentity $entry
  $actual.signature='0'*64
  Save-ZeusProcessRecord $directory 'Puerta' $actual
  if(Get-OwnedZeusProcess $directory 'Puerta'){throw 'Se aceptó una firma incorrecta.'}
  $actual=Get-ZeusProcessIdentity $entry
  $actual.executable='C:\otro\node.exe'
  Save-ZeusProcessRecord $directory 'Puerta' $actual
  if(Get-OwnedZeusProcess $directory 'Puerta'){throw 'Se aceptó una ruta incorrecta.'}
  $actual=Get-ZeusProcessIdentity $entry
  $actual.owner='S-1-5-18'
  Save-ZeusProcessRecord $directory 'Puerta' $actual
  if(Get-OwnedZeusProcess $directory 'Puerta'){throw 'Se aceptó otro propietario.'}
  Save-ZeusProcessRecord $directory 'Puerta' (Get-ZeusProcessIdentity $entry)
  $stored=Get-OwnedZeusProcess $directory 'Puerta'
  if(!$stored -or $stored.Id -ne $entry.Id){throw 'No se recuperó un proceso válido.'}
  $stored.Kill($true)
  if(!$stored.WaitForExit(5000)){throw 'El proceso de prueba no se detuvo.'}
  if(Get-OwnedZeusProcess $directory 'Puerta'){throw 'Un registro obsoleto apareció como vivo.'}
  'Registro persistente: reapertura, PID reutilizado, firma, ruta, usuario y cierre comprobados.'
}finally{
  if(!$entry.HasExited){$entry.Kill($true);[void]$entry.WaitForExit(5000)}
  $record=Get-ZeusProcessRecordPath $directory 'Puerta'
  if(Test-Path -LiteralPath $record){Remove-Item -LiteralPath $record}
  [IO.Directory]::Delete($directory)
}
