using System.Diagnostics;
using System.Runtime.InteropServices;

// Opt-in .NET startup hook loaded ONLY into the disposable child API process.
// Never capture command lines, request bodies, account IDs, URLs or paths.
internal static class StartupHook
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct ProcessEntry
    {
        internal uint Size, Usage, Id;
        internal IntPtr Heap;
        internal uint Module, Threads, Parent;
        internal int Priority;
        internal uint Flags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] internal string File;
    }
    [DllImport("kernel32.dll")] private static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] private static extern bool Process32First(IntPtr snap, ref ProcessEntry entry);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] private static extern bool Process32Next(IntPtr snap, ref ProcessEntry entry);
    [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);
    private static (long Tools, long Browser, int Count) Children()
    {
        var snapshot = CreateToolhelp32Snapshot(2, 0);
        if (snapshot == new IntPtr(-1)) return (-1, -1, -1);
        var rows = new List<ProcessEntry>();
        try
        {
            var row = new ProcessEntry { Size = (uint)Marshal.SizeOf<ProcessEntry>() };
            if (Process32First(snapshot, ref row))
                do rows.Add(row); while (Process32Next(snapshot, ref row));
        }
        finally { CloseHandle(snapshot); }
        var tree = new HashSet<uint> { (uint)Environment.ProcessId };
        while (rows.Any(r => tree.Contains(r.Parent) && tree.Add(r.Id))) { }
        long tools = 0, browser = 0;
        foreach (var child in rows.Where(r => tree.Contains(r.Id) && r.Id != Environment.ProcessId))
        {
            try
            {
                using var process = Process.GetProcessById((int)child.Id);
                if (child.File.StartsWith("ff",StringComparison.OrdinalIgnoreCase)) tools += process.PrivateMemorySize64;
                else if (child.File.Contains("chrome",StringComparison.OrdinalIgnoreCase) || child.File.Equals("node.exe",StringComparison.OrdinalIgnoreCase)) browser += process.PrivateMemorySize64;
            }
            catch (Exception error) when (error is ArgumentException or InvalidOperationException or System.ComponentModel.Win32Exception) { /* exited between snapshots */ }
        }
        return (tools,browser,tree.Count-1);
    }
    private static long commands, largeBytes, largeStrings;
    private sealed class Allocations : System.Diagnostics.Tracing.EventListener
    {
        protected override void OnEventSourceCreated(System.Diagnostics.Tracing.EventSource source)
        {
            if (source.Name == "Microsoft-Windows-DotNETRuntime")
                EnableEvents(source, System.Diagnostics.Tracing.EventLevel.Verbose, (System.Diagnostics.Tracing.EventKeywords)1);
        }
        protected override void OnEventWritten(System.Diagnostics.Tracing.EventWrittenEventArgs e)
        {
            if (e.EventName != "GCAllocationTick_V4" || e.Payload is not { Count: >= 9 } p ||
                p[8] is not ulong n || n < 85000) return;
            if (p[5] is "System.Byte[]") Interlocked.Add(ref largeBytes, (long)n);
            if (p[5] is "System.String") Interlocked.Add(ref largeStrings, (long)n);
        }
    }
    // Correlate failed reads with disconnects without collecting URLs or identifiers.
    private sealed class Requests(string directory) : IObserver<DiagnosticListener>, IObserver<KeyValuePair<string, object?>>
    {
        private readonly object gate = new();
        public void OnCompleted() { }
        public void OnError(Exception error) { }
        public void OnNext(DiagnosticListener listener)
        {
            if (listener.Name == "OurChapter.Print")
                listener.Subscribe(this);
            if (listener.Name == "Microsoft.EntityFrameworkCore")
                listener.Subscribe(this, name => name.EndsWith(".CommandExecuted", StringComparison.Ordinal));
            if (listener.Name == "Microsoft.AspNetCore")
                listener.Subscribe(this, name => name.StartsWith("Microsoft.AspNetCore.Hosting.HttpRequestIn",StringComparison.Ordinal));
        }
        public void OnNext(KeyValuePair<string, object?> data)
        {
            if (data.Key.StartsWith("print.", StringComparison.Ordinal) && data.Value is long bytes)
            {
                try
                {
                    using var process = Process.GetCurrentProcess();
                    lock (gate)
                        File.AppendAllText(Path.Combine(directory, "print.csv"),
                            FormattableString.Invariant($"{data.Key},{process.PrivateMemorySize64},{GC.GetTotalMemory(false)},{GC.GetTotalAllocatedBytes()},{bytes}\n"));
                }
                catch (IOException) { /* A telemetry failure cannot fail a publication. */ }
                return;
            }
            if (data.Key.EndsWith(".CommandExecuted", StringComparison.Ordinal)) { Interlocked.Increment(ref commands); return; }
            if (data.Key != "Microsoft.AspNetCore.Hosting.HttpRequestIn.Stop" || data.Value == null ||
                data.Value.GetType().GetProperty("HttpContext")?.GetValue(data.Value) is not Microsoft.AspNetCore.Http.HttpContext context ||
                Activity.Current is not { } activity) return;
            var duration = Math.Max(0, (long)(DateTime.UtcNow - activity.StartTimeUtc).TotalMilliseconds);
            var read = context.Request.Method == "GET" ? "read" : "write";
            var result = context.RequestAborted.IsCancellationRequested ? "aborted" : "finished";
            try
            {
                lock (gate) File.AppendAllText(Path.Combine(directory,"http.csv"),
                    FormattableString.Invariant($"{read},{context.Response.StatusCode},{result},{duration},{context.Response.HasStarted},{activity.GetCustomProperty("invalid")}\n"));
            }
            catch(IOException) { /* Sampling must not change the API result. */ }
        }
    }

    public static void Initialize()
    {
        var directory = Environment.GetEnvironmentVariable("OC_SAMPLE_DIR");
        if (directory == null || !OperatingSystem.IsWindows() || Environment.ProcessPath == null) return;
        Environment.SetEnvironmentVariable("DOTNET_STARTUP_HOOKS", null);
        DiagnosticListener.AllListeners.Subscribe(new Requests(directory));
        _ = new Allocations();
        AppDomain.CurrentDomain.FirstChanceException += (_, e) =>
        {
            if (Activity.Current is { } request && e.Exception is Exception error &&
                (error is InvalidOperationException or Microsoft.Data.SqlClient.SqlException || error.GetType().Name == "DbUpdateException"))
            {
                while (request.Parent != null) request = request.Parent;
                request.SetCustomProperty("invalid", error.TargetSite?.DeclaringType?.Name + "." + error.TargetSite?.Name +
                    "/" + error.GetBaseException().GetType().Name +
                    (error.GetBaseException() is Microsoft.Data.SqlClient.SqlException sql
                        ? $"/{sql.Number}/{sql.State}/{sql.Class}/{sql.Errors.Count}" : ""));
            }
        };
        var storage = new DirectoryInfo(Environment.GetEnvironmentVariable("Storage__Root")!);
        var worker = new Thread(() =>
        {
            using var api = Process.GetCurrentProcess();
            using var output = new StreamWriter(Path.Combine(directory, $"api-{api.Id}.csv"));
            output.AutoFlush = true;
            output.WriteLine("ms,stage,private,rss,peakRss,managed,heapAfterGc,gen0,gen1,gen2,cpuMs,ffmpeg,chromium,children,allocated,loh,fragmented,committed,tempCount,tempBytes,sql,byteTicks,stringTicks,pdfBytes");
            var watch = Stopwatch.StartNew();
            while (true)
            {
                try
                {
                    // The browser fixture updates this file between actions. Never hold a
                    // Windows sharing lock against a writer, even during a sampling tick.
                    string stage;
                    using (var stream = new FileStream(Path.Combine(directory, "stage"),
                        FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                    using (var reader = new StreamReader(stream))
                        stage = reader.ReadToEnd().Trim();
                    if (stage.Length is > 0 and <= 40 && stage.All(c => char.IsAsciiLetterOrDigit(c) || c == '-'))
                    {
                        var children = Children();
                        var gc = GC.GetGCMemoryInfo();
                        var temp = storage.GetFiles("*.tmp");
                        var pdf = storage.GetFiles("*.pdf");
                        api.Refresh();
                        output.WriteLine(FormattableString.Invariant($"{watch.ElapsedMilliseconds},{stage},{api.PrivateMemorySize64},{api.WorkingSet64},{api.PeakWorkingSet64},{GC.GetTotalMemory(false)},{GC.GetGCMemoryInfo().HeapSizeBytes},{GC.CollectionCount(0)},{GC.CollectionCount(1)},{GC.CollectionCount(2)},{(long)api.TotalProcessorTime.TotalMilliseconds},{children.Tools},{children.Browser},{children.Count},{GC.GetTotalAllocatedBytes()},{gc.GenerationInfo[3].SizeAfterBytes},{gc.FragmentedBytes},{gc.TotalCommittedBytes},{temp.Length},{temp.Sum(x => x.Length)},{commands},{largeBytes},{largeStrings},{pdf.Sum(x => x.Length)}"));
                    }
                }
                catch (IOException) { /* stage file being replaced */ }
                Thread.Sleep(250);
            }
        }) { IsBackground = true, Name = "Fixture resource sampling" };
        worker.Start();
    }
}
