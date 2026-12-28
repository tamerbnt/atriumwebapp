using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Windows;

namespace Atrium.Desktop.Services;

public enum UpdatePhase
{
    Idle,
    Checking,
    Downloading,
    Ready,
}

public sealed record UpdateStateSnapshot(
    UpdatePhase Phase,
    string? Version = null,
    int Percent = 0,
    string? ReleaseNotes = null,
    string? LastError = null,
    string? LastCheckedAt = null);

public sealed class UpdateManifest
{
    [JsonPropertyName("version")]
    public string? Version { get; set; }

    [JsonPropertyName("runtimeVersion")]
    public string? RuntimeVersion { get; set; }

    [JsonPropertyName("updateZipUrl")]
    public string? UpdateZipUrl { get; set; }

    [JsonPropertyName("updateZipSha256")]
    public string? UpdateZipSha256 { get; set; }

    [JsonPropertyName("updateZipSize")]
    public long UpdateZipSize { get; set; }

    [JsonPropertyName("installerUrl")]
    public string? InstallerUrl { get; set; }

    [JsonPropertyName("installerSha256")]
    public string? InstallerSha256 { get; set; }

    [JsonPropertyName("releaseNotes")]
    public string? ReleaseNotes { get; set; }
}

public sealed class UpdateService : IDisposable
{
    public const string RuntimeToken = "net9.0-win-x64";
    public const string ManifestUrl =
        "https://github.com/tamerbnt/atriumdesktopapp/releases/latest/download/latest.json";

    private static readonly string[] AllowedHosts =
    [
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
    ];

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private readonly Action<UpdateStateSnapshot> _onStateChanged;
    private readonly string _updatesRoot;
    private readonly string _logPath;
    private readonly HttpClient _http;
    private readonly CancellationTokenSource _cts = new();
    private int _isRunning;
    private Timer? _retryTimer;
    private string? _lastCheckedAt;
    private string? _lastError;

    private string? _stagedFilePath;
    private bool _stagedIsInstaller;
    private string? _stagedVersion;
    private string? _stagedReleaseNotes;

    public UpdateStateSnapshot CurrentState { get; private set; } = new(UpdatePhase.Idle);

    public UpdateService(Action<UpdateStateSnapshot> onStateChanged)
    {
        _onStateChanged = onStateChanged;

        var atriumLocal = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Atrium");
        _updatesRoot = Path.Combine(atriumLocal, "updates");
        _logPath = Path.Combine(atriumLocal, "update.log");

        var handler = new HttpClientHandler
        {
            AllowAutoRedirect = true,
            MaxAutomaticRedirections = 5,
        };
        _http = new HttpClient(handler)
        {
            Timeout = TimeSpan.FromMinutes(10),
        };
        _http.DefaultRequestHeaders.UserAgent.ParseAdd($"AtriumDesktop/{GetCurrentVersion()}");
    }

    public static Version GetCurrentVersion()
    {
        return Assembly.GetExecutingAssembly().GetName().Version ?? new Version(1, 0, 0);
    }

    public void StartBackgroundCheck(int delayMs = 2000)
    {
        if (Interlocked.CompareExchange(ref _isRunning, 1, 0) != 0) return;

        // Cancel any pending scheduled retry since a run is starting now.
        _retryTimer?.Dispose();
        _retryTimer = null;

        _ = Task.Run(async () =>
        {
            var shouldScheduleRetry = false;
            try
            {
                if (delayMs > 0)
                {
                    await Task.Delay(delayMs, _cts.Token);
                }
                shouldScheduleRetry = !await CheckAndStageAsync(_cts.Token);
            }
            catch (OperationCanceledException)
            {
                // App is closing.
            }
            catch (Exception ex)
            {
                var detail = FormatExceptionChain(ex);
                Log($"Background check failed: {detail}");
                _lastError = detail;
                _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");
                shouldScheduleRetry = true;
                SetState(new UpdateStateSnapshot(
                    UpdatePhase.Idle,
                    LastError: detail,
                    LastCheckedAt: _lastCheckedAt));
            }
            finally
            {
                Interlocked.Exchange(ref _isRunning, 0);
                if (shouldScheduleRetry && !_cts.IsCancellationRequested && CurrentState.Phase != UpdatePhase.Ready)
                {
                    ScheduleRetry(TimeSpan.FromSeconds(60));
                }
            }
        }, _cts.Token);
    }

