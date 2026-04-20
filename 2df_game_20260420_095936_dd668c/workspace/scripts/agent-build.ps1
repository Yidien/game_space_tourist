$ErrorActionPreference = 'Stop'

$workspaceDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$resultPath = Join-Path $workspaceDir '.fast-build-result.json'
$commandSummary = 'npm install --prefer-offline --no-audit && npx vite build && node scripts/validate-architecture.mjs'

function Invoke-CapturedProcess {
  param([string]$CommandLine)

  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'cmd.exe'
  $psi.Arguments = "/d /c ""$CommandLine"""
  $psi.WorkingDirectory = $workspaceDir
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true

  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  [void]$proc.Start()
  $stdout = $proc.StandardOutput.ReadToEnd()
  $stderr = $proc.StandardError.ReadToEnd()
  $proc.WaitForExit()

  return [pscustomobject]@{
    exitCode = $proc.ExitCode
    stdout = $stdout.Trim()
    stderr = $stderr.Trim()
  }
}

function Get-OutputExcerpt {
  param([string]$Text)
  if ([string]::IsNullOrWhiteSpace($Text)) { return '' }
  $clean = ($Text -replace '', '').Trim()
  if ($clean.Length -le 400) { return $clean }
  return $clean.Substring(0, 400)
}

$startedAt = Get-Date
$errors = New-Object System.Collections.Generic.List[string]
$viteOk = $false

try {
  $npm = Invoke-CapturedProcess 'npm install --prefer-offline --no-audit'
  if ($npm.exitCode -ne 0 -and -not ($npm.stderr.ToLower().Contains('npm warn'))) {
    $errors.Add("npm install failed: $(Get-OutputExcerpt ($npm.stderr + "`n" + $npm.stdout))")
  }

  $vite = Invoke-CapturedProcess 'npx vite build'
  if ($vite.exitCode -eq 0) {
    $viteOk = $true
  } else {
    $errors.Add("Vite build failed: $(Get-OutputExcerpt ($vite.stderr + "`n" + $vite.stdout))")
  }

  $validation = Invoke-CapturedProcess 'node scripts/validate-architecture.mjs'
  if (-not [string]::IsNullOrWhiteSpace($validation.stdout)) {
    try {
      $validationJson = $validation.stdout | ConvertFrom-Json
      foreach ($violation in @($validationJson.violations)) {
        if (-not [string]::IsNullOrWhiteSpace([string]$violation)) {
          $errors.Add([string]$violation)
        }
      }
    } catch {
      if ($validation.exitCode -ne 0) {
        $errors.Add("Architecture validation failed: $(Get-OutputExcerpt ($validation.stderr + "`n" + $validation.stdout))")
      }
    }
  } elseif ($validation.exitCode -ne 0) {
    $errors.Add("Architecture validation failed: $(Get-OutputExcerpt ($validation.stderr + "`n" + $validation.stdout))")
  }
} catch {
  $errors.Add("Build script error: $($_.Exception.Message)")
}

$durationMs = [int][Math]::Round(((Get-Date) - $startedAt).TotalMilliseconds)
$ok = $errors.Count -eq 0
$result = [ordered]@{
  ok = $ok
  exitCode = if ($ok) { 0 } else { 1 }
  viteOk = $viteOk
  durationMs = $durationMs
  command = $commandSummary
  errors = @($errors)
}

$json = $result | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($resultPath, $json, [System.Text.UTF8Encoding]::new($false))
Write-Output $json

if ($ok) {
  exit 0
}

exit 1
