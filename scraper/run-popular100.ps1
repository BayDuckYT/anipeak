$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -LiteralPath $root
$log = Join-Path $root 'popular100-automation-status.txt'
function Invoke-ScraperBatch([string]$baseUrl, [string]$urlFile, [int]$limit, [string]$name) {
  $env:SCRAPER_BASE_URL = $baseUrl
  $env:SCRAPER_URL_FILE = $urlFile
  $env:SCRAPER_SERIES_CONCURRENCY = '3'
  $env:SCRAPER_DELAY_MS = '500'
  $out = Join-Path $root "$name.stdout.log"
  $err = Join-Path $root "$name.stderr.log"
  "$(Get-Date -Format o) START $urlFile ($limit series)" | Add-Content -LiteralPath $log -Encoding utf8
  $proc = Start-Process -FilePath 'C:\Program Files\nodejs\node.exe' -ArgumentList @('v65_pipeline.js','--apply',"--limit=$limit") -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput $out -RedirectStandardError $err -Wait
  "$(Get-Date -Format o) END $urlFile exit=$($proc.ExitCode)" | Add-Content -LiteralPath $log -Encoding utf8
  if ($proc.ExitCode -ne 0) { throw "Scraper batch failed ($urlFile), exit=$($proc.ExitCode)" }
}
try {
  Invoke-ScraperBatch 'https://trmangaoku.com' 'popular-100-trmangaoku.txt' 96 'popular100-phase1'
  Invoke-ScraperBatch 'https://trmanga.com' 'popular-100-trmanga.txt' 4 'popular100-phase2'
  "$(Get-Date -Format o) BATCHES_COMPLETE" | Add-Content -LiteralPath $log -Encoding utf8
} catch {
  "$(Get-Date -Format o) FAILED $($_.Exception.Message)" | Add-Content -LiteralPath $log -Encoding utf8
  exit 1
}
