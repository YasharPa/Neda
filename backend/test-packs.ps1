# Runs the public /api/packs tests against the local server.
# Usage (from the backend folder):  powershell -ExecutionPolicy Bypass -File .\test-packs.ps1
# The list and preview are public. The add tests need the token in .token (or -Token);
# they add the Pack to that user's words and delete what this run added at the end.
param([string]$Slug = "supermarket", [string]$Token)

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

# --- Adding a pack (needs a token) ---
# Adds the Pack to the token user's words, checks it never duplicates, and at
# the end deletes only the words this run created (words that existed before stay).
if (-not $Token) {
  $tokenFile = Join-Path $PSScriptRoot ".token"
  if (Test-Path $tokenFile) { $Token = (Get-Content $tokenFile -Raw).Trim() }
}
Send "add pack without a token" 401 @("-X", "POST", "$base/$Slug/add") | Out-Null
if (-not $Token) { Write-Host "No token in .token - skipping the add tests."; exit 0 }

$api = "http://localhost:3000/api"
$auth = "Authorization: Bearer $Token"
$json = "Content-Type: application/json"
$tmp = Join-Path $env:TEMP "neda-pack-test.json"
$category = $pack.title_he

$me = & curl.exe -s -o NUL -w "%{http_code}" "$api/me" -H $auth
if ($me -ne "200") { Write-Host "The token was rejected ($me). Copy a fresh access_token into .token and run again."; exit 1 }

function WriteJson($obj) {
  # UTF-8 without BOM, so express.json() can parse it
  [IO.File]::WriteAllText($tmp, ($obj | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false))
}

function GetAllWords() {
  $all = @(); $page = 1
  do {
    $out = & curl.exe -s "$api/words?page=$page&limit=100" -H $auth
    $res = $out | ConvertFrom-Json
    $all += @($res.data); $page++
  } while ($res.hasMore)
  return $all
}

function AddPack($label) {
  $body = Send $label 201 @("-X", "POST", "$base/$Slug/add", "-H", $auth)
  return ($body | ConvertFrom-Json).data
}

$before = GetAllWords
$beforeIds = @($before | ForEach-Object { $_.id })

# the first item, written with niqqud (qamats after the first letter): must count as "already have"
$first = $pack.items[0].hebrew
$withNiqqud = $first.Substring(0, 1) + [char]0x05B8 + $first.Substring(1)
WriteJson @{ hebrew = $withNiqqud; persian = "test"; example_sentence = "test"; category = "test-niqqud" }
$niqqudWord = (Send "create '$first' with niqqud" 201 @("-X", "POST", "$api/words", "-H", $auth, "-H", $json, "-d", "@$tmp") | ConvertFrom-Json).data

$r1 = AddPack "add pack '$Slug'"
Check "added + skipped = item count ($($pack.items.Count)) -> added $($r1.added), skipped $($r1.skipped)" (($r1.added + $r1.skipped) -eq $pack.items.Count)
Check "the niqqud word counts as skipped" ($r1.skipped -ge 1)
Check "response has only counts" ((@($r1.PSObject.Properties.Name) -join ",") -eq "added,skipped")

$after = GetAllWords
$newWords = @($after | Where-Object { $beforeIds -notcontains $_.id -and $_.category -eq $category })
Check "words list grew by 'added' ($($r1.added))" ($newWords.Count -eq $r1.added)
Check "'$first' was not added again" (@($newWords | Where-Object { $_.hebrew -eq $first }).Count -eq 0)
Check "new words have the pack category and null difficulty" (@($newWords | Where-Object { $_.difficulty -ne $null }).Count -eq 0)
Check "no Hebrew is in the list twice for this pack" (@($after | Where-Object { $_.category -eq $category } | Group-Object hebrew | Where-Object { $_.Count -gt 1 }).Count -eq 0)

$r2 = AddPack "add the pack again"
Check "second add -> added 0" ($r2.added -eq 0)

if ($newWords.Count -gt 0) {
  $victim = $newWords[0]
  Send "delete one added word" 204 @("-X", "DELETE", "$api/words/$($victim.id)", "-H", $auth) | Out-Null
  $r3 = AddPack "add the pack after deleting one word"
  Check "it comes back -> added 1" ($r3.added -eq 1)
}

Send "add a pack that does not exist" 404 @("-X", "POST", "$base/no-such-pack/add", "-H", $auth) | Out-Null

# cleanup: only words this run created
$cleanup = @(GetAllWords | Where-Object { $beforeIds -notcontains $_.id -and ($_.category -eq $category -or $_.id -eq $niqqudWord.id) })
foreach ($w in $cleanup) { & curl.exe -s -o NUL -X DELETE "$api/words/$($w.id)" -H $auth }
Write-Host "Cleanup: deleted $($cleanup.Count) words created by this run."
