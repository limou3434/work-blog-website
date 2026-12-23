```bash
sudo add-apt-repository ppa:duxlabs/dux-repo
sudo add-apt-repository ppa:duxlabs/dms
sudo apt update
sudo apt install niri dms
```

运行这些命令后，重启设备，在显示管理器中选择 `Niri` 然后登录（或者如果不使用显示管理器，可以在 `TTY` 上运行 `niri-session`）。

这里需要先了解 `Dux`，`Dux（Dux Desktop）` 是 `Dux Labs（旧名叫 Dank Linux）` 出品、面向 `Wayland` 的开源 `Linux` 桌面组件集合，`Dux` 也是项目吉祥物与整体品牌名（对标 `Tux`，是 `Linux` 内核的官方吉祥物，就是那只企鹅）：

- **Dux Modular Shell**：核心桌面外壳（`dms` 命令），替代 `Waybar、mako、锁屏、启动器` 等一堆零散组件，支持 `Niri、Hyprland、Sway` 等 `Wayland` 合成器
- **配套 App**：`Dux Files、Dux Calendar、Dux Search、Dux Greeter、Dux Edit、Dux GOP` 等
- **dux-qt-runtime**：自有 `Qt/QML` 运行时，用来渲染这套 `UI`，基于 `Quickshell` 改造、独立出来的共享库，用来跑 `QML UI`。`DMS` 的 `Go` 后端拉起 `UI` 子进程加载它，套件里其他图形 `App` 也共用这个 `runtime`（`2.2` 版本之后不再单独依赖 `quickshell` 包）



默认的 Niri 配置会运行 Waybar，所以屏幕上可能会显示两条条。要解决这个问题，请用 `pkill waybar` 命令停止 Waybar，然后打开 `~/.config/niri/config.kdl`，删除启动时生成的 `“waybar”` 行。





**DMS = Dux Modular Shell（旧名 DankMaterialShell，也叫 Dux Shell）**：属于 Dux 套件里的桌面外壳，就是那个状态栏、启动器、通知、锁屏一体化组件，命令行程序名字就是 `dms`。



查看 `Dux Modular Shell` 的 [合成器设置页面 ](https://duxlabs.dev/docs/dms/compositors#niri-configuration)，了解如何配置 `DMS` 专用绑定及其他 `Niri` 集成。