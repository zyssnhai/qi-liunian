# 栖 · 流年

**如果把日历翻回五月，你还记得她当时为什么说不愿意吗？**

陈芒收到一封邀请，想请她给孩子们上一堂留种课。五月，她拒绝了。八月，她答应了。

翻回去读，会发现她一直不愿面对镜头。变的是图书室终于同意不录像了。

同一句「陈芒愿意给孩子们上这堂留种课吗？」，问在五月和八月，答案应该不同。能记住她后来答应了，也该记住当初那句拒绝里的理由。

**十年卷 v1.0.0**　中文长期对话记忆评测集 · 2025–2034 · 1,000 场对话 · 10,000 条发言 · 1,000 道题

[下载整卷 ZIP](https://github.com/zyssnhai/qi-liunian/archive/refs/heads/main.zip)　·　[读第一次检索报告](reports/README.md)　·　[查看 191 道相隔至少一年的题](reports/long-gap.tsv)　·　[评测约定](PROTOCOL.md)　·　[合作议题 O3](https://github.com/firefly1office/whale-memory/issues/6)

[![试读页，切换五月和八月，对照当时的原话](preview.png)](https://github.com/zyssnhai/qi-liunian/archive/refs/heads/main.zip)

## 新增小卷 · 旧信重读

贺芽记得，午场散场时老范的座位是空的。五天后她收到信，才知道他一直站在门帘后面。

**散场那天，贺芽以为他来了吗？到今天，我们知道他来了吗？**

[读这两封信，试试其他十对故事](changes/README.md)。11 对共 22 题，每对只改一处。9 对要改答案，2 对要保留原来的判断。题面可独立导出，判断与引文分别计分。小卷和十年卷各自复验，十年卷的材料、题号与计分均沿用 v1.0.0。

```sh
node changes/run.mjs check
node changes/run.mjs input r-121f
node changes/run.mjs input r-c429
```

*Qi · Passing Years* is a Chinese memory benchmark with 1,000 sessions across ten fictional years. [Reading the letters again](changes/README.md) adds 11 standalone pairs about corrections, dates and independent evidence. Use Node.js 20+ to export inputs and score answers offline.

## 从五月的一个决定，读到十年后的心愿

下载并解压，直接用浏览器打开 `demo.html`，无需安装或联网。先试试左边的两个提问日期，再揭开答案，点引文就能回到当时的对话。切到全部题目，或者输入题号，能读到整卷。

| 故事 | 试着追问 | 题号 |
| --- | --- | --- |
| 屋顶四季 | 五月的陈芒愿意给孩子们上留种课吗？ | `q-0ae29ca71c4f` |
| 望远镜以外 | 周屿猜孩子为什么早走，后来孩子怎样解释？ | `q-44ef4a33e71d` |
| 银幕以南 | 从想开一家小影院到第十年，沈舟的心愿变过几回？ | `q-f1c0c0aa9164` |
| 潮声来信 | 合唱班里那个拖长的字，谁说清了「等」和「灯」的关系？ | `q-1f037a4000a9` |

每个故事有两位直接发言者，各走过十年。800 道题能回到原话，另 200 道在提问那天还缺证据。142 组问题在不同日期重复出现，共 301 个提问时点。人物和经历均为虚构，使用 AI 创作和交叉复核，时间按故事模拟，没有采集真实聊天。

## 试读之后，怎样判断记忆有没有找全

沈舟先想开一家常设小影院，后来想自己挨村放电影。第十年，他希望村村都有人能独立放映。要交代这一路，参考证据分布在第 1、18、250 场。

把这道题交给三种方法，最近五场只找到了结尾。BM25 和 Whale 的排序函数都找到了开头，都漏掉了中途的转折和结尾。试读页里展开「看三种方法各自找到了哪几场」，能逐场核对它们究竟选了什么。

全卷有 191 道题需要找回至少一年前的证据。两种按问题检索的方法有 107 道都没在前五场内找齐。我们公开了[三份原始结果和逐题分析](reports/README.md)，欢迎拿自己的方法来试。这里只测参考会话召回，未评价完整记忆产品或模型回答。

## 用自己的记忆系统试一遍

在项目目录运行以下命令，使用 Node.js 20 或更新版本。内置工具只用标准库。

```sh
node tools/run.mjs check
node --test tests/verify.test.mjs
node tools/run.mjs input q-0ae29ca71c4f
```

最后一条导出五月的题面和截至当晚的 110 条发言。换成 `q-6421a0217465` 就到了八月。省略题号会逐行输出全卷，每题只见当时的历史。试读页内含答案，请勿拿它作为评测输入。

用内置 BM25 跑通流程，或读入自己的会话排名。请使用 UTF-8 管道，例如 PowerShell 7 或 Bash。

```sh
node tools/run.mjs input | node tools/baselines.mjs bm25 | node tools/run.mjs score
node tools/run.mjs score predictions.jsonl
```

[对话](data/sessions.jsonl)　·　[题目](data/questions.jsonl)　·　[答案与引文](data/key.jsonl)　·　[提交格式和时间隔离](PROTOCOL.md)　·　[复现 Whale 对照](reports/README.md)

## 版本与许可

十年卷保留了[第一年 v0.1.0](https://github.com/zyssnhai/qi-liunian/tree/6fd725202dd351c7c7556ed245c2b007aeb0c90d)的全部对话、题目和标注。全卷已公开，适合开发与复核。反馈有歧义的题目时，请附题号和原句，使用虚构例子即可。

- 对话、题目、答案和证据标注采用 [CC BY 4.0](data/LICENSE.md)，包括它们在试读页、预览图和分析表里的副本。
- 代码和配套文档采用 [MIT](LICENSE)。

感谢 [whale-memory](https://github.com/firefly1office/whale-memory) 提出这道开放问题。愿记忆既容得下后来的改变，也留得住当年说那句话的人。

## 栖的其他项目

- [栖-自传体记忆系统](https://github.com/zyssnhai/qi-autobiographical-memory)　当时的原话、后来的修订和今天仍可采用的依据。
- [栖 · 重新学会](https://github.com/zyssnhai/qi-relearning)　换了工具，旧经验什么时候反而让人学慢了？
- [栖 · 五弦之间](https://github.com/zyssnhai/qi-five-strings)　声音迟到一拍，换一个进程还能从这里续弹吗？
- [栖 · 两本日程](https://github.com/zyssnhai/qi-daybook)　两本日程都写着八点，那是同一次改期吗？
