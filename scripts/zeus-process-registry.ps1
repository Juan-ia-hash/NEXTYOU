function Get-ZeusProcessRecordPath([string]$Directory,[string]$Name){
  if($Name -notin @('ZEUS','Puerta','ngrok')){throw 'Servicio desconocido.'}
  Join-Path $Directory ($Name+'.json')
}

function Get-ZeusProcessIdentity([Diagnostics.Process]$Process){
  $Process.Refresh()
  if($Process.HasExited){return $null}
  $started=$Process.StartTime.ToUniversalTime().Ticks.ToString()
  $details=Get-CimInstance Win32_Process -Filter "ProcessId=$($Process.Id)" -ErrorAction Stop
  if(!$details.ExecutablePath -or !$details.CommandLine){throw 'Windows no devolvió una identidad verificable para el proceso.'}
  $Process.Refresh()
  if($Process.HasExited -or $Process.StartTime.ToUniversalTime().Ticks.ToString() -ne $started){return $null}
  $sid=(Invoke-CimMethod -InputObject $details -MethodName GetOwnerSid -ErrorAction Stop).Sid
  if(!$sid -or $sid -ne [Security.Principal.WindowsIdentity]::GetCurrent().User.Value){
    throw 'El proceso no pertenece al usuario de este centro.'
  }
  $bytes=[Text.Encoding]::UTF8.GetBytes($details.ExecutablePath.ToLowerInvariant()+[char]0+$details.CommandLine)
  return [pscustomobject]@{
    pid=$Process.Id; startTicks=$started; executable=$details.ExecutablePath
    signature=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
    owner=$sid
    command=$details.CommandLine
  }
}

function Save-ZeusProcessRecord([string]$Directory,[string]$Name,$Identity){
  $path=Get-ZeusProcessRecordPath $Directory $Name
  $value=$Identity | Select-Object pid,startTicks,executable,signature,owner
  $temp=$path+'.'+[Guid]::NewGuid().ToString('N')+'.tmp'
  try{
    [IO.File]::WriteAllText($temp,($value | ConvertTo-Json -Compress))
    [IO.File]::Move($temp,$path,$true)
  }finally{if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp}}
}

function Get-OwnedZeusProcess([string]$Directory,[string]$Name){
  $path=Get-ZeusProcessRecordPath $Directory $Name
  if(!(Test-Path -LiteralPath $path)){return $null}
  $record=Get-Content -Raw -LiteralPath $path | ConvertFrom-Json
  if($record.pid -isnot [long] -and $record.pid -isnot [int]){throw 'Registro de procesos inválido.'}
  if($record.pid -lt 1 -or $record.pid -gt [int]::MaxValue -or $record.startTicks -notmatch '^\d{1,19}$' -or
     !$record.executable -or $record.signature -notmatch '^[A-F0-9]{64}$' -or !$record.owner){throw 'Registro de procesos inválido.'}
  $process=Get-Process -Id $record.pid -ErrorAction SilentlyContinue
  if(!$process -or $process.HasExited){return $null}
  [void]$process.SafeHandle
  if($process.StartTime.ToUniversalTime().Ticks.ToString() -ne $record.startTicks){return $null}
  $identity=Get-ZeusProcessIdentity $process
  if(!$identity -or $identity.signature -cne $record.signature -or $identity.owner -ne $record.owner -or
     $identity.executable -ine $record.executable){return $null}
  return $process
}

function Invoke-ZeusProcessRegistry([string]$Directory,[scriptblock]$Action){
  [void][IO.Directory]::CreateDirectory($Directory)
  $file=Join-Path $Directory 'registry.lock'
  try{$handle=[IO.File]::Open($file,'OpenOrCreate','ReadWrite','None')}
  catch [IO.IOException]{throw 'Otro centro de control está cambiando los servicios. Intenta de nuevo.'}
  try{& $Action}finally{$handle.Dispose()}
}
