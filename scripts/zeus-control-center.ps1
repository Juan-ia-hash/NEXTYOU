param(
  [string]$ZeusRoot = (Join-Path (Split-Path $PSScriptRoot -Parent) '..\AsistenteIA - copia\ZEUS-LLM'),
  [switch]$AllowExternal,
  [switch]$CheckOnly,
  [switch]$WindowTest,
  [ValidateSet('Start','Stop')][string]$LocalLifecycleTest
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$zeus = (Resolve-Path -LiteralPath $ZeusRoot).Path
$python = Join-Path $zeus '.venv-qlora\Scripts\python.exe'
$catalog = Join-Path $root 'server\zeus-catalog.json'
$node = (Get-Command node.exe).Source
$startupPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$startupName = 'ZeusControlCenter'
. (Join-Path $PSScriptRoot 'zeus-process-registry.ps1')
$processDirectory=Join-Path $root '.zeus-beta\control-processes'
$scriptPath=$PSCommandPath
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class ZeusMemoryInfo {
    [StructLayout(LayoutKind.Sequential)]
    public struct Memory {
        public uint Length, Load;
        public ulong Total, Free, TotalPage, FreePage, TotalVirtual, FreeVirtual, FreeExtended;
    }
    [DllImport("kernel32.dll", SetLastError=true)]
    private static extern bool GlobalMemoryStatusEx(ref Memory memory);
    public static ulong[] Physical() {
        var memory = new Memory();
        memory.Length = (uint)Marshal.SizeOf(typeof(Memory));
        return GlobalMemoryStatusEx(ref memory) ? new ulong[] {memory.Total, memory.Free} : new ulong[0];
    }
}
"@
function Get-LocalJson([string]$Uri) {
  try { Invoke-RestMethod -Uri $Uri -TimeoutSec 1 -MaximumRedirection 0 } catch { $null }
}
function Get-ProcessStatus {
  $platform = Get-LocalJson 'http://127.0.0.1:8789/api/platform'
  $gateway = $false
  try {
    $request=[Net.HttpWebRequest]::Create('http://127.0.0.1:8790/beta/nova')
    $request.Timeout=800
    $request.AllowAutoRedirect=$false
    $response=$request.GetResponse()
    $response.Dispose()
  } catch [Net.WebException] {
    $response=$_.Exception.Response
    if($response){
      try {
        $reader=New-Object IO.StreamReader($response.GetResponseStream())
        try { $body=$reader.ReadToEnd() | ConvertFrom-Json; $gateway=[int]$response.StatusCode -eq 401 -and $body.error -eq 'Acceso no autorizado.' }
        finally { $reader.Dispose() }
      } catch {} finally { $response.Dispose() }
    }
  }
  $agent = Get-LocalJson 'http://127.0.0.1:4040/api/tunnels'
  $tunnel = $agent.tunnels | Where-Object {$_.proto -eq 'https' -and $_.config.addr -in @('http://127.0.0.1:8790','127.0.0.1:8790')} | Select-Object -First 1
  $ram = [ZeusMemoryInfo]::Physical()
  $gpu = Get-Command nvidia-smi.exe -ErrorAction SilentlyContinue
  $vram = if ($gpu) { (& $gpu.Source --query-gpu=memory.used,memory.total --format=csv,noheader,nounits 2>$null | Select-Object -First 1) }
  [pscustomobject]@{
    Zeus=$platform; Gateway=$gateway; Tunnel=$tunnel.public_url
    Ram=if($ram.Count -eq 2){'{0} de {1} MiB' -f [Math]::Round(($ram[0]-$ram[1])/1MB),[Math]::Round($ram[0]/1MB)}
    Vram=if($vram){$vram -replace '\s*,\s*',' de '}
    NgrokInstalled=[bool](Get-Command ngrok.exe -ErrorAction SilentlyContinue)
  }
}
if($CheckOnly){Get-ProcessStatus | ConvertTo-Json -Depth 4 -Compress;return}

Add-Type -AssemblyName System.Windows.Forms,System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()
$form=New-Object Windows.Forms.Form
$form.Text='ZEUS Control Center'
$form.ClientSize=New-Object Drawing.Size(640,410)
$form.StartPosition='CenterScreen'
$form.MinimumSize=New-Object Drawing.Size(650,450)
$layout=New-Object Windows.Forms.FlowLayoutPanel
$layout.Dock='Fill'; $layout.Padding=New-Object Windows.Forms.Padding(20); $layout.FlowDirection='TopDown'; $layout.WrapContents=$false
$form.Controls.Add($layout)
$title=New-Object Windows.Forms.Label
$title.Text='ZEUS Control Center';$title.Font=New-Object Drawing.Font('Segoe UI',18);$title.Size=New-Object Drawing.Size(575,40)
$layout.Controls.Add($title)
$status=New-Object Windows.Forms.Label
$status.Size=New-Object Drawing.Size(590,120)
$layout.Controls.Add($status)
$actions=New-Object Windows.Forms.FlowLayoutPanel
$actions.Size=New-Object Drawing.Size(595,120)
$layout.Controls.Add($actions)
$feedback=New-Object Windows.Forms.Label
$feedback.Size=New-Object Drawing.Size(590,45)
function Add-Button([string]$Text,[scriptblock]$Action) {
  $button=New-Object Windows.Forms.Button
  $button.Text=$Text;$button.Size=New-Object Drawing.Size(136,34)
  $button.Tag=$Action
  $button.Add_Click({
    param($sender,$eventArgs)
    try { & $sender.Tag; Refresh-Panel } catch { $feedback.Text=$_.Exception.Message }
  })
  $actions.Controls.Add($button)
}
function New-Managed([string]$Name,[string]$Executable,[string[]]$Arguments,[string]$ServiceDirectory){
  Invoke-ZeusProcessRegistry $processDirectory {
    if(Get-OwnedZeusProcess $processDirectory $Name){throw "$Name ya se inició desde el centro de control."}
    $entry=Start-Process -FilePath $Executable -ArgumentList $Arguments -WorkingDirectory $ServiceDirectory -WindowStyle Hidden -PassThru
    try{
      $identity=Get-ZeusProcessIdentity $entry -WaitForStartup
      if(!$identity){throw "$Name terminó antes de poder registrar su identidad."}
      $expected=switch($Name){
        'ZEUS' {'phase8_web\.py.+--phase9'}
        'Puerta' {'server[/\\]zeus-gateway\.js'}
        'ngrok' {'http\s+"?http://127\.0\.0\.1:8790"?\s+--inspect=false'}
      }
      if($identity.command -notmatch $expected -or ($Name -ne 'ngrok' -and $identity.executable -ine $Executable)){throw 'El proceso iniciado no coincide con el servicio solicitado.'}
      Save-ZeusProcessRecord $processDirectory $Name $identity
    }catch{
      if(!$entry.HasExited){$entry.Kill($true)}
      throw
    }
    $feedback.Text="Iniciando $Name…"
  }
}
function Stop-Managed([string]$Name){
  Invoke-ZeusProcessRegistry $processDirectory {
    $entry=Get-OwnedZeusProcess $processDirectory $Name
    if(!$entry){throw "$Name no tiene un registro válido de este centro. Se conservó el proceso."}
    if($Name -eq 'ZEUS'){
      $state=Get-LocalJson 'http://127.0.0.1:8789/api/platform'
      if(!$state -or $state.busy){throw 'Espera a que ZEUS termine la generación o detenla desde el chat.'}
      $listener=Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 8789 -State Listen | Select-Object -First 1
      if(!$listener){throw 'No se pudo verificar el puerto de ZEUS.'}
      $ownerHandle=Get-Process -Id $listener.OwningProcess -ErrorAction Stop
      [void]$ownerHandle.SafeHandle
      $owner=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
      if($owner.CommandLine -notmatch 'phase8_web\.py' -or
         ($owner.ProcessId -ne $entry.Id -and $owner.ParentProcessId -ne $entry.Id)){
        throw 'El servidor localizado no pertenece al proceso registrado.'
      }
      if(!(Get-OwnedZeusProcess $processDirectory $Name)){throw 'Cambió la identidad de ZEUS.'}
      & $python -B (Join-Path $PSScriptRoot 'zeus-stop-console.py') $owner.ProcessId $entry.Id
      if($LASTEXITCODE -ne 0){throw 'No se pudo cerrar la consola de ZEUS de forma segura.'}
    } else {
      $entry.Kill($true)
    }
    if(!$entry.WaitForExit(5000)){throw "No se confirmó que $Name se haya detenido."}
    Remove-Item -LiteralPath (Get-ZeusProcessRecordPath $processDirectory $Name)
    $feedback.Text="$Name detenido."
  }
}
function Refresh-Panel {
  $state=Get-ProcessStatus
  $zeusStatus=if(!$state.Zeus){'Sin conexión local'}elseif($state.Zeus.busy){'Generando'}else{'Disponible'}
  $gatewayStatus=if($state.Gateway){'Disponible en loopback'}else{'Sin conexión'}
  $tunnelStatus=if($state.Tunnel){$state.Tunnel}else{'Sin túnel confirmado'}
  $status.Text="ZEUS: $zeusStatus  $($state.Zeus.version)`r`nModelo cargado: $($state.Zeus.model)`r`nPuerta de enlace: $gatewayStatus   |   ngrok: $tunnelStatus`r`nRAM: $($state.Ram ?? 'No disponible')   |   VRAM: $(if($state.Vram){$state.Vram+' MiB'}else{'No disponible'})"
}
function Start-ZeusService {
  if(Get-LocalJson 'http://127.0.0.1:8789/api/platform'){throw 'ZEUS ya está disponible. Solo se detienen procesos registrados por este centro.'}
  $pythonConfig=Join-Path $zeus '.venv-qlora\pyvenv.cfg'
  $pythonHome=Get-Content -LiteralPath $pythonConfig | Where-Object {$_ -match '^home\s*='} | Select-Object -First 1
  if(!$pythonHome -or !(Test-Path -LiteralPath (Join-Path (($pythonHome -split '=',2)[1].Trim()) 'python.exe') -PathType Leaf)){
    throw 'El Python base del entorno virtual de ZEUS ya no está disponible. Repara la referencia en pyvenv.cfg antes de iniciar ZEUS.'
  }
  $keys=Join-Path $zeus 'private\zeus-api.keys'
  if(!(Test-Path -LiteralPath $keys)){throw 'Falta el archivo local de hashes de ZEUS.'}
  $serverScript=Join-Path $zeus 'scripts\phase8_web.py'
  New-Managed 'ZEUS' $python @('-B',('"' + $serverScript + '"'),'--phase9','--api-keys',('"' + $keys + '"'),'--nextyou-catalog',('"' + $catalog + '"')) $zeus
}
Add-Button 'Iniciar ZEUS' {Start-ZeusService}
Add-Button 'Detener ZEUS' {Stop-Managed 'ZEUS'}
function Start-GatewayService {
  $gatewayScript=Join-Path $root 'server\zeus-gateway.js'
  $localEnv=Join-Path $root '.env.local'
  New-Managed 'Puerta' $node @(('--env-file="'+$localEnv+'"'),('"'+$gatewayScript+'"')) $root
}
Add-Button 'Iniciar puerta' {Start-GatewayService}
Add-Button 'Detener puerta' {Stop-Managed 'Puerta'}
function Start-NgrokService {
  if(!$AllowExternal){throw 'Abre el centro desde el acceso directo para activar ngrok.'}
  if(!(Get-ProcessStatus).Gateway){throw 'Primero inicia la puerta de enlace local.'}
  if((Get-ProcessStatus).Tunnel){return}
  $ngrok=(Get-Command ngrok.exe).Source
  New-Managed 'ngrok' $ngrok @('http','http://127.0.0.1:8790','--inspect=false') $root
}
function Wait-LocalReady([string]$Service){
  for($attempt=0;$attempt -lt 30;$attempt++){
    $snapshot=Get-ProcessStatus
    if(($Service -eq 'ZEUS' -and $snapshot.Zeus) -or ($Service -eq 'Puerta' -and $snapshot.Gateway) -or ($Service -eq 'ngrok' -and $snapshot.Tunnel)){return}
    Start-Sleep -Milliseconds 350
  }
  throw "$Service no confirmó su conexión."
}
function Start-AllServices {
  if(!$AllowExternal){throw 'Abre el centro desde el acceso directo para iniciar todo.'}
  $form.UseWaitCursor=$true
  try {
    $snapshot=Get-ProcessStatus
    if(!$snapshot.Zeus){Start-ZeusService}
    Wait-LocalReady 'ZEUS'
    if(!$snapshot.Gateway){Start-GatewayService}
    Wait-LocalReady 'Puerta'
    Start-NgrokService
    Wait-LocalReady 'ngrok'
    $feedback.Text='ZEUS, Gateway y ngrok conectados. Nova puede recibir mensajes.'
  }finally{$form.UseWaitCursor=$false}
}
function Stop-AllServices {
  foreach($service in @('ngrok','Puerta','ZEUS')){
    if(Get-OwnedZeusProcess $processDirectory $service){Stop-Managed $service}
  }
}
Add-Button 'Iniciar ngrok' {
  if([Windows.Forms.MessageBox]::Show('¿Abrir la conexión de NextYou mediante ngrok?','Conexión externa','YesNo','Warning') -eq 'Yes'){Start-NgrokService}
}
Add-Button 'Detener ngrok' {Stop-Managed 'ngrok'}
Add-Button 'Iniciar todo' {Start-AllServices}
Add-Button 'Detener todo' {Stop-AllServices}
$startup=New-Object Windows.Forms.CheckBox
$startup.AutoSize=$true
$startup.Text='Abrir el centro de control al iniciar Windows'
$startup.Checked=[bool](Get-Item -LiteralPath $startupPath).GetValue($startupName)
$startup.Add_CheckedChanged({
  try {
    if($startup.Checked){
      $pwsh=(Get-Command pwsh.exe).Source
      $command='"'+$pwsh+'" -NoProfile -WindowStyle Hidden -File "'+$scriptPath+'" -ZeusRoot "'+$zeus+'"'
      New-ItemProperty -LiteralPath $startupPath -Name $startupName -PropertyType String -Value $command -Force | Out-Null
    } else {Remove-ItemProperty -LiteralPath $startupPath -Name $startupName -ErrorAction SilentlyContinue}
  } catch {$feedback.Text=$_.Exception.Message}
})
$layout.Controls.Add($startup)
$layout.Controls.Add($feedback)
$timer=New-Object Windows.Forms.Timer
$timer.Interval=5000
$timer.Add_Tick({try{Refresh-Panel}catch{$feedback.Text=$_.Exception.Message}})
$form.Add_Shown({
  Refresh-Panel
  if($WindowTest){
    if($actions.Controls.Count -ne 8 -or !$startup -or !$status.Text.Contains('ZEUS:')){throw 'Controles incompletos.'}
    $form.DialogResult=[Windows.Forms.DialogResult]::OK
    $form.Close()
  } else {$timer.Start()}
})
if($LocalLifecycleTest){
  if(Get-Process ngrok -ErrorAction SilentlyContinue){throw 'La prueba requiere ngrok apagado.'}
  if($LocalLifecycleTest -eq 'Start'){
    Start-ZeusService
    Start-GatewayService
    $ready=$false
    for($attempt=0;$attempt -lt 20;$attempt++){
      $snapshot=Get-ProcessStatus
      if($snapshot.Zeus -and $snapshot.Gateway){$ready=$true;break}
      Start-Sleep -Milliseconds 250
    }
    if(!$ready){throw 'Los servicios locales no quedaron disponibles.'}
    'ZEUS y Gateway iniciados y detectados por HTTP en loopback.'
  }else{
    foreach($service in @('Puerta','ZEUS')){Stop-Managed $service}
    $snapshot=Get-ProcessStatus
    if($snapshot.Zeus -or $snapshot.Gateway){throw 'Un servicio local sigue disponible.'}
    'ZEUS y Gateway recuperados del registro y detenidos desde otro proceso del centro.'
  }
  $form.Dispose()
  return
}
$result=$form.ShowDialog()
$timer.Stop();$timer.Dispose();$form.Dispose()
if($WindowTest){if($result -ne 'OK'){throw 'No se verificó la ventana.'}; 'Ventana verificada sin iniciar servicios.'}
