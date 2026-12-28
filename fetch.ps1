# Fetch FC3D history from datachart.500.com and write lottery3d-data.json
# Usage: powershell -ExecutionPolicy Bypass -File fetch.ps1

$ErrorActionPreference = 'Stop'
$url = 'https://datachart.500.com/sd/history/inc/history.php?limit=3000&sort=0'
$headers = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'; 'Referer' = 'https://datachart.500.com/sd/history/history.shtml' }

$resp = Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 40 -Headers $headers
$gb = [Text.Encoding]::GetEncoding('gb2312')
$html = $gb.GetString($resp.RawContentStream.ToArray())

$rows = [regex]::Matches($html, '(?s)<tr[^>]*class="t_tr1".*?</tr>')
$map = @{}
foreach ($m in $rows) {
    $txt = ($m.Value -replace '<[^>]+>', ' ') -replace '&nbsp;', ' '
    $parts = @($txt -split '\s+' | Where-Object { $_ -ne '' })
    for ($i = 0; $i -le $parts.Count - 4; $i++) {
        if ($parts[$i] -match '^\d{7}$' -and $parts[$i+1] -match '^\d$' -and $parts[$i+2] -match '^\d$' -and $parts[$i+3] -match '^\d$') {
            $map[$parts[$i]] = @([int]$parts[$i+1], [int]$parts[$i+2], [int]$parts[$i+3])
            break
        }
    }
}
if ($map.Count -eq 0) { throw 'no data parsed' }

$issues = @($map.Keys | Sort-Object)
$sb = [Text.StringBuilder]::new()
[void]$sb.Append('[')
$first = $true
foreach ($k in $issues) {
    $d = $map[$k]
    if (-not $first) { [void]$sb.Append(',') }
    $first = $false
    [void]$sb.Append("{`"issue`":`"$k`",`"d`":[$($d[0]),$($d[1]),$($d[2])]}")
}
[void]$sb.Append(']')

$out = Join-Path (Split-Path $PSScriptRoot -Parent) 'lottery3d-data.json'
[IO.File]::WriteAllText($out, $sb.ToString(), [Text.UTF8Encoding]::new($false))
Write-Output ("wrote {0} draws, newest {1} {2}" -f $issues.Count, $issues[-1], ($map[$issues[-1]] -join ''))
