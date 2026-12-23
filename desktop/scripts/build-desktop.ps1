param(
    [switch]$SelfContained = $true,
    [switch]$SkipLint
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

Write-Host "==> Atrium Hybrid Desktop Build" -ForegroundColor Cyan

if (-not (Test-Path (Join-Path $RepoRoot '.env.desktop'))) {
    Write-Warning ".env.desktop not found. Copy .env.desktop.example to .env.desktop and set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_API_BASE_URL for live cloud sync."
}

Push-Location $RepoRoot
try {
    if (-not $SkipLint) {
        Write-Host "[1/5] Type-checking (npm run lint)..." -ForegroundColor Yellow
        npm run lint
        if ($LASTEXITCODE -ne 0) { throw "TypeScript lint failed." }
    } else {
        Write-Host "[1/5] Skipping lint (--SkipLint)" -ForegroundColor DarkGray
    }

    Write-Host "[2/5] Building desktop React bundle (npm run build:desktop)..." -ForegroundColor Yellow
    npm run build:desktop
    if ($LASTEXITCODE -ne 0) { throw "Vite desktop build failed." }

    Write-Host "[3/5] Publishing Atrium.Desktop (Release win-x64)..." -ForegroundColor Yellow
    if (Test-Path $AppPublishDir) { Remove-Item $AppPublishDir -Recurse -Force }
    $scArg = if ($SelfContained) { 'true' } else { 'false' }
    dotnet publish $AppProj -c Release -r win-x64 --self-contained $scArg -o $AppPublishDir
    if ($LASTEXITCODE -ne 0) { throw "Atrium.Desktop publish failed." }

    Write-Host "[4/5] Compressing embedded installer payload..." -ForegroundColor Yellow
    if (-not (Test-Path $PayloadDir)) { New-Item -ItemType Directory -Path $PayloadDir -Force | Out-Null }
    if (Test-Path $PayloadZip) { Remove-Item $PayloadZip -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory(
        $AppPublishDir,
        $PayloadZip,
        [System.IO.Compression.CompressionLevel]::Optimal,
        $false
    )

    Write-Host "[5/5] Publishing AtriumSetup-win-x64.exe..." -ForegroundColor Yellow
    if (Test-Path $InstallerPublishDir) { Remove-Item $InstallerPublishDir -Recurse -Force }
    dotnet publish $InstallerProj -c Release -r win-x64 --self-contained $scArg -o $InstallerPublishDir
    if ($LASTEXITCODE -ne 0) { throw "Atrium.Installer publish failed." }

    if (-not (Test-Path $ReleaseDir)) { New-Item -ItemType Directory -Path $ReleaseDir -Force | Out-Null }
    $finalSetup = Join-Path $ReleaseDir 'AtriumSetup-win-x64.exe'
    Copy-Item (Join-Path $InstallerPublishDir 'AtriumSetup.exe') $finalSetup -Force

    $sizeMb = [math]::Round((Get-Item $finalSetup).Length / 1MB, 2)
    Write-Host ""
    Write-Host "SUCCESS: Installer ready at $finalSetup ($sizeMb MB)" -ForegroundColor Green
} finally {
    Pop-Location
}
