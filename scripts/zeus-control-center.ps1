param(
  [string]$ZeusRoot = (Join-Path (Split-Path $PSScriptRoot -Parent) '..\AsistenteIA - copia\ZEUS-LLM'),
  [switch]$AllowExternal,
  [switch]$CheckOnly,
  [switch]$WindowTest
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$zeus = (Resolve-Path -LiteralPath $ZeusRoot).Path
$python = Join-Path $zeus '.venv-qlora\Scripts\python.exe'
$catalog = Join-Path $root 'server\zeus-catalog.json'
$node = (Get-Command node.exe).Source
$startupPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$startupName = 'ZeusControlCenter'
$managed = @{}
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
$form.ClientSize=New-Object Drawing.Size(640,345)
$form.StartPosition='CenterScreen'
$form.MinimumSize=New-Object Drawing.Size(650,380)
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
$actions.Size=New-Object Drawing.Size(595,80)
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
function New-Managed([string]$Name,[string]$File,[string[]]$Arguments,[string]$Directory){
  $existing=$managed[$Name]
  if($existing -and !$existing.HasExited){throw "$Name ya se inició desde esta ventana."}
  $managed[$Name]=Start-Process -FilePath $File -ArgumentList $Arguments -WorkingDirectory $Directory -WindowStyle Hidden -PassThru
  $feedback.Text="Iniciando $Name…"
}
function Stop-Managed([string]$Name){
  $entry=$managed[$Name]
  if(!$entry -or $entry.HasExited){throw "$Name no está bajo el control de esta ventana."}
  if($Name -eq 'ZEUS'){
    $state=Get-LocalJson 'http://127.0.0.1:8789/api/platform'
    if(!$state -or $state.busy){throw 'Espera a que ZEUS termine la generación o detenla desde el chat.'}
  }
  if($Name -eq 'ZEUS'){
    $listener=Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 8789 -State Listen | Select-Object -First 1
    $owner=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
    if($owner.CommandLine -notmatch 'phase8_web\.py' -or ($owner.ProcessId -ne $entry.Id -and $owner.ParentProcessId -ne $entry.Id)){
      throw 'El servidor localizado no pertenece a esta ventana.'
    }
    & $python -B (Join-Path $PSScriptRoot 'zeus-stop-console.py') $owner.ProcessId $entry.Id
    if($LASTEXITCODE -ne 0){throw 'No se pudo cerrar la consola de ZEUS de forma segura.'}
  } else {& taskkill.exe /PID $entry.Id /T /F 2>$null | Out-Null}
  if(!$entry.WaitForExit(5000)){throw "No se confirmó que $Name se haya detenido."}
  $managed.Remove($Name)
  $feedback.Text="$Name detenido."
}
function Refresh-Panel {
  $state=Get-ProcessStatus
  $zeusStatus=if(!$state.Zeus){'Sin conexión local'}elseif($state.Zeus.busy){'Generando'}else{'Disponible'}
  $gatewayStatus=if($state.Gateway){'Disponible en loopback'}else{'Sin conexión'}
  $tunnelStatus=if($state.Tunnel){$state.Tunnel}else{'Sin túnel confirmado'}
  $status.Text="ZEUS: $zeusStatus  $($state.Zeus.version)`r`nModelo cargado: $($state.Zeus.model)`r`nPuerta de enlace: $gatewayStatus   |   ngrok: $tunnelStatus`r`nRAM: $($state.Ram ?? 'No disponible')   |   VRAM: $(if($state.Vram){$state.Vram+' MiB'}else{'No disponible'})"
}
Add-Button 'Iniciar ZEUS' {
  if(Get-LocalJson 'http://127.0.0.1:8789/api/platform'){throw 'ZEUS ya está disponible. Este centro solo detiene procesos que inició.'}
  $keys=Join-Path $zeus 'private\zeus-api.keys'
  if(!(Test-Path -LiteralPath $keys)){throw 'Falta el archivo local de hashes de ZEUS.'}
  New-Managed 'ZEUS' $python @('-B','scripts\phase8_web.py','--phase9','--api-keys','private\zeus-api.keys','--nextyou-catalog',('"' + $catalog + '"')) $zeus
}
Add-Button 'Detener ZEUS' {Stop-Managed 'ZEUS'}
Add-Button 'Iniciar puerta' {New-Managed 'Puerta' $node @('--env-file=.env.local','server/zeus-gateway.js') $root}
Add-Button 'Detener puerta' {Stop-Managed 'Puerta'}
Add-Button 'Iniciar ngrok' {
  if(!$AllowExternal){throw 'La apertura externa está bloqueada. Requiere autorización y el indicador -AllowExternal.'}
  if(!(Get-ProcessStatus).Gateway){throw 'Primero inicia la puerta de enlace local.'}
  if((Get-ProcessStatus).Tunnel){throw 'Ya hay un túnel HTTPS a la puerta local.'}
  $answer=[Windows.Forms.MessageBox]::Show('¿Abrir ahora la puerta de enlace autenticada a través de ngrok?','Conexión externa','YesNo','Warning')
  if($answer -ne 'Yes'){return}
  $ngrok=(Get-Command ngrok.exe).Source
  New-Managed 'ngrok' $ngrok @('http','http://127.0.0.1:8790','--inspect=false') $root
}
Add-Button 'Detener ngrok' {Stop-Managed 'ngrok'}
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
    if($actions.Controls.Count -ne 6 -or !$startup -or !$status.Text.Contains('ZEUS:')){throw 'Controles incompletos.'}
    $form.DialogResult=[Windows.Forms.DialogResult]::OK
    $form.Close()
  } else {$timer.Start()}
})
$form.Add_FormClosing({
  param($sender,$eventArgs)
  if(@($managed.Values | Where-Object {!$_.HasExited}).Count){
    $eventArgs.Cancel=$true
    $feedback.Text='Detén primero los procesos iniciados desde este centro de control.'
  }
})
$result=$form.ShowDialog()
$timer.Stop();$timer.Dispose();$form.Dispose()
if($WindowTest){if($result -ne 'OK'){throw 'No se verificó la ventana.'}; 'Ventana verificada sin iniciar servicios.'}