    public bool CheckNow()
    {
        if (CurrentState.Phase == UpdatePhase.Ready) return true;
        if (Volatile.Read(ref _isRunning) == 1) return true;
        _lastError = null;
        StartBackgroundCheck(delayMs: 0);
        return true;
    }

    private void ScheduleRetry(TimeSpan delay)
    {
        if (_cts.IsCancellationRequested) return;
        _retryTimer?.Dispose();
        _retryTimer = new Timer(_ =>
        {
            if (!_cts.IsCancellationRequested && CurrentState.Phase == UpdatePhase.Idle)
            {
                StartBackgroundCheck(delayMs: 0);
            }
        }, null, delay, Timeout.InfiniteTimeSpan);
    }

    private static string FormatExceptionChain(Exception ex)
    {
        var sb = new StringBuilder();
        var current = ex;
        var depth = 0;
        while (current is not null && depth < 4)
        {
            if (depth > 0) sb.Append(" -> ");
            sb.Append(current.Message);
            current = current.InnerException;
            depth++;
        }
        return sb.ToString();
    }

    private static bool IsTransientNetworkError(Exception ex, CancellationToken appCt)
    {
        if (appCt.IsCancellationRequested) return false;
        return ex is IOException
            or HttpRequestException
            or TaskCanceledException
            or System.Net.Sockets.SocketException;
    }

    private async Task<bool> CheckAndStageAsync(CancellationToken ct)
    {
        _lastError = null;
        SetState(new UpdateStateSnapshot(
            UpdatePhase.Checking,
            LastCheckedAt: _lastCheckedAt));

        if (!NetworkStatusService.IsCurrentlyOnline())
        {
            Log("Offline; skipping update check.");
            _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");
            SetState(new UpdateStateSnapshot(
                UpdatePhase.Idle,
                LastError: "No internet connection.",
                LastCheckedAt: _lastCheckedAt));
            return false;
        }

        UpdateManifest? manifest = null;
        int[] manifestBackoffMs = [0, 2000, 5000];
        Exception? lastManifestEx = null;

        for (var attempt = 0; attempt < manifestBackoffMs.Length; attempt++)
        {
            if (manifestBackoffMs[attempt] > 0)
            {
                await Task.Delay(manifestBackoffMs[attempt], ct);
            }
            try
            {
                using var manifestCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                manifestCts.CancelAfter(TimeSpan.FromSeconds(12));
                using var req = new HttpRequestMessage(HttpMethod.Get, ManifestUrl);
                using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseContentRead, manifestCts.Token);
                if (!resp.IsSuccessStatusCode)
                {
                    Log($"Manifest returned HTTP {(int)resp.StatusCode}; attempt {attempt + 1}/{manifestBackoffMs.Length}.");
                    if ((int)resp.StatusCode >= 500 && attempt + 1 < manifestBackoffMs.Length)
                        continue;
                    _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");
                    _lastError = $"Update server returned HTTP {(int)resp.StatusCode}.";
                    SetState(new UpdateStateSnapshot(UpdatePhase.Idle, LastError: _lastError, LastCheckedAt: _lastCheckedAt));
                    return false;
                }

                if (resp.RequestMessage?.RequestUri is Uri finalUri && !IsAllowedHttpsUri(finalUri))
                {
                    Log($"Rejected manifest redirect to disallowed host: {finalUri.Host}");
                    _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");
                    _lastError = "Rejected unsafe redirect.";
                    SetState(new UpdateStateSnapshot(UpdatePhase.Idle, LastError: _lastError, LastCheckedAt: _lastCheckedAt));
                    return false;
                }

                var json = await resp.Content.ReadAsStringAsync(manifestCts.Token);
                if (string.IsNullOrWhiteSpace(json) || json.Length > 64 * 1024)
                {
                    Log("Manifest empty or oversized.");
                    _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");
                    _lastError = "Update manifest was invalid.";
                    SetState(new UpdateStateSnapshot(UpdatePhase.Idle, LastError: _lastError, LastCheckedAt: _lastCheckedAt));
                    return false;
                }

                manifest = JsonSerializer.Deserialize<UpdateManifest>(json.TrimStart('\uFEFF'), JsonOptions);
                lastManifestEx = null;
                break;
            }
            catch (Exception ex) when (IsTransientNetworkError(ex, ct))
            {
                lastManifestEx = ex;
                Log($"Manifest fetch attempt {attempt + 1}/{manifestBackoffMs.Length} failed: {FormatExceptionChain(ex)}");
            }
        }

