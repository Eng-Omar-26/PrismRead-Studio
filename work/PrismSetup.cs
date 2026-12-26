using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("PrismRead Studio Setup")]
[assembly: AssemblyProduct("PrismRead Studio")]
[assembly: AssemblyCompany("Omar Kassim")]
[assembly: AssemblyVersion("1.3.1.0")]
[assembly: AssemblyFileVersion("1.3.1.0")]

internal static class SetupProgram
{
    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if (args.Length > 1 && args[0] == "--remove")
        {
            try { SetupFiles.Remove(args[1]); }
            catch (Exception ex) { MessageBox.Show(ex.Message, "PrismRead Studio", MessageBoxButtons.OK, MessageBoxIcon.Error); }
            return;
        }
        if (args.Length > 0 && args[0] == "--uninstall")
        {
            if (MessageBox.Show("Remove PrismRead Studio? User data will be kept.\nإزالة البرنامج؟ ستبقى بيانات المستخدم.", "PrismRead Studio", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            try
            {
                string temp = Path.Combine(Path.GetTempPath(), "PrismRead-Remove-" + Guid.NewGuid().ToString("N") + ".exe");
                File.Copy(Application.ExecutablePath, temp);
                Process.Start(new ProcessStartInfo(temp, "--remove \"" + AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\') + "\"") { UseShellExecute = true });
            }
            catch (Exception ex) { MessageBox.Show(ex.Message); }
            return;
        }
        Application.Run(new SetupWindow());
    }
}

internal static class SetupFiles
{
    internal const string Marker = ".prismread-install", Manifest = ".prismread-files";
    internal static string Hash(string file)
    {
        using (SHA256 sha = SHA256.Create())
        using (Stream s = File.OpenRead(file)) return BitConverter.ToString(sha.ComputeHash(s)).Replace("-", "");
    }
    internal static string SafePath(string root, string relative)
    {
        if (String.IsNullOrWhiteSpace(relative) || Path.IsPathRooted(relative)) throw new IOException("Invalid package path.");
        string prefix = Path.GetFullPath(root).TrimEnd('\\') + "\\";
        string path = Path.GetFullPath(Path.Combine(prefix, relative.Replace('/', '\\')));
        if (!path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) throw new IOException("Invalid package path.");
        string cursor = Path.GetDirectoryName(path);
        while (!String.IsNullOrEmpty(cursor) && cursor.Length >= prefix.Length - 1)
        {
            if (Directory.Exists(cursor) && (File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0) throw new IOException("Installation through a junction is not supported.");
            if (String.Equals(cursor.TrimEnd('\\'), prefix.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) break;
            cursor = Path.GetDirectoryName(cursor);
        }
        if (File.Exists(path) && (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) throw new IOException("Invalid destination.");
        return path;
    }
    internal static bool IsInstall(string root)
    {
        string marker = Path.Combine(root, Marker);
        return File.Exists(marker) && File.ReadAllText(marker) == "PrismRead Studio 1";
    }
    internal static void Validate(string root)
    {
        string full = Path.GetFullPath(root).TrimEnd('\\');
        if (String.IsNullOrWhiteSpace(full) || full.Length < 4 || String.Equals(full, Path.GetPathRoot(full).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) throw new IOException("Choose a program folder, not a drive root.");
        SafePath(full, "PrismRead Studio.exe");
        if (Directory.Exists(full) && Directory.GetFileSystemEntries(full).Length > 0 && !IsInstall(full))
            throw new IOException("Choose an empty folder or an existing PrismRead Studio installation.");
    }
    internal static void Extract(string root, Action<int> progress)
    {
        Validate(root);
        Dictionary<string,string> old = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        string manifest = Path.Combine(root, Manifest);
        if (IsInstall(root) && File.Exists(manifest))
            foreach (string line in File.ReadAllLines(manifest)) { int i = line.IndexOf('|'); if (i > 0) old[line.Substring(i + 1)] = line.Substring(0, i); }
        string stage = Path.Combine(Path.GetTempPath(), "PrismRead-Setup-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        List<string> files = new List<string>(), records = new List<string>();
        List<string> changed = new List<string>();
        try
        {
            string resource = Environment.Is64BitOperatingSystem ? "Payload.x64" : "Payload.x86";
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(resource))
            using (ZipArchive zip = new ZipArchive(stream, ZipArchiveMode.Read))
            {
                int total = 0, done = 0;
                foreach (ZipArchiveEntry e in zip.Entries) if (!String.IsNullOrEmpty(e.Name)) total++;
                foreach (ZipArchiveEntry e in zip.Entries)
                {
                    if (String.IsNullOrEmpty(e.Name)) continue;
                    string relative = e.FullName.Replace('/', '\\');
                    string target = SafePath(root, relative), staged = SafePath(Path.Combine(stage, "files"), relative);
                    if (files.Contains(relative)) throw new IOException("Duplicate package file.");
                    if (File.Exists(target) && (!old.ContainsKey(relative) || Hash(target) != old[relative]))
                        throw new IOException("An existing file would be overwritten: " + relative);
                    Directory.CreateDirectory(Path.GetDirectoryName(staged));
                    using (Stream input = e.Open())
                    using (FileStream output = new FileStream(staged, FileMode.CreateNew, FileAccess.Write, FileShare.None)) input.CopyTo(output);
                    files.Add(relative); records.Add(Hash(staged) + "|" + relative);
                    progress(++done * 70 / Math.Max(1, total));
                }
            }
            string uninstaller = "PrismRead Uninstall.exe", installed = SafePath(root, uninstaller);
            if (File.Exists(installed) && (!old.ContainsKey(uninstaller) || Hash(installed) != old[uninstaller]))
                throw new IOException("An existing uninstaller would be overwritten.");
            File.Copy(Application.ExecutablePath, SafePath(Path.Combine(stage, "files"), uninstaller));
            files.Add(uninstaller); records.Add(Hash(SafePath(Path.Combine(stage, "files"), uninstaller)) + "|" + uninstaller);
            File.WriteAllLines(Path.Combine(stage, "files", Manifest), records.ToArray());
            File.WriteAllText(Path.Combine(stage, "files", Marker), "PrismRead Studio 1");
            files.Add(Manifest); files.Add(Marker);
            Directory.CreateDirectory(root);
            try
            {
                int done = 0;
                foreach (string relative in files)
                {
                    string target = SafePath(root, relative), staged = SafePath(Path.Combine(stage, "files"), relative);
                    string backup = SafePath(Path.Combine(stage, "backup"), relative);
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    if (File.Exists(target)) { Directory.CreateDirectory(Path.GetDirectoryName(backup)); File.Copy(target, backup); }
                    changed.Add(relative);
                    File.Copy(staged, target, true);
                    progress(70 + ++done * 26 / files.Count);
                }
            }
            catch
            {
                changed.Reverse();
                foreach (string relative in changed)
                {
                    string target = SafePath(root, relative), backup = SafePath(Path.Combine(stage, "backup"), relative);
                    try { if (File.Exists(backup)) File.Copy(backup, target, true); else if (File.Exists(target)) File.Delete(target); } catch { }
                }
                throw;
            }
            progress(96);
        }
        finally { try { Directory.Delete(stage, true); } catch { } }
    }
    internal static string Shortcut(bool desktop)
    {
        return Path.Combine(Environment.GetFolderPath(desktop ? Environment.SpecialFolder.DesktopDirectory : Environment.SpecialFolder.Programs), "PrismRead Studio.lnk");
    }
    internal static void Register(string root, bool desktop, bool start)
    {
        string exe = Path.Combine(root, "PrismRead Studio.exe");
        foreach (bool isDesktop in new bool[] { true, false })
        {
            if (isDesktop ? !desktop : !start) continue;
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic link = shell.CreateShortcut(Shortcut(isDesktop));
            link.TargetPath = exe; link.WorkingDirectory = root; link.IconLocation = exe + ",0"; link.Save();
            System.Runtime.InteropServices.Marshal.FinalReleaseComObject(link);
            System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);
        }
        using (RegistryKey key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PrismReadStudio"))
        {
            key.SetValue("DisplayName", "PrismRead Studio"); key.SetValue("DisplayVersion", "1.3.1");
            key.SetValue("Publisher", "Omar Kassim"); key.SetValue("InstallLocation", root);
            key.SetValue("DisplayIcon", exe); key.SetValue("UninstallString", "\"" + Path.Combine(root, "PrismRead Uninstall.exe") + "\" --uninstall");
            key.SetValue("NoModify", 1, RegistryValueKind.DWord); key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
    }
    internal static void Remove(string root)
    {
        root = Path.GetFullPath(root);
        if (!IsInstall(root)) throw new IOException("Installation marker is missing.");
        string manifest = Path.Combine(root, Manifest);
        if (!File.Exists(manifest)) throw new IOException("Installation manifest is missing.");
        System.Threading.Thread.Sleep(1200);
        List<string> dirs = new List<string>();
        foreach (string line in File.ReadAllLines(manifest))
        {
            int i = line.IndexOf('|'); if (i <= 0) continue;
            string target = SafePath(root, line.Substring(i + 1));
            if (File.Exists(target) && Hash(target) == line.Substring(0, i)) File.Delete(target);
            string dir = Path.GetDirectoryName(target);
            while (dir != null && dir.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase)) { if (!dirs.Contains(dir)) dirs.Add(dir); dir = Path.GetDirectoryName(dir); }
        }
        dirs.Sort(delegate(string a, string b) { return b.Length.CompareTo(a.Length); });
        foreach (string dir in dirs) if (Directory.Exists(dir) && Directory.GetFileSystemEntries(dir).Length == 0) Directory.Delete(dir);
        File.Delete(manifest); File.Delete(Path.Combine(root, Marker));
        foreach (bool desktop in new bool[] { true, false })
        {
            string link = Shortcut(desktop);
            if (!File.Exists(link)) continue;
            try
            {
                dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
                dynamic shortcut = shell.CreateShortcut(link);
                string destination = Convert.ToString(shortcut.TargetPath);
                System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shortcut);
                System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);
                if (String.Equals(destination, Path.Combine(root, "PrismRead Studio.exe"), StringComparison.OrdinalIgnoreCase)) File.Delete(link);
            }
            catch { }
        }
        Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PrismReadStudio", false);
        if (Directory.Exists(root) && Directory.GetFileSystemEntries(root).Length == 0) Directory.Delete(root);
        MessageBox.Show("PrismRead Studio was removed. User data was kept.\nتمت إزالة البرنامج مع الاحتفاظ ببيانات المستخدم.", "PrismRead Studio");
    }
}

internal sealed class SetupWindow : Form
{
    readonly Bitmap brandImage;
    int step = 0;
    bool arabic, dark = true, installing;
    string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\PrismRead Studio");
    bool desktop = true, start = true;
    Panel side, content, bottom;
    Button back, next, cancel;
    ComboBox language, appearance;
    TextBox folderBox;
    CheckBox desktopBox, startBox, runBox, readBox, webBox, linkBox;
    GoldProgress progress;
    Label progressText;
    string T(string ar, string en) { return arabic ? ar : en; }
    Color Bg { get { return dark ? Color.FromArgb(22, 18, 31) : Color.FromArgb(248, 246, 250); } }
    Color PanelBg { get { return dark ? Color.FromArgb(33, 27, 44) : Color.White; } }
    Color Fg { get { return dark ? Color.FromArgb(246, 240, 250) : Color.FromArgb(40, 31, 49); } }
    Color Muted { get { return dark ? Color.FromArgb(183, 169, 195) : Color.FromArgb(101, 87, 113); } }
    public SetupWindow()
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Setup.Logo"))
        using (Image im = Image.FromStream(s)) brandImage = new Bitmap(im);
        Text = "PrismRead Studio Setup"; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(900, 570);
        FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false;
        Font = new Font("Segoe UI", 10); AutoScaleMode = AutoScaleMode.Dpi;
        side = new Panel { Dock = DockStyle.Left, Width = 245 }; side.Paint += PaintSide;
        content = new Panel { Dock = DockStyle.Fill, Padding = new Padding(30) };
        bottom = new Panel { Dock = DockStyle.Bottom, Height = 68 };
        Controls.Add(content); Controls.Add(side); Controls.Add(bottom);
        back = MakeButton(); next = MakeButton(); cancel = MakeButton();
        bottom.Controls.Add(back); bottom.Controls.Add(next); bottom.Controls.Add(cancel);
        bottom.Resize += delegate { LayoutButtons(); };
        back.Click += delegate { if (step > 0) { step--; Render(); } };
        next.Click += async delegate { await Advance(); };
        cancel.Click += delegate { if (!installing) Close(); };
        FormClosing += delegate(object s, FormClosingEventArgs e) { if (installing) e.Cancel = true; };
        Render();
    }
    protected override void Dispose(bool disposing)
    {
        if (disposing && brandImage != null) brandImage.Dispose();
        base.Dispose(disposing);
    }
    Button MakeButton()
    {
        return new Button { Width = 112, Height = 36, FlatStyle = FlatStyle.Flat, Cursor = Cursors.Hand, Font = new Font("Segoe UI Semibold", 10) };
    }
    void LayoutButtons()
    {
        next.Location = new Point(bottom.Width - 130, 15);
        back.Location = new Point(bottom.Width - 252, 15);
        cancel.Location = new Point(bottom.Width - 374, 15);
    }
    void PaintSide(object sender, PaintEventArgs e)
    {
        Graphics g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias;
        Rectangle r = side.ClientRectangle;
        using (LinearGradientBrush b = new LinearGradientBrush(r, Color.FromArgb(29, 15, 47), Color.FromArgb(74, 34, 80), 55f)) g.FillRectangle(b, r);
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.DrawImage(brandImage, 64, 28, 116, 116);
        using (Pen p = new Pen(Color.FromArgb(177, 128, 69), 1)) g.DrawLine(p, 22, 222, 220, 222);
        using (Font f = new Font("Segoe UI Semibold", 18)) using (Brush b = new SolidBrush(Color.White)) g.DrawString("PrismRead Studio", f, b, 20, 153);
        using (Font f = new Font("Segoe UI", 9)) using (Brush b = new SolidBrush(Color.FromArgb(225, 197, 232))) g.DrawString("DOCUMENT WORKSPACE  •  1.3.1", f, b, 20, 191);
        string[] names = { T("مرحبًا", "Welcome"), T("المظهر واللغة", "Preferences"), T("مكان التثبيت", "Install location"), T("الاختصارات", "Shortcuts"), T("المراجعة", "Review") };
        for (int i = 0; i < names.Length; i++)
        {
            int y = 244 + i * 47;
            using (Brush b = new SolidBrush(i <= step ? Color.FromArgb(255, 197, 84) : Color.FromArgb(132, 101, 152))) g.FillEllipse(b, 23, y, 24, 24);
            using (Font f = new Font("Segoe UI Semibold", 9)) using (Brush b = new SolidBrush(Color.FromArgb(37, 20, 46))) g.DrawString((i + 1).ToString(), f, b, 29, y + 3);
            using (Font f = new Font("Segoe UI", 11)) using (Brush b = new SolidBrush(i == step ? Color.White : Color.FromArgb(218, 198, 230))) g.DrawString(names[i], f, b, 60, y);
        }
    }
    Label LabelAt(string text, int y, int size, bool bold, int height)
    {
        Label l = new Label { Text = text, Location = new Point(30, y), Width = 590, Height = height, ForeColor = bold ? Fg : Muted, Font = new Font(bold ? "Segoe UI Semibold" : "Segoe UI", size), TextAlign = arabic ? ContentAlignment.MiddleRight : ContentAlignment.MiddleLeft };
        content.Controls.Add(l); return l;
    }
    ComboBox ComboAt(int x, int y, string[] items, int index)
    {
        ComboBox c = new ComboBox { Location = new Point(x, y), Width = 245, DropDownStyle = ComboBoxStyle.DropDownList, BackColor = PanelBg, ForeColor = Fg, FlatStyle = FlatStyle.Flat, DrawMode = DrawMode.OwnerDrawFixed, ItemHeight = 23 };
        c.DrawItem += delegate(object sender, DrawItemEventArgs e) {
            if (e.Index < 0) return;
            using (Brush b = new SolidBrush((e.State & DrawItemState.Selected) != 0 ? (dark ? Color.FromArgb(75, 51, 85) : Color.FromArgb(239, 224, 246)) : PanelBg)) e.Graphics.FillRectangle(b, e.Bounds);
            using (Brush b = new SolidBrush(Fg)) e.Graphics.DrawString(c.Items[e.Index].ToString(), c.Font, b, e.Bounds.X + 5, e.Bounds.Y + 3);
        };
        c.Items.AddRange(items); c.SelectedIndex = index; content.Controls.Add(c); return c;
    }
    CheckBox CheckAt(string text, int y, bool value)
    {
        CheckBox c = new CheckBox { Text = text, Checked = value, Location = new Point(32, y), Width = 570, Height = 32, ForeColor = Fg, BackColor = PanelBg };
        content.Controls.Add(c); return c;
    }
    void Render()
    {
        content.SuspendLayout(); content.Controls.Clear(); BackColor = Bg; content.BackColor = PanelBg; bottom.BackColor = Bg;
        side.Invalidate(); LayoutButtons();
        foreach (Button b in new Button[] { back, cancel }) { b.BackColor = Bg; b.ForeColor = Fg; b.FlatAppearance.BorderColor = Muted; }
        next.BackColor = Color.FromArgb(234, 169, 55); next.ForeColor = Color.FromArgb(40, 23, 12); next.FlatAppearance.BorderSize = 0;
        back.Text = T("رجوع", "Back"); cancel.Text = T("إلغاء", "Cancel"); next.Text = T("التالي", "Next");
        back.Visible = step > 0 && step < 5; cancel.Visible = step < 5; next.Enabled = !installing; cancel.Enabled = !installing;
        if (step == 0)
        {
            LabelAt(T("مرحبًا بك في PrismRead Studio", "Welcome to PrismRead Studio"), 27, 21, true, 55);
            LabelAt(T("اختر لغة المثبّت ومظهره للمتابعة.", "Choose the setup language and appearance to continue."), 90, 11, false, 40);
            LabelAt(T("اللغة / Language", "Language / اللغة"), 154, 11, true, 30);
            language = ComboAt(32, 189, new string[] { "English", "العربية" }, arabic ? 1 : 0);
            language.SelectedIndexChanged += delegate { arabic = language.SelectedIndex == 1; Render(); };
            LabelAt(T("المظهر", "Appearance"), 234, 11, true, 30);
            appearance = ComboAt(32, 270, new string[] { T("داكن", "Dark"), T("فاتح", "Light") }, dark ? 0 : 1);
            appearance.SelectedIndexChanged += delegate { dark = appearance.SelectedIndex == 0; Render(); };
            LabelAt(T("قارئ مستندات محلي مع أدوات PDF والتحويل والمسح الضوئي.", "A local document reader with PDF, conversion and scanning tools."), 335, 11, false, 75);
        }
        else if (step == 1)
        {
            LabelAt(T("تفضيلات التثبيت", "Setup preferences"), 27, 21, true, 55);
            LabelAt(T("سيستمر المثبّت باللغة والمظهر اللذين اخترتهما.", "Setup will continue in your chosen language and appearance."), 95, 11, false, 70);
            LabelAt(T("اللغة", "Language") + "  ·  " + (arabic ? "العربية" : "English"), 188, 13, true, 40);
            LabelAt(T("المظهر", "Appearance") + "  ·  " + (dark ? T("داكن", "Dark") : T("فاتح", "Light")), 238, 13, true, 40);
            LabelAt(T("يمكنك تعديلهما بالعودة للخطوة السابقة.", "Use Back to change these preferences."), 310, 10, false, 40);
        }
        else if (step == 2)
        {
            LabelAt(T("مكان التثبيت", "Install location"), 27, 21, true, 55);
            LabelAt(T("اختر المجلد الذي سيُثبّت فيه البرنامج.", "Choose where to install the program."), 94, 11, false, 45);
            folderBox = new TextBox { Text = folder, Location = new Point(32, 160), Width = 445, BackColor = Bg, ForeColor = Fg };
            content.Controls.Add(folderBox);
            Button browse = MakeButton(); browse.Text = T("استعراض", "Browse"); browse.Location = new Point(485, 156); browse.BackColor = Bg; browse.ForeColor = Fg; content.Controls.Add(browse);
            browse.Click += delegate { using (FolderBrowserDialog d = new FolderBrowserDialog()) { d.SelectedPath = folderBox.Text; if (d.ShowDialog(this) == DialogResult.OK) folderBox.Text = d.SelectedPath; } };
            folderBox.TextChanged += delegate { folder = folderBox.Text; };
        }
        else if (step == 3)
        {
            LabelAt(T("الاختصارات", "Shortcuts"), 27, 21, true, 55);
            LabelAt(T("اختر الاختصارات التي تريد إنشاءها.", "Choose the shortcuts to create."), 94, 11, false, 45);
            desktopBox = CheckAt(T("اختصار سطح المكتب", "Desktop shortcut"), 155, desktop);
            startBox = CheckAt(T("اختصار قائمة ابدأ", "Start menu shortcut"), 197, start);
            desktopBox.CheckedChanged += delegate { desktop = desktopBox.Checked; }; startBox.CheckedChanged += delegate { start = startBox.Checked; };
        }
        else if (step == 4)
        {
            LabelAt(T("جاهز للتثبيت", "Ready to install"), 27, 21, true, 55);
            LabelAt(T("راجع مكان التثبيت ثم اضغط تثبيت.", "Review the destination, then select Install."), 94, 11, false, 45);
            LabelAt(folder, 150, 11, true, 65); next.Text = T("تثبيت", "Install");
        }
        else if (step == 5)
        {
            LabelAt(T("جارٍ التثبيت", "Installing"), 27, 21, true, 55);
            progressText = LabelAt(T("تجهيز الملفات…", "Preparing files…"), 96, 11, false, 40);
            progress = new GoldProgress { Location = new Point(32, 155), Width = 550, Height = 24 }; content.Controls.Add(progress);
            next.Visible = false;
        }
        else if (step == 6)
        {
            next.Visible = true; next.Text = T("إنهاء", "Finish");
            LabelAt(T("اكتمل التثبيت", "Installation complete"), 27, 21, true, 55);
            LabelAt(T("اختر ما تريد فتحه عند الضغط على إنهاء.", "Choose what to open when you select Finish."), 94, 11, false, 45);
            runBox = CheckAt(T("تشغيل PrismRead Studio", "Run PrismRead Studio"), 145, true);
            readBox = CheckAt(T("قراءة ملف التعليمات", "Read Me"), 185, true);
            webBox = CheckAt("Visit My Website", 225, true);
            linkBox = CheckAt("My LinkedIn", 265, true);
        }
        if (step != 5) next.Visible = true;
        content.ResumeLayout();
    }
    async Task Advance()
    {
        if (installing) return;
        if (step < 4) { step++; Render(); return; }
        if (step == 4)
        {
            try { SetupFiles.Validate(folder); }
            catch (Exception ex) { MessageBox.Show(this, ex.Message, "PrismRead Studio", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
            installing = true; step = 5; Render();
            try
            {
                await Task.Run(delegate { SetupFiles.Extract(folder, delegate(int value) { BeginInvoke((Action)delegate { progress.Value = value; progressText.Text = value + "%"; }); }); });
                SetupFiles.Register(folder, desktop, start); progress.Value = 100;
                await Task.Delay(250); installing = false; step = 6; Render();
            }
            catch (Exception ex) { installing = false; step = 4; Render(); MessageBox.Show(this, ex.Message, "PrismRead Studio", MessageBoxButtons.OK, MessageBoxIcon.Error); }
            return;
        }
        if (step == 6)
        {
            if (runBox.Checked) Launch(Path.Combine(folder, "PrismRead Studio.exe"));
            if (readBox.Checked) Launch(Path.Combine(folder, "README-Portable.txt"));
            if (webBox.Checked) Launch("https://bashdeveloper.amplify.app/");
            if (linkBox.Checked) Launch("https://www.linkedin.com/in/omar-kassim-7b6672442/");
            Close();
        }
    }
    void Launch(string target)
    {
        try { Process.Start(new ProcessStartInfo(target) { UseShellExecute = true }); }
        catch (Exception ex) { MessageBox.Show(this, ex.Message, "PrismRead Studio"); }
    }
}
internal sealed class GoldProgress : Control
{
    int value;
    public int Value { get { return value; } set { this.value = Math.Max(0, Math.Min(100, value)); Invalidate(); } }
    public GoldProgress() { SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer, true); }
    protected override void OnPaint(PaintEventArgs e)
    {
        Rectangle r = ClientRectangle;
        using (Brush b = new SolidBrush(Color.FromArgb(74, 59, 77))) e.Graphics.FillRectangle(b, r);
        r.Width = Math.Max(1, r.Width * value / 100);
        using (Brush b = new LinearGradientBrush(r, Color.FromArgb(172, 100, 24), Color.FromArgb(255, 213, 102), 90f)) e.Graphics.FillRectangle(b, r);
    }
}
