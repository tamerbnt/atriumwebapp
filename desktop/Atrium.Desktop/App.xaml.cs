using System.Windows;
using Atrium.Desktop.Services;

namespace Atrium.Desktop;

public partial class App : Application
{
    private SingleInstanceService? _singleInstance;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        _singleInstance = new SingleInstanceService();
        if (!_singleInstance.IsPrimaryInstance)
        {
            _singleInstance.SignalExistingInstance();
            Shutdown(0);
            return;
        }

        var window = new MainWindow();
        MainWindow = window;
        _singleInstance.ListenForActivation(() =>
        {
            Dispatcher.InvokeAsync(window.BringToFront);
        });

        window.Show();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _singleInstance?.Dispose();
        base.OnExit(e);
    }
}
