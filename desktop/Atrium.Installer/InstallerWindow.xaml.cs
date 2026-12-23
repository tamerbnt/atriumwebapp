using System.IO;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using Microsoft.Win32;

namespace Atrium.Installer;

public partial class InstallerWindow : Window
{
    private enum ViewState
    {
        Welcome,
        Options,
        Installing,
        Done,
        Uninstall,
    }

    private readonly bool _isUninstall;
    private ViewState _state = ViewState.Welcome;
    private Storyboard? _pulseStoryboard;

    public InstallerWindow(bool isUninstall)
    {
        InitializeComponent();
        _isUninstall = isUninstall;
        InstallPathBox.Text = InstallerEngine.DefaultInstallDir;

        if (_isUninstall)
        {
            TransitionTo(ViewState.Uninstall, animate: false);
        }
        else
        {
            CheckRuntime();
            TransitionTo(ViewState.Welcome, animate: false);
        }
    }

    private void CheckRuntime()
    {
        WebViewWarningCard.Visibility = InstallerEngine.IsWebView2Installed()
            ? Visibility.Collapsed
            : Visibility.Visible;
    }

    private void TransitionTo(ViewState next, bool animate = true)
    {
        _state = next;

        StepWelcome.Visibility = next == ViewState.Welcome ? Visibility.Visible : Visibility.Collapsed;
        StepOptions.Visibility = next == ViewState.Options ? Visibility.Visible : Visibility.Collapsed;
        StepInstalling.Visibility = next == ViewState.Installing ? Visibility.Visible : Visibility.Collapsed;
        StepDone.Visibility = next == ViewState.Done ? Visibility.Visible : Visibility.Collapsed;
        StepUninstall.Visibility = next == ViewState.Uninstall ? Visibility.Visible : Visibility.Collapsed;

        HeaderBrand.Opacity = next == ViewState.Options ? 1 : 0;
        CloseBtn.IsEnabled = next != ViewState.Installing;

        switch (next)
        {
            case ViewState.Welcome:
                SecondaryActionBtn.Visibility = Visibility.Visible;
                SecondaryActionBtn.Content = "Customize…";
                PrimaryActionBtn.Visibility = Visibility.Visible;
                PrimaryActionBtn.IsEnabled = true;
                PrimaryActionBtn.Style = (Style)FindResource("PrimaryBtn");
                PrimaryActionBtn.Content = "Install";
                StopPulse();
                break;

            case ViewState.Options:
                SecondaryActionBtn.Visibility = Visibility.Visible;
                SecondaryActionBtn.Content = "Back";
                PrimaryActionBtn.Visibility = Visibility.Visible;
                PrimaryActionBtn.IsEnabled = true;
                PrimaryActionBtn.Style = (Style)FindResource("PrimaryBtn");
                PrimaryActionBtn.Content = "Install";
                StopPulse();
                break;

            case ViewState.Installing:
                SecondaryActionBtn.Visibility = Visibility.Collapsed;
                PrimaryActionBtn.Visibility = Visibility.Collapsed;
                StartPulse();
                break;

            case ViewState.Done:
                SecondaryActionBtn.Visibility = Visibility.Collapsed;
                PrimaryActionBtn.Visibility = Visibility.Visible;
                PrimaryActionBtn.IsEnabled = true;
                PrimaryActionBtn.Style = (Style)FindResource("PrimaryBtn");
                UpdateDoneButtonLabel();
                StopPulse();
                break;

            case ViewState.Uninstall:
                SecondaryActionBtn.Visibility = Visibility.Visible;
                SecondaryActionBtn.Content = "Cancel";
                PrimaryActionBtn.Visibility = Visibility.Visible;
                PrimaryActionBtn.IsEnabled = true;
                PrimaryActionBtn.Style = (Style)FindResource("DangerBtn");
                PrimaryActionBtn.Content = "Uninstall";
                StopPulse();
                break;
        }

        if (animate)
        {
            var (panel, transform) = next switch
            {
                ViewState.Welcome => ((UIElement)StepWelcome, WelcomeTy),
                ViewState.Options => (StepOptions, OptionsTy),
                ViewState.Installing => (StepInstalling, InstallingTy),
                ViewState.Done => (StepDone, DoneTy),
                _ => (StepUninstall, UninstallTy),
            };

            panel.Opacity = 0;
            transform.Y = 10;

            var ease = new CubicEase { EasingMode = EasingMode.EaseOut };
            var dur = TimeSpan.FromMilliseconds(220);

            panel.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, dur) { EasingFunction = ease });
            transform.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(10, 0, dur) { EasingFunction = ease });
        }
    }

    private void UpdateDoneButtonLabel()
    {
        if (_state != ViewState.Done) return;
        PrimaryActionBtn.Content = LaunchAfterInstallCheck.IsChecked == true ? "Open Atrium" : "Done";
    }

    private void StartPulse()
    {
        if (_pulseStoryboard is not null) return;
        var sx = new DoubleAnimation(1.0, 1.045, TimeSpan.FromSeconds(1.1))
        {
            AutoReverse = true,
            RepeatBehavior = RepeatBehavior.Forever,
            EasingFunction = new SineEase { EasingMode = EasingMode.EaseInOut },
        };
        var sy = sx.Clone();
        Storyboard.SetTarget(sx, InstallingPulseScale);
        Storyboard.SetTargetProperty(sx, new PropertyPath(ScaleTransform.ScaleXProperty));
        Storyboard.SetTarget(sy, InstallingPulseScale);
        Storyboard.SetTargetProperty(sy, new PropertyPath(ScaleTransform.ScaleYProperty));

        _pulseStoryboard = new Storyboard();
        _pulseStoryboard.Children.Add(sx);
        _pulseStoryboard.Children.Add(sy);
        _pulseStoryboard.Begin();
    }

    private void StopPulse()
    {
        _pulseStoryboard?.Stop();
        _pulseStoryboard = null;
        InstallingPulseScale.ScaleX = 1;
        InstallingPulseScale.ScaleY = 1;
    }

    private async Task RunInstallAsync()
    {
        if (!InstallerEngine.HasEmbeddedPayload())
        {
            MessageBox.Show(
                this,
                "This setup binary does not include an embedded app payload yet.\nRun desktop\\scripts\\build-desktop.ps1 to generate AtriumSetup-win-x64.exe.",
                "Payload missing",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
            return;
        }

        var chosenDir = InstallPathBox.Text.Trim();
        if (string.IsNullOrWhiteSpace(chosenDir))
        {
            MessageBox.Show(this, "Choose a valid installation folder.", "Invalid folder", MessageBoxButton.OK, MessageBoxImage.Warning);
            TransitionTo(ViewState.Options);
            return;
        }

        TransitionTo(ViewState.Installing);
        InstallProgressBar.Value = 0;
        InstallStatusText.Text = "Preparing…";

        var options = new InstallOptions
        {
            InstallDirectory = chosenDir,
            CreateDesktopShortcut = DesktopShortcutCheck.IsChecked == true,
            CreateStartMenuShortcut = StartMenuShortcutCheck.IsChecked == true,
        };

        var progress = new Progress<(int Percent, string Status)>(p =>
        {
            var anim = new DoubleAnimation(p.Percent, TimeSpan.FromMilliseconds(180))
            {
                EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut },
            };
            InstallProgressBar.BeginAnimation(System.Windows.Controls.Primitives.RangeBase.ValueProperty, anim);
            InstallStatusText.Text = p.Status;
        });

        try
        {
            await InstallerEngine.InstallAsync(options, progress);
            await Task.Delay(260);
            TransitionTo(ViewState.Done);
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, ex.Message, "Installation failed", MessageBoxButton.OK, MessageBoxImage.Error);
            TransitionTo(ViewState.Options);
        }
    }

    private async void PrimaryActionBtn_Click(object sender, RoutedEventArgs e)
    {
        if (_state == ViewState.Uninstall)
        {
            var installDir = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
            InstallerEngine.Uninstall(installDir, RemoveLocalDataCheck.IsChecked == true);
            Close();
            return;
        }

        if (_state == ViewState.Welcome || _state == ViewState.Options)
        {
            await RunInstallAsync();
            return;
        }

        if (_state == ViewState.Done)
        {
            if (LaunchAfterInstallCheck.IsChecked == true)
            {
                InstallerEngine.LaunchApp(InstallPathBox.Text.Trim());
            }
            Close();
        }
    }

    private void SecondaryActionBtn_Click(object sender, RoutedEventArgs e)
    {
        switch (_state)
        {
            case ViewState.Welcome:
                TransitionTo(ViewState.Options);
                break;
            case ViewState.Options:
                TransitionTo(ViewState.Welcome);
                break;
            case ViewState.Uninstall:
                Close();
                break;
        }
    }

    private void BrowseBtn_Click(object sender, RoutedEventArgs e)
    {
        var dialog = new OpenFolderDialog
        {
            Title = "Choose install folder",
            InitialDirectory = Directory.Exists(InstallPathBox.Text)
                ? InstallPathBox.Text
                : Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        };
        if (dialog.ShowDialog(this) == true && !string.IsNullOrWhiteSpace(dialog.FolderName))
        {
            InstallPathBox.Text = dialog.FolderName;
        }
    }

    private void LaunchCheck_Changed(object sender, RoutedEventArgs e) => UpdateDoneButtonLabel();

    private void DownloadWebViewBtn_Click(object sender, RoutedEventArgs e) =>
        InstallerEngine.OpenWebView2DownloadPage();

    private void MinimizeBtn_Click(object sender, RoutedEventArgs e) =>
        WindowState = WindowState.Minimized;

    private void CloseBtn_Click(object sender, RoutedEventArgs e)
    {
        if (_state == ViewState.Installing) return;
        Close();
    }

    private void Window_KeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Escape && _state != ViewState.Installing)
        {
            if (_state == ViewState.Options)
            {
                TransitionTo(ViewState.Welcome);
            }
            else
            {
                Close();
            }
        }
        else if (e.Key == Key.Enter &&
                 (_state == ViewState.Welcome || _state == ViewState.Done))
        {
            PrimaryActionBtn_Click(sender, e);
        }
    }

    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed)
        {
            DragMove();
        }
    }
}
