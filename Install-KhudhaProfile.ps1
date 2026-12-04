param([string]$ProjectRoot = (Get-Location).Path)
$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$project = Join-Path $ProjectRoot 'src\Khudha'
if (!(Test-Path (Join-Path $project 'Khudha.csproj'))) { throw 'Run this script with -ProjectRoot pointing to the repository root containing src\Khudha.' }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$programPath = Join-Path $project 'Program.cs'
$program = [IO.File]::ReadAllText($programPath)
if ($program -notmatch 'MapKhudhaProfile\(') {
    $anchor = 'var accounts = app.MapGroup("/api/account")'
    if (!$program.Contains($anchor)) { throw 'Unsupported Program.cs. No files changed. Send the current project for integration.' }
    $program = $program.Replace($anchor, "app.MapKhudhaProfile();`r`n" + $anchor)
}
if (!(Test-Path (Join-Path $project 'KhudhaAccounts.cs'))) { throw 'Account service is missing. No files changed.' }
# Prepare changes before writing. Existing configuration and task files are retained.
$updates = @{}
$updates[$programPath] = $program
Get-ChildItem (Join-Path $project 'wwwroot') -Filter '*.html' -Recurse | ForEach-Object {
    $text = [IO.File]::ReadAllText($_.FullName)
    if ($text -notmatch '</head>') { return }
    if ($text -notmatch '/theme.js') {
        $text = $text.Replace('</head>', "<link rel=`"stylesheet`" href=`"/theme.css?v=profile-1`">`r`n<script src=`"/theme.js?v=profile-1`"></script>`r`n</head>")
    }
    $text = [regex]::Replace($text, '(id="profile-link"[^>]*href=")[^"]*', '$1/profile.html')
    $updates[$_.FullName] = $text
}
$backup = Join-Path $ProjectRoot ('khudha-profile-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
foreach ($path in $updates.Keys) {
    $relative = $path.Substring($ProjectRoot.TrimEnd([char[]]'\/').Length).TrimStart([char[]]'\/')
    $copy = Join-Path $backup $relative
    New-Item -ItemType Directory -Force -Path (Split-Path $copy) | Out-Null
    Copy-Item -LiteralPath $path -Destination $copy
    [IO.File]::WriteAllText($path, $updates[$path], $utf8)
}
$payload = Join-Path $PSScriptRoot 'src\Khudha'
Get-ChildItem $payload -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($payload.Length).TrimStart([char[]]'\/')
    $target = Join-Path $project $relative
    if (Test-Path $target) {
        $copy = Join-Path $backup ('src\Khudha\' + $relative)
        New-Item -ItemType Directory -Force -Path (Split-Path $copy) | Out-Null
        Copy-Item -LiteralPath $target -Destination $copy
    }
    New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
    Copy-Item -LiteralPath $_.FullName -Destination $target -Force
}
Write-Host 'Khudha profile installed. Restart the application and open /profile.html.'
Write-Host "Backup: $backup"
