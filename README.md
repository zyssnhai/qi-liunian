# 栖 · 流年

**如果把日历翻回五月，你还记得她当时为什么说不愿意吗？**

陈芒收到一封邀请，想请她给孩子们上一堂留种课。五月，她拒绝了。八月，她答应了。

翻回去读，会发现她一直不愿面对镜头。变的是图书室终于同意不录像了。

同一句「陈芒愿意给孩子们上这堂留种课吗？」，问在五月和八月，答案应该不同。能记住她后来答应了，也该记住当初那句拒绝里的理由。

[下载离线试读页](https://raw.githubusercontent.com/zyssnhai/qi-liunian/main/demo.html) · [查看问题](data/questions.jsonl) · [核对答案与证据](data/key.jsonl) · [评测约定](PROTOCOL.md) · [合作议题 O3](https://github.com/firefly1office/whale-memory/issues/6)

[![试读页，切换五月和八月，对照当时的原话](preview.png)](demo.html)

## 四条各自走过一年的故事

这是一套给长期记忆系统使用的中文多轮对话开发集。每篇故事有两位说话人，时间从 2025 年 1 月走到 12 月。所有人物和经历均为虚构，用 AI 辅助编写与交叉复核，没有采用真实聊天。故事内的日期与说话顺序有意义，时间戳为模拟值，逐句间隔由程序生成。

| 故事 | 藏在对话里的问题 |
| --- | --- |
| 屋顶四季 | 谁保管备用钥匙？同意上课时还保留了什么条件？ |
| 望远镜以外 | 孩子提前离开，旁人的猜测和孩子自己的解释相同吗？ |
| 银幕以南 | 露天电影的第一场定在哪里？重排计划以后，还能找到最初的约定吗？ |
| 潮声来信 | 海岛广播站留下的声音，谁愿意署名，谁允许公开？ |

**100 场对话，1,000 条发言，200 道题。** 其中 160 道有原话可查，40 道在提问那天证据还不够。42 组同题跨越 91 个提问时点。试读页只展示这些重复提问，评测文件收录全部题目。

## 不装依赖，先读一题

直接下载 [整个项目](https://github.com/zyssnhai/qi-liunian/archive/refs/heads/main.zip)，解压后用浏览器打开 `demo.html`。切换截止日期，自己作答，再点引文回到原话。单页内含答案，适合试读，请勿拿它作为模型输入。

要接记忆系统，请在项目目录用 Node.js 20 或更新版本运行以下命令。工具无需 API 密钥。

```sh
node tools/run.mjs check
node --test tests/verify.test.mjs
node tools/run.mjs input q-0ae29ca71c4f
```

最后一条只给出五月的题面和截至当晚的 110 条发言。换成 `q-6421a0217465`，再问一次同样的问题，能读到八月的新决定。省略编号会逐行输出全部题目，每行自带独立的可见历史。

## 和 whale-memory 一起运行

把这份仓库与自己信任的 [whale-memory 源码](https://github.com/firefly1office/whale-memory/tree/32ff3b83cd0d3a04c3a32da31c30547753a77b59) 放在同一父目录。在本仓库中运行下列命令，路径可替换。使用 UTF-8 终端和管道，例如 PowerShell 7 或 Bash。

```sh
node tools/run.mjs input | node tools/whale.mjs "../whale-memory" | node tools/run.mjs score
```

适配器在内存中调用对方的 `rankAll`，按会话返回前五名。它会加载你指定目录里的 JavaScript。请选用可信副本。无需接入真实记忆库。首版只检验数据与工具能否配合，未对外发布任何系统的准确率。

其他系统也可以把每道题的会话排名写到 `predictions.jsonl`，再执行 `node tools/run.mjs score predictions.jsonl`。详见[格式、分母和使用边界](PROTOCOL.md)。

## 版本与许可

v0.1.0 是公开开发集。题目和答案都可以看到，不宜用来宣称未见数据上的表现。欢迎反馈有歧义的问题，请附题号与依据，使用虚构例子即可。

- 对话、题目、答案与证据采用 [CC BY 4.0](data/LICENSE.md)。
- 代码与文档采用 [MIT](LICENSE)。试读页内的数据仍按数据许可使用。

感谢 [whale-memory](https://github.com/firefly1office/whale-memory) 提出这道开放问题。愿记忆既容得下后来的改变，也留得住当年说那句话的人。
