using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("PrismRead Studio")]
[assembly: AssemblyDescription("Portable document reader")]
[assembly: AssemblyProduct("PrismRead Studio")]
[assembly: AssemblyCompany("Omar Kassim")]
[assembly: AssemblyVersion("1.4.1.0")]
[assembly: AssemblyFileVersion("1.4.1.0")]

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new ReaderWindow());
    }
}

internal sealed class ReaderWindow : Form
{
    private readonly WebView2 mainView = new WebView2();
    private readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = Int32.MaxValue, RecursionLimit = 100 };
    private readonly Dictionary<string, HtmlView> htmlViews = new Dictionary<string, HtmlView>(StringComparer.OrdinalIgnoreCase);
    private readonly HashSet<string> allowedHtml = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    private CoreWebView2Environment environment;
    private string dataFolder;
    private int generation;
    private bool closing;
    private bool fullScreen;
    private bool presentationEnteredFullScreen;
    private FormBorderStyle previousBorder;
    private FormWindowState previousState;
    private Rectangle previousBounds;

    private sealed class HtmlView
    {
        public WebView2 Control;
        public Task Initialize;
    }

    public ReaderWindow()
    {
        Text = "PrismRead Studio";
        try { Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(780, 520);
        Size = new Size(1280, 820);
#if TEST_BUILD
        ShowInTaskbar = false;
        Opacity = 0;
        StartPosition = FormStartPosition.Manual;
        Location = new Point(-3000, -3000);
#endif
        BackColor = Color.FromArgb(18, 10, 29);
        mainView.Dock = DockStyle.Fill;
        Controls.Add(mainView);
        Shown += async delegate { await InitializeReader(); };
        FormClosing += delegate { closing = true; };
        FormClosed += delegate {
            foreach (HtmlView view in htmlViews.Values) view.Control.Dispose();
            mainView.Dispose();
        };
    }

    private static byte[] ReadResource(string name)
    {
        using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        {
            if (stream == null) throw new InvalidOperationException("Missing resource: " + name);
            using (MemoryStream memory = new MemoryStream()) { stream.CopyTo(memory); return memory.ToArray(); }
        }
    }

    private async Task InitializeReader()
    {
        try
        {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            dataFolder = Path.Combine(root, "PrismRead Data");
            try { Directory.CreateDirectory(dataFolder); }
            catch { dataFolder = Path.Combine(System.Environment.GetFolderPath(System.Environment.SpecialFolder.LocalApplicationData), "PrismRead Studio"); Directory.CreateDirectory(dataFolder); }
            string ui = Path.Combine(dataFolder, "ui");
            Directory.CreateDirectory(ui);
            File.WriteAllBytes(Path.Combine(ui, "reader.html"), ReadResource("PrismRead.UI"));
            environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dataFolder, "Profile"), null);
            await mainView.EnsureCoreWebView2Async(environment);
            CoreWebView2 core = mainView.CoreWebView2;
            core.Settings.IsWebMessageEnabled = true;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = true;
            core.SetVirtualHostNameToFolderMapping("prismread.local", ui, CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
                Uri uri;
                if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out uri) || uri.Scheme != "https" || uri.Host != "prismread.local") e.Cancel = true;
            };
            core.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) { e.Handled = true; };
            core.WebMessageReceived += OnMessage;
            core.Navigate("https://prismread.local/reader.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "تعذر تشغيل محرك العرض. تأكد من تثبيت Microsoft Edge WebView2 Runtime ووجود صلاحية الكتابة بجوار البرنامج.\n\nThe reader could not start. Check Microsoft Edge WebView2 Runtime and folder permissions.\n\n" + ex.Message, "PrismRead Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private void Send(object value)
    {
        if (!closing && mainView.CoreWebView2 != null) mainView.CoreWebView2.PostWebMessageAsJson(json.Serialize(value));
    }

    private static string StringValue(Dictionary<string, object> message, string key)
    {
        object value;
        return message.TryGetValue(key, out value) && value != null ? Convert.ToString(value) : "";
    }

    private async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        Uri origin;
        if (!Uri.TryCreate(e.Source, UriKind.Absolute, out origin) || origin.Scheme != "https" || origin.Host != "prismread.local") return;
        try
        {
            Dictionary<string, object> message = json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
            if (message == null) return;
            string type = StringValue(message, "type");
            if (type == "ready")
            {
                Send(new { type = "systemLanguage", language = System.Globalization.CultureInfo.CurrentUICulture.Name });
                string[] args = System.Environment.GetCommandLineArgs();
                if (args.Length > 1)
                {
                    string[] paths = new string[args.Length - 1];
                    Array.Copy(args, 1, paths, 0, paths.Length);
                    await OpenPaths(paths);
                }
            }
#if TEST_BUILD
            else if (type == "testOpen")
            {
                string file = Path.GetFullPath(System.Environment.GetEnvironmentVariable("PRISMREAD_TEST_HTML"));
                allowedHtml.Add(file);
                Send(new { type = "files", files = new[] { new { name = Path.GetFileName(file), data = "", path = file } } });
            }
#endif
            else if (type == "pick") await PickFiles();
            else if (type == "external")
            {
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://www.linkedin.com/in/omar-kassim-7b6672442/") { UseShellExecute = true });
            }
            else if (type == "website")
            {
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("https://bashdeveloper.amplify.app/") { UseShellExecute = true });
            }
            else if (type == "htmlHide") HideHtml();
            else if (type == "htmlClose") CloseHtml(StringValue(message, "path"));
            else if (type == "htmlShow") await ShowHtml(StringValue(message, "path"), message);
            else if (type == "htmlCommand")
            {
                string path = StringValue(message, "path"), command = StringValue(message, "command");
                if (command == "find") await FindHtml(path, StringValue(message, "query"), StringValue(message, "backward") == "True");
                else HtmlCommand(path, command);
            }
            else if (type == "saveFile") SaveFile(message);
            else if (type == "pdfSecurity") await PdfSecurity(message);
            else if (type == "fullscreen") ToggleFullScreen();
            else if (type == "presentationFullscreen")
            {
                bool enabled = StringValue(message, "enabled") == "True";
                if (enabled && !fullScreen) { ToggleFullScreen(); presentationEnteredFullScreen = true; }
                else if (!enabled && presentationEnteredFullScreen)
                {
                    if (fullScreen) ToggleFullScreen();
                    presentationEnteredFullScreen = false;
                }
            }
            else if (type == "scan") AcquireScan();
            else if (type == "wordToPdf") await WordToPdf(StringValue(message, "html"), StringValue(message, "name"));
        }
        catch (Exception ex) { Send(new { type = "error", message = ex.Message }); }
    }

    private async Task PickFiles()
    {
        string[] selected;
        using (OpenFileDialog dialog = new OpenFileDialog())
        {
            dialog.Multiselect = true;
            dialog.Title = "PrismRead Studio";
            dialog.Filter = "Supported files / الملفات المدعومة|*.pdf;*.pptx;*.docx;*.xlsx;*.xls;*.xlsm;*.xlsb;*.ods;*.csv;*.tsv;*.html;*.htm;*.xhtml;*.txt;*.md;*.log;*.json;*.xml;*.jpg;*.jpeg;*.png;*.ico|Presentations / العروض التقديمية|*.pptx|Images / الصور|*.jpg;*.jpeg;*.png;*.ico|All files / كل الملفات|*.*";
            if (dialog.ShowDialog(this) != DialogResult.OK) return;
            selected = dialog.FileNames;
        }
        await OpenPaths(selected);
    }

    private async Task OpenPaths(string[] selected)
    {
        foreach (string file in selected)
        {
            try
            {
                if (!File.Exists(file)) continue;
                string ext = Path.GetExtension(file).ToLowerInvariant();
                bool isHtml = ext == ".html" || ext == ".htm" || ext == ".xhtml";
                if (isHtml) allowedHtml.Add(Path.GetFullPath(file));
                string data = isHtml ? "" : await Task.Run(delegate { return Convert.ToBase64String(File.ReadAllBytes(file)); });
                Send(new { type = "files", files = new[] { new { name = Path.GetFileName(file), data = data, path = isHtml ? Path.GetFullPath(file) : null } } });
            }
            catch (Exception ex) { Send(new { type = "error", message = Path.GetFileName(file) + ": " + ex.Message }); }
        }
    }

    private void HideHtml()
    {
        generation++;
        foreach (HtmlView view in htmlViews.Values) view.Control.Visible = false;
    }

    private async Task InitializeHtml(HtmlView view, string path)
    {
        await view.Control.EnsureCoreWebView2Async(environment);
        if (closing || view.Control.IsDisposed) return;
        CoreWebView2 core = view.Control.CoreWebView2;
        core.Settings.IsWebMessageEnabled = false;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.AreDevToolsEnabled = false;
        core.SourceChanged += delegate {
            Send(new { type = "htmlState", path = path, url = core.Source });
        };
        core.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) {
            e.Handled = true;
            Uri uri;
            if (Uri.TryCreate(e.Uri, UriKind.Absolute, out uri) && (uri.Scheme == "http" || uri.Scheme == "https" || uri.Scheme == "file"))
                core.Navigate(uri.AbsoluteUri);
        };
        core.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
            Uri uri;
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out uri) || (uri.Scheme != "http" && uri.Scheme != "https" && uri.Scheme != "file" && uri.Scheme != "about" && uri.Scheme != "data" && uri.Scheme != "blob")) e.Cancel = true;
        };
        core.Navigate(new Uri(path).AbsoluteUri);
    }

    private async Task ShowHtml(string path, Dictionary<string, object> message)
    {
        if (String.IsNullOrEmpty(path) || !allowedHtml.Contains(path) || !File.Exists(path)) return;
        HideHtml();
        int current = generation;
        HtmlView view;
        if (!htmlViews.TryGetValue(path, out view))
        {
            view = new HtmlView { Control = new WebView2 { Visible = false } };
            htmlViews[path] = view;
            Controls.Add(view.Control);
            view.Initialize = InitializeHtml(view, path);
        }
        try { await view.Initialize; }
        catch { htmlViews.Remove(path); Controls.Remove(view.Control); view.Control.Dispose(); throw; }
        if (closing || current != generation || view.Control.IsDisposed) return;
        Dictionary<string, object> rect = message["rect"] as Dictionary<string, object>;
        if (rect == null) return;
        double dpi = Math.Max(0.5, Math.Min(4, Convert.ToDouble(message["dpi"])));
        int x = Math.Max(0, (int)Math.Round(Convert.ToDouble(rect["x"]) * dpi));
        int y = Math.Max(0, (int)Math.Round(Convert.ToDouble(rect["y"]) * dpi));
        int w = Math.Min(ClientSize.Width - x, (int)Math.Round(Convert.ToDouble(rect["w"]) * dpi));
        int h = Math.Min(ClientSize.Height - y, (int)Math.Round(Convert.ToDouble(rect["h"]) * dpi));
        if (w < 1 || h < 1) return;
        view.Control.Bounds = new Rectangle(x, y, w, h);
        view.Control.Visible = true;
        view.Control.BringToFront();
    }

    private void CloseHtml(string path)
    {
        HtmlView view;
        if (!htmlViews.TryGetValue(path, out view)) return;
        generation++;
        htmlViews.Remove(path);
        Controls.Remove(view.Control);
        view.Control.Dispose();
    }

    private void HtmlCommand(string path, string command)
    {
        HtmlView view;
        if (!htmlViews.TryGetValue(path, out view) || view.Control.CoreWebView2 == null) return;
        CoreWebView2 core = view.Control.CoreWebView2;
        if (command == "back" && core.CanGoBack) core.GoBack();
        else if (command == "forward" && core.CanGoForward) core.GoForward();
        else if (command == "reload") core.Reload();
    }

    private async Task FindHtml(string path, string query, bool backward)
    {
        HtmlView view;
        if (!htmlViews.TryGetValue(path, out view) || view.Control.CoreWebView2 == null) return;
        string script = "window.find(" + json.Serialize(query) + ",false," + (backward ? "true" : "false") + ",true)";
        string result = await view.Control.CoreWebView2.ExecuteScriptAsync(script);
        Send(new { type = "htmlFind", path = path, found = result == "true" });
    }

    private void SaveFile(Dictionary<string, object> message)
    {
        string name = Path.GetFileName(StringValue(message, "name"));
        if (String.IsNullOrWhiteSpace(name)) name = "PrismRead.pdf";
        using (SaveFileDialog dialog = new SaveFileDialog())
        {
            dialog.FileName = name;
            dialog.OverwritePrompt = true;
            dialog.Title = "PrismRead Studio";
            if (dialog.ShowDialog(this) != DialogResult.OK) return;
            File.WriteAllBytes(dialog.FileName, Convert.FromBase64String(StringValue(message, "data")));
            Send(new { type = "saved", name = Path.GetFileName(dialog.FileName) });
        }
    }

    private void ToggleFullScreen()
    {
        if (!fullScreen)
        {
            previousBorder = FormBorderStyle;
            previousState = WindowState;
            previousBounds = Bounds;
            Rectangle screen = Screen.FromControl(this).Bounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen;
            fullScreen = true;
        }
        else
        {
            FormBorderStyle = previousBorder;
            Bounds = previousBounds;
            WindowState = previousState;
            fullScreen = false;
        }
    }

    private void AcquireScan()
    {
        object dialog = null, image = null;
        string temp = Path.Combine(dataFolder, "Temp", Guid.NewGuid().ToString("N") + ".wia");
        try
        {
            Type type = Type.GetTypeFromProgID("WIA.CommonDialog");
            if (type == null) throw new InvalidOperationException("Windows Image Acquisition is unavailable.");
            dialog = Activator.CreateInstance(type);
            dynamic common = dialog;
            image = common.ShowAcquireImage(1, 0, 0, "{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}", true, true, false);
            if (image == null) return;
            Directory.CreateDirectory(Path.GetDirectoryName(temp));
            ((dynamic)image).SaveFile(temp);
            using (System.Drawing.Image bitmap = System.Drawing.Image.FromFile(temp))
            using (MemoryStream memory = new MemoryStream())
            {
                bitmap.Save(memory, System.Drawing.Imaging.ImageFormat.Png);
                Send(new { type = "files", files = new[] { new { name = "Scan-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".png", data = Convert.ToBase64String(memory.ToArray()), path = (string)null } } });
            }
        }
        catch (Exception ex) { Send(new { type = "error", message = "Scanner: " + ex.Message }); }
        finally
        {
            if (image != null && Marshal.IsComObject(image)) Marshal.FinalReleaseComObject(image);
            if (dialog != null && Marshal.IsComObject(dialog)) Marshal.FinalReleaseComObject(dialog);
            try { if (File.Exists(temp)) File.Delete(temp); } catch { }
        }
    }

    private async Task WordToPdf(string html, string name)
    {
        string temp = Path.Combine(dataFolder, "Temp", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(temp);
        string input = Path.Combine(temp, "document.html"), output = Path.Combine(temp, "document.pdf");
        WebView2 printer = new WebView2 { Visible = false };
        Controls.Add(printer);
        try
        {
            string page = "<!doctype html><html><head><meta charset=\"utf-8\"><style>@page{size:A4;margin:18mm}body{font-family:'Segoe UI',Arial,sans-serif;font-size:11pt;line-height:1.5;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:5px}h1,h2,h3{break-after:avoid}tr,img{break-inside:avoid}</style></head><body>" + html + "</body></html>";
            File.WriteAllText(input, page, new UTF8Encoding(false));
            await printer.EnsureCoreWebView2Async(environment);
            CoreWebView2 core = printer.CoreWebView2;
            core.Settings.IsScriptEnabled = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            string uri = new Uri(input).AbsoluteUri;
            core.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) { if (e.Uri != uri) e.Cancel = true; };
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += delegate(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
                string u = e.Request.Uri;
                if (u != uri && !u.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                    e.Response = environment.CreateWebResourceResponse(new MemoryStream(), 403, "Blocked", "");
            };
            TaskCompletionSource<bool> loaded = new TaskCompletionSource<bool>();
            core.NavigationCompleted += delegate(object sender, CoreWebView2NavigationCompletedEventArgs e) { loaded.TrySetResult(e.IsSuccess); };
            core.Navigate(uri);
            if (await Task.WhenAny(loaded.Task, Task.Delay(30000)) != loaded.Task || !loaded.Task.Result)
                throw new InvalidOperationException("Could not prepare the document for printing.");
            if (!await core.PrintToPdfAsync(output, null)) throw new InvalidOperationException("PDF rendering failed.");
            Send(new { type = "generatedFile", name = Path.GetFileNameWithoutExtension(name) + ".pdf", data = Convert.ToBase64String(File.ReadAllBytes(output)) });
        }
        finally
        {
            Controls.Remove(printer);
            printer.Dispose();
            try { Directory.Delete(temp, true); } catch { }
        }
    }

    private async Task PdfSecurity(Dictionary<string, object> message)
    {
        string password = StringValue(message, "password");
        string mode = StringValue(message, "mode");
        if (password.IndexOfAny(new char[] { '\r', '\n', '\0' }) >= 0 || (mode != "lock" && mode != "unlock"))
            throw new ArgumentException("Invalid password or operation.");
        byte[] input = Convert.FromBase64String(StringValue(message, "data"));
        string tool = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Tools", "qpdf", "qpdf.exe");
        if (!File.Exists(tool)) throw new FileNotFoundException("PDF security component is missing.", tool);
        byte[] output = await Task.Run(delegate {
            string temp = Path.Combine(dataFolder, "Temp", Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(temp);
            try
            {
                string source = Path.Combine(temp, "input.pdf"), result = Path.Combine(temp, "output.pdf");
                File.WriteAllBytes(source, input);
                string args = mode == "lock"
                    ? source + "\n--encrypt\n--user-password=" + password + "\n--owner-password=" + Guid.NewGuid().ToString("N") + "\n--bits=256\n--\n" + result + "\n"
                    : source + "\n--password=" + password + "\n--decrypt\n" + result + "\n";
                System.Diagnostics.ProcessStartInfo start = new System.Diagnostics.ProcessStartInfo(tool, "@-");
                start.UseShellExecute = false;
                start.CreateNoWindow = true;
                start.RedirectStandardInput = true;
                start.RedirectStandardOutput = true;
                start.RedirectStandardError = true;
                using (System.Diagnostics.Process process = System.Diagnostics.Process.Start(start))
                {
                    Task<string> stdout = process.StandardOutput.ReadToEndAsync();
                    Task<string> stderr = process.StandardError.ReadToEndAsync();
                    byte[] bytes = Encoding.UTF8.GetBytes(args);
                    process.StandardInput.BaseStream.Write(bytes, 0, bytes.Length);
                    process.StandardInput.Close();
                    process.WaitForExit();
                    string error = stderr.Result;
                    if (process.ExitCode != 0 && process.ExitCode != 3)
                        throw new InvalidOperationException(String.IsNullOrWhiteSpace(error) ? "PDF security operation failed." : error);
                }
                return File.ReadAllBytes(result);
            }
            finally { try { Directory.Delete(temp, true); } catch { } }
        });
        Send(new { type = "securityResult", data = Convert.ToBase64String(output), mode = mode, name = StringValue(message, "name") });
    }
}
