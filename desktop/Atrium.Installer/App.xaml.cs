using System.Diagnostics;
using System.IO;
using System.Windows;

namespace Atrium.Installer;

public partial class App : Application
{
    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        var isSilent = e.Args.Any(a =>
            string.Equals(a, "--silent", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(a, "/silent", StringComparison.OrdinalIgnoreCase));

        if (isSilent)
        {
            var installDir = GetArgValue(e.Args, "--dir") ?? InstallerEngine.DefaultInstallDir;
            var waitPidRaw = GetArgValue(e.Args, "--wait-pid");
            var shouldRelaunch = e.Args.Any(a =>
                string.Equals(a, "--relaunch", StringComparison.OrdinalIgnoreCase));

            if (int.TryParse(waitPidRaw, out var waitPid) && waitPid > 0)
            {
                await WaitForProcessExitAsync(waitPid, TimeSpan.FromSeconds(15));
            }

            try
            {
                if (InstallerEngine.HasEmbeddedPayload())
                {
                    var opts = new InstallOptions
                    {
                        InstallDirectory = installDir,
                        CreateDesktopShortcut = false,
                        CreateStartMenuShortcut = false,
                    };
                    await InstallerEngine.InstallAsync(opts, new Progress<(int, string)>(_ => { }));
                }
            }
            catch
            {
                // Preserve existing app if silent upgrade fails.
            }
            finally
            {
                if (shouldRelaunch && File.Exists(Path.Combine(installDir, InstallerEngine.ExeName)))
                {
                    InstallerEngine.LaunchApp(installDir);
                }
                Shutdown();
            }
            return;
        }

        var isUninstall = e.Args.Any(a =>
            string.Equals(a, "--uninstall", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(a, "/uninstall", StringComparison.OrdinalIgnoreCase));

        var window = new InstallerWindow(isUninstall);
        MainWindow = window;
        window.Show();
    }

    private static string? GetArgValue(string[] args, string key)
    {
        for (var i = 0; i < args.Length - 1; i++)
        {
            if (string.Equals(args[i], key, StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1];
            }
        }
        return null;
    }

    private static async Task WaitForProcessExitAsync(int pid, TimeSpan timeout)
    {
        var deadline = DateTime.UtcNow + timeout;
        while (DateTime.UtcNow < deadline)
        {
            try
            {
                using var proc = Process.GetProcessById(pid);
                if (proc.HasExited) return;
            }
            catch
            {
                return;
            }
            await Task.Delay(250);
        }
    }
}
