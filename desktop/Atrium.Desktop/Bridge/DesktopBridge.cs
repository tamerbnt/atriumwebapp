using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text.Json;
using System.Windows;
using Atrium.Desktop.Services;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace Atrium.Desktop.Bridge;

public sealed class DesktopBridge : IDisposable
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
    };

    private readonly Window _ownerWindow;
    private readonly CoreWebView2 _webView;
    private readonly string _dataFolder;
    private readonly string _allowedOriginPrefix;
    private readonly ConcurrentDictionary<string, CancellationTokenSource> _inFlight = new();

    public DesktopBridge(Window ownerWindow, CoreWebView2 webView, string dataFolder, string allowedOriginPrefix)
    {
        _ownerWindow = ownerWindow;
        _webView = webView;
        _dataFolder = dataFolder;
        _allowedOriginPrefix = allowedOriginPrefix.TrimEnd('/') + "/";

        _webView.WebMessageReceived += OnWebMessageReceived;
    }

    public void EmitEvent(string eventName, object? payload)
    {
        if (string.IsNullOrWhiteSpace(eventName)) return;
        _ownerWindow.Dispatcher.InvokeAsync(() =>
        {
            try
            {
                var envelope = new BridgeEventEnvelope
                {
                    Event = eventName,
                    Payload = payload,
                };
                var json = JsonSerializer.Serialize(envelope, JsonOptions);
                _webView.PostWebMessageAsJson(json);
            }
            catch
            {
                // Ignore if WebView2 is closing/disposed.
            }
        });
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        // Security: Reject messages from any origin other than the trusted app origin.
        var source = e.Source ?? string.Empty;
        if (!source.StartsWith(_allowedOriginPrefix, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(source.TrimEnd('/'), _allowedOriginPrefix.TrimEnd('/'), StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        // Security: Reject oversized messages to prevent memory spikes.
        var rawJson = e.WebMessageAsJson;
        if (string.IsNullOrEmpty(rawJson) || rawJson.Length > 1024 * 1024)
        {
            return;
        }

        BridgeRequestEnvelope? req;
        try
        {
            req = JsonSerializer.Deserialize<BridgeRequestEnvelope>(rawJson, JsonOptions);
        }
        catch
        {
            return;
        }

        if (req is null || string.IsNullOrWhiteSpace(req.RequestId))
        {
            return;
        }

        if (string.Equals(req.Kind, "cancel", StringComparison.OrdinalIgnoreCase))
        {
            if (_inFlight.TryRemove(req.RequestId, out var cancelCts))
            {
                cancelCts.Cancel();
                cancelCts.Dispose();
            }
            return;
        }

        if (!string.Equals(req.Kind, "request", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(req.Method))
        {
            SendResponse(req.RequestId, false, null, new BridgeError
            {
                Code = "INVALID_REQUEST",
                Message = "Bridge request envelope is invalid.",
            });
            return;
        }

        using var cts = new CancellationTokenSource();
        _inFlight[req.RequestId] = cts;

        try
        {
            var data = await DispatchAsync(req.Method, req.Params, cts.Token);
            if (!cts.IsCancellationRequested)
            {
                SendResponse(req.RequestId, true, data, null);
            }
        }
        catch (OperationCanceledException)
        {
            SendResponse(req.RequestId, false, null, new BridgeError
            {
                Code = "CANCELLED",
                Message = "Bridge request was cancelled.",
            });
        }
        catch (BridgeException bex)
        {
            SendResponse(req.RequestId, false, null, new BridgeError
            {
                Code = bex.Code,
                Message = bex.Message,
            });
        }
        catch (Exception ex)
        {
            SendResponse(req.RequestId, false, null, new BridgeError
            {
                Code = "HOST_ERROR",
                Message = ex.Message,
            });
        }
        finally
        {
            _inFlight.TryRemove(req.RequestId, out _);
        }
    }

    private Task<object?> DispatchAsync(string method, JsonElement? rawParams, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();

        // Strict method allow-list (never expose generic shell execution or arbitrary file I/O).
        return method switch
        {
            "app.getInfo" => Task.FromResult<object?>(BuildAppInfo()),
            "app.ready" => RunOnUiAsync(() =>
            {
                if (_ownerWindow is MainWindow mw)
                {
                    mw.DismissSplash();
                }
                return (object?)new { ok = true };
            }),
            "network.getStatus" => Task.FromResult<object?>(new { isOnline = NetworkStatusService.IsCurrentlyOnline() }),
            "dialog.openFile" => RunOnUiAsync(() => HandleOpenFile(Deserialize<OpenFileParams>(rawParams))),
            "dialog.saveFile" => RunOnUiAsync(() => HandleSaveFile(Deserialize<SaveFileParams>(rawParams))),
            "window.minimize" => RunOnUiAsync(() => { _ownerWindow.WindowState = WindowState.Minimized; return (object?)new { ok = true }; }),
            "window.maximize" => RunOnUiAsync(() =>
            {
                _ownerWindow.WindowState = _ownerWindow.WindowState == WindowState.Maximized
                    ? WindowState.Normal
                    : WindowState.Maximized;
                return (object?)new { ok = true };
            }),
            "window.close" => RunOnUiAsync(() => { _ownerWindow.Close(); return (object?)new { ok = true }; }),
            "window.getState" => RunOnUiAsync(() =>
            {
                var state = _ownerWindow.WindowState switch
                {
                    WindowState.Minimized => "minimized",
                    WindowState.Maximized => "maximized",
                    _ => "normal",
                };
                return (object?)new { state };
            }),
            "window.startDrag" => RunOnUiAsync(() =>
            {
                if (_ownerWindow is MainWindow mw)
                {
                    mw.StartNativeDrag();
                }
                return (object?)new { ok = true };
            }),
            "window.focus" => RunOnUiAsync(() =>
            {
                if (_ownerWindow.WindowState == WindowState.Minimized)
                {
                    _ownerWindow.WindowState = WindowState.Normal;
                }
                _ownerWindow.Activate();
                return (object?)new { ok = true };
            }),
            "window.setTheme" => RunOnUiAsync(() =>
            {
                var p = Deserialize<SetThemeParams>(rawParams);
                var isDark = string.Equals(p?.Theme, "dark", StringComparison.OrdinalIgnoreCase);
                if (_ownerWindow is MainWindow mw)
                {
                    mw.ApplyTheme(isDark);
                }
                return (object?)new { ok = true };
            }),
            "update.getState" => RunOnUiAsync(() =>
            {
                if (_ownerWindow is MainWindow mw)
                {
                    return (object?)mw.GetUpdateStatePayload();
                }
                return (object?)new { phase = "idle", percent = 0 };
            }),
            "update.checkNow" => RunOnUiAsync(() =>
            {
                var ok = _ownerWindow is MainWindow mw && mw.CheckForUpdatesNow();
                return (object?)new { ok };
            }),
            "update.install" => RunOnUiAsync(() =>
            {
                var ok = _ownerWindow is MainWindow mw && mw.InstallPendingUpdate();
                return (object?)new { ok };
            }),
            "shell.openExternal" => Task.FromResult<object?>(HandleOpenExternal(Deserialize<OpenExternalParams>(rawParams))),
            "print.openDialog" => RunOnUiAsync(() =>
            {
                _webView.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);
                return (object?)new { ok = true };
            }),
            _ => throw new BridgeException("UNKNOWN_METHOD", $"Bridge method '{method}' is not allowed."),
        };
    }

    private object BuildAppInfo()
    {
        var version = Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "1.0.0";
#if DEBUG
        const bool isDebug = true;
#else
        const bool isDebug = false;
#endif
        return new
        {
            appName = "Atrium Management App",
            version,
            runtime = Environment.Version.ToString(),
            osVersion = Environment.OSVersion.VersionString,
            dataFolder = _dataFolder,
            isDebug,
        };
    }

    private object HandleOpenFile(OpenFileParams? p)
    {
        var dialog = new OpenFileDialog
        {
            Title = string.IsNullOrWhiteSpace(p?.Title) ? "Select File" : p.Title,
            Multiselect = p?.MultiSelect ?? false,
            Filter = string.IsNullOrWhiteSpace(p?.Filter) ? "All Files (*.*)|*.*" : p.Filter,
            CheckFileExists = true,
        };
        var ok = dialog.ShowDialog(_ownerWindow) == true;
        return new
        {
            cancelled = !ok,
            paths = ok ? dialog.FileNames : Array.Empty<string>(),
        };
    }

    private object HandleSaveFile(SaveFileParams? p)
    {
        var dialog = new SaveFileDialog
        {
            Title = string.IsNullOrWhiteSpace(p?.Title) ? "Save File" : p.Title,
            FileName = p?.DefaultFileName ?? string.Empty,
            Filter = string.IsNullOrWhiteSpace(p?.Filter) ? "All Files (*.*)|*.*" : p.Filter,
            OverwritePrompt = true,
        };
        var ok = dialog.ShowDialog(_ownerWindow) == true;
        return new
        {
            cancelled = !ok,
            path = ok ? dialog.FileName : null,
        };
    }

    private static object HandleOpenExternal(OpenExternalParams? p)
    {
        var opened = TryOpenSafeExternalUrl(p?.Url);
        return new { ok = opened };
    }

    public static bool TryOpenSafeExternalUrl(string? rawUrl)
    {
        if (string.IsNullOrWhiteSpace(rawUrl) || rawUrl.Length > 4096) return false;
        var trimmed = rawUrl.Trim();
        if (trimmed.Any(char.IsControl)) return false;
        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri)) return false;

        // Security: Strictly allow https and mailto only (blocks file:, javascript:, cmd:, UNC paths).
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(uri.Scheme, Uri.UriSchemeMailto, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        if (uri.IsFile || uri.IsUnc) return false;

        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = uri.AbsoluteUri,
                UseShellExecute = true,
            });
            return true;
        }
        catch
        {
            return false;
        }
    }

    private async Task<object?> RunOnUiAsync(Func<object?> action)
    {
        return await _ownerWindow.Dispatcher.InvokeAsync(action);
    }

    private static T? Deserialize<T>(JsonElement? el)
    {
        if (!el.HasValue || el.Value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
        {
            return default;
        }
        return JsonSerializer.Deserialize<T>(el.Value.GetRawText(), JsonOptions);
    }

    private void SendResponse(string requestId, bool ok, object? data, BridgeError? error)
    {
        _ownerWindow.Dispatcher.InvokeAsync(() =>
        {
            try
            {
                var response = new BridgeResponseEnvelope
                {
                    RequestId = requestId,
                    Ok = ok,
                    Data = data,
                    Error = error,
                };
                var json = JsonSerializer.Serialize(response, JsonOptions);
                _webView.PostWebMessageAsJson(json);
            }
            catch
            {
                // Ignore if WebView2 is closing/disposed.
            }
        });
    }

    public void Dispose()
    {
        _webView.WebMessageReceived -= OnWebMessageReceived;
        foreach (var pair in _inFlight)
        {
            pair.Value.Cancel();
            pair.Value.Dispose();
        }
        _inFlight.Clear();
    }

    private sealed class BridgeException(string code, string message) : Exception(message)
    {
        public string Code { get; } = code;
    }
}
