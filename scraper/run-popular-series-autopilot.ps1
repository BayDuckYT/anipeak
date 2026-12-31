$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -LiteralPath $root

$statusPath = Join-Path $root 'popular-series-autopilot-status.json'
$logPath = Join-Path $root 'popular-series-autopilot.log'
$nodePath = (Get-Command node -ErrorAction Stop).Source
$phases = @(
  @{ Name = 'Yarım kalan 96 seriyi tamamla'; Base = 'https://trmangaoku.com'; File = 'popular-100-trmangaoku.txt' },
  @{ Name = 'Önceki listeden kalan 4 seri'; Base = 'https://trmanga.com'; File = 'popular-100-trmanga.txt' },
  @{ Name = 'Sonraki 300 seri'; Base = 'https://trmanga.com'; File = 'popular-next-300-trmanga.txt' }
)
$pending = [System.Collections.Generic.List[object]]::new()
$phases | ForEach-Object { $pending.Add($_) }
$attempts = @{}

function Write-ProgressState([string]$phase, [string]$state, [int]$attempt = 0, [string]$detail = '') {
  $record = [ordered]@{
    updatedAt = (Get-Date).ToString('o')
    state = $state
    phase = $phase
    attempt = $attempt
    detail = $detail
    pending = @($pending | ForEach-Object { $_.File })
  }
  $record | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $statusPath -Encoding utf8
}

function Write-ProgressLog([string]$message) {
  "$(Get-Date -Format o) $message" | Add-Content -LiteralPath $logPath -Encoding utf8
}

function Test-SourceDns([string]$hostName) {
  try {
    $records = Resolve-DnsName -Name $hostName -ErrorAction Stop | Where-Object { $_.Type -in @('A', 'AAAA') }
    return [bool]$records
  } catch { return $false }
}

function Invoke-Phase($phase) {
  $hostName = ([uri]$phase.Base).Host
  if (-not (Test-SourceDns $hostName)) {
    Write-ProgressLog "WAIT DNS $($phase.File) host=$hostName; daha sonra yeniden denenecek."
    Write-ProgressState $phase.Name 'WAITING_FOR_DNS' $attempts[$phase.File] $hostName
    return $false
  }

  $attempts[$phase.File] = 1 + [int]$attempts[$phase.File]
  $attempt = $attempts[$phase.File]
  $env:SCRAPER_BASE_URL = $phase.Base
  $env:SCRAPER_URL_FILE = Join-Path $root $phase.File
  $env:SCRAPER_SERIES_CONCURRENCY = '2'
  $env:SCRAPER_PAGE_CONCURRENCY = '2'
  $env:SCRAPER_DELAY_MS = '900'
  $stdout = Join-Path $root ("autopilot-{0}-attempt-{1}.stdout.log" -f [IO.Path]::GetFileNameWithoutExtension($phase.File), $attempt)
  $stderr = Join-Path $root ("autopilot-{0}-attempt-{1}.stderr.log" -f [IO.Path]::GetFileNameWithoutExtension($phase.File), $attempt)

  Write-ProgressLog "START $($phase.File) attempt=$attempt host=$hostName"
  Write-ProgressState $phase.Name 'RUNNING' $attempt $hostName
  $proc = Start-Process -FilePath $nodePath -ArgumentList @('v65_pipeline.js', '--apply') -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
  while (-not $proc.HasExited) {
    Start-Sleep -Seconds 60
    $proc.Refresh()
    if (-not $proc.HasExited) {
      Write-ProgressState $phase.Name 'RUNNING' $attempt "PID $($proc.Id); kaynak $hostName"
    }
  }

  $exitCode = $proc.ExitCode
  if ($exitCode -eq 0) {
    Write-ProgressLog "DONE $($phase.File) attempt=$attempt"
    Write-ProgressState $phase.Name 'COMPLETED' $attempt 'Scraper başarıyla tamamlandı.'
    return $true
  }

  $tail = @()
  if (Test-Path -LiteralPath $stdout) { $tail += Get-Content -LiteralPath $stdout -Tail 3 }
  if (Test-Path -LiteralPath $stderr) { $tail += Get-Content -LiteralPath $stderr -Tail 3 }
  $detail = ($tail -join ' | ')
  Write-ProgressLog "RETRY $($phase.File) attempt=$attempt exit=$exitCode detail=$detail"
  Write-ProgressState $phase.Name 'RETRY_PENDING' $attempt $detail
  return $false
}

Write-ProgressLog 'AUTOPILOT_STARTED; apply mode writes to Supabase and R2; completed chapters are skipped by v65.'
Write-ProgressState 'Kuyruk hazırlanıyor' 'STARTING'

while ($pending.Count -gt 0) {
  $progressThisPass = $false
  foreach ($phase in @($pending.ToArray())) {
    $ok = Invoke-Phase $phase
    if ($ok) {
      [void]$pending.Remove($phase)
      $progressThisPass = $true
    } else {
      Start-Sleep -Seconds 60
    }
  }
  if ($pending.Count -gt 0) {
    Write-ProgressLog ("WAITING pending=" + (($pending | ForEach-Object { $_.File }) -join ','))
    Write-ProgressState 'Kaynaklar yeniden denenecek' 'WAITING_TO_RETRY' 0 (($pending | ForEach-Object { $_.File }) -join ', ')
    Start-Sleep -Seconds 300
  }
}

Write-ProgressLog 'AUTOPILOT_COMPLETED all configured lists exited successfully.'
Write-ProgressState 'Tüm listeler tamamlandı' 'COMPLETED' 0
