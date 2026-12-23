using System.IO;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using Atrium.Desktop.Bridge;
using Atrium.Desktop.Services;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Atrium.Desktop;

public partial class MainWindow : Window
{
    private const string VirtualHost = "app.local";
    private const string AppOrigin = "https://app.local";
    private const string AppEntryUrl = "https://app.local/index.html";
    private const int WmGetMinMaxInfo = 0x0024;
    private const uint MonitorDefaultToNearest = 0x00000002;

    private readonly string _userDataFolder;
    private readonly string _distPath;
    private CoreWebView2Environment? _environment;
    private DesktopBridge? _bridge;
    private NetworkStatusService? _networkStatus;
    private UpdateService? _updateService;
    private Storyboard? _updateSpinnerSb;
    private bool _isInitializing;
    private bool _splashDismissed;
    private bool _isDarkTheme;
    private string _activeOrigin = AppOrigin;

    public MainWindow()
    {
        InitializeComponent();

        _userDataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Atrium",
            "WebView2");

        _distPath = Path.Combine(AppContext.BaseDirectory, "dist");

        ApplyTheme(DetectSystemPrefersDark());
        UpdateNetworkPill(NetworkStatusService.IsCurrentlyOnline());

        SourceInitialized += MainWindow_SourceInitialized;
        Loaded += MainWindow_Loaded;
        StateChanged += MainWindow_StateChanged;
        Closed += MainWindow_Closed;
    }

    private void MainWindow_SourceInitialized(object? sender, EventArgs e)
    {
        // Fix WindowChrome + WindowStyle=None maximize overflow behind the Windows taskbar (multi-monitor & DPI safe).
        var handle = new WindowInteropHelper(this).Handle;
        HwndSource.FromHwnd(handle)?.AddHook(WndProc);
    }

    private static IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == WmGetMinMaxInfo)
        {
            WmGetMinMaxInfoProc(hwnd, lParam);
            handled = true;
        }
        return IntPtr.Zero;
    }

    private static void WmGetMinMaxInfoProc(IntPtr hwnd, IntPtr lParam)
    {
        var mmi = Marshal.PtrToStructure<MINMAXINFO>(lParam);
        var monitor = MonitorFromWindow(hwnd, MonitorDefaultToNearest);
        if (monitor != IntPtr.Zero)
        {
            var monitorInfo = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
            if (GetMonitorInfo(monitor, ref monitorInfo))
            {
                var rcWork = monitorInfo.rcWork;
                var rcMonitor = monitorInfo.rcMonitor;
                mmi.ptMaxPosition.x = Math.Abs(rcWork.left - rcMonitor.left);
                mmi.ptMaxPosition.y = Math.Abs(rcWork.top - rcMonitor.top);
                mmi.ptMaxSize.x = Math.Abs(rcWork.right - rcWork.left);
                mmi.ptMaxSize.y = Math.Abs(rcWork.bottom - rcWork.top);
            }
        }
        Marshal.StructureToPtr(mmi, lParam, true);
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int x; public int y; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MINMAXINFO
    {
        public POINT ptReserved;
        public POINT ptMaxSize;
        public POINT ptMaxPosition;
        public POINT ptMinTrackSize;
        public POINT ptMaxTrackSize;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT { public int left; public int top; public int right; public int bottom; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MONITORINFO
    {
        public int cbSize;
        public RECT rcMonitor;
        public RECT rcWork;
        public int dwFlags;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

    [DllImport("user32.dll")]
    private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

    public void BringToFront()
    {
        if (WindowState == WindowState.Minimized)
        {
            WindowState = WindowState.Normal;
        }
        Activate();
        Topmost = true;
        Topmost = false;
        Focus();
    }

    public void DismissSplash()
    {
        if (_splashDismissed) return;
        _splashDismissed = true;

        var fade = new DoubleAnimation(1.0, 0.0, TimeSpan.FromMilliseconds(180))
        {
            EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut },
        };
        fade.Completed += (_, _) =>
        {
            SplashOverlay.IsHitTestVisible = false;
            SplashOverlay.Visibility = Visibility.Collapsed;
        };
        SplashOverlay.BeginAnimation(OpacityProperty, fade);
    }

    public void ApplyTheme(bool isDark)
    {
        _isDarkTheme = isDark;
        // Seamless: title bar matches Atrium --app directly (zero seam above sidebar/content).
        if (isDark)
        {
            var appBg = new SolidColorBrush(Color.FromRgb(0x00, 0x00, 0x00));
            var ink = new SolidColorBrush(Color.FromRgb(0xEA, 0xE4, 0xDE));
            var muted = new SolidColorBrush(Color.FromRgb(0xA8, 0xA0, 0x98));

            Background = appBg;
            RootGrid.Background = appBg;
            TitleBarBorder.Background = appBg;
            TitleBarAppText.Foreground = ink;
            MinBtn.Style = (Style)FindResource("CaptionBtnDark");
            MaxBtn.Style = (Style)FindResource("CaptionBtnDark");
            SplashOverlay.Background = appBg;
            SplashTitleText.Foreground = Brushes.White;
            SplashStatusText.Foreground = muted;
            SplashProgress.Background = new SolidColorBrush(Color.FromRgb(0x22, 0x22, 0x22));
            SplashProgress.Foreground = new SolidColorBrush(Color.FromRgb(0xE8, 0x64, 0x3F));
            UpdateStatusPill.Background = new SolidColorBrush(Color.FromArgb(0x1E, 0xFF, 0xFF, 0xFF));
            UpdateStatusText.Foreground = new SolidColorBrush(Color.FromRgb(0xD6, 0xCE, 0xC6));
            UpdateSpinnerTrack.Stroke = new SolidColorBrush(Color.FromArgb(0x40, 0xFF, 0xFF, 0xFF));
            WebView.DefaultBackgroundColor = System.Drawing.Color.Black;
        }
        else
        {
            var appBg = new SolidColorBrush(Color.FromRgb(0xF3, 0xED, 0xE7));
            var ink = new SolidColorBrush(Color.FromRgb(0x17, 0x13, 0x0F));
            var muted = new SolidColorBrush(Color.FromRgb(0x5A, 0x50, 0x47));

            Background = appBg;
            RootGrid.Background = appBg;
            TitleBarBorder.Background = appBg;
            TitleBarAppText.Foreground = ink;
            MinBtn.Style = (Style)FindResource("CaptionBtn");
            MaxBtn.Style = (Style)FindResource("CaptionBtn");
            SplashOverlay.Background = appBg;
            SplashTitleText.Foreground = ink;
            SplashStatusText.Foreground = muted;
            SplashProgress.Background = new SolidColorBrush(Color.FromRgb(0xE5, 0xDD, 0xD5));
            SplashProgress.Foreground = new SolidColorBrush(Color.FromRgb(0xC9, 0x46, 0x1F));
            UpdateStatusPill.Background = new SolidColorBrush(Color.FromArgb(0x12, 0x17, 0x13, 0x0F));
            UpdateStatusText.Foreground = muted;
            UpdateSpinnerTrack.Stroke = new SolidColorBrush(Color.FromArgb(0x33, 0x17, 0x13, 0x0F));
            WebView.DefaultBackgroundColor = System.Drawing.Color.FromArgb(0xF3, 0xED, 0xE7);
        }
        UpdateNetworkPill(NetworkStatusService.IsCurrentlyOnline());
    }

    private void UpdateNetworkPill(bool isOnline)
    {
        Dispatcher.InvokeAsync(() =>
        {
            if (isOnline)
            {
                NetworkDot.Fill = new SolidColorBrush(Color.FromRgb(0x10, 0xB9, 0x81));
                NetworkPill.Background = new SolidColorBrush(Color.FromArgb(0x18, 0x10, 0xB9, 0x81));
                NetworkText.Foreground = _isDarkTheme
                    ? new SolidColorBrush(Color.FromRgb(0x6E, 0xE7, 0xB7))
                    : new SolidColorBrush(Color.FromRgb(0x09, 0x6B, 0x40));
                NetworkText.Text = "Online";
            }
            else
            {
                NetworkDot.Fill = new SolidColorBrush(Color.FromRgb(0xF5, 0x9E, 0x0B));
                NetworkPill.Background = new SolidColorBrush(Color.FromArgb(0x1F, 0xF5, 0x9E, 0x0B));
                NetworkText.Foreground = _isDarkTheme
                    ? new SolidColorBrush(Color.FromRgb(0xFC, 0xD3, 0x4D))
                    : new SolidColorBrush(Color.FromRgb(0x92, 0x40, 0x0E));
                NetworkText.Text = "Offline";
            }
        });
    }

    private static bool DetectSystemPrefersDark()
    {
        try
        {
            using var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(
                @"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize");
            if (key?.GetValue("AppsUseLightTheme") is int value)
            {
                return value == 0;
            }
        }
        catch { /* ignore */ }
        return false;
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        if (_isInitializing) return;
        _isInitializing = true;

        try
        {
            var runtimeVersion = WebView2RuntimeService.GetInstalledVersion();
            if (runtimeVersion is null)
            {
                ShowFatalError(
                    "Microsoft Edge WebView2 Runtime is required",
                    "Please install the Evergreen WebView2 Runtime from Microsoft and relaunch Atrium.");
                return;
            }

            Directory.CreateDirectory(_userDataFolder);

            var options = new CoreWebView2EnvironmentOptions
            {
                AdditionalBrowserArguments =
                    "--enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist --disable-features=msWebOOUI,msPdfOOUI,Translate",
            };

            _environment = await CoreWebView2Environment.CreateAsync(
                browserExecutableFolder: null,
                userDataFolder: _userDataFolder,
                options: options);

            await WebView.EnsureCoreWebView2Async(_environment);
            ConfigureCoreWebView(WebView.CoreWebView2);

            var targetUrl = ResolveStartupUrl();
            _activeOrigin = new Uri(targetUrl).GetLeftPart(UriPartial.Authority);

            _bridge = new DesktopBridge(this, WebView.CoreWebView2, _userDataFolder, _activeOrigin);
            _networkStatus = new NetworkStatusService(isOnline =>
            {
                UpdateNetworkPill(isOnline);
                _bridge?.EmitEvent("network:status-changed", new { isOnline });
            });

            _updateService = new UpdateService(OnUpdateStateChanged);
            _updateService.StartBackgroundCheck(delayMs: 2000);

            if (targetUrl.StartsWith(AppOrigin, StringComparison.OrdinalIgnoreCase))
            {
                if (!Directory.Exists(_distPath) || !File.Exists(Path.Combine(_distPath, "index.html")))
                {
                    ShowFatalError(
                        "Application files are missing",
                        $"Expected bundled UI at '{_distPath}\\index.html'. Run 'npm run build:desktop' and rebuild.");
                    return;
                }

                WebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    VirtualHost,
                    _distPath,
                    CoreWebView2HostResourceAccessKind.Allow);

                WebView.CoreWebView2.AddWebResourceRequestedFilter(
                    $"{AppOrigin}/*",
                    CoreWebView2WebResourceContext.Document);
                WebView.CoreWebView2.WebResourceRequested += OnLocalDocumentRequested;
            }

            WebView.CoreWebView2.NavigationCompleted += OnNavigationCompleted;
            WebView.CoreWebView2.NavigationStarting += OnNavigationStarting;
            WebView.CoreWebView2.NewWindowRequested += OnNewWindowRequested;

            WebView.CoreWebView2.Navigate(targetUrl);
        }
        catch (Exception ex)
        {
            ShowFatalError("Failed to initialize Atrium Desktop", ex.Message);
        }
    }

    private static string ResolveStartupUrl()
    {
#if DEBUG
        var devUrl = Environment.GetEnvironmentVariable("ATRIUM_DEV_URL")?.Trim();
        if (!string.IsNullOrWhiteSpace(devUrl) &&
            Uri.TryCreate(devUrl, UriKind.Absolute, out var parsed) &&
            (parsed.Scheme == Uri.UriSchemeHttp || parsed.Scheme == Uri.UriSchemeHttps) &&
            (parsed.Host == "localhost" || parsed.Host == "127.0.0.1"))
        {
            return devUrl;
        }
#endif
        return AppEntryUrl;
    }

    private static void ConfigureCoreWebView(CoreWebView2 core)
    {
        var s = core.Settings;
        s.IsScriptEnabled = true;
        s.AreDefaultScriptDialogsEnabled = true;
        s.IsWebMessageEnabled = true;
        s.IsStatusBarEnabled = false;
        s.IsSwipeNavigationEnabled = false;
        s.AreHostObjectsAllowed = false;

#if DEBUG
        s.AreDevToolsEnabled = true;
        s.AreDefaultContextMenusEnabled = true;
        s.AreBrowserAcceleratorKeysEnabled = true;
#else
        s.AreDevToolsEnabled = false;
        s.AreDefaultContextMenusEnabled = false;
        s.AreBrowserAcceleratorKeysEnabled = false;
#endif
    }

    private void OnLocalDocumentRequested(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        if (!string.Equals(e.Request.Method, "GET", StringComparison.OrdinalIgnoreCase)) return;
        if (!Uri.TryCreate(e.Request.Uri, UriKind.Absolute, out var uri)) return;
        if (!string.Equals(uri.Host, VirtualHost, StringComparison.OrdinalIgnoreCase)) return;

        var relativePath = uri.AbsolutePath.TrimStart('/');
        if (string.IsNullOrEmpty(relativePath) || string.Equals(relativePath, "index.html", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        if (Path.HasExtension(relativePath) || relativePath.Contains("..", StringComparison.Ordinal))
        {
            return;
        }

        var indexPath = Path.Combine(_distPath, "index.html");
        if (!File.Exists(indexPath) || _environment is null) return;

        var stream = File.OpenRead(indexPath);
        e.Response = _environment.CreateWebResourceResponse(
            stream,
            200,
            "OK",
            "Content-Type: text/html; charset=utf-8");
    }

    private async void OnNavigationCompleted(object? sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        // Primary dismiss happens via app.ready from React after its first 2 painted frames.
        // Safety fallback ensures the splash never hangs if an unexpected error occurs during boot.
        await Task.Delay(2500);
        DismissSplash();
    }

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri)) return;

        if (string.Equals(uri.Scheme, "about", StringComparison.OrdinalIgnoreCase)) return;
        if (string.Equals(uri.GetLeftPart(UriPartial.Authority), _activeOrigin, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        if (IsApprovedOAuthHost(uri.Host))
        {
            return;
        }

        e.Cancel = true;
        DesktopBridge.TryOpenSafeExternalUrl(e.Uri);
    }

    private void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        var requestedUri = e.Uri ?? string.Empty;

        if (string.Equals(e.Name, "atrium_oauth_popup", StringComparison.OrdinalIgnoreCase) ||
            (Uri.TryCreate(requestedUri, UriKind.Absolute, out var parsed) && IsApprovedOAuthHost(parsed.Host)))
        {
            var deferral = e.GetDeferral();
            Dispatcher.InvokeAsync(async () =>
            {
                try
                {
                    if (_environment is null)
                    {
                        e.Handled = true;
                        return;
                    }

                    var popupWindow = new Window
                    {
                        Title = "Sign in — Atrium",
                        Width = 500,
                        Height = 660,
                        Owner = this,
                        WindowStartupLocation = WindowStartupLocation.CenterOwner,
                        Background = Background,
                    };

                    var popupWebView = new WebView2();
                    popupWindow.Content = popupWebView;
                    popupWindow.Closed += (_, _) => popupWebView.Dispose();
                    popupWindow.Show();

                    await popupWebView.EnsureCoreWebView2Async(_environment);
                    popupWebView.CoreWebView2.Settings.AreHostObjectsAllowed = false;
                    popupWebView.CoreWebView2.Settings.IsWebMessageEnabled = false;
                    popupWebView.CoreWebView2.Settings.IsStatusBarEnabled = false;
                    popupWebView.CoreWebView2.WindowCloseRequested += (_, _) => popupWindow.Close();

                    if (_activeOrigin == AppOrigin && Directory.Exists(_distPath))
                    {
                        popupWebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                            VirtualHost,
                            _distPath,
                            CoreWebView2HostResourceAccessKind.Allow);
                    }

                    e.NewWindow = popupWebView.CoreWebView2;
                    e.Handled = true;
                }
                catch
                {
                    e.Handled = true;
                }
                finally
                {
                    deferral.Complete();
                }
            });
            return;
        }

        e.Handled = true;
        DesktopBridge.TryOpenSafeExternalUrl(requestedUri);
    }

    private static bool IsApprovedOAuthHost(string host)
    {
        if (string.IsNullOrWhiteSpace(host)) return false;
        var h = host.ToLowerInvariant();
        return h == "accounts.google.com" ||
               h.EndsWith(".google.com", StringComparison.Ordinal) ||
               h.EndsWith(".supabase.co", StringComparison.Ordinal) ||
               h == VirtualHost;
    }

    private void OnUpdateStateChanged(UpdateStateSnapshot state)
    {
        Dispatcher.InvokeAsync(() =>
        {
            switch (state.Phase)
            {
                case UpdatePhase.Checking:
                    UpdateInstallBtn.Visibility = Visibility.Collapsed;
                    UpdateStatusPill.Visibility = Visibility.Visible;
                    UpdateStatusText.Text = "Checking for updates…";
                    StartUpdateSpinner();
                    break;

                case UpdatePhase.Downloading:
                    UpdateInstallBtn.Visibility = Visibility.Collapsed;
                    UpdateStatusPill.Visibility = Visibility.Visible;
                    UpdateStatusText.Text = state.Percent > 0
                        ? $"Downloading {state.Percent}%…"
                        : "Downloading update…";
                    StartUpdateSpinner();
                    break;

                case UpdatePhase.Ready:
                    StopUpdateSpinner();
                    UpdateStatusPill.Visibility = Visibility.Collapsed;
                    UpdateInstallBtnText.Text = string.IsNullOrWhiteSpace(state.Version)
                        ? "Install"
                        : $"Install v{state.Version}";
                    UpdateInstallBtn.ToolTip = string.IsNullOrWhiteSpace(state.Version)
                        ? "Install update and reload Atrium"
                        : $"Install Atrium v{state.Version} and reload";
                    UpdateInstallBtn.Visibility = Visibility.Visible;
                    break;

                case UpdatePhase.Idle:
                default:
                    StopUpdateSpinner();
                    UpdateStatusPill.Visibility = Visibility.Collapsed;
                    UpdateInstallBtn.Visibility = Visibility.Collapsed;
                    break;
            }
        });
    }

    private void StartUpdateSpinner()
    {
        if (_updateSpinnerSb is not null) return;
        var anim = new DoubleAnimation(0, 360, TimeSpan.FromMilliseconds(900))
        {
            RepeatBehavior = RepeatBehavior.Forever,
        };
        Storyboard.SetTarget(anim, UpdateSpinnerRotate);
        Storyboard.SetTargetProperty(anim, new PropertyPath(RotateTransform.AngleProperty));
        _updateSpinnerSb = new Storyboard();
        _updateSpinnerSb.Children.Add(anim);
        _updateSpinnerSb.Begin();
    }

    private void StopUpdateSpinner()
    {
        _updateSpinnerSb?.Stop();
        _updateSpinnerSb = null;
        UpdateSpinnerRotate.Angle = 0;
    }

    private void UpdateInstallBtn_Click(object sender, RoutedEventArgs e)
    {
        UpdateInstallBtn.IsEnabled = false;
        UpdateInstallBtnText.Text = "Installing…";
        if (_updateService?.ApplyAndRestart() != true)
        {
            UpdateInstallBtn.IsEnabled = true;
            UpdateInstallBtnText.Text = "Install";
        }
    }

    private void MinBtn_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;

    private void MaxBtn_Click(object sender, RoutedEventArgs e)
    {
        WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    }

    private void CloseBtn_Click(object sender, RoutedEventArgs e) => Close();

    private void MainWindow_StateChanged(object? sender, EventArgs e)
    {
        var isMax = WindowState == WindowState.Maximized;
        // WM_GETMINMAXINFO now keeps maximized bounds strictly above the taskbar with zero overflow.
        RootGrid.Margin = new Thickness(0);
        MaxGlyphSingle.Visibility = isMax ? Visibility.Collapsed : Visibility.Visible;
        MaxGlyphRestore.Visibility = isMax ? Visibility.Visible : Visibility.Collapsed;
        MaxBtn.ToolTip = isMax ? "Restore" : "Maximize";

        var state = WindowState switch
        {
            WindowState.Minimized => "minimized",
            WindowState.Maximized => "maximized",
            _ => "normal",
        };
        _bridge?.EmitEvent("window:state-changed", new { state });
    }

    private void MainWindow_Closed(object? sender, EventArgs e)
    {
        StopUpdateSpinner();
        _updateService?.Dispose();
        _networkStatus?.Dispose();
        _bridge?.Dispose();
        WebView.Dispose();
    }

    private void ShowFatalError(string title, string message)
    {
        SplashOverlay.Opacity = 1;
        SplashOverlay.IsHitTestVisible = true;
        SplashOverlay.Visibility = Visibility.Visible;
        SplashStatusText.Text = message;
        MessageBox.Show(this, message, title, MessageBoxButton.OK, MessageBoxImage.Error);
    }
}
