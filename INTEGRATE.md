# 把桌宠接到你想放的地方

不用自己写代码。挑一个地方，把下面对应的那段话复制给你平时用的 AI 编程助手（Claude Code、Codex、Cursor 都行），让它在你的项目里动手。

每段话都默认你已经把仓库下载到了本地：

```
git clone https://github.com/hhxk233/ai-work-pet.git
```

| 想放在哪 | 用哪段 |
| --- | --- |
| 自己的网站、博客 | [1](#1-网站和博客) |
| React / Vue / Next.js 项目 | [2](#2-react--vue--nextjs) |
| 浏览器里，打开哪个网页都在 | [3](#3-浏览器插件) |
| 电脑桌面 | [4](#4-电脑桌面) |
| 跟着 Claude Code / Codex 的进度做动作 | [5](#5-陪你写代码) |
| 直播画面（OBS） | [6](#6-直播画面) |
| 安卓手机 | [7](#7-安卓手机) |
| 接上聊天 AI，让她开口说话 | [8](#8-让她说话) |
| 换成你自己的角色 | [9](#9-换成自己的角色) |

代码可以随便用。立绘免费用，但要署名、不能商用，写法见 `LICENSE-ART.md`。

## 1. 网站和博客

```text
请把 ai-work-pet 桌宠加到我的网站上。仓库在本地：<仓库路径>，我的网站项目在：<网站路径>。

先读仓库里的 INTEGRATE.md 的「给 AI 看的接口说明」和 web/widget.js 开头的注释。
1. 把仓库的 web/ 整个复制到网站的静态资源目录，改名叫 pet/，里面的目录结构不要动。
2. 在所有页面共用的模板里，</body> 前面加一行：<script defer src="/pet/widget.js"></script>。网站如果部署在子路径下，把路径改对。
3. 不要改桌宠自己的代码，也不要把贴图放到另一个域名。
4. 本地启动网站，确认她出现在右下角、点一下会跳、「换桌宠」能换人，手机宽度下会收成一个小按钮。浏览器控制台不能有报错。
做完告诉我改了哪些文件，以及怎么去掉她。
```

WordPress、Hexo、Hugo 这类博客也用这段，把第二句换成“我的博客用的是 ×××”。

## 2. React / Vue / Next.js

```text
请在我的前端项目里加一个桌宠组件，用 ai-work-pet。仓库在本地：<仓库路径>。

先读仓库的 INTEGRATE.md 的「给 AI 看的接口说明」。
1. 把 web/ 复制到 public/pet/。
2. 写一个 <AiPet pet="deepseek" /> 组件：里面是一个指向 /pet/stage.html 的透明 iframe，固定在右下角，宽 220px，高 242px。pet 变化时用 postMessage 发 switchTo，不要重新加载 iframe。
3. 组件对外给出 play(动作名)、hold(动作名)、rest()、say(毫秒) 四个方法。收到 ready 消息之前调用的，先排队。
4. 接两个例子：表单提交成功时 play('happy')，加载数据时 hold('think')，加载完 rest()。
5. 组件卸载时移除 message 监听。用服务端渲染的话，只在浏览器里挂载。
跑起来确认没有报错，告诉我怎么用。
```

## 3. 浏览器插件

```text
请用 ai-work-pet 做一个 Chrome / Edge 插件（Manifest V3），让桌宠出现在我打开的每个网页右下角。仓库在本地：<仓库路径>，新项目放在：<插件路径>。

先读仓库的 INTEGRATE.md 的「给 AI 看的接口说明」。
1. 把 web/ 里的 engine、characters、stage.html、stage.js 复制到插件的 pet/ 目录，在 web_accessible_resources 里放行 pet/*。
2. 内容脚本在页面里插入一个透明 iframe，地址用 chrome.runtime.getURL('pet/stage.html?pet=...')。不要用 widget.js，它在内容脚本里拿不到自己的路径。iframe 要写 color-scheme: normal，不然深色网页里会变成白底。
3. 能拖动位置、能收起。点插件图标可以换桌宠、开关自动动作。这些设置存在 chrome.storage.local。
4. 只在最外层页面显示；全屏看视频时自动藏起来。
5. 权限只申请用得到的，不读取、不上传任何网页内容。
做完告诉我怎么在「加载已解压的扩展程序」里装上它。
```

## 4. 电脑桌面

仓库里已经有一个能直接跑的小程序：`desktop/`。装好 [Node.js](https://nodejs.org) 之后：

```
cd ai-work-pet/desktop
npm install
npm start
```

她会出现在屏幕右下角：拖动换位置，点一下会跳，右键选动作、换桌宠、改大小、开机启动、退出。眼睛跟着鼠标走。不会弄也没关系，把上面三行连同这句话发给你的 AI：“帮我把这个桌宠装好跑起来”。

想自己另做一个，或者要加别的功能，用这一段：

```text
请用 ai-work-pet 做一个 Windows / macOS 桌面小程序，让桌宠待在屏幕最前面。仓库在本地：<仓库路径>，新项目放在：<程序路径>。用 Electron；如果你更熟 Tauri 也可以，先告诉我理由。

先读仓库的 INTEGRATE.md 的「给 AI 看的接口说明」。
1. 窗口透明、无边框、置顶、不出现在任务栏，大小约 300×330，默认在主屏幕右下角。里面加载 web/stage.html。
2. 贴图和 JSON 不能用 file:// 读，请注册一个自定义协议，或者在 127.0.0.1 上开一个只给本机用的静态服务。
3. 鼠标放在她身上时可以拖动和点击，放在透明的地方要能点到后面的窗口。
4. 鼠标在屏幕任何位置，她的眼睛都要跟着：主进程每秒取 20 次鼠标位置，换算成相对她脸的 -1 到 1，调用 aiPet.look(x, y)。没有活动脸的角色会自动忽略。
5. 右键菜单：动作列表（用 aiPet.acts）、换桌宠、大小、开机启动、退出。位置、大小和选了谁要记住。
6. 锁屏或者有全屏程序时停止渲染，省电。
先跑起来给我看，确认没问题再打包。
```

## 5. 陪你写代码

先用第 4 段做好桌面版，再发这一段：

```text
请让桌面上的桌宠跟着我的 AI 编程助手的状态做动作。我用的是：<Claude Code / Codex / 其他>。桌宠程序在：<程序路径>。

1. 在桌宠程序里加一个只监听 127.0.0.1 的小接口：POST /state，内容是 {"state":"working|thinking|waiting|done|error|idle"}。启动时生成一个随机口令，没带口令的请求一律拒绝。
2. 状态对应动作：thinking → hold('think')；working → hold('laptop')，没有 laptop 的角色用 screen，都没有就用 think；waiting（等我确认）→ play('wave')，每 20 秒再招一次手；done → play('happy')；error → 有 dizzy 就用 dizzy，没有就用 think；idle → rest()。先查 aiPet.acts 里有没有这个动作。
3. 查一下我用的助手现在的官方文档，用它自带的 hooks 或通知功能，在开始干活、等我确认、做完的时候调用这个接口。改配置之前先备份，只加新的，不动我原来的设置。
4. 请求要在 1 秒内超时，桌宠没开也不能卡住或弄坏我的编程助手。
5. 接口只收状态，不收代码、文件名和对话内容。
做完带我走一遍，看她从开始到做完的反应。
```

## 6. 直播画面

```text
请帮我把 ai-work-pet 放进 OBS 当直播桌宠。仓库在本地：<仓库路径>，我用的是 <Windows / macOS>。

先读仓库的 INTEGRATE.md 的「给 AI 看的接口说明」。
1. 写一个双击就能运行的脚本，在 127.0.0.1:8130 上提供 web/ 目录。
2. 告诉我怎么在 OBS 里加「浏览器源」：地址 http://127.0.0.1:8130/stage.html?pet=deepseek&follow=0，宽 900，高 990，背景本来就是透明的。
3. 做一个控制网页，用按钮让她做动作、换人。它和 OBS 里的页面不在同一个浏览器，所以要在脚本里加一个本机的 WebSocket 或 SSE 来转发，再写一个套着 stage.html 的页面接收，OBS 改用这个页面。
4. 如果我说要接弹幕，再问我是哪个平台；先不要申请任何账号权限。
```

## 7. 安卓手机

```text
请用 ai-work-pet 做一个安卓悬浮桌宠 App（Kotlin）。仓库在本地：<仓库路径>，新项目放在：<项目路径>。

先读仓库的 INTEGRATE.md 的「给 AI 看的接口说明」。
1. 把 web/ 放进 assets，用 WebViewAssetLoader 以 https://appassets.androidplatform.net/ 的地址加载 stage.html，不要用 file://。WebView 背景设成透明。
2. 用前台服务加悬浮窗权限显示，大小约 160dp，可以拖动，松手后贴边。
3. 点一下她会做动作，长按出菜单：换桌宠、动作、隐藏。
4. 屏幕关闭时暂停 WebView，省电。
5. 除了悬浮窗和前台服务需要的，不申请别的权限。
做完给我可以装的调试包和安装步骤。
```

iPhone 不允许 App 悬浮在别的 App 上面，所以只能做成网页或者放在 App 自己的界面里。

## 8. 让她说话

```text
请给我的 ai-work-pet 桌宠接上聊天。桌宠现在在：<网站 / 桌面版的路径>。我要用的模型是：<模型名字>，接口地址：<地址>。

先读仓库的 INTEGRATE.md 的「给 AI 看的接口说明」。
1. 点她出现一个小输入框，回答显示在她头顶的气泡里，一次最多三句话。
2. 等回答的时候 hold('think')；文字往外出的时候一直 say(400) 让嘴动着；说完 rest()。
3. 让模型在回答最前面给一个动作名，只能从 aiPet.acts 里挑，程序取出来执行，不要显示给我看。挑了没有的动作就忽略。
4. 密钥放在后端或系统的密钥存储里，绝不能写进网页代码或提交到仓库。
5. 如果要出声，用 Web Audio 算音量，每帧传给 mouth(0 到 1)，嘴型会跟着声音走。
她的性格我自己写在一个单独的文本文件里，先放一段两三句的默认设定。
```

## 9. 换成自己的角色

```text
我想用 ai-work-pet 的引擎做一个自己的角色。仓库在本地：<仓库路径>，我的角色正面图在：<图片路径>。

先完整读一遍仓库的 PLAYBOOK.md 和 README.md，再看 characters/deepseek/ 是怎么写的。
1. 先检查我的图能不能用：全身正面、头是正的、两只眼睛的眼珠左右都有眼白、手脚没有被挡住。有问题先告诉我，不要硬做。
2. 列出需要拆开的图层和表情清单，给我每一张的画图提示词。图我来生成，你来检查和抠图。
3. 先只做待机、眨眼、走路，录一段给我看。我点头之后再做动作。
4. 手臂姿势不同就换一张画好的图，不要让手臂绕关节转。
5. 新角色放在 characters/<名字>/，不要改引擎和已有的角色。
```

---

## 给 AI 看的接口说明

There are two entry points, both in `web/`. Copy the whole `web/` folder and keep its structure; every path is resolved relative to the page or script.

**`widget.js`** is a ready-made site companion (dock, menu, dragging, walking, remembers choices). One line: `<script defer src="/pet/widget.js"></script>`. It must be a classic script tag, because it finds its files through `document.currentScript`. After loading, `window.petCompanion = { pet, director, name, switchTo }`.

**`stage.html`** shows one pet on a transparent page and is made for embedding: iframe, OBS, Electron or Tauri window, extension, WebView.

- URL parameters: `pet=deepseek|gpt|claude|gemini`, `act=<name>` (play once after loading), `auto=0` (no idle actions), `follow=0` (eyes ignore the pointer).
- API inside the page: `window.aiPet`. From outside: `frame.contentWindow.postMessage({ aiPet: '<method>', args: [...] }, targetOrigin)`.

| Method | Effect |
| --- | --- |
| `switchTo(pet)` | change character; loaded on first use |
| `play(act)` | play an action once |
| `hold(act)` / `rest()` | repeat an action until told otherwise / stop |
| `look(x, y)` / `look(null)` | gaze target relative to the face, -1..1 / follow the pointer again |
| `say(ms)` | move the mouth for that long (no sound) |
| `mouth(v)` | drive the mouth directly, 0..1 |
| `setAuto(bool)`, `setFollow(bool)` | same as the URL parameters |

- Properties (inside the page only): `aiPet.pets`, `aiPet.acts`, `aiPet.pet`, `aiPet.busy`.
- Messages to the parent window: `{ aiPet: 'ready', pet, acts }`, `{ aiPet: 'act', pet, act }`, `{ aiPet: 'tap', pet }`, `{ aiPet: 'error', pet, message }`. Wait for `ready` before sending commands. Check `event.source` against your own iframe.
- Action names differ per character. Read them from the `ready` message; do not hard-code a list. Every character has `wave`, `think`, `stretch`, `jump` and `happy`.
- Canvas ratio is 900 x 990. The pet scales to the window height.

Constraints that break integrations when missed:

- Serve over http(s), an extension URL or an app protocol. Textures and JSON do not load from `file://`.
- Keep all files on one origin. WebGL refuses cross-origin textures unless the server sends CORS headers.
- An iframe on a dark page needs `color-scheme: normal`, or the browser paints an opaque background.
- Only one character's files are downloaded at a time (about 3 to 5 MB of WebP). Do not preload all of them.
- Pause rendering when hidden. Browsers already stop `requestAnimationFrame` in hidden tabs; native windows need it done explicitly.
