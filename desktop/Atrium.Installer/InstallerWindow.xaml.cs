using System.IO;
using System.Windows;
using System.Windows.Input;

namespace Atrium.Installer;

public partial class InstallerWindow : Window
{
    private readonly bool _isUninstall;
    private int _step = 1;

    public InstallerWindow(bool isUninstall)
    {
        InitializeComponent();
        _isUninstall = isUninstall;
        InstallPathBox.Text = InstallerEngine.DefaultInstallDir;

        if (_isUninstall)
        {
            ShowUninstallView();
        }
        else
        {
            CheckRuntime();
            UpdateStepView();
        }
    }

    private void CheckRuntime()
    {
        if (InstallerEngine.IsWebView2Installed())
        {
            WebViewStatusTitle.Text = "Microsoft Edge WebView2 Runtime detected";
            WebViewStatusDesc.Text = "Your PC is ready to run Atrium Desktop smoothly.";
            InstallWebViewBtn.Visibility = Visibility.Collapsed;
        }
        else
        {
            WebViewStatusTitle.Text = "WebView2 Runtime not found";
            WebViewStatusDesc.Text = "Install Microsoft's free Evergreen WebView2 Runtime before launching Atrium.";
            InstallWebViewBtn.Visibility = Visibility.Visible;
        }
    }

    private void ShowUninstallView()
    {
        StepWelcome.Visibility = Visibility.Collapsed;
        StepOptions.Visibility = Visibility.Collapsed;
        StepInstalling.Visibility = Visibility.Collapsed;
        StepDone.Visibility = Visibility.Collapsed;
        StepUninstall.Visibility = Visibility.Visible;
        BackBtn.Visibility = Visibility.Collapsed;
        ActionBtn.Content = "Uninstall";
        StepIndicatorText.Text = "Uninstall";
        StepProgressFill.Width = 172;
    }

    private void UpdateStepView()
    {
        StepWelcome.Visibility = _step == 1 ? Visibility.Visible : Visibility.Collapsed;
        StepOptions.Visibility = _step == 2 ? Visibility.Visible : Visibility.Collapsed;
        StepInstalling.Visibility = _step == 3 ? Visibility.Visible : Visibility.Collapsed;
        StepDone.Visibility = _step == 4 ? Visibility.Visible : Visibility.Collapsed;
        StepUninstall.Visibility = Visibility.Collapsed;

        BackBtn.Visibility = _step == 2 ? Visibility.Visible : Visibility.Collapsed;
        StepIndicatorText.Text = $"Step {_step} of 4";
        StepProgressFill.Width = _step * 43;

        ActionBtn.IsEnabled = _step != 3;
        ActionBtn.Content = _step switch
        {
            1 => "Continue",
            2 => "Install",
            3 => "Installing...",
            _ => "Finish",
        };
    }

    private async void ActionBtn_Click(object sender, RoutedEventArgs e)
    {
        if (_isUninstall)
        {
            var installDir = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
            InstallerEngine.Uninstall(installDir, RemoveLocalDataCheck.IsChecked == true);
            Close();
            return;
        }

        if (_step == 1)
        {
            _step = 2;
            UpdateStepView();
            return;
        }

        if (_step == 2)
        {
            if (!InstallerEngine.HasEmbeddedPayload())
            {
                MessageBox.Show(
                    this,
                    "This setup binary does not have an embedded app payload yet.\nRun desktop\\scripts\\build-desktop.ps1 to generate a complete AtriumSetup-win-x64.exe.",
                    "Payload missing",
                    MessageBoxButton.OK,
                    MessageBoxImage.Warning);
                return;
            }

            var chosenDir = InstallPathBox.Text.Trim();
            if (string.IsNullOrWhiteSpace(chosenDir))
            {
                MessageBox.Show(this, "Please enter a valid installation folder.", "Invalid folder", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            _step = 3;
            UpdateStepView();

            var options = new InstallOptions
            {
                InstallDirectory = chosenDir,
                CreateDesktopShortcut = DesktopShortcutCheck.IsChecked == true,
                CreateStartMenuShortcut = StartMenuShortcutCheck.IsChecked == true,
            };

            var progress = new Progress<(int Percent, string Status)>(p =>
            {
                InstallProgressBar.Value = p.Percent;
                InstallStatusText.Text = p.Status;
            });

            try
            {
                await InstallerEngine.InstallAsync(options, progress);
                _step = 4;
                UpdateStepView();
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, ex.Message, "Installation failed", MessageBoxButton.OK, MessageBoxImage.Error);
                _step = 2;
                UpdateStepView();
            }
            return;
        }

        if (_step == 4)
        {
            if (LaunchAfterInstallCheck.IsChecked == true)
            {
                InstallerEngine.LaunchApp(InstallPathBox.Text.Trim());
            }
            Close();
        }
    }

    private void BackBtn_Click(object sender, RoutedEventArgs e)
    {
        if (_step == 2)
        {
            _step = 1;
            UpdateStepView();
        }
    }

    private void DownloadWebViewBtn_Click(object sender, RoutedEventArgs e)
    {
        InstallerEngine.OpenWebView2DownloadPage();
    }

    private void MinimizeBtn_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;

    private void CloseBtn_Click(object sender, RoutedEventArgs e)
    {
        if (_step == 3) return;
        Close();
    }

    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed)
        {
            DragMove();
        }
    }
}
