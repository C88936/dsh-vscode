# 剩余项设计说明（R1.2 / R2.2 / R4.3）

日期：2026-11-18（Asia/Shanghai）。范围：[收尾交付说明](C1_C25_DEVELOPMENT_FINAL.md) 中四项未完成的实现路径。每节给出问题、拟采用的机制、涉及的接口与测试、以及风险，供接手者按图施工；这些是设计，不是已实现的行为。

## R1.2 应用内准入（共享 host 版）

问题：停止窗口内仍可能有新 turn 从其他窗口或计划任务进入。页面侧冻结只覆盖本窗口 UI。

机制：把“停止进行中”做成 host 级事实，而不是单窗口标记。共享 host 的维护入口（C9/C10 的 restart 流程）在发送停机前调用一次 `beginStop()`：host 在自身 ctx 上注册 `vscodeStopAdmission` 服务（`{ stopping: boolean }`），并通过一个生成插件在 `agent/pre-step` 监听该服务——服务为 `stopping` 时抛错拒绝新 turn，错误文案说明“DSH 正在重启，请在重启后重发”。停机完成或取消后 `endStop()` 恢复。

接口：`DshHost.beginStop(): Promise<void>` / `endStop(): void`；生成插件的 `Config` 只需服务名。多窗口共享同一 host 时，服务天然是全局的；每窗口的页面冻结仍是快速路径。

测试：插件源单测（服务 stopping 时 pre-step 抛错、恢复后放行）；host 单测（beginStop 前后 `agent/pre-step` 行为）；`guardedRestart` 的调用顺序（beginStop → 活动复查 → 停机 → endStop，失败路径 endStop）。

风险：`agent/pre-step` 抛错的可观测形态（会话里出现错误消息）需要与 C9/C10 确认；共享 host 的 `beginStop` 若被一个窗口触发，其他窗口必须看到明确提示，否则用户会以为消息丢失。

## R2.2 真实离线 fixture

问题：现有证据只有 `missingRecordedStore` 预检；没有“空 store + 断网 + 仓库外 profile”的端到端安装。

机制：扩展 `dsh-prepared-bundle/v1` 记录，让闭包既可来自 `node_modules` 拷贝，也可来自 tarball 列表：新增可选字段 `tarballs: [{ name, version, file, integrity, dev? }]`，安装时先用随包 pnpm 的 `store add` 导入 `tarballs`（仅在本地文件），再以 `--offline --frozen-lockfile` 安装。记录仍带内容绑定指纹。

接口：`readPreparedBundle` 校验 `tarballs` 与 `packages` 一致；安装器在 proven 路径上先导入再安装；`prepare` 工具负责生成 tarball 与记录。

测试：fixture 使用仓库外 profile、空的 `store-dir`、把 registry 指向一个“收到请求即失败”的本地服务器；断言安装成功且该服务器零请求；再断言一个缺 tarball 的记录在预检阶段被拒。

风险：pnpm `store add` 的路径与 integrity 语义需实测；tarball 让包体积变大，需要文档提示。

## R4.3 客户端可见的“未配置模型”

问题：composer 只能在发送后由 Host 拒绝，不能提前禁用并引导。

机制：让 host 把“部署模型未配置”变成会话可见的事实，而不是让客户端猜模型 id。占位 gate 插件在拒绝时同时把该事实写入一个会话投影 `modelReadiness`（`{ configured: boolean, reason?: 'deployment-unconfigured' }`），来源是 gate 自己的状态；页面订阅该投影，`configured === false` 时禁用发送并显示“先获取并选择模型”的动作（跳转 Settings → Models）。

接口：新增投影（需要 session 事件，遵循“模型可见 ⟺ 已记录”），或复用一个已有的部署状态服务；composer 通过投影快照读 `configured`。

测试：投影单测（gate 激活时 configured=false，选择模型后为 true）；composer 组件测试（禁用态与动作调用）；store 重放一致。

风险：投影属于会话数据，需要版本与重放评估；若选择模型发生在另一窗口，投影要能实时更新。产品需要先确认“获取并选择模型”按钮的目标页与文案。
