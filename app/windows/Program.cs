using System;
using System.IO;
using System.Drawing;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyVersion("3.3.0.0")]
[assembly: System.Reflection.AssemblyInformationalVersion("3.3.0-preview1")]

namespace Optimus {
    sealed partial class Notebook : Form {
        const string Home = "https://optimus.invalid/index.html";
        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };

        [STAThread]
        static void Main() {
            bool first;
            using (var mutex = new Mutex(true, @"Local\Ayaan.Optimus.Windows05", out first)) {
                if (!first) {
                    MessageBox.Show("OPTIMUS is already open.", "OPTIMUS");
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Notebook());
            }
        }

        Notebook() {
            Text = "OPTIMUS AI";
            MinimumSize = new Size(410, 510);
            var area = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min(1024,area.Width), Math.Min(780,area.Height));
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(12, 17, 24);
            Controls.Add(web);
            Shown += Start;
        }

        async void Start(object sender, EventArgs args) {
            try {
                var root = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "web");
                if (!File.Exists(Path.Combine(root, "index.html"))) throw new IOException();
                var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                           "Ayaan", "OptimusWindows05", "Profile");
                var env = await CoreWebView2Environment.CreateAsync(null, profile,
                    new CoreWebView2EnvironmentOptions("--disable-background-networking --disable-sync"));
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.SetVirtualHostNameToFolderMapping("optimus.invalid", root, CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationStarting += (s,e) => { e.Cancel = e.Uri != Home; };
                core.NewWindowRequested += (s,e) => {
                    e.Handled = true;
                    Uri uri;
                    if (!e.IsUserInitiated || !Uri.TryCreate(e.Uri,UriKind.Absolute,out uri) ||
                        uri.Scheme!="https" || !uri.IsDefaultPort || uri.UserInfo!="" ||
                        uri.HostNameType!=UriHostNameType.Dns || uri.Host=="optimus.invalid") return;
                    if(MessageBox.Show("Open this source in your browser?\\n"+uri.AbsoluteUri,
                        "OPTIMUS",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
                    try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true}); }
                    catch { MessageBox.Show("Could not open your browser."); }
                };
                core.PermissionRequested += (s,e) => { e.State = CoreWebView2PermissionState.Deny; };
                core.DownloadStarting += (s,e) => { e.Cancel = true; };
                core.WebMessageReceived += Receive;
                core.Navigate(Home);
            } catch (Exception) {
                MessageBox.Show("Unable to open the notebook. Check that Microsoft Edge WebView2 Runtime is installed and the application folder is intact.", Text);
                Close();
            }
        }

        void Export(object sender, CoreWebView2WebMessageReceivedEventArgs args) {
            if (args.Source != Home) return;
            try {
                string encrypted = args.TryGetWebMessageAsString();
                if (encrypted.Length > 3000000 || !encrypted.StartsWith("{\"v\":1,\"salt\":", StringComparison.Ordinal)) return;
                using (var dialog = new SaveFileDialog {
                    FileName="optimus-backup.json", AddExtension=true, DefaultExt="json",
                    Filter="Encrypted notebook (*.json)|*.json", OverwritePrompt=true
                }) {
                    if (dialog.ShowDialog(this) == DialogResult.OK)
                        File.WriteAllText(dialog.FileName, encrypted, new UTF8Encoding(false));
                }
            } catch (Exception) {
                MessageBox.Show("Could not export this backup. Try another location.", Text);
            }
        }
    }
}
