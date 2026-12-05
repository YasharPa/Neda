# Runs the public /api/packs tests against the local server.
# Usage (from the backend folder):  powershell -ExecutionPolicy Bypass -File .\test-packs.ps1
# No token needed: Packs are public. Reads only, changes nothing.
param([string]$Slug = "supermarket")

$base = "http://localhost:3000/api/packs"

function Send($label, $expected, [string[]]$curlArgs) {
  $out = & curl.exe -s -w "`n%{http_code}" @curlArgs
  $lines = $out -split "`n"
  $code = $lines[-1]
  $body = ($lines[0..($lines.Length - 2)] -join "`n")
  $mark = if ($code -eq "$expected") { "PASS" } else { "FAIL" }
  Write-Host "[$mark] $label -> $code (expected $expected)"
  return $body
}

function Check($label, $ok) {
  $mark = if ($ok) { "PASS" } else { "FAIL" }
  Write-Host "[$mark] $label"
}

# curl.exe prints UTF-8; PowerShell must read it as UTF-8 for the Hebrew text
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$list = Send "list packs without a token" 200 @($base)
$packs = ($list | ConvertFrom-Json).data
Check "list is not empty" ($packs.Count -gt 0)
Check "every pack has a numeric itemCount" (@($packs | Where-Object { $_.itemCount -isnot [int] -and $_.itemCount -isnot [long] }).Count -eq 0)
$listed = $packs | Where-Object { $_.slug -eq $Slug }
Check "'$Slug' is in the list" ($null -ne $listed)

$one = Send "get pack '$Slug'" 200 @("$base/$Slug")
$pack = ($one | ConvertFrom-Json).data
$positions = @($pack.items | ForEach-Object { $_.position })
$sorted = @($positions | Sort-Object)
Check "items are ordered by position" (($positions -join ",") -eq ($sorted -join ","))
Check "item count matches the list ($($listed.itemCount))" ($pack.items.Count -eq $listed.itemCount)

$missing = Send "get a pack that does not exist" 404 @("$base/no-such-pack")
Check "404 body has an error message" ($null -ne ($missing | ConvertFrom-Json).error)
