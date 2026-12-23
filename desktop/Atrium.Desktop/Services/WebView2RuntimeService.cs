using Microsoft.Web.WebView2.Core;

namespace Atrium.Desktop.Services;

public static class WebView2RuntimeService
{
    public static string? GetInstalledVersion()
    {
        try
        {
            var version = CoreWebView2Environment.GetAvailableBrowserVersionString();
            return string.IsNullOrWhiteSpace(version) ? null : version;
        }
        catch
        {
            return null;
        }
    }
}
