// Test-only Windows launcher. Derives a less privileged token; never changes
// accounts, policy, ACLs, the registry, or any production executable.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;

public static class ScanCamStandardUserLauncher
{
    public static ScanCamProcessSecurityStatus SaferToken;
    public static ScanCamProcessSecurityStatus DerivedToken;
    public static ScanCamProcessSecurityStatus ChildToken;
    public static int ChildProcessId;
    public static bool TimedOut;
    public static bool LuaRestrictionApplied;
    public static string TokenStage;
    public static string CreationApi;
    public static int PrimaryCreationError;
    public static bool CallerCanImpersonate;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct StartupInfo {
        public int size; public string reserved; public string desktop; public string title;
        public int x, y, xSize, ySize, xChars, yChars, fill, flags;
        public short show, reservedBytes; public IntPtr reservedPointer, stdin, stdout, stderr;
    }
    [StructLayout(LayoutKind.Sequential)] private struct ProcessInformation { public IntPtr process, thread; public int processId, threadId; }
    [StructLayout(LayoutKind.Sequential)] private struct SidAndAttributes { public IntPtr sid; public uint attributes; }
    [StructLayout(LayoutKind.Sequential)] private struct BasicLimitInformation {
        public long processTime, jobTime; public uint flags;
        public UIntPtr minimumWorkingSet, maximumWorkingSet; public uint activeProcesses;
        public UIntPtr affinity; public uint priorityClass, schedulingClass;
    }
    [StructLayout(LayoutKind.Sequential)] private struct IoCounters { public ulong readOperations, writeOperations, otherOperations, readBytes, writeBytes, otherBytes; }
    [StructLayout(LayoutKind.Sequential)] private struct ExtendedLimitInformation {
        public BasicLimitInformation basic; public IoCounters io;
        public UIntPtr processMemory, jobMemory, peakProcessMemory, peakJobMemory;
    }

    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool SaferCreateLevel(uint scope, uint level, uint flags, out IntPtr handle, IntPtr reserved);
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool SaferComputeTokenFromLevel(IntPtr level, IntPtr source, out IntPtr token, uint flags, IntPtr reserved);
    [DllImport("advapi32.dll")] private static extern bool SaferCloseLevel(IntPtr level);
    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool CreateRestrictedToken(IntPtr source, uint flags, uint disableSidCount, IntPtr disabledSids, uint deletePrivilegeCount, IntPtr deletedPrivileges, uint restrictSidCount, IntPtr restrictedSids, out IntPtr token);
    [DllImport("advapi32.dll", SetLastError = true)] private static extern bool SetTokenInformation(IntPtr token, int informationClass, IntPtr information, int size);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool CreateProcessAsUser(IntPtr token, string application, StringBuilder command, IntPtr processAttributes, IntPtr threadAttributes, bool inheritHandles, uint flags, IntPtr environment, string directory, ref StartupInfo startup, out ProcessInformation information);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)]
    private static extern bool CreateProcessWithTokenW(IntPtr token, uint logonFlags, string application, StringBuilder command, uint flags, IntPtr environment, string directory, ref StartupInfo startup, out ProcessInformation information);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool CreateProcess(string application, StringBuilder command, IntPtr processAttributes, IntPtr threadAttributes, bool inheritHandles, uint flags, IntPtr environment, string directory, ref StartupInfo startup, out ProcessInformation information);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)] private static extern IntPtr GetEnvironmentStringsW();
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)] private static extern bool FreeEnvironmentStringsW(IntPtr environment);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool SetInformationJobObject(IntPtr job, int informationClass, ref ExtendedLimitInformation information, int length);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern uint WaitForSingleObject(IntPtr handle, uint timeout);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool GetExitCodeProcess(IntPtr process, out uint exitCode);
    [DllImport("kernel32.dll", SetLastError = true)] private static extern bool TerminateProcess(IntPtr process, uint exitCode);
    [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);

    private static void Check(bool success) { if (!success) throw new Win32Exception(Marshal.GetLastWin32Error()); }
    private static void CheckHandle(IntPtr handle) { if (handle == IntPtr.Zero || handle == new IntPtr(-1)) throw new Win32Exception(Marshal.GetLastWin32Error()); }
    private static void Close(ref IntPtr handle) { if (handle != IntPtr.Zero && handle != new IntPtr(-1)) CloseHandle(handle); handle = IntPtr.Zero; }
    private static string Quote(string value) {
        // All supplied paths are actual file paths (not commands); Windows forbids quotes.
        if (value.IndexOf('"') >= 0 || value.IndexOf('\r') >= 0 || value.IndexOf('\n') >= 0 || value.EndsWith("\\"))
            throw new ArgumentException("Invalid launcher argument.");
        return "\"" + value + "\"";
    }
    private static void SetMediumIntegrity(IntPtr token) {
        var state = ScanCamProcessSecurity.DescribeToken(token);
        if (state.integrityRid < 0x2000) throw new InvalidOperationException("Refusing to increase an existing token's integrity level.");
        if (state.integrityRid == 0x2000) return;
        SecurityIdentifier sid = new SecurityIdentifier("S-1-16-8192");
        byte[] bytes = new byte[sid.BinaryLength]; sid.GetBinaryForm(bytes, 0);
        int structureSize = Marshal.SizeOf(typeof(SidAndAttributes));
        IntPtr buffer = Marshal.AllocHGlobal(structureSize + bytes.Length);
        try {
            IntPtr sidAddress = IntPtr.Add(buffer, structureSize);
            Marshal.Copy(bytes, 0, sidAddress, bytes.Length);
            Marshal.StructureToPtr(new SidAndAttributes { sid = sidAddress, attributes = 0x20 }, buffer, false);
            Check(SetTokenInformation(token, 25, buffer, structureSize + bytes.Length)); // TokenIntegrityLevel; SE_GROUP_INTEGRITY
        } finally { Marshal.FreeHGlobal(buffer); }
    }

    public static int Run(string node, string script, string directory, string stdout, string stderr, string[] editions, uint timeout) {
        var caller = ScanCamProcessSecurity.DescribeProcess(Process.GetCurrentProcess().Id);
        if (caller.isSystem) throw new InvalidOperationException("This desktop test must not run as SYSTEM.");
        if (!File.Exists(node)) throw new FileNotFoundException("The selected Node executable is missing.", node);
        if (!File.Exists(script)) throw new FileNotFoundException("The external smoke script is missing.", script);
        string childScript = Path.Combine(Path.GetDirectoryName(script), "standard-user-child.mjs");
        if (!File.Exists(childScript)) throw new FileNotFoundException("The test-only logging child is missing.", childScript);
        IntPtr level = IntPtr.Zero, token = IntPtr.Zero, job = IntPtr.Zero;
        IntPtr environment = IntPtr.Zero;
        bool assigned = false;
        ProcessInformation process = new ProcessInformation();
        SaferToken = null; DerivedToken = null; ChildToken = null; ChildProcessId = 0; TimedOut = false;
        LuaRestrictionApplied = false; TokenStage = "caller-inspected";
        CreationApi = "not-started"; PrimaryCreationError = 0;
        CallerCanImpersonate = ScanCamProcessSecurity.HasEnabledPrivilege(Process.GetCurrentProcess().Id, "SeImpersonatePrivilege");
        try {
            if (!caller.standardUser) {
                Check(SaferCreateLevel(2, 0x20000, 1, out level, IntPtr.Zero)); // USER / NORMALUSER / OPEN
                // flags=0: do not disable AppLocker or Software Restriction Policies.
                Check(SaferComputeTokenFromLevel(level, IntPtr.Zero, out token, 0, IntPtr.Zero));
                CheckHandle(token);
                SetMediumIntegrity(token);
                SaferToken = ScanCamProcessSecurity.DescribeToken(token);
                TokenStage = "safer-token-created";
                // SAFER on a UAC-disabled runner can retain TokenElevation=true.
                // Apply the documented LUA filter and remove all privileges except
                // SeChangeNotifyPrivilege. Never use SANDBOX_INERT / MAKE_INERT.
                IntPtr restricted;
                Check(CreateRestrictedToken(token, 0x1 | 0x4, 0, IntPtr.Zero, 0, IntPtr.Zero, 0, IntPtr.Zero, out restricted)); // DISABLE_MAX_PRIVILEGE | LUA_TOKEN
                CheckHandle(restricted);
                Close(ref token); token = restricted;
                LuaRestrictionApplied = true; TokenStage = "lua-restriction-created";
                SetMediumIntegrity(token);
                DerivedToken = ScanCamProcessSecurity.DescribeToken(token);
            } else DerivedToken = caller;
            TokenStage = "derived-token-inspected";
            if (!DerivedToken.standardUser) throw new InvalidOperationException("The derived token is not Medium integrity without elevation or Administrator membership.");
            TokenStage = "derived-token-accepted";

            job = CreateJobObject(IntPtr.Zero, null); CheckHandle(job);
            var limits = new ExtendedLimitInformation(); limits.basic.flags = 0x2000; // KILL_ON_JOB_CLOSE: only this test and its descendants
            Check(SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(typeof(ExtendedLimitInformation))));
            // WithToken has no bInheritHandles parameter. Use plain STARTUPINFO,
            // no HANDLE_LIST or standard handles; the verified child opens logs.
            var startup = new StartupInfo { size = Marshal.SizeOf(typeof(StartupInfo)), desktop = "winsta0\\default", flags = 0x1, show = 0 };
            var command = new StringBuilder(Quote(node) + " " + Quote(childScript) + " " + Quote(stdout) + " " + Quote(stderr));
            foreach (string edition in editions ?? new string[0]) {
                if (edition != "free" && edition != "store") throw new ArgumentException("Unknown edition.");
                command.Append(" ").Append(edition);
            }
            string commandText = command.ToString();
            if (commandText.Length >= 1024) throw new PathTooLongException("The test launcher exceeds CreateProcessWithTokenW's documented command length.");
            // WithToken otherwise rebuilds an environment from the profile. Copy
            // this process's Unicode environment without changing or logging it.
            environment = GetEnvironmentStringsW(); CheckHandle(environment);
            const uint flags = 0x00000004 | 0x00000400 | 0x08000000; // SUSPENDED, UNICODE_ENVIRONMENT, NO_WINDOW
            CreationApi = token == IntPtr.Zero ? "CreateProcessW" : "CreateProcessAsUserW";
            TokenStage = "creating-child";
            bool created = token == IntPtr.Zero
                ? CreateProcess(node, command, IntPtr.Zero, IntPtr.Zero, false, flags, environment, directory, ref startup, out process)
                : CreateProcessAsUser(token, node, command, IntPtr.Zero, IntPtr.Zero, false, flags, environment, directory, ref startup, out process);
            if (!created) {
                PrimaryCreationError = Marshal.GetLastWin32Error();
                if (token == IntPtr.Zero || PrimaryCreationError != 1314 || !CallerCanImpersonate)
                    throw new Win32Exception(PrimaryCreationError);
                if (process.process != IntPtr.Zero) throw new InvalidOperationException("A failed creation unexpectedly returned a process handle.");
                CreationApi = "CreateProcessWithTokenW";
                command = new StringBuilder(commandText); // A previous CreateProcess call may mutate its buffer.
                // logonFlags=0: same verified token, never LOGON_NETCREDENTIALS_ONLY.
                Check(CreateProcessWithTokenW(token, 0, node, command, flags, environment, directory, ref startup, out process));
            }
            ChildProcessId = process.processId;
            // Nothing executes until the actual child token and its owned lifetime are verified.
            ChildToken = ScanCamProcessSecurity.DescribeProcess(process.processId);
            if (!ChildToken.standardUser)
                throw new InvalidOperationException("The child process did not receive the verified standard-user token.");
            TokenStage = "child-token-accepted";
            Check(AssignProcessToJobObject(job, process.process)); assigned = true;
            uint suspendCount = ResumeThread(process.thread);
            if (suspendCount == 0xffffffff) throw new Win32Exception(Marshal.GetLastWin32Error());
            if (suspendCount != 1) throw new InvalidOperationException("The newly created child did not have exactly one suspended thread count.");
            TokenStage = "child-running";
            uint result = WaitForSingleObject(process.process, timeout);
            if (result == 0x102) { TimedOut = true; throw new TimeoutException("The standard-user smoke test exceeded its deadline."); }
            if (result != 0) throw new Win32Exception(Marshal.GetLastWin32Error());
            uint code; Check(GetExitCodeProcess(process.process, out code)); TokenStage = "child-exited"; return unchecked((int)code);
        } finally {
            if (!assigned && process.process != IntPtr.Zero) TerminateProcess(process.process, 1);
            Close(ref job); // Also closes any surviving test children after errors/timeouts.
            Close(ref process.thread); Close(ref process.process);
            if (environment != IntPtr.Zero) FreeEnvironmentStringsW(environment);
            Close(ref token);
            if (level != IntPtr.Zero) SaferCloseLevel(level);
        }
    }
}
