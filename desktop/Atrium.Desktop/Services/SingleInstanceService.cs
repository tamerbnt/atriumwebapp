using System.Threading;

namespace Atrium.Desktop.Services;

public sealed class SingleInstanceService : IDisposable
{
    private const string MutexName = @"Local\AtriumDesktopSingleInstance_v1";
    private const string ActivateEventName = @"Local\AtriumDesktopActivate_v1";

    private readonly Mutex _mutex;
    private readonly EventWaitHandle _activateEvent;
    private readonly CancellationTokenSource _cts = new();
    private readonly bool _isPrimary;

    public bool IsPrimaryInstance => _isPrimary;

    public SingleInstanceService()
    {
        _mutex = new Mutex(true, MutexName, out _isPrimary);
        _activateEvent = new EventWaitHandle(false, EventResetMode.AutoReset, ActivateEventName);
    }

    public void SignalExistingInstance()
    {
        try
        {
            _activateEvent.Set();
        }
        catch
        {
            // Existing instance may be closing.
        }
    }

    public void ListenForActivation(Action onActivate)
    {
        Task.Run(() =>
        {
            while (!_cts.IsCancellationRequested)
            {
                try
                {
                    if (_activateEvent.WaitOne(500))
                    {
                        if (!_cts.IsCancellationRequested)
                        {
                            onActivate();
                        }
                    }
                }
                catch
                {
                    break;
                }
            }
        }, _cts.Token);
    }

    public void Dispose()
    {
        _cts.Cancel();
        _cts.Dispose();
        _activateEvent.Dispose();
        if (_isPrimary)
        {
            try { _mutex.ReleaseMutex(); } catch { /* ignore */ }
        }
        _mutex.Dispose();
    }
}