        if (manifest is null && lastManifestEx is not null)
        {
            _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");
            _lastError = FormatExceptionChain(lastManifestEx);
            SetState(new UpdateStateSnapshot(UpdatePhase.Idle, LastError: _lastError, LastCheckedAt: _lastCheckedAt));
            return false;
        }

        _lastCheckedAt = DateTimeOffset.UtcNow.ToString("O");

        if (manifest is null || !TryParseVersion(manifest.Version, out var remoteVersion))
        {
            Log("Invalid manifest version.");
            _lastError = "Update manifest version was invalid.";
            SetState(new UpdateStateSnapshot(UpdatePhase.Idle, LastError: _lastError, LastCheckedAt: _lastCheckedAt));
            return false;
        }

        var currentVersion = NormalizeVersion(GetCurrentVersion());
        if (remoteVersion <= currentVersion)
        {
            Log($"Up to date (current={currentVersion}, remote={remoteVersion}).");
            CleanupOldDownloads(keepVersion: null);
            SetState(new UpdateStateSnapshot(
                UpdatePhase.Idle,
                ReleaseNotes: manifest.ReleaseNotes,
                LastCheckedAt: _lastCheckedAt));
            return true;
        }

        // Option B: prefer lightweight app-update.zip when runtime matches; otherwise fall back to full installer.
        var useAppZip = string.Equals(manifest.RuntimeVersion, RuntimeToken, StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(manifest.UpdateZipUrl)
            && !string.IsNullOrWhiteSpace(manifest.UpdateZipSha256);

        var downloadUrl = useAppZip ? manifest.UpdateZipUrl! : manifest.InstallerUrl;
        var expectedSha = useAppZip ? manifest.UpdateZipSha256! : manifest.InstallerSha256;
        var fileName = useAppZip ? "app-update.zip" : "AtriumSetup-win-x64.exe";

        if (string.IsNullOrWhiteSpace(downloadUrl) ||
            string.IsNullOrWhiteSpace(expectedSha) ||
            !Uri.TryCreate(downloadUrl, UriKind.Absolute, out var artifactUri) ||
            !IsAllowedHttpsUri(artifactUri))
        {
            Log("Update artifact URL or SHA-256 missing/disallowed.");
            _lastError = "Update package metadata was invalid.";
            SetState(new UpdateStateSnapshot(UpdatePhase.Idle, LastError: _lastError, LastCheckedAt: _lastCheckedAt));
            return false;
        }

        var versionText = remoteVersion.ToString(3);
        var versionDir = Path.Combine(_updatesRoot, versionText);
        Directory.CreateDirectory(versionDir);
        var finalPath = Path.Combine(versionDir, fileName);
        var partPath = finalPath + ".part";

        // Reuse verified download if already staged on disk.
        if (File.Exists(finalPath) && VerifySha256(finalPath, expectedSha))
        {
            Log($"Reusing verified staged update {versionText} ({fileName}).");
            _stagedFilePath = finalPath;
            _stagedIsInstaller = !useAppZip;
            _stagedVersion = versionText;
            _stagedReleaseNotes = manifest.ReleaseNotes;
            SetState(new UpdateStateSnapshot(
                UpdatePhase.Ready,
                versionText,
                100,
                manifest.ReleaseNotes,
                LastCheckedAt: _lastCheckedAt));
            return true;
        }

        CleanupOldDownloads(keepVersion: versionText);

        var downloaded = await DownloadArtifactWithResumeAsync(
            artifactUri,
            partPath,
            versionText,
            useAppZip ? manifest.UpdateZipSize : 0,
            manifest.ReleaseNotes,
            ct);

        if (!downloaded)
        {
            return false;
        }

        if (!VerifySha256(partPath, expectedSha))
        {
            Log($"SHA-256 verification failed for {versionText}; deleting staged file.");
            TryDeleteFile(partPath);
            _lastError = "Downloaded update failed integrity check.";
            SetState(new UpdateStateSnapshot(
                UpdatePhase.Idle,
                versionText,
                ReleaseNotes: manifest.ReleaseNotes,
                LastError: _lastError,
                LastCheckedAt: _lastCheckedAt));
            return false;
        }

        File.Move(partPath, finalPath, overwrite: true);
        Log($"Staged and verified update {versionText} ({fileName}).");

        _stagedFilePath = finalPath;
        _stagedIsInstaller = !useAppZip;
        _stagedVersion = versionText;
        _stagedReleaseNotes = manifest.ReleaseNotes;
        SetState(new UpdateStateSnapshot(
            UpdatePhase.Ready,
            versionText,
            100,
            manifest.ReleaseNotes,
            LastCheckedAt: _lastCheckedAt));
        return true;
    }

