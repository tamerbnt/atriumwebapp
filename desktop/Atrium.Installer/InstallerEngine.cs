using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using Microsoft.Win32;

namespace Atrium.Installer;

public sealed class InstallOptions
{
    public string InstallDirectory { get; init; } = InstallerEngine.DefaultInstallDir;
    public bool CreateDesktopShortcut { get; init; } = true;
    public bool CreateStartMenuShortcut { get; init; } = true;
}

public static class InstallerEngine
{
    public const string AppDisplayName = "Atrium Management App";
    public static string AppVersion => Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "1.0.0";
    public const string ExeName = "Atrium.Desktop.exe";
    public const string UninstallRegKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Atrium";
    public const string WebView2DownloadUrl = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";

    public static string DefaultInstallDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Programs",
        "Atrium");

    public static string WebView2DataDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Atrium",
        "WebView2");

    public static bool HasEmbeddedPayload()
    {
        return Assembly.GetExecutingAssembly().GetManifestResourceNames()
            .Contains("Atrium.Installer.app.zip", StringComparer.Ordinal);
    }

    public static bool IsWebView2Installed()
    {
        var keys = new[]
        {
            (Registry.LocalMachine, @"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),
            (Registry.LocalMachine, @"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),
            (Registry.CurrentUser, @"Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),
        };

        foreach (var (hive, subKey) in keys)
        {
            try
            {
                using var k = hive.OpenSubKey(subKey);
                var pv = k?.GetValue("pv") as string;
                if (!string.IsNullOrWhiteSpace(pv) && pv != "0.0.0.0")
                {
                    return true;
                }
            }
            catch
            {
                // Continue checking remaining hives.
            }
        }
        return false;
    }

    public static async Task InstallAsync(InstallOptions options, IProgress<(int Percent, string Status)> progress)
    {
        var asm = Assembly.GetExecutingAssembly();
        using var resourceStream = asm.GetManifestResourceStream("Atrium.Installer.app.zip")
            ?? throw new InvalidOperationException(
                "Installer payload (app.zip) is missing. Run desktop\\scripts\\build-desktop.ps1 to package the installer.");

        var targetDir = Path.GetFullPath(options.InstallDirectory).TrimEnd(Path.DirectorySeparatorChar);
        var root = Path.GetPathRoot(targetDir)?.TrimEnd(Path.DirectorySeparatorChar);
        if (string.IsNullOrWhiteSpace(targetDir) ||
            string.Equals(targetDir, root, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(targetDir, Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Please choose a dedicated subfolder (for example, Programs\\Atrium).");
        }
        var targetDirPrefix = targetDir + Path.DirectorySeparatorChar;
        progress.Report((10, "Preparing installation folder..."));
        Directory.CreateDirectory(targetDir);

        // Save a copy of the installer executable for future uninstall from Windows Installed Apps.
        var currentExe = Environment.ProcessPath;
        var uninstallExePath = Path.Combine(targetDir, "AtriumUninstall.exe");

        await Task.Run(() =>
        {
            using var archive = new ZipArchive(resourceStream, ZipArchiveMode.Read);
            var total = Math.Max(1, archive.Entries.Count);
            var done = 0;

            foreach (var entry in archive.Entries)
            {
                // Security: Zip-Slip guard with trailing separator — reject any path escaping targetDir.
                var destPath = Path.GetFullPath(Path.Combine(targetDir, entry.FullName));
                if (!destPath.StartsWith(targetDirPrefix, StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException($"Unsafe archive entry blocked: {entry.FullName}");
                }

                if (string.IsNullOrEmpty(entry.Name))
                {
                    Directory.CreateDirectory(destPath);
                }
                else
                {
                    var parent = Path.GetDirectoryName(destPath);
                    if (!string.IsNullOrEmpty(parent))
                    {
                        Directory.CreateDirectory(parent);
                    }
                    entry.ExtractToFile(destPath, overwrite: true);
                }

                done++;
                if (done == total || done % 10 == 0)
                {
                    var pct = 15 + (int)Math.Round((done / (double)total) * 70);
                    progress.Report((pct, $"Extracting application files ({done}/{total})..."));
                }
            }

            if (!string.IsNullOrWhiteSpace(currentExe) && File.Exists(currentExe))
            {
                try
                {
                    File.Copy(currentExe, uninstallExePath, overwrite: true);
                }
                catch
                {
                    // Non-fatal if locked.
                }
            }
        });

        progress.Report((90, "Creating shortcuts..."));
        var appExe = Path.Combine(targetDir, ExeName);
        if (options.CreateDesktopShortcut)
        {
            var desktopLink = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                "Atrium.lnk");
            CreateShortcut(desktopLink, appExe, targetDir, AppDisplayName);
        }

        if (options.CreateStartMenuShortcut)
        {
            var startMenuDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
                "Programs");
            Directory.CreateDirectory(startMenuDir);
            CreateShortcut(Path.Combine(startMenuDir, "Atrium.lnk"), appExe, targetDir, AppDisplayName);
        }

        progress.Report((96, "Registering application with Windows..."));
        RegisterUninstallEntry(targetDir, appExe, uninstallExePath);
        progress.Report((100, "Atrium is ready to launch."));
    }

    public static void Uninstall(string installDir, bool removeLocalData)
    {
        try
        {
            var desktopLink = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                "Atrium.lnk");
            if (File.Exists(desktopLink)) File.Delete(desktopLink);

            var startMenuLink = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
                "Programs",
                "Atrium.lnk");
            if (File.Exists(startMenuLink)) File.Delete(startMenuLink);
        }
        catch { /* ignore shortcut errors */ }

        try
        {
            Registry.CurrentUser.DeleteSubKeyTree(UninstallRegKeyPath, throwOnMissingSubKey: false);
        }
        catch { /* ignore registry errors */ }

        if (removeLocalData && Directory.Exists(WebView2DataDir))
        {
            try { Directory.Delete(WebView2DataDir, recursive: true); } catch { /* ignore */ }
        }

        // Safety: only schedule directory deletion when non-root and containing Atrium.Desktop.exe.
        var fullDir = Path.GetFullPath(installDir).TrimEnd(Path.DirectorySeparatorChar);
        var dirRoot = Path.GetPathRoot(fullDir)?.TrimEnd(Path.DirectorySeparatorChar);
        if (Directory.Exists(fullDir) &&
            !string.Equals(fullDir, dirRoot, StringComparison.OrdinalIgnoreCase) &&
            File.Exists(Path.Combine(fullDir, ExeName)))
        {
            var escaped = fullDir.Replace("\"", "");
            Process.Start(new ProcessStartInfo
            {
                FileName = "cmd.exe",
                Arguments = $"/C timeout /T 2 /NOBREAK > NUL & rmdir /S /Q \"{escaped}\"",
                WindowStyle = ProcessWindowStyle.Hidden,
                CreateNoWindow = true,
            });
        }
    }

    public static void OpenWebView2DownloadPage()
    {
        Process.Start(new ProcessStartInfo
        {
            FileName = WebView2DownloadUrl,
            UseShellExecute = true,
        });
    }

    public static void LaunchApp(string installDir)
    {
        var exe = Path.Combine(installDir, ExeName);
        if (!File.Exists(exe)) return;
        Process.Start(new ProcessStartInfo
        {
            FileName = exe,
            WorkingDirectory = installDir,
            UseShellExecute = true,
        });
    }

    private static void RegisterUninstallEntry(string installDir, string appExe, string uninstallExe)
    {
        using var key = Registry.CurrentUser.CreateSubKey(UninstallRegKeyPath);
        if (key is null) return;
        key.SetValue("DisplayName", AppDisplayName);
        key.SetValue("DisplayVersion", AppVersion);
        key.SetValue("Publisher", "Atrium");
        key.SetValue("InstallLocation", installDir);
        key.SetValue("DisplayIcon", appExe);
        key.SetValue("UninstallString", $"\"{uninstallExe}\" --uninstall");
        key.SetValue("NoModify", 1, RegistryValueKind.DWord);
        key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
    }

    private static void CreateShortcut(string shortcutPath, string targetExe, string workingDir, string description)
    {
        var shellType = Type.GetTypeFromProgID("WScript.Shell");
        if (shellType is null) return;
        dynamic? shell = Activator.CreateInstance(shellType);
        if (shell is null) return;
        dynamic shortcut = shell.CreateShortcut(shortcutPath);
        shortcut.TargetPath = targetExe;
        shortcut.WorkingDirectory = workingDir;
        shortcut.IconLocation = $"{targetExe},0";
        shortcut.Description = description;
        shortcut.Save();
    }
}
