# 构建与部署

[返回项目首页](../README.md) · [使用指南](guide.md)

## 从源码运行

本项目使用 Preact、esbuild 和 ONNX Runtime Web。需要 Node.js 22 及以上版本和 npm。已在 Windows x64、Node.js 24、npm 11 上验证。所有命令都从仓库根目录执行。

```sh
npm ci
npm start
```

启动时自动构建网站，并在 [127.0.0.1:4173](http://127.0.0.1:4173/) 上预览。可用环境变量 `PORT` 修改端口。修改源文件后重新运行 `npm run build:web`，浏览器重新加载即可。预览服务没有照片接收接口。

## 目录

| 位置 | 内容 |
| --- | --- |
| `src/main.jsx`、`src/style.css` | 首页、筛片、排版与图片导出界面 |
| `src/state.mjs`、`src/store.mjs` | 工作流、IndexedDB 草稿、工程和名录 |
| `src/import-task.mjs`、`src/preview-source.mjs` | 选择器回传、目录枚举、相册分批、原图关联 |
| `src/time.mjs`、`src/media.mjs` | 日期和修图标记、解码、预览与特征提取 |
| `src/engine.mjs`、`src/select.mjs` | Web Worker 推理、题材评分、相似连拍分组和配额 |
| `src/color.mjs`、`src/layout.mjs`、`src/render.mjs` | 配色、年份格位、裁切和 JPEG 分条编码 |
| `public/` | 图标、公开封面、格位、二维码和两个部署模型 |
| `models/` | 可选的模型转换脚本、分类提示语和输出类别顺序 |
| `scripts/` | 资源清单、打包、离线页面和本机预览服务 |
| `win/` | Windows x64 WebView2 宿主和构建脚本 |
| `tests/` | 在本地创建测试数据的回归测试和发布文件核验 |
| `docs/`、`third_party/` | 使用说明、分享图和随附的第三方许可声明 |

## 离线与部署

```sh
npm run build
```

- **部署到网站**时只上传 `dist/` 内的文件，保留相对路径。`dist/` 是构建输出，原始输入保存在 `public/`。在部署前请确保输出目录中没有其他文件。
- **分发单文件版**时只需复制 `build/annual-offline.html`。模型和组件均嵌入页面，适合电脑上的 Edge 或 Chrome。不要直接双击 `dist/index.html`。
- **托管要求。** 使用 HTTPS 或本机回环地址以启用 Service Worker。`.wasm` 应返回 `application/wasm`，`.js` 应返回 JavaScript 类型。模型需要按二进制原样提供。不要把资源请求统一重定向到首页。
- **离线缓存。** 首页与更新入口分别是 `index.html` 和 `open.html`，有无扩展名取决于托管平台。构建时会根据资源计算缓存版本。更新时完整同步同一次构建的文件，避免长时间缓存 `sw.js` 和入口 HTML。
- **换域名。** 「分享应用」目前指向[公开首页](https://year-in-frames-n7vh2.epic-sun-9149.chatgpt.site)。自建站点需同步更新 `src/main.jsx` 的 `applicationURL`、`public/share-qr.png`、`docs/share.png`、文档中的网址和发布测试的二维码校验值。
- **换封面。** 保持 `public/showcase.jpg`、`public/cover-layout.json` 的格位、界面说明和 `tests/release.cjs` 中的基准一致。只放允许公开的预览，保留高清原图在发布目录之外。

## Windows 桌面版

在 Windows x64 上运行，需要系统的 .NET Framework 4.x 编译器、Windows PowerShell 和 WebView2 Runtime。

```powershell
npm run build:win
.\build\windows\AnnualPhoto.exe
```

构建时会从 [Microsoft.Web.WebView2 1.0.3856.49](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3856.49) 下载一次 SDK 包，校验后提取 x64 所需的三个文件。可预先把同版官方包放到 `build/deps/microsoft.web.webview2.1.0.3856.49.nupkg`。校验值在 `win/build.ps1` 内。运行成品无需安装 Node.js 或 Python。

正常启动使用 `%LOCALAPPDATA%\AnnualPhotoStudio`。以下自检使用独立的 `self-check` 目录，从公开预览生成测试照片，走完识别、排版和 JPEG 导出。查看日志末行是否为 `PASS`。

```powershell
Start-Process -FilePath .\build\windows\AnnualPhoto.exe -ArgumentList '--self-test' -WindowStyle Hidden -Wait
Get-Content -LiteralPath .\build\windows\self-check\check.log -Tail 6
```

## 运行测试

```sh
npm test
```

测试覆盖 EXIF、XMP、修图优先、时区、日期分组、相似连拍、题材配额、不同宽高比的无缝布局，以及预览优先时的原片关联。发布检查会核对 22 个站点文件、模型和公开封面的校验值、离线包内嵌资源，再启动临时本地服务验证资源类型和路径。仅测试算法可运行 `npm run test:unit`。

相册交回文件之前的 iCloud 下载和系统选择器行为需要用实体设备另行验证。内置测试不访问个人相册。

## 模型和第三方组件

常规构建直接使用 `public/engine/` 里的两个 ONNX 文件。若要调整模型，先保留当前版本，在单独的 Python 环境安装 `numpy`、`onnx`、`onnxruntime` 和 `tokenizers`。

1. 从 [TinyCLIP ONNX 固定版本](https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/tree/9463a9c508a344c837ffefe9d724f3827bf2dc79) 获取 `tokenizer.json`、`onnx/model.onnx` 与 `onnx/model_quantized.onnx`。将三个文件直接放到 `models/`。
2. 从 [OpenCV Zoo YOLOX](https://github.com/opencv/opencv_zoo/tree/main/models/object_detection_yolox) 获取 `object_detection_yolox_2022nov.onnx` 原始权重文件，放到 `models/`。
3. 执行 `python models/prepare.py`。场景模型使用量化图像编码器与预计算的文本特征，观鸟定位模型使用半精度保存部分权重。脚本会写入 `public/engine/`，并产生 `models/keys.json` 与用于比对的 `models/ref.onnx`。
4. 如调整题材顺序或提示语分组，核对 `src/select.mjs` 中的类别边界。人工验证后再更新模型校验值，重新构建和测试。

[第三方声明](../third_party/)随仓库提供。构建时还会从锁定的 npm 依赖中读取 Preact、Lucide、exifr、jpeg-js 等许可文本，生成 `dist/credits.html`。JPEG 分条编码改编自 jpeg-js 0.4.4。HEIC 回退组件 heic-to 在站点中独立提供，可按其许可替换。
