// Test-only, read-only token inspection. Never included in the ScanCam project.
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Principal;

public sealed class ScanCamProcessSecurityStatus
{
    public bool isElevated;
    public bool isAdministrator;
    public bool isSystem;
    public int integrityRid;
    public string integrityLevel;
    public bool standardUser;
}

public static class ScanCamProcessSecurity
{
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint access, bool inherit, int processId);
    [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);
    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool GetTokenInformation(IntPtr token, int informationClass, IntPtr buffer, int length, out int required);
    [DllImport("advapi32.dll")] private static extern IntPtr GetSidSubAuthorityCount(IntPtr sid);
    [DllImport("advapi32.dll")] private static extern IntPtr GetSidSubAuthority(IntPtr sid, uint index);

    public static ScanCamProcessSecurityStatus DescribeProcess(int processId)
    {
        IntPtr process = OpenProcess(0x1000, false, processId); // QUERY_LIMITED_INFORMATION
        if (process == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
        try
        {
            IntPtr token;
            // WindowsPrincipal.IsInRole duplicates a primary token for its
            // read-only membership check; QUERY alone would fail in that call.
            if (!OpenProcessToken(process, 0x0008 | 0x0002, out token)) throw new Win32Exception(Marshal.GetLastWin32Error()); // QUERY | DUPLICATE
            try { return DescribeToken(token); }
            finally { CloseHandle(token); }
        }
        finally { CloseHandle(process); }
    }

    public static ScanCamProcessSecurityStatus DescribeToken(IntPtr token)
    {
        int required;
        IntPtr elevation = Marshal.AllocHGlobal(sizeof(int));
        bool elevated;
        try
        {
            if (!GetTokenInformation(token, 20, elevation, sizeof(int), out required))
                throw new Win32Exception(Marshal.GetLastWin32Error()); // TokenElevation
            elevated = Marshal.ReadInt32(elevation) != 0;
        }
        finally { Marshal.FreeHGlobal(elevation); }
        GetTokenInformation(token, 25, IntPtr.Zero, 0, out required); // TokenIntegrityLevel
        if (required <= 0 || required > 4096) throw new InvalidOperationException("Invalid token integrity buffer length.");
        IntPtr information = Marshal.AllocHGlobal(required);
        int integrity;
        try
        {
            if (!GetTokenInformation(token, 25, information, required, out required))
                throw new Win32Exception(Marshal.GetLastWin32Error());
            IntPtr sid = Marshal.ReadIntPtr(information); // TOKEN_MANDATORY_LABEL.Label.Sid
            byte count = Marshal.ReadByte(GetSidSubAuthorityCount(sid));
            if (count == 0) throw new InvalidOperationException("Token integrity SID has no relative identifier.");
            integrity = Marshal.ReadInt32(GetSidSubAuthority(sid, (uint)(count - 1)));
        }
        finally { Marshal.FreeHGlobal(information); }
        using (WindowsIdentity identity = new WindowsIdentity(token))
        {
            bool administrator = new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
            return new ScanCamProcessSecurityStatus {
                isElevated = elevated, isAdministrator = administrator, isSystem = identity.IsSystem,
                integrityRid = integrity,
                integrityLevel = integrity >= 0x4000 ? "system" : integrity >= 0x3000 ? "high" : integrity >= 0x2000 ? "medium" : integrity >= 0x1000 ? "low" : "untrusted",
                standardUser = !elevated && !administrator && !identity.IsSystem && integrity == 0x2000
            };
        }
    }
}
