# 大白饭到账语音播报 · dsh-cost-voice

<img src="icon.png" width="64" align="right" alt="吃白饭的蓝色大肥鱼（图标）">

每轮会话结束，默认用「大白饭到账」的声音报一句本轮估算花费。听着像到账，其实是提醒你 AI 又花了多少钱；不是支付通知。

[![LINUX DO 社区](https://img.shields.io/badge/LINUX-DO-FFB003.svg?logo=data:image/svg%2bxml;base64,DQo8c3ZnIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiPjxwYXRoIGQ9Ik00Ni44Mi0uMDU1aDYuMjVxMjMuOTY5IDIuMDYyIDM4IDIxLjQyNmM1LjI1OCA3LjY3NiA4LjIxNSAxNi4xNTYgOC44NzUgMjUuNDV2Ni4yNXEtMi4wNjQgMjMuOTY4LTIxLjQzIDM4LTExLjUxMiA3Ljg4NS0yNS40NDUgOC44NzRoLTYuMjVxLTIzLjk3LTIuMDY0LTM4LjAwNC0yMS40M1EuOTcxIDY3LjA1Ni0uMDU0IDUzLjE4di02LjQ3M0MxLjM2MiAzMC43ODEgOC41MDMgMTguMTQ4IDIxLjM3IDguODE3IDI5LjA0NyAzLjU2MiAzNy41MjcuNjA0IDQ2LjgyMS0uMDU2IiBzdHlsZT0ic3Ryb2tlOm5vbmU7ZmlsbC1ydWxlOmV2ZW5vZGQ7ZmlsbDojZWNlY2VjO2ZpbGwtb3BhY2l0eToxIi8+PHBhdGggZD0iTTQ3LjI2NiAyLjk1N3EyMi41My0uNjUgMzcuNzc3IDE1LjczOGE0OS43IDQ5LjcgMCAwIDEgNi44NjcgMTAuMTU3cS00MS45NjQuMjIyLTgzLjkzIDAgOS43NS0xOC42MTYgMzAuMDI0LTI0LjM4N2E2MSA2MSAwIDAgMSA5LjI2Mi0xLjUwOCIgc3R5bGU9InN0cm9rZTpub25lO2ZpbGwtcnVsZTpldmVub2RkO2ZpbGw6IzE5MTkxOTtmaWxsLW9wYWNpdHk6MSIvPjxwYXRoIGQ9Ik03Ljk4IDcwLjkyNmMyNy45NzctLjAzNSA1NS45NTQgMCA4My45My4xMTNRODMuNDI2IDg3LjQ3MyA2Ni4xMyA5NC4wODZxLTE4LjgxIDYuNTQ0LTM2LjgzMi0xLjg5OC0xNC4yMDMtNy4wOS0yMS4zMTctMjEuMjYyIiBzdHlsZT0ic3Ryb2tlOm5vbmU7ZmlsbC1ydWxlOmV2ZW5vZGQ7ZmlsbDojZjlhZjAwO2ZpbGwtb3BhY2l0eToxIi8+PC9zdmc+)](https://linux.do)
[![npm version](https://img.shields.io/npm/v/dsh-cost-voice?label=npm)](https://www.npmjs.com/package/dsh-cost-voice)
[![License: MIT](https://img.shields.io/npm/l/dsh-cost-voice?label=License)](LICENSE)

已发布版本 **1.3.2**。声明支持 DSH Web `>=0.2.1-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0 || >=0.4.0-0 <0.5.0-0`（已在 `0.4.0-rc.2` 实测），1.3.1 在 `0.3.0-rc.1` 验证过设置页和宿主加载。

1.3.2 的 DSH 0.4 适配，以及混用模型估算、音频 404 与去重恢复修复见 [更新记录](CHANGELOG.md#132--2026-12-31)。

音频随包提供，由浏览器从 DSH 宿主加载。安装后点一次「试听」即可启用播放，无需 TTS 服务。

![大白饭默认音色的实际设置组件](docs/preview-settings.png)

上图为实际插件客户端与宿主路由的独立设置预览，不是设计稿；不包含个人会话。

## 功能

- **每轮结束自动播报**：一轮做完，报出这一轮的估算花费；刷新页面不会重播，从后台切回时，当前会话中尚未处理的轮次按队列容量补播
- **排队播放，可手动重试**：上一句还没播完时下一轮排队等（最多等待 4 句）；队列满或播放失败会在记录里标明，可点「重试」。音频先整句取回再播
- **默认大白饭音色**：新安装默认用大白饭（小米 MiMo 音色克隆，0.01–1.00 元是整句录音）；仍可切换支付宝片段拼接音色，升级不覆盖已经保存的音色选择
- **金额有两个来源**：装了 `dsh-cost-meter` 就直接用它记录的每轮费用（没算出来的轮次回落估算）；没装则按本轮模型单价估算（随包 354 个模型的价格表）
- **一个设置页搞定**：都在 **设置 → 插件 → 大白饭到账语音播报**，逐项解释见下方「设置说明」；界面跟随 GUI 语言（中文 / English）
- **可选，不打扰**：静音时段内不响；金额低于设定值时也不响

## 安装

```sh
dsh plugin --profile web add dsh-cost-voice
```

装完重启一次 `dsh web`，刷新页面，在 **设置 → 插件 → 大白饭到账语音播报** 里点一次「试听」——这同时解锁浏览器播放声音的权限，之后每轮结束就会响。

## 设置说明

| 设置 | 说明 |
|---|---|
| 音色 | 大白饭（新安装默认）/ 支付宝；升级保留已保存的选择 |
| 金额来源 | 自动模式优先使用 `dsh-cost-meter` 的有效整轮金额，取不到时回退到估算。也可选择始终按单价估算 |
| 模型价格 | 按模型列出输入、输出单价（元/百万 token）；留空用价格表，填写即覆盖 |
| 低于此金额不播 | 默认 0，任何金额都播 |
| 片段间隔 | 拼接时每段之间的停顿，默认 40 毫秒 |
| 音量 | 0–1 |
| 只在正常完成的轮次播报 | 关掉后，中断或报错的轮次也会播 |
| 静音时段 | 例如 00:00–08:00 不播 |

## 听不到声音？

1. 先在插件页点一次「试听」。浏览器要求页面先被点过一次才允许出声；失败原因会显示在页面下方，之前失败的记录可再点「重试」。
2. 确认标签页在前台：插件会在页面隐藏时暂停轮询，切回后继续。
3. 看设置里有没有打开「静音时段」，或把「低于此金额不播」设得比实际花费还高。
4. 系统音量、浏览器标签静音也要看一眼（标签上右键能静音）。

## 金额怎么算

装了 `dsh-cost-meter` 时，插件直接读它算好的每轮费用，和费用面板口径一致——推荐这样用。

回退到单价估算时，同一模型按合计用量折算。一轮混用多个模型时，按每次调用所用模型的单价折算，再汇总为本轮金额。无法识别模型的调用使用「其他模型」单价。

`输入 × 输入价 + 输出 × 输出价 + 缓存读 × 缓存读价 + 缓存写 × 缓存写价`（元/百万 token）

设置里的模型单价优先。未配置的单价优先使用 `dsh-cost-meter` 的价格表文件，取不到时使用随包快照（354 个模型）。美元单价按 7.2 折算成人民币。表里没有的模型使用「其他模型」单价，可在设置里修改。

明确为 0 的费用播零元；正数不足一分播 0.01 元，其余金额四舍五入到分。「低于此金额不播」按取整前的费用判断。

> 播报的是估算值，**不能当账单**。真实费用以各厂商账单和 `dsh-cost-meter` 为准。

## 已知限制

- 页面要开着、标签页在前台才会准时响；后台标签页会延迟。
- 大白饭 1 元以上走片段拼接，会比整句稍微机器感一点；支付宝整套都是拼接。
- 只支持 Web 版 GUI；桌面壳里同样走浏览器音频。

## 开发

```bash
npm test                        # 单元测试、行为回归及宿主/客户端冒烟；无需浏览器
node scripts/test-client.mjs    # 单跑客户端行为回归（游标、设置、播放失败与重试等）
node scripts/shrink-audio.mjs    # 音频统一压到 32 kbps（--check 只看不改）
npm pack --dry-run               # 核对发布内容
```

| 路径 | 作用 |
|---|---|
| `index.js` | 宿主半：听 `turn/end`，折叠每轮用量与费用，出 `/api/cost-voice/*` |
| `client.js` | 客户端半：轮询、金额计算、Web Audio 拼接播放、插件页 |
| `assets/voices/` | 三套音色：`alipay-zh` 18 段、`dabaifan-clone` 17 段、`dabaifan-amounts` 100 句整句 |
| `assets/pricing.json` | 价格表快照（没装 `dsh-cost-meter` 时兜底） |
| `scripts/` | 音色渲染、ASR 校验、响度统一、离线冒烟（不随包） |
| `dev/` | 本地素材与截图（不随包、不进仓库） |

## 相关插件

- **[谢谢卡尔 · dsh-thanks-carl](https://github.com/gongfpp/dsh-thanks-carl)** — 任务完成后让卡尔从屏幕边缘探头道谢，顺带提醒喝水、吃饭、休息；纯本地，不调用模型。
- **[小说摸鱼 · dsh-novel-fish](https://github.com/gongfpp/dsh-novel-fish)** — 在聊天区域下方读本地小说，小说内容不会发给模型。
