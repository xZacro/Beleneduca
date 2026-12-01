param(
  [string]$MaterialPath = 'demo-local/Presentacion FNI - 2026-12-01'
)

$ErrorActionPreference = 'Stop'
$fniProjectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$fniSource = (Resolve-Path -LiteralPath (Join-Path $fniProjectRoot $MaterialPath)).Path
if (-not $fniSource.StartsWith($fniProjectRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'El material debe estar dentro de este proyecto.'
}
$fniDesktop = (Resolve-Path -LiteralPath ([Environment]::GetFolderPath('Desktop'))).Path
$fniPresentation = Join-Path $fniDesktop 'FNI - Presentación'
if (Test-Path -LiteralPath $fniPresentation) {
  throw 'Ya existe FNI - Presentación en el escritorio. Se conserva sin reemplazar su contenido.'
}
$fniDemoLink = Join-Path $fniDesktop 'FNI - Abrir demo.lnk'
$fniFilesLink = Join-Path $fniDesktop 'FNI - Archivos de prueba.lnk'
foreach ($fniTarget in @($fniPresentation, $fniDemoLink, $fniFilesLink)) {
  $fniAbsolute = [IO.Path]::GetFullPath($fniTarget)
  if (-not $fniAbsolute.StartsWith($fniDesktop + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'El destino no corresponde al escritorio.' }
  if (Test-Path -LiteralPath $fniTarget) { throw "Se conserva el elemento existente: $fniTarget" }
}
$fniLauncher = Join-Path $fniProjectRoot 'Abrir FNI demo.cmd'
foreach ($fniRequired in @('Guia para presentar FNI.pdf', 'Guion para presentar FNI.txt', 'LEEME PRIMERO.txt', 'manifest.json', 'Archivos para cargar')) {
  if (-not (Test-Path -LiteralPath (Join-Path $fniSource $fniRequired))) { throw "Falta material: $fniRequired" }
}
if (-not (Test-Path -LiteralPath $fniLauncher)) { throw 'No se encontró la apertura de la demo.' }
$fniSamples = @(Get-ChildItem -LiteralPath (Join-Path $fniSource 'Archivos para cargar') -File -Recurse -Filter '*.pdf')
if ($fniSamples.Count -ne 9) { throw 'Se esperaban nueve PDF de prueba.' }

New-Item -ItemType Directory -Path $fniPresentation | Out-Null
foreach ($fniEntry in @('Guia para presentar FNI.pdf', 'Guion para presentar FNI.txt', 'LEEME PRIMERO.txt', 'Archivos para cargar')) {
  Copy-Item -LiteralPath (Join-Path $fniSource $fniEntry) -Destination (Join-Path $fniPresentation $fniEntry) -Recurse
}

$fniShell = New-Object -ComObject WScript.Shell
$fniShortcut = $fniShell.CreateShortcut($fniDemoLink)
$fniShortcut.TargetPath = Join-Path $env:SystemRoot 'System32/cmd.exe'
$fniShortcut.Arguments = '/d /c ""' + $fniLauncher + '""'
$fniShortcut.WorkingDirectory = $fniProjectRoot
$fniShortcut.WindowStyle = 7
$fniShortcut.Description = 'Inicia o reutiliza la demostración local de FNI y abre Documentos. Conserva los ensayos.'
$fniShortcut.IconLocation = (Join-Path $env:SystemRoot 'System32/shell32.dll') + ',14'
$fniShortcut.Save()

$fniShortcut = $fniShell.CreateShortcut($fniFilesLink)
$fniShortcut.TargetPath = Join-Path $fniPresentation 'Archivos para cargar'
$fniShortcut.WorkingDirectory = $fniPresentation
$fniShortcut.Description = 'Nueve PDF ficticios organizados por ejercicio para cargar en la demo de FNI.'
$fniShortcut.Save()

$fniCopied = 0
foreach ($fniFile in (Get-ChildItem -LiteralPath $fniSource -File -Recurse | Where-Object { $_.Name -ne 'manifest.json' })) {
  $fniRelative = $fniFile.FullName.Substring($fniSource.Length + 1)
  $fniCopy = Join-Path $fniPresentation $fniRelative
  if ((Get-FileHash -LiteralPath $fniCopy -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $fniFile.FullName -Algorithm SHA256).Hash) { throw "No coincide la copia: $fniRelative" }
  $fniCopied += 1
}
$fniResult = [ordered]@{
  date = '2026-12-01'
  presentation = $fniPresentation
  demoShortcut = $fniDemoLink
  filesShortcut = $fniFilesLink
  guide = (Join-Path $fniPresentation 'Guia para presentar FNI.pdf')
  copiedFilesVerified = $fniCopied
  testPdfs = $fniSamples.Count
}
$fniResult | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $fniProjectRoot 'demo-local/qa-presentacion-20261201/escritorio.json') -Encoding utf8
$fniResult | ConvertTo-Json -Compress
