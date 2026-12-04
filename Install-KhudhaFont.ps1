# Install the shared Alexandria UI font without replacing existing page files.
[CmdletBinding()]
param([string]$ProjectRoot = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$ProjectRoot = [IO.Path]::GetFullPath($ProjectRoot)
$webRoot = Join-Path $ProjectRoot 'src\Khudha\wwwroot'
$fontFile = Join-Path $webRoot 'assets\fonts\Alexandria-Variable.woff2'
if (!(Test-Path -LiteralPath $fontFile) -or !(Test-Path -LiteralPath (Join-Path $webRoot 'typography.css'))) {
    throw 'فك ملف تحديث الخط داخل جذر المشروع أولًا.'
}
if ((Get-FileHash -LiteralPath $fontFile -Algorithm SHA256).Hash -ne '71be92424dd8325d0fd0807de9c23c044b37226eb8f287411f422b67feaf8736') {
    throw 'ملف الخط غير مكتمل. أعد فك ملف التحديث.'
}
$patches = @'
[
  {
    "path": "curriculum.js",
    "old": "px Tahoma, Arial, sans-serif",
    "new": "px Alexandria, Tahoma, Arial, sans-serif",
    "required": true
  },
  {
    "path": "curriculum.js",
    "old": "ctx.font='15px sans-serif'",
    "new": "ctx.font='15px Alexandria, Tahoma, sans-serif'",
    "required": true
  },
  {
    "path": "curriculum.js",
    "old": "    if(room&&detailedRoom)saveDesign(parts,canvas.toDataURL('image/jpeg',.82));\n",
    "new": "    if(room&&detailedRoom)saveDesign(parts,canvas.toDataURL('image/jpeg',.82));\n\n    // Khudha: Alexandria canvas ready. Re-export after the local font has loaded.\n    if(document.fonts?.load){\n      Promise.all([document.fonts.load('400 17px Alexandria'),document.fonts.load('700 17px Alexandria')]).then(()=>{\n        if(!canvas.isConnected)return;\n        paint();\n        saveDesign(parts,canvas.toDataURL('image/jpeg',.82));\n      }).catch(()=>{});\n    }\n",
    "required": true
  },
  {
    "path": "architecture-lab.js",
    "old": "px Tahoma,Arial,sans-serif",
    "new": "px Alexandria,Tahoma,Arial,sans-serif",
    "required": true
  }
]
'@ | ConvertFrom-Json
$fontLinks = @'
<link rel="preload" href="/assets/fonts/Alexandria-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/typography.css?v=alexandria-1">
'@
$utf8 = [System.Text.UTF8Encoding]::new($false)
$pending = [ordered]@{}
$originals = @{}
function Read-Source([string]$path) {
    if (!(Test-Path -LiteralPath $path)) { throw "الملف المطلوب غير موجود: $path" }
    if (!$originals.ContainsKey($path)) { $originals[$path] = [IO.File]::ReadAllText($path) }
    return $originals[$path].Replace("`r`n", "`n")
}
# Preflight all replacements before changing any existing source file.
foreach ($patch in $patches) {
    $path = Join-Path $webRoot $patch.path
    $source = if ($pending.Contains($path)) { $pending[$path] } else { Read-Source $path }
    if ($source.Contains([string]$patch.new)) { continue }
    if (!$source.Contains([string]$patch.old)) {
        throw "تختلف نسخة الملف $($patch.path) عن النسخة المتوقعة. لم نغيّر ملفاتك. أرسل رسالة الخطأ لمراجعتها."
    }
    $pending[$path] = $source.Replace([string]$patch.old, [string]$patch.new)
}
$htmlFiles = @(Get-ChildItem -LiteralPath $webRoot -Filter '*.html' -File -Recurse)
if ($htmlFiles.Count -eq 0) { throw 'لم نجد صفحات المنصة داخل المشروع.' }
foreach ($file in $htmlFiles) {
    $source = Read-Source $file.FullName
    if ($source.Contains('/typography.css')) { continue }
    $headEnd = [regex]::Match($source, '</head\s*>', 'IgnoreCase')
    if (!$headEnd.Success) { $headEnd = [regex]::Match($source, '<(?:body|header|main)\b', 'IgnoreCase') }
    if (!$headEnd.Success) {
        throw "تعذر تحديد رأس الصفحة: $($file.Name). لم نغيّر ملفاتك."
    }
    $source = $source.Insert($headEnd.Index, "$fontLinks`n")
    # Refresh only the two canvas scripts changed above; other assets stay intact.
    $source = [regex]::Replace($source, '((?:src\s*=\s*["''])/)(curriculum|architecture-lab)(\.js)(?:\?[^"'']*)?(["''])', '${1}${2}${3}?v=alexandria-1${4}')
    $pending[$file.FullName] = $source
}
$changed = @($pending.Keys | Where-Object { $pending[$_] -cne $originals[$_].Replace("`r`n", "`n") })
if ($changed.Count -eq 0) { Write-Host 'خط Alexandria مطبّق بالفعل.'; exit 0 }
$backup = Join-Path $ProjectRoot ('khudha-font-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
foreach ($path in $changed) {
    $relative = $path.Substring($ProjectRoot.TrimEnd([char[]]'\/').Length).TrimStart([char[]]'\/')
    $copy = Join-Path $backup $relative
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($copy)) | Out-Null
    Copy-Item -LiteralPath $path -Destination $copy
}
foreach ($path in $changed) {
    $source = $pending[$path]
    if ($originals[$path].Contains("`r`n")) { $source = $source.Replace("`n", "`r`n") }
    [IO.File]::WriteAllText($path, $source, $utf8)
}
Write-Host 'تم تطبيق خط Alexandria على صفحات المنصة، مع الاحتفاظ ببقية تعديلاتك.'
Write-Host "النسخة الاحتياطية: $backup"
Write-Host 'أعد تشغيل الموقع وحدّث المتصفح بـ Ctrl+F5.'
