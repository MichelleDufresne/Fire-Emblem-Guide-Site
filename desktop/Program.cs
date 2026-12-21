using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int RegisterWindowMessage(string message);
    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr window, int message, IntPtr wParam, IntPtr lParam);
    internal static readonly int OpenMessage = RegisterWindowMessage("FireEmblemJournal.OpenGame.v1");

    [STAThread]
    static void Main()
    {
        using var instance = new Mutex(true, @"Local\FireEmblemJournal.Desktop.v1", out var first);
        var requested = Environment.GetCommandLineArgs().Skip(1).FirstOrDefault(x => x == "--game=three-houses" || x == "--game=fortunes-weave") ?? "--game=fortunes-weave";
        if (!first)
        {
            var choice = requested == "--game=three-houses" ? 1 : 2;
            PostMessage(new IntPtr(0xffff), OpenMessage, (IntPtr)choice, IntPtr.Zero);
            return;
        }
        ApplicationConfiguration.Initialize();
        Application.Run(new EmblemWindow(requested.Substring(7)));
    }
}

internal sealed class EmblemWindow : Form
{
    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);

    private readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(247, 249, 250) };

    private string requestedGame;

    public EmblemWindow(string game)
    {
        requestedGame = game;
        Text = "Fire Emblem Guide Site";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(1920, 1200);
        MinimumSize = new Size(900, 600);
        BackColor = Color.FromArgb(242, 245, 247);
        Controls.Add(view);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int caption = 0xf7f5f2, text = 0x4b3926, border = 0xe8e3db;
        DwmSetWindowAttribute(Handle, 35, ref caption, 4);
        DwmSetWindowAttribute(Handle, 36, ref text, 4);
        DwmSetWindowAttribute(Handle, 34, ref border, 4);
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Emblem", "WebView");
        // A single-file build extracts the guide beside its assemblies. A local
        // development build reads the project directory so edits are visible.
        var content = Path.Combine(AppContext.BaseDirectory, "dist");
        if (!File.Exists(Path.Combine(content, "index.html")))
            content = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "dist"));
        if (!File.Exists(Path.Combine(content, "index.html")))
        {
            MessageBox.Show(this, "The guide files are missing. Download the Windows app again or rebuild it from source.", Text);
            Close();
            return;
        }
        try
        {
            var environment = await CoreWebView2Environment.CreateAsync(null, profile);
            await view.EnsureCoreWebView2Async(environment);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this, "Install the Microsoft Edge WebView2 Runtime and reopen the app.", Text);
            Close();
            return;
        }
        view.CoreWebView2.Settings.IsStatusBarEnabled = false;
        view.CoreWebView2.Settings.IsZoomControlEnabled = false;
        view.ZoomFactor = .85;
        view.CoreWebView2.WebMessageReceived += HandleMessage;
        view.CoreWebView2.Profile.PreferredColorScheme = CoreWebView2PreferredColorScheme.Light;
        view.CoreWebView2.SetVirtualHostNameToFolderMapping("emblem.local", content, CoreWebView2HostResourceAccessKind.DenyCors);
        view.CoreWebView2.NewWindowRequested += (_, args) =>
        {
            args.Handled = true;
            if (Uri.TryCreate(args.Uri, UriKind.Absolute, out var link) && link.Scheme is "https" or "http")
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(link.AbsoluteUri) { UseShellExecute = true });
        };
        NavigateToGame();
    }

    private void NavigateToGame()
    {
        view.Source = new Uri("https://emblem.local/index.html?game=" + requestedGame);
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == Program.OpenMessage)
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
            var game = message.WParam.ToInt64() switch { 1 => "three-houses", 2 => "fortunes-weave", _ => null };
            if (game is not null)
            {
                requestedGame = game;
                if (view.CoreWebView2 is not null && view.Source?.Query != "?game=" + game) NavigateToGame();
            }
            return;
        }
        base.WndProc(ref message);
    }
    private void HandleMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (!Uri.TryCreate(args.Source, UriKind.Absolute, out var origin) || origin.GetLeftPart(UriPartial.Authority) != "https://emblem.local") return;
        try
        {
            using var message = JsonDocument.Parse(args.WebMessageAsJson);
            var root = message.RootElement;
            if (!root.TryGetProperty("type", out var type)) return;
            if (type.GetString() == "ui-scale")
            {
                view.ZoomFactor = Math.Clamp(root.GetProperty("value").GetDouble(), 70, 125) / 100;
                return;
            }
            if (type.GetString() is not ("save-folder" or "autosave" or "read-save" or "reset-save")) return;
            var reset = type.GetString() == "reset-save";
            var save = reset || type.GetString() == "autosave" ? root.GetProperty("save") : root;
            var game = save.GetProperty("game").GetString();
            if (game is not ("three-houses" or "fortunes-weave")) return;
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Fire Emblem", "Saves", game);
            if (type.GetString() == "read-save")
            {
                var stored = ReadSave(folder, game);
                view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "restore-save", game, save = stored }));
                return;
            }
            Directory.CreateDirectory(folder);
            if (type.GetString() == "save-folder")
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(folder) { UseShellExecute = true });
            else if (save.GetProperty("format").GetString() == "fire-emblem-journal" && save.GetProperty("version").GetInt32() == 1)
            {
                WriteSave(folder, save);
                if (reset) File.Delete(Path.Combine(folder, "autosave.previous.json"));
            }
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or System.ComponentModel.Win32Exception)
        {
            view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "save-error", message = "Could not access the save folder. Use Export to keep a copy." }));
        }
    }

    private readonly Dictionary<string, string> previousPayloads = new();
    private static JsonElement? ReadSave(string folder, string game)
    {
        foreach (var name in new[] { "autosave.json", "autosave.previous.json" })
        {
            var file = Path.Combine(folder, name);
            if (!File.Exists(file)) continue;
            try
            {
                using var doc = JsonDocument.Parse(File.ReadAllText(file));
                var root = doc.RootElement;
                if (root.TryGetProperty("format", out var format) && format.GetString() == "fire-emblem-journal"
                    && root.TryGetProperty("version", out var version) && version.GetInt32() == 1
                    && root.TryGetProperty("game", out var id) && id.GetString() == game
                    && root.TryGetProperty("payload", out var payload) && payload.TryGetProperty("journal", out var journal)
                    && journal.ValueKind == JsonValueKind.Object) return root.Clone();
            }
            catch (Exception error) when (error is JsonException or InvalidOperationException or FormatException) { }
        }
        return null;
    }
    private void WriteSave(string folder, JsonElement save)
    {
        var payload = save.GetProperty("payload").GetRawText();
        var current = Path.Combine(folder, "autosave.json");
        if (!previousPayloads.ContainsKey(folder) && File.Exists(current))
        {
            try
            {
                using var existing = JsonDocument.Parse(File.ReadAllText(current));
                if (existing.RootElement.TryGetProperty("payload", out var stored))
                    previousPayloads[folder] = stored.GetRawText();
            }
            catch (JsonException) { }
        }
        if (previousPayloads.GetValueOrDefault(folder) == payload && File.Exists(current)) return;
        var temp = Path.Combine(folder, Guid.NewGuid() + ".tmp");
        try
        {
            File.WriteAllText(temp, save.GetRawText());
            if (File.Exists(current))
                File.Replace(temp, current, Path.Combine(folder, "autosave.previous.json"));
            else File.Move(temp, current);
            previousPayloads[folder] = payload;
        }
        finally { File.Delete(temp); }
    }
}
