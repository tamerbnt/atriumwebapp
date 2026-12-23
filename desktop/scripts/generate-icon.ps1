param(
    [string]$SourcePng = (Join-Path $PSScriptRoot "..\..\public\icons\icon-512.png"),
    [string[]]$OutputIcons = @(
        (Join-Path $PSScriptRoot "..\Atrium.Desktop\Assets\atrium.ico"),
        (Join-Path $PSScriptRoot "..\Atrium.Installer\Assets\atrium.ico")
    )
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $SourcePng)) {
    throw "Source PNG not found: $SourcePng"
}

$sizes = @(16, 32, 48, 64, 128, 256)
$srcImage = [System.Drawing.Image]::FromFile((Resolve-Path $SourcePng).Path)

try {
    $pngBlobs = New-Object System.Collections.Generic.List[byte[]]
    foreach ($sz in $sizes) {
        $bmp = New-Object System.Drawing.Bitmap($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.Clear([System.Drawing.Color]::Transparent)
        $g.DrawImage($srcImage, 0, 0, $sz, $sz)
        $g.Dispose()

        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
        $pngBlobs.Add($ms.ToArray())
        $ms.Dispose()
    }

    $icoStream = New-Object System.IO.MemoryStream
    $bw = New-Object System.IO.BinaryWriter($icoStream)

    # ICONDIR header
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]$sizes.Count)

    $offset = 6 + (16 * $sizes.Count)
    for ($i = 0; $i -lt $sizes.Count; $i++) {
        $sz = $sizes[$i]
        $blob = $pngBlobs[$i]
        $bw.Write([byte]$(if ($sz -ge 256) { 0 } else { $sz }))
        $bw.Write([byte]$(if ($sz -ge 256) { 0 } else { $sz }))
        $bw.Write([byte]0)
        $bw.Write([byte]0)
        $bw.Write([uint16]1)
        $bw.Write([uint16]32)
        $bw.Write([uint32]$blob.Length)
        $bw.Write([uint32]$offset)
        $offset += $blob.Length
    }

    foreach ($blob in $pngBlobs) {
        $bw.Write($blob)
    }

    $icoBytes = $icoStream.ToArray()
    $bw.Dispose()
    $icoStream.Dispose()

    foreach ($outPath in $OutputIcons) {
        $dir = Split-Path -Parent $outPath
        if (-not (Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
        }
        [System.IO.File]::WriteAllBytes($outPath, $icoBytes)
        Write-Host "Generated $outPath ($($icoBytes.Length) bytes)"
    }
} finally {
    $srcImage.Dispose()
}
