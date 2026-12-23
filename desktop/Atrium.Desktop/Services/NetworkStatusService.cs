using System.Net.NetworkInformation;

namespace Atrium.Desktop.Services;

public sealed class NetworkStatusService : IDisposable
{
    private readonly Action<bool> _onStatusChanged;

    public NetworkStatusService(Action<bool> onStatusChanged)
    {
        _onStatusChanged = onStatusChanged;
        NetworkChange.NetworkAvailabilityChanged += HandleAvailabilityChanged;
        NetworkChange.NetworkAddressChanged += HandleAddressChanged;
    }

    public static bool IsCurrentlyOnline()
    {
        try
        {
            return NetworkInterface.GetIsNetworkAvailable();
        }
        catch
        {
            return true;
        }
    }

    private void HandleAvailabilityChanged(object? sender, NetworkAvailabilityEventArgs e)
    {
        _onStatusChanged(e.IsAvailable);
    }

    private void HandleAddressChanged(object? sender, EventArgs e)
    {
        _onStatusChanged(IsCurrentlyOnline());
    }

    public void Dispose()
    {
        NetworkChange.NetworkAvailabilityChanged -= HandleAvailabilityChanged;
        NetworkChange.NetworkAddressChanged -= HandleAddressChanged;
    }
}