    private async Task<bool> DownloadArtifactWithResumeAsync(
        Uri artifactUri,
        string partPath,
        string versionText,
        long knownTotalBytes,
        string? releaseNotes,
        CancellationToken ct)
    {
        int[] retryDelaysMs = [0, 2000, 5000, 10000];
        var lastReportedPct = -1;

        for (var attempt = 0; attempt < retryDelaysMs.Length; attempt++)
        {
            if (retryDelaysMs[attempt] > 0)
            {
                Log($"Retrying download for {versionText} (attempt {attempt + 1}/{retryDelaysMs.Length}) in {retryDelaysMs[attempt]}ms...");
                await Task.Delay(retryDelaysMs[attempt], ct);
            }

            long existingBytes = 0;
            try
            {
                if (File.Exists(partPath))
                {
                    existingBytes = new FileInfo(partPath).Length;
                }
            }
            catch
            {
                existingBytes = 0;
            }

            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Get, artifactUri);
                if (existingBytes > 0)
                {
                    req.Headers.Range = new System.Net.Http.Headers.RangeHeaderValue(existingBytes, null);
                }

                using var resp = await _http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);

                if (resp.StatusCode == System.Net.HttpStatusCode.RequestedRangeNotSatisfiable)
                {
                    // Existing .part may already be complete or mismatched; verify/restart cleanly.
                    Log($"Server returned 416 for {existingBytes} bytes; restarting download from 0.");
                    TryDeleteFile(partPath);
                    existingBytes = 0;
                    continue;
                }

                if (!resp.IsSuccessStatusCode)
                {
                    Log($"Artifact download returned HTTP {(int)resp.StatusCode} (attempt {attempt + 1}/{retryDelaysMs.Length}).");
                    if ((int)resp.StatusCode >= 500 && attempt + 1 < retryDelaysMs.Length)
                        continue;
                    _lastError = $"Download server returned HTTP {(int)resp.StatusCode}.";
                    SetState(new UpdateStateSnapshot(
                        UpdatePhase.Idle,
                        versionText,
                        ReleaseNotes: releaseNotes,
                        LastError: _lastError,
                        LastCheckedAt: _lastCheckedAt));
                    return false;
                }

                if (resp.RequestMessage?.RequestUri is Uri finalArtifactUri && !IsAllowedHttpsUri(finalArtifactUri))
                {
                    Log($"Rejected artifact redirect to disallowed host: {finalArtifactUri.Host}");
                    _lastError = "Rejected unsafe download redirect.";
                    SetState(new UpdateStateSnapshot(
                        UpdatePhase.Idle,
                        versionText,
                        ReleaseNotes: releaseNotes,
                        LastError: _lastError,
                        LastCheckedAt: _lastCheckedAt));
                    return false;
                }

