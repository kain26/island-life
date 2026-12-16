# 小岛人生

[在线游玩](https://play-island-life.pages.dev/)


最多 6 个朋友，一起从 20 岁走到 60 岁。选一份职业，定下一个梦想，带着你的动物伙伴从同一座码头出发。有人开店，有人做副业，还有人选择用一个回合好好休息。

![小岛人生的像素海港主菜单](docs/home.png)

## 先玩一局

需要 Node.js 22 或更新版本。安装依赖后，服务器会从本机提供 Three.js 的浏览器模块。

```sh
git clone https://github.com/kain26/island-life.git
cd island-life
npm ci
npm start
```

打开 [http://localhost:4173](http://localhost:4173)。

- **单人练习**　选好昵称、头像、职业和梦想，和两位电脑玩家直接开局。
- **好友联机**　选择「创建房间」，把邀请链接发给同一局域网的朋友。也可以让朋友从能访问主机的游戏页面输入 6 位房间号。等大家入座后由房主开局，空位可以添加电脑。
- **断线续局**　用原浏览器刷新或选择「继续上局」。点击「离开房间」会放弃自己的座位。

默认服务监听所有网卡。只在本机试玩可运行 `HOST=127.0.0.1 npm start`。跨网络联机需要把服务部署到玩家都能访问的 Node.js 主机，详见[联机与部署说明](docs/server.md)。

## 在三层棋盘上走四十年

![三位玩家从平流层同一个码头出发](docs/board.png)

选择 12 种职业、14 个梦想和 7 种动物中的各一个。开局先核对月现金流。例如客服月薪 6,000 元、支出 3,200 元，填 2,800 就能在 10,000 元存款之外领到第一笔钱。

在金色平流环顺时针前进，正好落在入口才进入中央的紫色逆流通道。等你的被动收入足以覆盖支出、精力为正并还清银行借款，就可以申请前往最外侧的顺流环。到 60 岁时，梦想家、慈善家和创富家可以同时产生。

点「拉近」查看当前角色，点「全景」查看整张地图。掷出 5 点时，角色会连续跳 5 格，经过的地点按顺序结算。音效默认关闭，在右上角开启即可听到骰声和落地音。浏览器支持 WebGL 2 时使用三维模型，缺少支持时切换到兼容棋盘。系统开启减少动态效果时保留逐步计数和落点。

[阅读完整玩法、版本选择与卡牌范围](docs/rules.md)

## 开发与部署

运行 `npm test` 会执行游戏规则和联机接口测试。测试使用临时目录和本机随机端口。

| 文件 | 职责 |
| --- | --- |
| `life.mjs`、`cards.mjs` | 行动、收支、共享牌库、电脑决策与终局 |
| `server.mjs` | 房间、操作校验、掉线恢复、持久化和静态资源服务 |
| `public/life-rules.mjs` | 职业报表、梦想、地图、财务计算和称号 |
| `public/main.mjs`、`public/life-view.mjs` | 房间同步、角色选择、事件和账本 |
| `public/journey.mjs`、`public/route.mjs`、`public/voyage.mjs` | 服务器与客户端共用的时长、站位、镜头与逐步回放 |
| `public/scene.mjs`、`public/archipelago.mjs`、`public/miniatures.mjs`、`public/dice.mjs` | 三维场景、岛屿、动物与骰子 |
| `public/art.mjs`、`public/sprites.mjs`、`public/sound.mjs` | 字标、像素图标和合成原声 |
| `test/` | 游戏引擎和多人对局的自动化测试 |

旧版的 `game.mjs` 和 `public/rules.mjs` 用于恢复早期存档。新版界面创建的房间使用三层推演规则。

也可以用 Docker 运行一个实例，把存档留在独立的卷里。

```sh
docker build -t island-life .
docker run --rm -p 4173:4173 -v island-life-data:/data island-life
```

服务端保存房间状态并校验当前玩家和版本号。默认存档位于 `.data/`，请勿公开。当前设计适合小规模好友房，多实例之间不共享对局状态。

## 许可

[MIT](LICENSE) · kain26。海港与小岛背景使用图像生成工具制作，游戏内的音乐由浏览器实时合成。三维渲染使用 Three.js，依赖包自带 MIT 许可。
