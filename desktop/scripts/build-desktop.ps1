param(
    [switch]$SelfContained = $true,
    [switch]$SkipLint,
    [string]$Version = "1.0.0",
    [string]$ReleaseNotes = "Performance and visual improvements.",
    [string]$RepoSlug = "tamerbnt/atriumdesktopapp"
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$DesktopDir = Join-Path $RepoRoot 'desktop'
$AppProj = Join-Path $DesktopDir 'Atrium.Desktop\Atrium.Desktop.csproj'
$InstallerProj = Join-Path $DesktopDir 'Atrium.Installer\Atrium.Installer.csproj'
$AppPublishDir = Join-Path $DesktopDir 'Atrium.Desktop\publish\win-x64'
$PayloadDir = Join-Path $DesktopDir 'Atrium.Installer\Payload'
$PayloadZip = Join-Path $PayloadDir 'app.zip'
$ReleaseDir = Join-Path $DesktopDir 'release'
$InstallerPublishDir = Join-Path $DesktopDir 'Atrium.Installer\publish\win-x64'
$CleanVersion = $Version.Trim().TrimStart('v', 'V')
$FileVersion = "$CleanVersion.0"
$RuntimeToken = "net9.0-win-x64"

Write-Host "==> Atrium Hybrid Desktop Build v$CleanVersion" -ForegroundColor Cyan

if (-not (Test-Path (Join-Path $RepoRoot '.env.desktop'))) {
    Write-Warning ".env.desktop not found. Copy .env.desktop.example to .env.desktop and set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_API_BASE_URL for live cloud sync."
}

Push-Location $RepoRoot
try {
    if (-not $SkipLint) {
        Write-Host "[1/6] Type-checking (npm run lint)..." -ForegroundColor Yellow
        npm run lint
        if ($LASTEXITCODE -ne 0) { throw "TypeScript lint failed." }
    } else {
        Write-Host "[1/6] Skipping lint (--SkipLint)" -ForegroundColor DarkGray
    }

    Write-Host "[2/6] Building desktop React bundle (npm run build:desktop)..." -ForegroundColor Yellow
    npm run build:desktop
    if ($LASTEXITCODE -ne 0) { throw "Vite desktop build failed." }

    Write-Host "[3/6] Publishing Atrium.Desktop (Release win-x64, v$CleanVersion)..." -ForegroundColor Yellow
    if (Test-Path $AppPublishDir) { Remove-Item $AppPublishDir -Recurse -Force }
    $scArg = if ($SelfContained) { 'true' } else { 'false' }
    dotnet publish $AppProj -c Release -r win-x64 --self-contained $scArg `
        -p:Version=$CleanVersion -p:FileVersion=$FileVersion -p:AssemblyVersion=$FileVersion `
        -o $AppPublishDir
    if ($LASTEXITCODE -ne 0) { throw "Atrium.Desktop publish failed." }

    Write-Host "[4/6] Compressing full embedded installer payload..." -ForegroundColor Yellow
    if (-not (Test-Path $PayloadDir)) { New-Item -ItemType Directory -Path $PayloadDir -Force | Out-Null }
    if (Test-Path $PayloadZip) { Remove-Item $PayloadZip -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory(
        $AppPublishDir,
        $PayloadZip,
        [System.IO.Compression.CompressionLevel]::Optimal,
        $false
    )

    Write-Host "[5/6] Publishing AtriumSetup-win-x64.exe (v$CleanVersion)..." -ForegroundColor Yellow
    if (Test-Path $InstallerPublishDir) { Remove-Item $InstallerPublishDir -Recurse -Force }
    dotnet publish $InstallerProj -c Release -r win-x64 --self-contained $scArg `
        -p:Version=$CleanVersion -p:FileVersion=$FileVersion -p:AssemblyVersion=$FileVersion `
        -o $InstallerPublishDir
    if ($LASTEXITCODE -ne 0) { throw "Atrium.Installer publish failed." }

    if (-not (Test-Path $ReleaseDir)) { New-Item -ItemType Directory -Path $ReleaseDir -Force | Out-Null }
    $finalSetup = Join-Path $ReleaseDir 'AtriumSetup-win-x64.exe'
    Copy-Item (Join-Path $InstallerPublishDir 'AtriumSetup.exe') $finalSetup -Force

    Write-Host "[6/6] Packaging lightweight app-update.zip & latest.json..." -ForegroundColor Yellow
    $updateStage = Join-Path $ReleaseDir '.update-zip-stage'
    $finalUpdateZip = Join-Path $ReleaseDir 'app-update.zip'
    if (Test-Path $updateStage) { Remove-Item $updateStage -Recurse -Force }
    if (Test-Path $finalUpdateZip) { Remove-Item $finalUpdateZip -Force }
    New-Item -ItemType Directory -Path $updateStage -Force | Out-Null

    # Option B: only copy Atrium app files, WebView2 wrapper, runtimes/, and dist/ (excludes ~160 MB .NET runtime)
    $appPatterns = @(
        'Atrium.Desktop.*',
        'Microsoft.Web.WebView2.*',
        'WebView2Loader.dll'
    )
    foreach ($pat in $appPatterns) {
        Get-ChildItem -Path $AppPublishDir -Filter $pat -File -ErrorAction SilentlyContinue |
            ForEach-Object { Copy-Item $_.FullName (Join-Path $updateStage $_.Name) -Force }
    }
    foreach ($dirName in @('dist', 'runtimes')) {
        $srcSub = Join-Path $AppPublishDir $dirName
        if (Test-Path $srcSub) {
            Copy-Item $srcSub (Join-Path $updateStage $dirName) -Recurse -Force
        }
    }

    [System.IO.Compression.ZipFile]::CreateFromDirectory(
        $updateStage,
        $finalUpdateZip,
        [System.IO.Compression.CompressionLevel]::Optimal,
        $false
    )
    Remove-Item $updateStage -Recurse -Force

    $zipHash = (Get-FileHash -Path $finalUpdateZip -Algorithm SHA256).Hash.ToLowerInvariant()
    $zipSize = (Get-Item $finalUpdateZip).Length
    $exeHash = (Get-FileHash -Path $finalSetup -Algorithm SHA256).Hash.ToLowerInvariant()

    $manifest = [ordered]@{
        version          = $CleanVersion
        runtimeVersion   = $RuntimeToken
        updateZipUrl     = "https://github.com/$RepoSlug/releases/download/v$CleanVersion/app-update.zip"
        updateZipSha256  = $zipHash
        updateZipSize    = $zipSize
        installerUrl     = "https://github.com/$RepoSlug/releases/download/v$CleanVersion/AtriumSetup-win-x64.exe"
        installerSha256  = $exeHash
        releaseNotes     = $ReleaseNotes
    }

    $manifestPath = Join-Path $ReleaseDir 'latest.json'
    $manifestJson = $manifest | ConvertTo-Json -Depth 4
    [System.IO.File]::WriteAllText($manifestPath, $manifestJson, (New-Object System.Text.UTF8Encoding($false)))

    $setupMb = [math]::Round((Get-Item $finalSetup).Length / 1MB, 2)
    $zipMb = [math]::Round($zipSize / 1MB, 2)
    Write-Host ""
    Write-Host "SUCCESS: v$CleanVersion release artifacts ready in $ReleaseDir" -ForegroundColor Green
    Write-Host "  - AtriumSetup-win-x64.exe ($setupMb MB)" -ForegroundColor Green
    Write-Host "  - app-update.zip          ($zipMb MB)" -ForegroundColor Green
    Write-Host "  - latest.json" -ForegroundColor Green
} finally {
    Pop-Location
}
