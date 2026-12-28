# Fetch FC3D 试机号 (trial numbers) from datachart.500.com and write lottery3d-sjh.json
param([int]$FromYear = 2024)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$outFile = Join-Path $here 'lottery3d-sjh.json'
$gb = [Text.Encoding]::GetEncoding('gb2312')
$headers = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'; 'Referer' = 'https://datachart.500.com/sd/zoushi/sjhzs.shtml' }

$map = @{}
$years = (Get-Date).Year
for($y = $FromYear; $y -le $years; $y++){
  $url = "https://datachart.500.com/sd/zoushi/inc/sjhzs.php?from=${y}001&to=${y}366"
  try {
    $resp = Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 60 -Headers $headers
    $html = $gb.GetString($resp.RawContentStream.ToArray())
  } catch {
    Write-Output "year $y fetch failed: $($_.Exception.Message)"
    continue
  }
  $ms = [regex]::Matches($html, '<td align="center">(\d{4}-\d{2}-\d{2})</td>\s*<td align="center">(\d{7})</td>\s*<td class="chartBall01"[^>]*>(\d)</td><td class="chartBall01"[^>]*>(\d)</td><td class="chartBall01"[^>]*>(\d)</td>')
  foreach($m in $ms){
    $issue = $m.Groups[2].Value
    if(-not $map.ContainsKey($issue)){
      $map[$issue] = @{ issue = $issue; date = $m.Groups[1].Value; d = @([int]$m.Groups[3].Value, [int]$m.Groups[4].Value, [int]$m.Groups[5].Value) }
    }
  }
  Write-Output "year $y rows $($ms.Count)"
}

$keys = $map.Keys | Sort-Object
$arr = @()
foreach($k in $keys){ $arr += $map[$k] }
# keep last 1500 for size
if($arr.Count -gt 1500){ $arr = $arr[($arr.Count-1500)..($arr.Count-1)] }

$json = ($arr | ConvertTo-Json -Depth 4 -Compress)
[IO.File]::WriteAllText($outFile, $json, (New-Object Text.UTF8Encoding($false)))
Write-Output "wrote lottery3d-sjh.json rows=$($arr.Count) last=$($arr[$arr.Count-1].issue) $($arr[$arr.Count-1].d -join '')"
