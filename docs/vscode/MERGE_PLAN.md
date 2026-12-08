# alpha.3 合并执行计划

由 `rehearse:merge` + 台账生成：23 个未合并路径。每个路径按其台账类别给出处置规则；未登记项排在最前。

## 汇总

| 类别 | 数量 | 动作 |
|---|---|---|
| T | 12 | 测试/文档：跟随其所属源码改动一起处理 |
| L | 4 | 保留我方：这是内网/部署能力，冲突后重新应用，配置项回到 overlay |
| V | 3 | 接受上游：先取上游文件，再按钩子/门控重放载体改动 |
| R | 1 | 我方删、上游改：决定保持删除还是接受上游（删除要写下理由） |
| B | 1 | 重新生成：配置与清单取并集或重新生成 |
| R | 1 | 清理：恢复/复制的代码应删除或迁移到 apps/vscode |
| G | 1 | 裁决：上游已实现就删我方版本，否则保留并挂上游 PR |

## 明细

### T — 测试/文档：跟随其所属源码改动一起处理（12）

- `docs/config-catalog.md`（123，—）
- `docs/config-catalog.zh.md`（123，—）
- `packages/client/ui-chat/README.i18n.yaml`（123，—）
- `packages/client/ui-layout/tests/app-frame.client.spec.tsx`（123，—）
- `packages/client/ui-primitives/README.i18n.yaml`（123，—）
- `packages/client/ui-settings-account/tests/quota-notice-hold.client.spec.tsx`（123，—）
- `packages/client/ui-settings-models/README.i18n.yaml`（123，—）
- `packages/client/ui-sidebar-terminal/tests/apply.client.spec.ts`（123，—）
- `packages/client/ui-workspace/README.i18n.yaml`（123，—）
- `packages/extensions/tool-cordis/tests/host.spec.ts`（12，—）
- `packages/mcp/mcp-client/README.md`（123，—）
- `packages/mcp/mcp-client/README.zh.md`（123，—）

### L — 保留我方：这是内网/部署能力，冲突后重新应用，配置项回到 overlay（4）

- `packages/boot/plugin-manager/src/index.ts`（123，plugin-manager-offline-bundle）
- `packages/client/ui-settings-models/src/client/ModelListEditor.tsx`（123，company-model-route-ui）
- `packages/client/ui-settings-models/src/client/ModelsSection.tsx`（123，company-model-route-ui）
- `packages/client/ui-settings-models/src/client/ProviderEditor.tsx`（123，company-model-route-ui）

### V — 接受上游：先取上游文件，再按钩子/门控重放载体改动（3）

- `packages/client/modules/src/index.ts`（123，carrier-package-assets）
- `packages/client/ui-settings-general/src/client/CurrentVersionRow.tsx`（123，carrier-native-open）
- `packages/client/ui-theme/src/client/FontSettingsGroup.tsx`（123，global-ui-defaults）

### R — 我方删、上游改：决定保持删除还是接受上游（删除要写下理由）（1）

- `packages/client/ui-plugin-manager/src/client/PluginsSettingsLink.tsx`（13，plugins-settings-link-removed）

### B — 重新生成：配置与清单取并集或重新生成（1）

- `.gitignore`（123，build-config）

### R — 清理：恢复/复制的代码应删除或迁移到 apps/vscode（1）

- `packages/extensions/cordis-client-runner/src/client/slot-catalog.ts`（123，restored-settings-packages）

### G — 裁决：上游已实现就删我方版本，否则保留并挂上游 PR（1）

- `packages/extensions/cordis-host-runner/src/inspect-providers.ts`（123，cordis-service-hint）
