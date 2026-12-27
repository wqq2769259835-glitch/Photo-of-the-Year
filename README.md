# 年度影像 · Photo of the Year

把这一年，拼成一张照片。

[在线制作](https://year-in-frames-n7vh2.epic-sun-9149.chatgpt.site) · [手机使用说明](docs/guide.md) · [下载斑头鸺鹠二维码](docs/share.png) · [构建与部署](docs/development.md)

年度影像可以在手机和电脑上帮你初选照片，按拍摄日期复核，再把照片排成一幅带有年份的拼图。导入的照片在设备上完成识别和排版，无需注册或配置模型 API。

<p align="center">
  <a href="https://year-in-frames-n7vh2.epic-sun-9149.chatgpt.site"><img src="public/showcase.jpg" width="540" alt="由 166 张观鸟照片组成的 2026 年度拼图，年份从蓝色过渡到绿色和金色"></a>
</p>

<p align="center">《2026 年度鸟图》 · 166 张照片 · 1∶1 画幅</p>

## 制作第一张拼图

1. **选题材。** 设定年份和目标张数，勾选观鸟、城市风光、自然风光、人文纪实或食物。可以单选、混选，或给每类分配张数。
2. **看初选。** 从相册多选照片，电脑也可以导入文件夹。程序会参考画面质量、题材、连拍相似度和修图记录推荐候选。按月、按天或按拍摄场次查看，随时手动增减。
3. **调排版。** 程序按色彩和横竖比例匹配格位，用留出的空间组成四位年份。可以调整画幅、年份渐变和颗粒，也可以换图、锁定位置或调整裁切。
4. **导出。** 先用小样检查构图，再用入选原片生成 JPEG。也可保存工程或导出 CSV 选片名录。

想先看看效果？打开首页，点「体验排版」即可试用封面预览。想制作高清作品，请导入自己的照片。

## 使用方式

| 入口 | 适用场景 |
| --- | --- |
| [在线版](https://year-in-frames-n7vh2.epic-sun-9149.chatgpt.site) | 用 Safari、Chrome、Edge 或 Brave 打开。完成「准备离线使用」后可在原入口离线使用 |
| [手机分享图](docs/share.png) | 微信等聊天工具中长按识别，或用相机扫码 |
| [单文件 HTML](docs/development.md#离线与部署) | 在电脑上双击本地构建生成的 HTML，使用内置模型 |
| [Windows x64](docs/development.md#windows-桌面版) | 从同一份源码生成单文件程序，运行环境为 WebView2 |

iPhone 相册可以一次多选。Safari 可能先从 iCloud 准备整批文件，网页收到后默认每 8 张自动处理一批。查看[相册等待与原片关联说明](docs/guide.md#iphone-相册)了解两种进度的区别。

## 本地运行

需要 Node.js 22 或更新版本及 npm。仓库包含可直接使用的两个 ONNX 模型，常规构建无需安装 Python。

```sh
git clone https://github.com/wqq2769259835-glitch/Photo-of-the-Year.git
cd Photo-of-the-Year
npm ci
npm start
```

打开 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。本地服务只提供应用构建目录内列出的静态文件。

| 命令 | 作用 |
| --- | --- |
| `npm test` | 验证拍摄时间、初选、预览模式、布局、离线包和预览服务 |
| `npm run build:web` | 构建可部署的 `dist/` |
| `npm run build` | 构建网站和 `build/annual-offline.html` |
| `npm run build:win` | 在 Windows x64 构建 `build/windows/AnnualPhoto.exe` |

## 数据与作品

- 网页会下载程序和识别模型。原片、预览、手动勾选和导出内容由设备处理。不同浏览器和设备的草稿不会自动同步。
- 工程文件包含预览、文件名、备注和选片结果。请保留原片，发给朋友时可单独分享成图或网站二维码。
- 公开封面为作者作品的缩小预览，仓库只附带展示图及排版格位。使用作品或更换封面时请尊重摄影者的授权范围。

## 项目来源

项目延续了 [Yearly Photo Creator](https://github.com/Haocong-Yu2004/Yearly-photo-creator) 的年度照片拼图思路，加入本机多题材初选、按时间复核、色彩匹配与嵌入式年份排版。

识别使用 TinyCLIP 和 OpenCV Zoo 的 YOLOX-S。详见[模型及依赖来源](docs/development.md#模型和第三方组件)、[第三方声明](third_party/)及网页内的「封面说明与开源许可」。
