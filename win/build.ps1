# Windows x64 host. Restore the three SDK files from a pinned NuGet package.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $root
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$assets = Join-Path $root 'dist'
$stage = Join-Path $root 'build\windows'
$deps = Join-Path $root 'build\deps'
$libs = Join-Path $deps 'webview2-x64'
[IO.Directory]::CreateDirectory($stage) | Out-Null
[IO.Directory]::CreateDirectory($libs) | Out-Null
$cc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $cc)) { throw 'Missing .NET Framework x64 compiler' }
if (!(Test-Path -LiteralPath 'dist\sw.js')) { throw 'Run npm run build:web first.' }

function Get-PackageDigest([string] $packageFile) {
    $inputStream = [IO.File]::OpenRead($packageFile)
    $hash = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hash.ComputeHash($inputStream)).Replace('-', '') }
    finally { $inputStream.Dispose(); $hash.Dispose() }
}
$version = '1.0.3856.49'
$packageName = "microsoft.web.webview2.$version.nupkg"
$packagePath = Join-Path $deps $packageName
$expected = 'BC0F76EB911B569838DC4AA8F8D325269B966BEDB592863D26211AEF3A099F1A'
if (!(Test-Path -LiteralPath $packagePath)) {
    $uri = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/$packageName"
    $part = "$packagePath.download"
    Invoke-WebRequest -Uri $uri -UseBasicParsing -OutFile $part -TimeoutSec 180
    if ((Get-PackageDigest $part) -ne $expected) { throw 'WebView2 download hash mismatch' }
    Move-Item -LiteralPath $part -Destination $packagePath
}
if ((Get-PackageDigest $packagePath) -ne $expected) {
    throw "Invalid WebView2 package. Check $packagePath"
}
$wanted = @(
    'lib/net462/Microsoft.Web.WebView2.Core.dll',
    'lib/net462/Microsoft.Web.WebView2.WinForms.dll',
    'runtimes/win-x64/native/WebView2Loader.dll'
)
$nuget = [IO.Compression.ZipFile]::OpenRead($packagePath)
try {
    foreach ($key in $wanted) {
        $entry = $nuget.GetEntry($key)
        if (!$entry) { throw "WebView2 SDK is missing $key" }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $libs $entry.Name), $true)
    }
} finally { $nuget.Dispose() }

$code = Get-Content -LiteralPath 'win\Annual.cs' -Raw -Encoding UTF8
$sw = Get-Content -LiteralPath 'dist\sw.js' -Raw -Encoding UTF8
$id = [regex]::Match($sw, "CACHE=PREFIX\+'([a-f0-9]+)'").Groups[1].Value
if (!$id) { throw 'Missing release number' }
$cs = Join-Path $stage 'Annual.cs'
[IO.File]::WriteAllText($cs, $code.Replace('__BUILD__', $id), [Text.UTF8Encoding]::new($true))
$package = Join-Path $stage 'appdata.zip'
$stream = [IO.File]::Open($package, 'Create')
$bundle = [IO.Compression.ZipArchive]::new($stream, 'Create')
try {
    $manifest = Get-Content -LiteralPath 'dist\assets.json' -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($name in (@($manifest) + 'sw.js')) {
        if ($name -notmatch '^(engine/)?[a-zA-Z0-9-]+\.[a-z]+$') { throw "Unexpected asset $name" }
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($bundle,(Join-Path $assets $name),"www/$name",[IO.Compression.CompressionLevel]::Fastest) | Out-Null
    }
    foreach ($key in $wanted) {
        $name = [IO.Path]::GetFileName($key)
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($bundle,(Join-Path $libs $name),"lib/$name") | Out-Null
    }
    foreach ($name in @('WV2-LICENSE.txt','WV2-NOTICE.txt')) {
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($bundle,(Join-Path "$root\third_party" $name),"lib/$name") | Out-Null
    }
} finally { $bundle.Dispose(); $stream.Dispose() }

$out = Join-Path $stage 'AnnualPhoto.exe'
$flags = @(
    '/nologo', '/target:winexe', '/optimize+', '/platform:x64',
    "/win32icon:$root\win\birds.ico", "/out:$out", "/resource:$package,AnnualPhoto.Local",
    '/reference:System.dll', '/reference:System.Core.dll', '/reference:System.IO.Compression.dll',
    '/reference:System.Drawing.dll', '/reference:System.Windows.Forms.dll',
    "/reference:$libs\Microsoft.Web.WebView2.Core.dll",
    "/reference:$libs\Microsoft.Web.WebView2.WinForms.dll"
)
& $cc @flags $cs
if ($LASTEXITCODE -ne 0) { throw 'Compiler failed' }
Get-Item -LiteralPath $out | Select-Object Name, Length
