using System.Security.Principal;
using System.Threading;
using System.Windows;

namespace ScanCam.Windows;

public partial class App : Application
{
    private Mutex? instance;
    protected override void OnStartup(StartupEventArgs e)
    {
        // A single profile writer prevents two native windows racing over the same lists.
        var user = WindowsIdentity.GetCurrent().User?.Value ?? Environment.UserName;
        instance = new Mutex(true, "Local\\ScanCam.Windows." + user, out var first);
        if (!first)
        {
            MessageBox.Show("ScanCam est déjà ouvert. / ScanCam is already running.", "ScanCam");
            Shutdown();
            return;
        }
        base.OnStartup(e);
    }

    protected override void OnExit(ExitEventArgs e)
    {
        instance?.Dispose();
        base.OnExit(e);
    }
}