                var isResumed = resp.StatusCode == System.Net.HttpStatusCode.PartialContent && existingBytes > 0;
                long totalBytes;
                if (isResumed)
                {
                    totalBytes = resp.Content.Headers.ContentRange?.Length
                        ?? (resp.Content.Headers.ContentLength.HasValue
                            ? existingBytes + resp.Content.Headers.ContentLength.Value
                            : knownTotalBytes);
                }
                else
                {
                    existingBytes = 0;
                    totalBytes = resp.Content.Headers.ContentLength ?? knownTotalBytes;
                }

                var initialPct = totalBytes > 0
                    ? Math.Clamp((int)Math.Round(existingBytes * 100.0 / totalBytes), 0, 99)
                    : 0;
                lastReportedPct = initialPct;
                SetState(new UpdateStateSnapshot(
                    UpdatePhase.Downloading,
                    versionText,
                    initialPct,
                    releaseNotes,
                    LastCheckedAt: _lastCheckedAt));

                var fileMode = isResumed ? FileMode.Append : FileMode.Create;
                await using (var remoteStream = await resp.Content.ReadAsStreamAsync(ct))
                await using (var localStream = new FileStream(partPath, fileMode, FileAccess.Write, FileShare.None, 81920, true))
                {
                    var buffer = new byte[81920];
                    long readTotal = existingBytes;
                    int read;
                    while ((read = await remoteStream.ReadAsync(buffer, ct)) > 0)
                    {
                        await localStream.WriteAsync(buffer.AsMemory(0, read), ct);
                        readTotal += read;

                        if (totalBytes > 0)
                        {
                            var pct = Math.Clamp((int)Math.Round(readTotal * 100.0 / totalBytes), 0, 99);
                            if (pct != lastReportedPct && (pct - lastReportedPct >= 2 || pct >= 99))
                            {
                                lastReportedPct = pct;
                                SetState(new UpdateStateSnapshot(
                                    UpdatePhase.Downloading,
                                    versionText,
                                    pct,
                                    releaseNotes,
                                    LastCheckedAt: _lastCheckedAt));
                            }
                        }
                    }
                }

