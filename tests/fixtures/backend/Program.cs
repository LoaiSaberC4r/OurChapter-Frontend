using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using OurChapter.Application;
using OurChapter.Application.Accounts;
using OurChapter.Application.Books;
using OurChapter.Application.Library;
using OurChapter.Domain;
using OurChapter.Infrastructure;
using OurChapter.Infrastructure.Email;
using OurChapter.Infrastructure.Media;
using OurChapter.Infrastructure.Persistence;

if (args.Length != 2 || !OperatingSystem.IsWindows()) throw new InvalidOperationException("Pass disposable backend and frontend roots on Windows.");
var hostDll = Path.Combine(args[0], "src", "OurChapter.Api", "bin", "Release", "net10.0", "OurChapter.Api.dll");
if (!File.Exists(hostDll)) throw new InvalidOperationException("Build disposable OurChapter.sln first.");
var id = Guid.NewGuid().ToString("N");
var temp = Directory.CreateTempSubdirectory("oc-fixture-");
var dbName = "OC_Frontend_" + id;
var cs = $@"Server=.\SQLEXPRESS;Database={dbName};Integrated Security=True;Encrypt=Optional;Connect Timeout=15";
var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
var helperKey = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
var origin = new Uri("http://127.0.0.1:5188/");
var helperOrigin = "http://127.0.0.1:5189/";
var settings = new Dictionary<string, string?> {
    ["ConnectionStrings:Database"] = cs, ["Security:SigningKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)),
    ["Storage:Root"] = temp.CreateSubdirectory("storage").FullName, ["Keys:Path"] = temp.CreateSubdirectory("keys").FullName,
    ["Backup:Mode"] = "ProviderManaged",
    ["Worker:Mode"] = "Embedded",
    ["Worker:Profile"] = "LowResource",
    ["Logging:LogLevel:OurChapter.Api.ProblemMiddleware"]="Information",
    ["Worker:MinPollIntervalMs"] = "250",
    ["Worker:MaxPollIntervalMs"] = "1000",
    ["EmailOutbox:Enabled"] = "false", ["PublicOrigin"] = "https://example.test",
    ["Rendering:Browser"] = Environment.GetEnvironmentVariable("OC_BROWSER") ?? @"C:\Program Files\Google\Chrome\Application\chrome.exe",
    ["Tools:ChromiumPath"] = Environment.GetEnvironmentVariable("OC_BROWSER") ?? @"C:\Program Files\Google\Chrome\Application\chrome.exe",
    ["Cors:AllowedOrigins:0"] = "http://localhost:4200"
};
if (Environment.GetEnvironmentVariable("OC_FFMPEG") is { Length: > 0 } ffmpegPath) settings["Tools:FfmpegPath"] = ffmpegPath;
if (Environment.GetEnvironmentVariable("OC_FFPROBE") is { Length: > 0 } ffprobePath) settings["Tools:FfprobePath"] = ffprobePath;
var published = Environment.GetEnvironmentVariable("OC_LOCAL_PUBLISH");
var production = published != null && Environment.GetEnvironmentVariable("OC_PUBLISH_ENVIRONMENT") != "Development";
var samples = Environment.GetEnvironmentVariable("OC_SAMPLE_DIR");
void Stage(string name) {
    if (samples != null) File.WriteAllText(Path.Combine(samples, "stage"), name);
}
if (samples != null) Directory.CreateDirectory(samples);
if (published != null)
{
    var path = Path.GetFullPath(published);
    if (!path.StartsWith(Path.TrimEndingDirectorySeparator(Path.GetTempPath()) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        throw new InvalidOperationException("Use a disposable published site under TEMP.");
    hostDll = Path.Combine(path, "OurChapter.Api.dll");
    if (production)
    {
        var secure = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(cs) {
            Encrypt = Microsoft.Data.SqlClient.SqlConnectionEncryptOption.Mandatory,
            TrustServerCertificate = false
        };
        settings["ConnectionStrings:Database"] = secure.ConnectionString;
    }
    // Never assert provider or volume encryption on behalf of the operator.
    // Production keeps its startup gates and default live TDE check.
    settings["Keys:CertificatePath"]=Path.Combine(temp.FullName,"test.pfx");
    settings["Keys:CertificatePassword"]=Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
    using var rsa=RSA.Create(2048);
    var req=new System.Security.Cryptography.X509Certificates.CertificateRequest("CN=OurChapter-Fixture",rsa,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
    using var certificate=req.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddDays(1));
    await File.WriteAllBytesAsync(settings["Keys:CertificatePath"]!,certificate.Export(System.Security.Cryptography.X509Certificates.X509ContentType.Pfx,settings["Keys:CertificatePassword"]));
}
// Fixture setup/cleanup always uses the loopback-only integrated test connection.
// Pass the strict TLS connection unchanged to the published Production host.
var fixtureSettings = new Dictionary<string,string?>(settings) { ["ConnectionStrings:Database"] = cs };
var config = new ConfigurationBuilder().AddInMemoryCollection(fixtureSettings).Build();
var services = new ServiceCollection();
services.AddSingleton<IConfiguration>(config);
services.AddLogging();
services.AddBackend(config, worker: true);
await using var provider = services.BuildServiceProvider();
await using var root = provider.CreateAsyncScope();
var db = root.ServiceProvider.GetRequiredService<OurChapterDbContext>();
var files = root.ServiceProvider.GetRequiredService<IPrivateVolume>();
using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { BaseAddress = origin };
var info = new ProcessStartInfo("dotnet") { WorkingDirectory = Path.GetDirectoryName(hostDll)!, UseShellExecute = false, CreateNoWindow = true };
info.ArgumentList.Add(hostDll);
info.Environment["ASPNETCORE_ENVIRONMENT"] = "Development";
info.Environment["DOTNET_ENVIRONMENT"] = "Development";
info.Environment["ASPNETCORE_URLS"] = origin.AbsoluteUri;
foreach (var setting in settings) info.Environment[setting.Key.Replace(":", "__")] = setting.Value;
if (samples != null) {
    info.Environment["DOTNET_STARTUP_HOOKS"]=typeof(StartupHook).Assembly.Location;
    Stage("startup");
}
if (published != null) {
    if(production) {
        info.Environment["ASPNETCORE_ENVIRONMENT"]="Production";
        info.Environment["DOTNET_ENVIRONMENT"]="Production";
    }
    var external=Path.Combine(temp.FullName,"host.json");
    await File.WriteAllTextAsync(external,"""{"Worker":{"Mode":"Standalone"},"Spa":{"Enabled":true}}""");
    info.Environment["OURCHAPTER_CONFIG_FILE"]=external;
}
using var server = new Process { StartInfo = info };
info.RedirectStandardOutput = true;
server.OutputDataReceived += (_, line) => {
    var match = System.Text.RegularExpressions.Regex.Match(line.Data ?? "", @"Failure (\w+Exception) ([a-f0-9]{32})");
    if (match.Success) {
        var safe = System.Text.RegularExpressions.Regex.Match(line.Data!, @"cause=\w+ source=\w+ aborted=\w+ started=\w+ sql=[\d-]*");
        Console.Error.WriteLine("Failure " + match.Groups[1].Value + " " + safe.Value);
    }
    if (line.Data?.Contains("certificate chain was issued by an authority that is not trusted",StringComparison.OrdinalIgnoreCase)==true)
        Console.Error.WriteLine("Published host rejected the SQL certificate chain.");
    if (line.Data?.Contains("Confirm encrypted private volumes before startup.",StringComparison.Ordinal)==true)
        Console.Error.WriteLine("Published host requires verified encrypted private volumes.");
    var endpoint = System.Text.RegularExpressions.Regex.Match(line.Data ?? "", @"\b(GET|POST|PUT|DELETE)\s+(\S+)\s+(500|429|409)\s+([a-f0-9]{32})");
    if(endpoint.Success)Console.Error.WriteLine($"Failed route {endpoint.Groups[1].Value} {endpoint.Groups[2].Value} status={endpoint.Groups[3].Value} trace={endpoint.Groups[4].Value}");
};
var created = false;
var launched = false;
using var stop = new CancellationTokenSource();
using var helper = new HttpListener();
Task? pump = null;
Task? helperLoop = null;
try {
    if (await db.Database.CanConnectAsync()) throw new InvalidOperationException("Unexpected preexisting fixture database.");
    created = true;
    await db.Database.MigrateAsync();
    var seed = await File.ReadAllTextAsync(Path.Combine(args[0], "scripts", "studio-catalog.sql"));
    await db.Database.ExecuteSqlRawAsync(seed.Replace("{", "{{").Replace("}", "}}"));
    db.Catalog.Add(CatalogItem.Create("category","Journey","رحلة",null));
    db.Catalog.Add(CatalogItem.Create("space-theme","Warm Linen","كتان دافئ",null));
    await db.SaveChangesAsync();
    launched = server.Start();
    server.BeginOutputReadLine();
    for (var attempt = 0; ; attempt++) {
        if (server.HasExited || attempt > 240) throw new InvalidOperationException("Fixture API did not start.");
        try { if ((await client.GetAsync("health/ready")).IsSuccessStatusCode) break; }
        catch (HttpRequestException) { }
        await Task.Delay(500);
    }
    if (server.HasExited) throw new InvalidOperationException("Fixture port in use.");
    if (published != null) {
        var edition = "app/books/" + Guid.NewGuid();
        foreach(var route in new[]{"app/books","app/books/new",edition,edition+"/studio",edition+"/versions",edition+"/read",edition+"/export","qr/"+Guid.NewGuid(),"app/memories","app/memories?view=book","app/memories/"+Guid.NewGuid(),"app/notifications","app/journey","app/journey?mode=map","app/journey/linked-book/"+Guid.NewGuid(),"app/recovery","app/capsules","app/capsules/new","app/capsules/"+Guid.NewGuid(),"app/capsules/"+Guid.NewGuid()+"/edit"}) {
            using var html=await client.GetAsync(route);
            if(!html.IsSuccessStatusCode || html.Content.Headers.ContentType?.MediaType!="text/html" || !html.Headers.Contains("Content-Security-Policy")) throw new InvalidOperationException("SPA routing failed");
        }
        using var worker=await client.GetAsync("push-worker.js");
        if (!worker.IsSuccessStatusCode || worker.Content.Headers.ContentType?.MediaType=="text/html") throw new InvalidOperationException("Worker routing failed");
        if ((await client.GetAsync("api/v1/account")).StatusCode!=HttpStatusCode.Unauthorized ||
            (await client.GetAsync("missing.js")).StatusCode!=HttpStatusCode.NotFound)
            throw new InvalidOperationException("Fallback crossed an API or static boundary");
        Console.WriteLine($"Published {info.Environment["DOTNET_ENVIRONMENT"]} API ready. Twenty SPA links, service worker, missing script and protected API verified.");
    }
    if(samples!=null){Stage("idle");await Task.Delay(4000);Stage("seed");}
    var regenerated = Environment.GetEnvironmentVariable("OC_OPENAPI");
    if (!string.IsNullOrEmpty(regenerated))
        await File.WriteAllBytesAsync(regenerated, await client.GetByteArrayAsync("openapi/v1.json"));
    async Task<(Guid Id, string Proof, string? Url)?> TryProof(string email, string? kind = null, string? excludeProof = null) {
        await using var scope = provider.CreateAsyncScope();
        var ctx = scope.ServiceProvider.GetRequiredService<OurChapterDbContext>();
        var dpp = scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>();
        var upper = email.ToUpperInvariant();
        var items = await ctx.EmailOutboxMessages.AsNoTracking()
            .Where(x => x.RecipientEmail == upper && x.TextBody != null)
            .OrderByDescending(x => x.CreatedOnUtc)
            .ThenByDescending(x => x.Id)
            .Take(20)
            .ToListAsync();
        foreach (var item in items) {
            var body = item.HtmlBody == "protected:v1"
                ? Envelope.For(dpp, item.IdempotencyKey, item.RecipientEmail).Unprotect(item.TextBody!)
                : item.TextBody!;
            if (body.Contains("security activity", StringComparison.OrdinalIgnoreCase) || body.Contains("نشاط أمني", StringComparison.Ordinal)) continue;
            var isInvite = body.Contains("Partner invitation", StringComparison.Ordinal);
            if (kind == "invite" && !isInvite) continue;
            if (kind == "code" && isInvite) continue;
            var lastPart = body.Split(' ').Last();
            var urlMatch = System.Text.RegularExpressions.Regex.Match(body, @"https?://\S+/invite#token=\S+");
            var token = lastPart.Contains("#token=", StringComparison.Ordinal)
                ? lastPart[(lastPart.IndexOf("#token=", StringComparison.Ordinal) + "#token=".Length)..]
                : lastPart;
            if (!string.IsNullOrEmpty(excludeProof) && token == excludeProof) return null;
            return (item.Id, token, urlMatch.Success ? urlMatch.Value : null);
        }
        return null;
    }
    async Task<string> ProofText(string email) => (await TryProof(email))?.Proof ?? throw new InvalidOperationException("Missing outbox message");
    async Task<HttpResponseMessage> Post(string route,object data) {
        var response=await client.PostAsJsonAsync("api/v1/"+route,data);
        if(!response.IsSuccessStatusCode)throw new InvalidOperationException($"Fixture {route}: {(int)response.StatusCode}");
        return response;
    }
    async Task<Guid> Create(string route,object data) => (await (await Post(route,data)).Content.ReadFromJsonAsync<Receipt>())!.Id;
    string Email(string actor) => actor+"-"+id+"@example.test";
    async Task<AuthPair> Enrol(string actor) {
        var email = Email(actor);
        await Post("auth/register",new Register(email,password));
        await Post("auth/verify/confirm",new Proof(email,await ProofText(email)));
        return (await (await Post("auth/login",new Login(email,password))).Content.ReadFromJsonAsync<AuthPair>())!;
    }
    void As(AuthPair value) => client.DefaultRequestHeaders.Authorization = new("Bearer",value.AccessToken);
    async Task<Guid> SpaceFor(AuthPair value) {
        As(value);
        var profile=(await client.GetFromJsonAsync<Profile>("api/v1/account"))!;
        // Trusted synthetic readiness fixture. No scanner or derivative success is inferred from seeding.
        var bytes=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAACXBIWXMAAAABAAAAAQBPJcTWAAAAIUlEQVR4nGP8y0AaYCFRPcOoBmIAC1GqkMCoBmIAyaEEAGgAATusqEGCAAAAAElFTkSuQmCC");
        var asset=Asset.Start(profile.Id,null,"staged","image/png",bytes.Length,TimeProvider.System.GetUtcNow());
        asset.Append(0,bytes.Length);
        asset.Process(16,16,Convert.ToHexString(SHA256.HashData(bytes)));
        db.Assets.Add(asset);
        await db.SaveChangesAsync();
        foreach(var variant in new[]{"original","preview","small","thumb"})await File.WriteAllBytesAsync(files.FilePath(asset.Id,variant),bytes);
        await Create("space",new Personalize("Fixture",asset.Id));
        return asset.Id;
    }
    var founder=await Enrol("founder");
    var partner=await Enrol("partner");
    var outsider=await Enrol("outsider");
    await SpaceFor(outsider);
    var media=await SpaceFor(founder);
    await Post("invitations",new Invite(Email("partner")));
    As(partner);
    await Post("invitations/accept",new Answer(await ProofText(Email("partner"))));
    As(founder);
    var category=(await client.GetFromJsonAsync<CategoryView[]>("api/v1/categories"))!.First().Id;
    var memory=await Create("memories",new MemoryContent("Fixture",new DateOnly(2026,4,1),[media],[category]));
    var transportOnly=Environment.GetEnvironmentVariable("OC_LIVE_TRANSPORT_ONLY")=="1";
    var book=Guid.Empty;
    if (!transportOnly) {
        var sheet=new Canvas(Guid.NewGuid(),1000,1000,[new Element(Guid.NewGuid(),"text",40,80,800,100,0,Text:"Chapter ذكرى",FontSize:34)]);
        book=await Create("books",new NewBook(Guid.NewGuid(),new Design("Fixture",[sheet])));
    }
    Stage("browser");
    // Jobs are processed by the API host's Embedded worker mode (Worker:Mode=Embedded).
    // Disposable loopback-only test harness helper for offline outbox proof reading and expiry setup.
    helper.Prefixes.Add(helperOrigin);
    helper.Start();
    helperLoop = Task.Run(async () => {
        while (!stop.IsCancellationRequested && helper.IsListening) {
            HttpListenerContext ctx;
            try { ctx = await helper.GetContextAsync().WaitAsync(stop.Token); }
            catch { break; }
            try {
                if (ctx.Request.Headers["X-Fixture-Key"] != helperKey) {
                    ctx.Response.StatusCode = 403;
                    ctx.Response.Close();
                    continue;
                }
                var path = ctx.Request.Url?.AbsolutePath ?? "";
                var targetEmail = (ctx.Request.QueryString["email"] ?? "").Trim();
                if (!targetEmail.EndsWith("@example.test", StringComparison.OrdinalIgnoreCase)) {
                    ctx.Response.StatusCode = 400;
                    ctx.Response.Close();
                    continue;
                }
                if (path == "/proof" && ctx.Request.HttpMethod == "GET") {
                    var kind = ctx.Request.QueryString["kind"];
                    var prev = ctx.Request.QueryString["prev"];
                    var found = await TryProof(targetEmail, kind, prev);
                    if (found == null) { ctx.Response.StatusCode = 404; ctx.Response.Close(); continue; }
                    var payload = JsonSerializer.SerializeToUtf8Bytes(new { id = found.Value.Id, proof = found.Value.Proof, url = found.Value.Url });
                    ctx.Response.ContentType = "application/json";
                    await ctx.Response.OutputStream.WriteAsync(payload, stop.Token);
                    ctx.Response.Close();
                } else if (path == "/expire-invitation" && ctx.Request.HttpMethod == "POST") {
                    await using var scope = provider.CreateAsyncScope();
                    var ctxDb = scope.ServiceProvider.GetRequiredService<OurChapterDbContext>();
                    var upper = targetEmail.ToUpperInvariant();
                    var updated = await ctxDb.Invitations.Where(i => i.Email == upper && i.State == "pending")
                        .ExecuteUpdateAsync(u => u.SetProperty(i => i.Until, DateTimeOffset.UtcNow.AddMinutes(-5)), stop.Token);
                    var payload = JsonSerializer.SerializeToUtf8Bytes(new { updated });
                    ctx.Response.ContentType = "application/json";
                    await ctx.Response.OutputStream.WriteAsync(payload, stop.Token);
                    ctx.Response.Close();
                } else {
                    ctx.Response.StatusCode = 404;
                    ctx.Response.Close();
                }
            } catch {
                try { ctx.Response.StatusCode = 500; ctx.Response.Close(); } catch { }
            }
        }
    });
    var run=new ProcessStartInfo("node"){WorkingDirectory=args[1],UseShellExecute=false,CreateNoWindow=true};
    foreach(var arg in new[]{"node_modules/playwright/cli.js","test","-c","playwright.live.config.ts"})run.ArgumentList.Add(arg);
    if (Environment.GetEnvironmentVariable("OC_LIVE_GREP") is { Length: > 0 } grep) {
        run.ArgumentList.Add("--grep");
        run.ArgumentList.Add(grep);
    }
    var filter = Environment.GetEnvironmentVariable("OC_LIVE_FILTER");
    if (transportOnly) run.ArgumentList.Add("transport.spec.ts");
    else if (!string.IsNullOrWhiteSpace(filter))
        foreach (var token in filter.Split(' ', StringSplitOptions.RemoveEmptyEntries))
            run.ArgumentList.Add(token);
    run.Environment["OC_FIXTURE_ID"]=id;
    run.Environment["OC_FIXTURE_PASSWORD"]=password;
    run.Environment["OC_FIXTURE_HELPER_URL"]=helperOrigin;
    run.Environment["OC_FIXTURE_HELPER_KEY"]=helperKey;
    run.Environment["OC_BOOK"]=book.ToString();
    run.Environment["OC_MEMORY"]=memory.ToString();
    run.Environment["OC_MEDIA"]=media.ToString();
    run.RedirectStandardOutput=true;
    run.RedirectStandardError=true;
    using var tests=Process.Start(run)!;
    void Report(object sender,DataReceivedEventArgs line) {
        if (line.Data is not string message || message.Contains(password) || message.Contains(helperKey) || message.Contains("@example.test") || message.Contains("Bearer ",StringComparison.OrdinalIgnoreCase)) return;
        if (System.Text.RegularExpressions.Regex.IsMatch(message,@"^\s*(Running |[✓✘×]|ok |x |[0-9]+[ )]|Error:|Expected:|Received:|Live |SignalR |Trace |Tests |.*\.spec\.ts:\d+:\d+ ›)"))
            Console.WriteLine(message);
    }
    tests.OutputDataReceived+=Report;
    tests.ErrorDataReceived+=Report;
    tests.BeginOutputReadLine();
    tests.BeginErrorReadLine();
    await tests.WaitForExitAsync();
    if(samples!=null){
        Stage("settle");await Task.Delay(6000);
        server.Kill(true);await server.WaitForExitAsync();
        if (tests.ExitCode == 0 && Environment.GetEnvironmentVariable("OC_STABILITY") == "1")
        {
            static string Digest(string path)
            {
                using var stream = File.OpenRead(path);
                return Convert.ToHexString(SHA256.HashData(stream));
            }
            var album = Path.Combine(Environment.GetEnvironmentVariable("OC_RESOURCE_FIXTURES")!, "print");
            var actual = Directory.EnumerateFiles(files.Root, "*.original").Select(Digest).ToHashSet();
            if (Enumerable.Range(0, 12).Any(i => !actual.Contains(Digest(Path.Combine(album, $"{i:00}.jpg")))))
                throw new InvalidOperationException("An original synthetic photograph changed or is missing.");
            if (Directory.EnumerateFiles(files.Root, "*.tmp").Any())
                throw new InvalidOperationException("Unreleased private spool after the workload.");
            Console.WriteLine("All twelve synthetic originals matched byte-for-byte and private staging was empty.");
        }
        Stage("restart");
        using var restart=Process.Start(info)!;
        restart.BeginOutputReadLine();
        try {
            for(var i=0;;i++) {
                if(restart.HasExited||i>100)throw new InvalidOperationException("Restart failed");
                try{if((await client.GetAsync("health/ready")).IsSuccessStatusCode)break;}catch(HttpRequestException){}
                await Task.Delay(500);
            }
            Stage("recovered");
            if(Environment.GetEnvironmentVariable("OC_STABILITY") == "1" || Environment.GetEnvironmentVariable("OC_VERIFY_HISTORY") == "1"){
                client.DefaultRequestHeaders.Authorization=null;
                As((await (await Post("auth/login",new Login(Email("founder"),password))).Content.ReadFromJsonAsync<AuthPair>())!);
            }
            if(Environment.GetEnvironmentVariable("OC_VERIFY_HISTORY") == "1"){
                var history=await client.GetFromJsonAsync<Guid[]>("api/v1/memories/bulk-operations?restore=false");
                if(history is not { Length: > 0 }) throw new InvalidOperationException("Missing restart history.");
                (await client.GetAsync("api/v1/memories/bulk-operations/"+history[0])).EnsureSuccessStatusCode();
            }
            var check=await client.GetAsync("api/v1/memories?limit=1");
            check.EnsureSuccessStatusCode();await Task.Delay(3000);
        }finally{if(!restart.HasExited){restart.Kill(true);await restart.WaitForExitAsync();}}
    }
    return tests.ExitCode;
}
finally {
    stop.Cancel();
    if (helper.IsListening) try { helper.Stop(); } catch { }
    if (helperLoop != null) try { await helperLoop; } catch { }
    if(pump!=null)try{await pump;}catch(OperationCanceledException){}catch(Exception e){Console.Error.WriteLine("Worker failure "+e.GetType().Name);}
    if(launched&&!server.HasExited){server.Kill(true);await server.WaitForExitAsync();}
    try {
        if(created&&db.Database.GetDbConnection().Database==dbName)await db.Database.EnsureDeletedAsync();
    } finally {
        if(temp.Parent?.FullName==Path.TrimEndingDirectorySeparator(Path.GetTempPath())&&temp.Name.StartsWith("oc-fixture-"))temp.Delete(true);
    }
}
