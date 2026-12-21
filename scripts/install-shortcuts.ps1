$ErrorActionPreference = 'Stop'
$projectPath = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$executable = (Resolve-Path (Join-Path $projectPath 'desktop-app\Emblem.exe')).Path
$iconPath = (Resolve-Path (Join-Path $projectPath 'desktop\game.ico')).Path
$shell = New-Object -ComObject WScript.Shell
$destinations = @([Environment]::GetFolderPath('DesktopDirectory'), (Split-Path -Parent $projectPath))
foreach ($destination in $destinations | Select-Object -Unique) {
    $path = Join-Path $destination 'Fire Emblem.lnk'
    $legacy = Join-Path $destination 'Fire Emblem - Three Houses.lnk'
    if ((Test-Path -LiteralPath $path) -and $shell.CreateShortcut($path).TargetPath -ne $executable) {
        Write-Warning "Skipping unrelated shortcut at $path"
        continue
    }
    $shortcut = $shell.CreateShortcut($path)
    $shortcut.TargetPath = $executable
    $shortcut.Arguments = '--game=fortunes-weave'
    $shortcut.WorkingDirectory = $projectPath
    $shortcut.IconLocation = "$iconPath,0"
    $shortcut.Description = 'Fire Emblem'
    $shortcut.Save()
    if ((Test-Path -LiteralPath $legacy) -and $shell.CreateShortcut($legacy).TargetPath -eq $executable) {
        Remove-Item -LiteralPath $legacy
    }
    $path
}

