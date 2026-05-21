$ErrorActionPreference = 'Stop'

$workspaceDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$hostBuildScript = 'D:\soft\GameAI Studio\resources\out\cli\build-workspace.mjs'
$resultPath = Join-Path $workspaceDir '.fast-build-result.json'

try {
  node "$hostBuildScript" "$workspaceDir" --result "$resultPath"
  exit $LASTEXITCODE
} catch {
  $message = "Build script error: $($_.Exception.Message)"
  $result = [ordered]@{
    ok = $false
    exitCode = 1
    viteOk = $false
    durationMs = 0
    command = 'host build-workspace'
    errors = @($message)
    warnings = @()
  }
  $json = $result | ConvertTo-Json -Depth 5
  [System.IO.File]::WriteAllText($resultPath, $json, [System.Text.UTF8Encoding]::new($false))
  Write-Output $json
  exit 1
}
