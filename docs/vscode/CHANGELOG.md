# 更新日志

本文件记录本仓库（DSH 的 VS Code 内网发行版）的用户可见变化。版本号与扩展 `package.json` 一致。

## 0.2.3-alpha.4

### 新增

- **点击文件引用**：回答里的绝对路径、相对路径和裸文件名（如 `cfOUP.cls：940-960`）会显示为可点击链接；点击后在 VS Code 打开对应文件并定位到行。裸文件名通过工作区搜索解析，多个结果时弹出选择。
- **Computer Use 默认开启**：内置预构建 helper，profile 默认挂载 `cua-provider-registry`、`cua-windows`、`ui-cua`，使用 `standard` 预设。
- **自动 UNC 白名单**：更新检查前自动把更新源共享主机加入 `security.allowedUNCHosts`，用户无需手工改设置；策略锁定写入失败时只记录日志，不影响检查。
- **内置技能**：grill-me、grilling、ui-ux-pro-max、ppt-master、frontend-slides、markitdown、skill-creator、dsh-mcp-setup。
- **可下载技能目录**：`skills-offered/` 提供内置技能副本与 15 个 superpowers 技能。

### 变更

- 更新流程统一为「安装并重载」一次操作；手动安装 VSIX 时 VS Code 自己的重启提示无法由扩展屏蔽。
- 运行时 Python（3.12.14，含 python-pptx 1.0.2）加入宿主 PATH，供技能调用。
- `writing-plans` 等技能若从 `skills-offered/` 安装，需要把 `superpowers:` 前缀去掉（DSH 使用裸技能名）。

### 修复

- 修复 grill-me 依赖缺失：内置 grilling，别名可正常加载。
- 修复 markdown 渲染对裸文件引用不可点击的问题。

### 发布说明

- 公开仓库已脱敏：内网主机、网关域名、共享路径、旧项目名替换为占位符。
- 预构建的 CUA helper 与 CI workflow 不进入公开仓库（构建产物 / token 权限限制）。
