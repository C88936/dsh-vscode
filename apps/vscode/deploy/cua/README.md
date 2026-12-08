# Windows Computer Use helper payload

`win-x64/` holds the published Computer Use helper (`dsh-cua-windows.exe` and its assemblies). The extension ships it inside the VSIX so Computer Use works without any user setup, and so packaging never needs a .NET SDK on this machine.

- `apps/vscode/scripts/prepare-standalone-runtime.mjs` copies this directory into `runtime/node_modules/@deepseek-ai/dsh-cua-windows/native/bin/win-x64` when it stages the runtime.
- The stager looks for the helper in this order: `DSH_CUA_HELPER_DIR`, `apps/vscode/deploy/cua/win-x64`, then `packages/experimental/cua-windows/native/bin/win-x64`. Only when none contains `dsh-cua-windows.exe` does it run `dotnet restore` and `dotnet publish`, which needs the .NET 10 SDK. The company build machines have .NET 8 only, so a missing payload blocks packaging with a message naming this directory.
- Do not delete this directory, and do not add it to a cleanup list. It is the only .NET-free path to a packaged VSIX.
- To regenerate it, either build on a machine with the .NET 10 SDK (`pnpm --filter @deepseek-ai/dsh-cua-windows run build:native:x64` writes `packages/experimental/cua-windows/native/bin/win-x64`) and copy the result here, or extract `extension/runtime/node_modules/@deepseek-ai/dsh-cua-windows/native/bin/win-x64` from a previously packaged VSIX.
