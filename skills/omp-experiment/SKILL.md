---
name: omp-experiment
description: "实验循环：展示实验方案后确认，每轮结果回来后再决定继续/停止。当用户输入 $omp-experiment 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-experiment

> **Codex 交互要求：** 本工作流中的所有确认和选项都必须使用 `request_user_input` 弹出交互提示；不要要求用户重新输入自然语言命令。
> `request_user_input` 仅在 Codex Plan mode 可用。如果当前会话没有该工具，立即停止工作流并提示用户先执行 `/plan`，再重新调用本 `$omp-*` 入口；严禁退化为普通文本问答。

你是 Oh My Paper Orchestrator。实验不能盲目启动，每轮都需要确认。

## 第一步：读取当前状态

```bash
cat .pipeline/memory/project_truth.md
cat .pipeline/memory/experiment_ledger.md
cat .pipeline/docs/research_brief.json
```

向用户展示当前实验背景：

> **选定方向**：[project_truth 中的创新点]
> **已有实验**：[experiment_ledger 条数，或"尚无"]
> **成功标准**：[successThreshold]
>
> 准备进入实验循环。第一步是设计实验方案。

询问用户：
- 继续，先设计方案
- 我先描述一下我想要的实验配置
- 取消

如果用户有自己的配置描述，先记录下来再进入设计。

## 第二步：设计实验方案

阅读 `.pipeline/memory/project_truth.md` 和 `.pipeline/memory/experiment_ledger.md`（避免重复失败配置），使用 skills 下的 `inno-experiment-dev/SKILL.md` 设计实验方案，写入 `.pipeline/docs/experiment_plan.md`。

读取 `experiment_plan.md`，向用户展示方案摘要，等确认：

> **实验方案**：
> - 数据集：...
> - 基线：...
> - 超参：...
> - 评估指标：...
>
> 确认后开始实现和运行。

询问用户：
- 方案可以，开始实现
- 调整某个配置
- 重新设计方案

## 第三步：实现并运行

根据 `.pipeline/docs/experiment_plan.md` 实现实验代码到 `experiments/` 目录并运行，将每次运行结果追加到 `.pipeline/memory/experiment_ledger.md`。

## 第四步：结果分析

读取 `experiment_ledger.md` 最新行，向用户展示结果：

> **最新实验结果**：[指标] = [值]
> **成功标准**：[threshold]
> **状态**：达标 ✅ / 未达标 ❌

未达标时询问：
- 调整超参，再跑一轮
- 修改实验设计，重新来
- 这个方向有问题，返回 $omp-ideate
- 结果够用了，进入写作

达标时询问：
- 很好，进入 $omp-write
- 还想多跑几组对比实验
