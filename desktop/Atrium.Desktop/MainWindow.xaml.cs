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
    private const int WmNcLButtonDown = 0x00A1;
    private const int HtCaption = 0x0002;
    private const uint MonitorDefaultToNearest = 0x00000002;

    private readonly string _userDataFolder;
    private readonly string _distPath;
    private CoreWebView2Environment? _environment;
    private DesktopBridge? _bridge;
    private NetworkStatusService? _networkStatus;
    private UpdateService? _updateService;
    private UpdateStateSnapshot _lastUpdateState = new(UpdatePhase.Idle);
    private bool _isInitializing;
    private bool _splashDismissed;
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

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    public void StartNativeDrag()
    {
        var handle = new WindowInteropHelper(this).Handle;
        if (handle == IntPtr.Zero) return;
        ReleaseCapture();
        SendMessage(handle, WmNcLButtonDown, new IntPtr(HtCaption), IntPtr.Zero);
    }

    private void SplashOverlay_MouseLeftButtonDown(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        if (e.ChangedButton == System.Windows.Input.MouseButton.Left)
        {
            DragMove();
        }
    }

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
        // Window background & splash match Atrium --app directly so there is never a white/black flash.
        if (isDark)
        {
            var appBg = new SolidColorBrush(Color.FromRgb(0x00, 0x00, 0x00));
            var muted = new SolidColorBrush(Color.FromRgb(0xA8, 0xA0, 0x98));

            Background = appBg;
            RootGrid.Background = appBg;
            SplashOverlay.Background = appBg;
            SplashTitleText.Foreground = Brushes.White;
            SplashStatusText.Foreground = muted;
            SplashProgress.Background = new SolidColorBrush(Color.FromRgb(0x22, 0x22, 0x22));
            SplashProgress.Foreground = new SolidColorBrush(Color.FromRgb(0xE8, 0x64, 0x3F));
            WebView.DefaultBackgroundColor = System.Drawing.Color.Black;
        }
        else
        {
            var appBg = new SolidColorBrush(Color.FromRgb(0xF3, 0xED, 0xE7));
            var ink = new SolidColorBrush(Color.FromRgb(0x17, 0x13, 0x0F));
            var muted = new SolidColorBrush(Color.FromRgb(0x5A, 0x50, 0x47));

            Background = appBg;
            RootGrid.Background = appBg;
            SplashOverlay.Background = appBg;
            SplashTitleText.Foreground = ink;
            SplashStatusText.Foreground = muted;
            SplashProgress.Background = new SolidColorBrush(Color.FromRgb(0xE5, 0xDD, 0xD5));
            SplashProgress.Foreground = new SolidColorBrush(Color.FromRgb(0xC9, 0x46, 0x1F));
            WebView.DefaultBackgroundColor = System.Drawing.Color.FromArgb(0xF3, 0xED, 0xE7);
        }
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

    private static object ToUpdatePayload(UpdateStateSnapshot state) => new
    {
        phase = state.Phase switch
        {
            UpdatePhase.Checking => "checking",
            UpdatePhase.Downloading => "downloading",
            UpdatePhase.Ready => "ready",
            _ => "idle",
        },
        version = state.Version,
        percent = state.Percent,
        releaseNotes = state.ReleaseNotes,
        lastError = state.LastError,
        lastCheckedAt = state.LastCheckedAt,
    };

    public object GetUpdateStatePayload() => ToUpdatePayload(_lastUpdateState);

    public bool CheckForUpdatesNow() => _updateService?.CheckNow() == true;

    public bool InstallPendingUpdate() => _updateService?.ApplyAndRestart() == true;

    private void OnUpdateStateChanged(UpdateStateSnapshot state)
    {
        _lastUpdateState = state;
        _bridge?.EmitEvent("update:state-changed", ToUpdatePayload(state));
    }

    private void CloseBtn_Click(object sender, RoutedEventArgs e) => Close();

    private void MainWindow_StateChanged(object? sender, EventArgs e)
    {
        // WM_GETMINMAXINFO keeps maximized bounds strictly above the taskbar with zero overflow.
        RootGrid.Margin = new Thickness(0);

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
