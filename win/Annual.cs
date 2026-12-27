using System;
using System.IO;
using System.Diagnostics;
using System.Text;
using System.Linq;
using System.Drawing;
using System.Reflection;
using System.IO.Compression;
using System.Threading.Tasks;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly:AssemblyTitle("年度影像 · 多题材版")]
[assembly:AssemblyProduct("年度影像")]
[assembly:AssemblyDescription("选片、排版、JPEG 导出，本机离线处理")]
[assembly:AssemblyVersion("1.3.0.0")]
[assembly:AssemblyFileVersion("1.3.0.0")]
namespace AnnualPhoto {
 internal static class Program {
  internal static string BaseDir;
  internal static string Files;
  internal static bool SelfTest;
  internal static int Result = 1;
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

  [STAThread] static int Main(string[] args) {
   SelfTest=args.Length==1 && args[0]=="--self-test";
   SetProcessDPIAware();
   Application.EnableVisualStyles();
   Application.SetCompatibleTextRenderingDefault(false);
   try {
    BaseDir=SelfTest?Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"self-check"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AnnualPhotoStudio");
    Files=Path.Combine(BaseDir,"program-__BUILD__");
    Directory.CreateDirectory(BaseDir);
    using(var instance=new System.Threading.Mutex(false,SelfTest?"Local\\AnnualPhotoSelfTest":"Local\\AnnualPhotoStudio-1")) {
     bool owns;
     try{ owns=instance.WaitOne(0); } catch(System.Threading.AbandonedMutexException){owns=true;}
     if(!owns){Fail("年度影像已打开，请切换到已有窗口。");return 2;}
     try {
      Install();
      AppDomain.CurrentDomain.AssemblyResolve += ResolveWebView;
      Run();
     } finally {instance.ReleaseMutex();}
    }
   }catch(Exception e){Fail(e.GetBaseException().Message);}
   return Result;
  }
  static void Install(){
   Directory.CreateDirectory(Files);
   using(Stream raw=Assembly.GetExecutingAssembly().GetManifestResourceStream("AnnualPhoto.Local"))
   using(ZipArchive z=new ZipArchive(raw,ZipArchiveMode.Read)){
    foreach(var item in z.Entries){
     var full=Path.GetFullPath(Path.Combine(Files,item.FullName));
     if(!full.StartsWith(Files+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("文件路径无效。");
     if(item.Name=="")continue;
     Directory.CreateDirectory(Path.GetDirectoryName(full));
     // Always restore the installed resources from the read-only package. The profile is separate.
     using(var a=item.Open())using(var b=new FileStream(full,FileMode.Create,FileAccess.Write,FileShare.Read)){a.CopyTo(b);}
    }
   }
  }
  static Assembly ResolveWebView(object obj,ResolveEventArgs args){
   string n=new AssemblyName(args.Name).Name;
   if(n!="Microsoft.Web.WebView2.Core"&&n!="Microsoft.Web.WebView2.WinForms")return null;
   return Assembly.LoadFrom(Path.Combine(Files,"lib",n+".dll"));
  }
  [MethodImpl(MethodImplOptions.NoInlining)]
  static void Run(){using(var f=new Studio()){Application.Run(f);}}
  internal static void Trace(string line){
   if(SelfTest)File.AppendAllText(Path.Combine(BaseDir,"check.log"),line+"\r\n",Encoding.UTF8);
  }
  internal static void Fail(string msg){
   Result=1;
   if(SelfTest)Trace("ERROR "+msg);
   else MessageBox.Show(msg,"年度影像",MessageBoxButtons.OK,MessageBoxIcon.Warning);
  }
 }
 sealed class Studio:Form {
   readonly WebView2 browser;
   readonly string root;
   const string Host="annual-photo.example";
   bool busyFile=false;
   public Studio(){
     root=Path.Combine(Program.Files,"www");
     Text="年度影像 · 多题材版";
     Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
     BackColor=Color.FromArgb(245,247,245);
     StartPosition=FormStartPosition.CenterScreen;
     var bounds=Screen.PrimaryScreen.WorkingArea;
     Size=new Size(Math.Min(1480,bounds.Width-24),Math.Min(960,bounds.Height-24));
     MinimumSize=new Size(720,520);
     if(Program.SelfTest){ShowInTaskbar=false;Opacity=0;}
     var note=new Label{Text="正在打开年度影像…",AutoSize=false,TextAlign=ContentAlignment.MiddleCenter,Dock=DockStyle.Fill,ForeColor=Color.FromArgb(20,89,79),Font=new Font("Microsoft YaHei UI",13)};
     Controls.Add(note);
     CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(Program.Files,"lib"));
     browser=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
     Controls.Add(browser);
     Shown+=async (s,e)=>{
      try{
       var opts=new CoreWebView2EnvironmentOptions();
       opts.AdditionalBrowserArguments="--disable-background-networking --no-first-run";
       var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.BaseDir,"profile"),opts);
       await browser.EnsureCoreWebView2Async(env);
       var w=browser.CoreWebView2;
       w.Settings.AreDevToolsEnabled=false;
       w.Settings.IsStatusBarEnabled=false;
       w.Settings.IsGeneralAutofillEnabled=false;
       w.Settings.IsPasswordAutosaveEnabled=false;
       w.Settings.AreHostObjectsAllowed=false;
       w.SetVirtualHostNameToFolderMapping(Host,root,CoreWebView2HostResourceAccessKind.DenyCors);
       w.NavigationStarting+=(o,a)=>{
        Uri u;
        if(!Uri.TryCreate(a.Uri,UriKind.Absolute,out u)||u.Scheme!="https"||u.Host!=Host)a.Cancel=true;
       };
       w.NewWindowRequested+=(o,a)=>{
        a.Handled=true;
        Uri u;
        if(a.IsUserInitiated&&Uri.TryCreate(a.Uri,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.Host==Host&&u.AbsolutePath=="/credits.html")
           Process.Start(new ProcessStartInfo(Path.Combine(root,"credits.html")){UseShellExecute=true});
       };
       w.DownloadStarting+=Download;
       w.NavigationCompleted+=(o,a)=>{
        if(!a.IsSuccess){Program.Fail("无法打开界面。"+a.WebErrorStatus);Close();return;}
        browser.BringToFront();browser.Focus();
       };
       w.Navigate("https://"+Host+"/index.html");
       Program.Result=0;
       if(Program.SelfTest)await Smoke();
      }catch(Exception err){
       Program.Fail("请确保系统已安装 Microsoft Edge WebView2 运行时。\r\n"+err.GetBaseException().Message);
       Close();
      }
     };
   }
   void Download(object sender,CoreWebView2DownloadStartingEventArgs args){
     string name=Path.GetFileName(args.ResultFilePath);
     if(string.IsNullOrWhiteSpace(name))name="年度影像.jpg";
     var ext=Path.GetExtension(name).ToLowerInvariant();
     if(busyFile||!(ext==".jpg"||ext==".jpeg"||ext==".json"||ext==".csv")){args.Cancel=true;return;}
     args.Handled=true;busyFile=true;
     var def=args.GetDeferral();
     BeginInvoke(new Action(()=>{
       try{
         if(Program.SelfTest){
          args.ResultFilePath=Path.Combine(Program.BaseDir,"poster.jpg");
          Program.Trace("download "+ext);
         }else{
          using(var save=new SaveFileDialog()){
           save.Title="保存年度影像";
           save.Filter=ext==".csv"?"CSV 选片名录|*.csv":ext==".json"?"年度影像工程|*.json":"JPEG 图片|*.jpg";
           save.OverwritePrompt=true;save.FileName=name;save.RestoreDirectory=true;
           if(save.ShowDialog(this)==DialogResult.OK)args.ResultFilePath=save.FileName;
           else args.Cancel=true;
          }
         }
         if(!args.Cancel){
          var operation=args.DownloadOperation;
          operation.StateChanged+=(o,e)=>{
            if(operation.State==CoreWebView2DownloadState.Completed)Program.Trace("completed "+operation.BytesReceived);
            if(operation.State==CoreWebView2DownloadState.Interrupted&&operation.InterruptReason!=CoreWebView2DownloadInterruptReason.UserCanceled)
                Program.Fail("照片或工程未保存，请检查磁盘空间后重试。"+operation.InterruptReason);
          };
         }
       }catch(Exception e){args.Cancel=true;Program.Fail(e.Message);}
       finally{busyFile=false;def.Complete();}
     }));
   }
   // Built-in deterministic test uses the bundled cover preview and a dedicated, empty local profile.
   async Task Expect(string expr,int tries=125){
     for(int j=0;j<tries;j++){
       if(await browser.CoreWebView2.ExecuteScriptAsync("Boolean("+expr+")")=="true")return;
       await Task.Delay(120);
     }
     throw new Exception("未通过界面检查："+expr+" "+await browser.CoreWebView2.ExecuteScriptAsync("document.body?.innerText.slice(-140)"));
   }
   async Task Smoke(){
     var w=browser.CoreWebView2;
     await Expect("document.querySelector('.cover')");
     Program.Trace("home OK");
     // Synthetic picker input using only a slot from the bundled cover.
     await w.ExecuteScriptAsync("(async()=>{const img=document.querySelector('.cover img');await img.decode();const [x,y,w,h]=(await(await fetch('./cover-layout.json')).json()).rects[0];const cv=document.createElement('canvas');cv.width=Math.round(w*img.naturalWidth);cv.height=Math.round(h*img.naturalHeight);cv.getContext('2d').drawImage(img,x*img.naturalWidth,y*img.naturalHeight,cv.width,cv.height,0,0,cv.width,cv.height);const f=await new Promise(r=>cv.toBlob(r,'image/jpeg',.96));const dt=new DataTransfer();dt.items.add(new File([f],'Bird.jpg',{type:'image/jpeg'}));const inp=document.querySelector('#input');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}))})()");
     await Expect("document.querySelector('.tile') && !document.querySelector('progress')",360);
     await w.ExecuteScriptAsync("if(!document.querySelector('.tile.chosen')){document.querySelector('.sheet .primary')?.click();document.querySelector('.tile .tick')?.click()}");
     await Expect("document.querySelector('.tile.chosen')");
     Program.Trace("classification OK");
     await w.ExecuteScriptAsync("document.querySelector('.dockinner .secondary').click()");
     await Expect("document.querySelector('.artboard img')");
     Program.Trace("layout OK");
     await w.ExecuteScriptAsync("document.querySelector('.dockinner .primary').click()");
     await Expect("document.querySelector('a[download]')");
     await w.ExecuteScriptAsync("document.querySelector('a[download]').click()");
     var target=Path.Combine(Program.BaseDir,"poster.jpg");
     for(int i=0;i<130&&!File.Exists(target);i++)await Task.Delay(100);
     await Task.Delay(350);
     using(var im=System.Drawing.Image.FromFile(target))Program.Trace("JPEG "+im.Width+"x"+im.Height);
     Program.Trace("PASS");
     Close();
   }
 }
}
