# homebrew-takt

Official Homebrew Tap for **醒木 · Takt** (macOS desktop app).

安装包直接从 GitHub Releases（[`ljiulong/takt-releases`](https://github.com/ljiulong/takt-releases)）下载，不经过官网服务器流量。

Installations download directly from GitHub Releases ([`ljiulong/takt-releases`](https://github.com/ljiulong/takt-releases)).

## 安装 / Install

```bash
brew install --cask ljiulong/takt/takt
```

> 支持 macOS 12 及以上（Apple Silicon / M 系列芯片）。  
> 如 Homebrew 提示需要信任第三方 tap，可执行：`brew trust --cask ljiulong/takt/takt`。

## 升级 / Upgrade

```bash
brew upgrade --cask ljiulong/takt/takt
```

应用内同样支持自动更新。/ In-app auto-updates are also supported.

## 卸载 / Uninstall

```bash
brew uninstall --cask takt
```

卸载与 `--zap` 不会删除你的项目目录（`~/TaktProjects`）与工作区配置（`~/.takt`）。  
Your projects (`~/TaktProjects`) and workspace config (`~/.takt`) are preserved on uninstall and `--zap`.

## 首次打开说明（未签名构建） / First Launch (Unsigned Build)

若 macOS Gatekeeper 阻止打开或提示“应用已损坏”：

1. 前往 **系统设置 → 隐私与安全性** 点击 **仍要打开**，或
2. 在终端执行：

```bash
xattr -cr /Applications/Takt.app
```

## 相关链接 / Links

- 官网下载页 / Download Page: [takttv.com/download](https://takttv.com/download)
- 安装包与版本说明 / Releases: [ljiulong/takt-releases](https://github.com/ljiulong/takt-releases/releases)