                return true;
            }
            catch (Exception ex) when (IsTransientNetworkError(ex, ct))
            {
                var detail = FormatExceptionChain(ex);
                Log($"Download attempt {attempt + 1}/{retryDelaysMs.Length} failed: {detail}");
                _lastError = detail;
            }
        }

        SetState(new UpdateStateSnapshot(
            UpdatePhase.Idle,
            versionText,
            ReleaseNotes: releaseNotes,
            LastError: _lastError ?? "Download interrupted.",
            LastCheckedAt: _lastCheckedAt));
        return false;
    }

    public bool ApplyAndRestart()
    {
        if (CurrentState.Phase != UpdatePhase.Ready ||
            string.IsNullOrWhiteSpace(_stagedFilePath) ||
            !File.Exists(_stagedFilePath) ||
            string.IsNullOrWhiteSpace(_stagedVersion))
        {
            return false;
        }

        var installDir = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
        var currentPid = Environment.ProcessId;

        try
        {
            if (_stagedIsInstaller)
            {
                var args = $"--silent --dir \"{installDir}\" --wait-pid {currentPid} --relaunch";
                Process.Start(new ProcessStartInfo
                {
                    FileName = _stagedFilePath,
                    Arguments = args,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                });
            }
            else
            {
                var scriptPath = WriteApplyZipScript();
                var psArgs = $"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{scriptPath}\" " +
                             $"-ZipPath \"{_stagedFilePath}\" " +
                             $"-InstallDir \"{installDir}\" " +
                             $"-WaitPid {currentPid} " +
                             $"-NewVersion \"{_stagedVersion}\"";

                Process.Start(new ProcessStartInfo
                {
                    FileName = "powershell.exe",
                    Arguments = psArgs,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden,
                });
            }

            Application.Current.Dispatcher.InvokeAsync(() => Application.Current.Shutdown());
            return true;
        }
        catch (Exception ex)
        {
            Log($"Failed to launch updater: {ex.Message}");
            return false;
        }
    }

    private string WriteApplyZipScript()
    {
        Directory.CreateDirectory(_updatesRoot);
        var scriptPath = Path.Combine(_updatesRoot, "apply-update.ps1");

        // Atomic staged extraction + backup/rollback. Never touches %LOCALAPPDATA%\Atrium\WebView2.
        const string script = """
param(
    [Parameter(Mandatory=$true)][string]$ZipPath,
    [Parameter(Mandatory=$true)][string]$InstallDir,
    [Parameter(Mandatory=$true)][int]$WaitPid,
    [Parameter(Mandatory=$true)][string]$NewVersion
)

$ErrorActionPreference = 'Stop'
$InstallDir = [System.IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
$InstallPrefix = $InstallDir + '\'
$StagingDir = Join-Path $InstallDir '.update-staging'
$BackupDir = Join-Path $InstallDir '.update-backup'
$ExePath = Join-Path $InstallDir 'Atrium.Desktop.exe'

try {
    # Wait for running desktop process to exit cleanly (up to 15s)
    $deadline = (Get-Date).AddSeconds(15)
    while ((Get-Date) -lt $deadline) {
        if (-not (Get-Process -Id $WaitPid -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 250
    }

    if (Test-Path $StagingDir) { Remove-Item $StagingDir -Recurse -Force }
    if (Test-Path $BackupDir) { Remove-Item $BackupDir -Recurse -Force }
    New-Item -ItemType Directory -Path $StagingDir -Force | Out-Null
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        $stagingFull = [System.IO.Path]::GetFullPath($StagingDir).TrimEnd('\') + '\'
        foreach ($entry in $archive.Entries) {
            $dest = [System.IO.Path]::GetFullPath((Join-Path $StagingDir $entry.FullName))
            if (-not $dest.StartsWith($stagingFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                throw "Unsafe archive path blocked: $($entry.FullName)"
            }
            if ([string]::IsNullOrEmpty($entry.Name)) {
                New-Item -ItemType Directory -Path $dest -Force | Out-Null
            } else {
                $parent = Split-Path -Parent $dest
                if ($parent -and -not (Test-Path $parent)) {
                    New-Item -ItemType Directory -Path $parent -Force | Out-Null
                }
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $dest, $true)
            }
        }
    } finally {
        $archive.Dispose()
    }

    # Verify critical app files before replacing anything
    $required = @('Atrium.Desktop.exe', 'Atrium.Desktop.dll', 'dist\index.html')
    foreach ($rel in $required) {
        if (-not (Test-Path (Join-Path $StagingDir $rel))) {
            throw "Missing required file in update package: $rel"
        }
    }

    # Backup every file we are about to overwrite
    $stagedFiles = Get-ChildItem -Path $StagingDir -Recurse -File
    foreach ($f in $stagedFiles) {
        $rel = $f.FullName.Substring($StagingDir.Length).TrimStart('\')
        $target = Join-Path $InstallDir $rel
        if (Test-Path $target) {
            $bak = Join-Path $BackupDir $rel
            $bakParent = Split-Path -Parent $bak
            if ($bakParent -and -not (Test-Path $bakParent)) {
                New-Item -ItemType Directory -Path $bakParent -Force | Out-Null
            }
            Copy-Item $target $bak -Force
        }
    }

    # Apply staged files with automatic rollback on failure
    try {
        foreach ($f in $stagedFiles) {
            $rel = $f.FullName.Substring($StagingDir.Length).TrimStart('\')
            $target = [System.IO.Path]::GetFullPath((Join-Path $InstallDir $rel))
            if (-not $target.StartsWith($InstallPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
                throw "Unsafe target path blocked: $rel"
            }
            $tParent = Split-Path -Parent $target
            if ($tParent -and -not (Test-Path $tParent)) {
                New-Item -ItemType Directory -Path $tParent -Force | Out-Null
            }
            Copy-Item $f.FullName $target -Force
        }
    } catch {
        # Roll back backed-up files so the install stays intact
        $backupFiles = Get-ChildItem -Path $BackupDir -Recurse -File -ErrorAction SilentlyContinue
        foreach ($bf in $backupFiles) {
            $rel = $bf.FullName.Substring($BackupDir.Length).TrimStart('\')
            $target = Join-Path $InstallDir $rel
            Copy-Item $bf.FullName $target -Force -ErrorAction SilentlyContinue
        }
        throw
    }

    # Update Installed Apps version entry (per-user HKCU)
    $regPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Atrium'
    if (Test-Path $regPath) {
        Set-ItemProperty -Path $regPath -Name 'DisplayVersion' -Value $NewVersion -ErrorAction SilentlyContinue
    }

    # Clean up staging, backup, and downloaded zip
    Remove-Item $StagingDir -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item $BackupDir -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item (Split-Path -Parent $ZipPath) -Recurse -Force -ErrorAction SilentlyContinue
} catch {
    # Clean staging/backup if possible and still relaunch the existing app
    Remove-Item $StagingDir -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item $BackupDir -Recurse -Force -ErrorAction SilentlyContinue
} finally {
    if (Test-Path $ExePath) {
        Start-Process -FilePath $ExePath -WorkingDirectory $InstallDir
    }
}
""";
        File.WriteAllText(scriptPath, script, Encoding.UTF8);
        return scriptPath;
    }

    private void SetState(UpdateStateSnapshot next)
    {
        CurrentState = next;
        _onStateChanged(next);
    }

    private static bool IsAllowedHttpsUri(Uri uri)
    {
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            return false;
        var host = uri.Host.ToLowerInvariant();
        return AllowedHosts.Any(h => string.Equals(host, h, StringComparison.OrdinalIgnoreCase));
    }

    private static bool TryParseVersion(string? raw, out Version version)
    {
        version = new Version(0, 0, 0);
        if (string.IsNullOrWhiteSpace(raw)) return false;
        var cleaned = raw.Trim().TrimStart('v', 'V');
        var dashIdx = cleaned.IndexOf('-');
        if (dashIdx > 0) cleaned = cleaned[..dashIdx];
        if (!Version.TryParse(cleaned, out var parsed) || parsed is null) return false;
        version = NormalizeVersion(parsed);
        return true;
    }

    private static Version NormalizeVersion(Version v) =>
        new(Math.Max(0, v.Major), Math.Max(0, v.Minor), Math.Max(0, v.Build));

    private static bool VerifySha256(string filePath, string expectedHex)
    {
        try
        {
            using var stream = File.OpenRead(filePath);
            var hashBytes = SHA256.HashData(stream);
            var actualHex = Convert.ToHexString(hashBytes);
            return string.Equals(actualHex, expectedHex.Trim(), StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }

    private void CleanupOldDownloads(string? keepVersion)
    {
        try
        {
            if (!Directory.Exists(_updatesRoot)) return;
            foreach (var dir in Directory.GetDirectories(_updatesRoot))
            {
                var name = Path.GetFileName(dir);
                if (keepVersion is null || !string.Equals(name, keepVersion, StringComparison.OrdinalIgnoreCase))
                {
                    Directory.Delete(dir, recursive: true);
                }
            }
        }
        catch
        {
            // Non-fatal cleanup error.
        }
    }

    private static void TryDeleteFile(string path)
    {
        try { if (File.Exists(path)) File.Delete(path); } catch { /* ignore */ }
    }

    private void Log(string message)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_logPath)!);
            File.AppendAllText(_logPath, $"[{DateTimeOffset.Now:O}] {message}{Environment.NewLine}");
        }
        catch
        {
            // Ignore logging failures.
        }
    }

    public void Dispose()
    {
        _retryTimer?.Dispose();
        _retryTimer = null;
        _cts.Cancel();
        _cts.Dispose();
        _http.Dispose();
    }
}
