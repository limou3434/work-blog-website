`Linux` 的会话（`session`），就是您一次完整的登录环境，从您登录成功开始，直到您注销或关机结束，属于您的这一套进程、环境变量、权限、桌面服务的集合。启动一个会话” 代表什么：

- 为这个登录用户建立独立的运行上下文
- 启动该会话需要的基础图形、总线、音频、`portal` 环境
- 加载这个会话对应的窗口管理器
- 后续的用户服务（比如 `dms.service`）可以绑定到这个会话上，会话起来它才启动，会话退出它跟着关掉

### 安装指令

```bash
sudo add-apt-repository ppa:duxlabs/dux-repo
sudo add-apt-repository ppa:duxlabs/dms
sudo apt update
sudo apt install niri dms
```

运行这些命令后，重启设备，在显示管理器中选择 `Niri` 然后登录（或者如果不使用显示管理器，可以在 `TTY` 上运行 `niri-session`）。

> [!IMPORTANT]
>
> 补充：默认的 `Niri` 配置会运行 `Waybar`，所以屏幕上可能会显示两条状态栏。要解决这个问题，请用 `pkill waybar` 命令停止 Waybar，然后打开 `~/.config/niri/config.kdl`，删除启动时生成的 `“waybar”` 行。

### 配置文件

Niri 的所有配置都集中在一个文件里：

- **位置**：`~/.config/niri/config.kdl`，也可以通过环境变量 `NIRI_CONFIG` 指定其他路径，首次启动 `Niri` 时，它会自动生成一份带有详尽注释的默认配置，几乎所有核心选项的写法都写在里面了
- **格式**：`KDL`（一种比 `JSON/TOML` 更易读的配置语言），它用缩进和 `{}` 来分节，结构非常直观
- **热载**：保存文件后，Niri 会自动热重载。如果配置有语法错误，它不会崩溃，而是保留上一个可用的状态，并提示你错误所在。你也可以在终端运行 `niri validate` 来手动检查配置

这里简单解释下初始配置文件的内容：

```bash
# 待补充...
```

### 直接装修

#### 外壳组成

不过学习 `Niri` 的配置文件还是很繁琐的，这里不如先了解 `Dux`，`Dux（Dux Desktop）` 是 `Dux Labs（旧名叫 Dank Linux）` 出品、面向 `Wayland` 的开源 `Linux` 桌面组件集合，`Dux` 也是项目吉祥物与整体品牌名（对标 `Tux`，是 `Linux` 内核的官方吉祥物，就是那只企鹅）：

- **Dux Modular Shell**：核心桌面外壳（`dms` 命令），替代 `Waybar、mako、锁屏、启动器` 等一堆零散组件，支持 `Niri、Hyprland、Sway` 等 `Wayland` 合成器
- **配套 App**：`Dux Files、Dux Calendar、Dux Search、Dux Greeter、Dux Edit、Dux GOP` 等
- **dux-qt-runtime**：自有 `Qt/QML` 运行时，用来渲染这套 `UI`，基于 `Quickshell` 改造、独立出来的共享库，用来跑 `QML UI`。`DMS` 的 `Go` 后端拉起 `UI` 子进程加载它，套件里其他图形 `App` 也共用这个 `runtime`（`2.2` 版本之后不再单独依赖 `quickshell` 包）

安装 `Niri` 和 `DMS` 后，`DMS` 会自动向 `Niri` 的配置文件中添加一行类似下面的指令：

```bash
spawn-at-startup "dms" "run"
```

这行配置的作用是告诉 `Niri`，在每次启动会话时，自动运行 `DMS` 的后端服务，从而将 `DMS` 的界面全部启动起来。查看 `Dux Modular Shell` 的 [合成器设置页面 ](https://duxlabs.dev/docs/dms/compositors#niri-configuration)，了解如何配置 `DMS` 专用绑定及其他 `Niri` 集成。

因此我们先专注于研究 `Dux` 主题（先让我们帅起来），等到您不够满意了，或者不想使用，再来开始研究 `Niri` 的配置细节吧！

#### 安装细节

虽然前面成功安装了，但是想要了解 `Dux` 官方更推荐的下载方式和下载细节也可以查看下面两个链接：

- 快速安装 https://duxlabs.dev/docs/getting-started
- 手动组装 https://duxlabs.dev/docs/dms/installation
- 安装细节 https://duxlabs.dev/docs/duxinstall

#### 架构概况

`Dux` 模块化外壳（`DMS`）是一款使用 `Qt` 和 `Go` 构建的 `Wayland` 桌面外壳，使用 [dux-qt-runtime](https://duxlabs.dev/docs/qtruntime/)。它可运行在任何支持图层壳的 `Wayland` 合成器上，并提供栏、启动器、通知、锁屏和系统控制功能。功能可用性因合成器而异。`Dux Modular Shell` 采用客户端-服务器架构，其中 `Go` 后端（`dms`）负责系统集成，并将 `Qt Quick UI` 作为子进程生成。该进程（`dms qs`）会将 [dux-qt-runtime](https://duxlabs.dev/docs/qtruntime/) 作为共享库加载。通信通过 `Unix` 套接字进行，采用 `REQ/REP` 和 `PUB/SUB` 模式。

本方案包含组件：

- Launcher：启动器（应用、文件搜索、网页搜索、表情符号搜索、计算功能，以及可通过插件扩展）
- System Tray：系统托盘
- Notifications with grouping support：支持分组的通知
- Network Management：网络管理（通过 NetworkManager、IWD、systemd-networkd 或某些混合配置）
- VPN Management：VPN 管理（通过 NetworkManager）
- Connection editor for NetworkManager profiles, including 802.1X/eduroam and WireGuard：适用于 NetworkManager 配置文件的连接编辑器，包括 802.1X/eduroam 和 WireGuard
- Tailscale settings and exit nodes：Tailscale 设置和出口节点
- Bluetooth Management (via BlueZ)：蓝牙管理（通过 BlueZ）
- Audio Management (via PipeWire)：音频管理（通过 PipeWire）
- Idle & Power Management：闲置与电源管理
- Brightness controls (Backlight, LEDs, and i2c/ddc)：亮度控制（背光、LED 和 i2c/ddc）
- Lock Screen：锁屏
- Process & System Monitoring：流程与系统监控
- Theming (Light, Dark, Automatic Colors, Premade themes, and Custom Accent Colors)：主题设计（浅色、深色、自动颜色、预制主题和自定义点缀色）
- Multi-monitor support：多显示器支持
- Gamma control (night mode)：伽玛控制（夜间模式）
- Wallpaper management with transitions, multi-monitor support, and automatic transitioning：壁纸管理，支持转场、多屏切换和自动过渡。
- Clipboard history manager：剪贴板历史管理器
- System sounds (such as notifications, volume changes, etc.)：系统声音（如通知、音量变化等）
- Mpris media controls with audio visualization：带音频可视化的 MPRIS 媒体控件
- Browser picker modal for URL handling with default browser selection：浏览器选择器模态，用于默认浏览器选择的 URL 处理
- Plugins for additional widgets and launcher functions：用于额外小部件和启动器功能的插件

#### 集成内容

##### 浏览网页 Opening URLs And Setting Default Web Browser

https://duxlabs.dev/docs/dms/overview

##### 文件关联 File Associations

https://duxlabs.dev/docs/dms/overview

##### 桌面条目 Desktop Entry

https://duxlabs.dev/docs/dms/overview

##### 日历集成 Calendar Integration

##### 锁屏验证 Lock Screen authentication

##### 网络连接 Network

##### 虚拟专网 VPN

##### 自启应用 Autostart Apps

##### 系统监控 System monitor

##### 电池显示 Battery

##### 重启目标 Reboot Targets

##### 配置预设 Config profiles

##### 模糊效果 Compositor Blur

https://duxlabs.dev/docs/dms/compositor-blur

##### 状态栏目 Bar

##### 启动停靠 Dock

##### 顶部岛屿 Island

#### 热键绑定

https://duxlabs.dev/docs/dms/keybinds-ipc

https://duxlabs.dev/docs/dms/keyboard-navigation

#### 多种主题

https://duxlabs.dev/docs/dms/themes

#### 管理安装

https://duxlabs.dev/docs/dms/managing

#### 合成设置

https://duxlabs.dev/docs/dms/compositors

#### 命名空间

https://duxlabs.dev/docs/dms/layers

#### 命令程序

https://duxlabs.dev/docs/dms/cli

#### 使用插件

https://duxlabs.dev/docs/dms/plugins

#### 高级配置

https://duxlabs.dev/docs/dms/advanced-configuration

![image-20261223184205878](./assets/image-20261223184205878.png) 还有这些没有学过。

---

### 服务配置

如果您是下面两种方式启动 `niri` 窗口管理器程序：

- 在登录界面（例如 `GDM` 登录管理器）选 `niri` 登录
- 运行 `niri-session`

那么 `niri` 会被当成一个 `systemd` 服务跑起来，这么做的目的是 `Linux` 的 `systemd` 可以帮这个图形会话统一管理配套程序。像 `mako`（通知弹窗）、`xdg-desktop-portal`（文件选择、截图这类桌面功能），才能跟着桌面会话正常工作。反过来说，如果直接在 `tty` 控制台手动敲 `niri` 启动，它就不是以 `systemd` 服务身份运行。这时就容易出现，通知不出来、截图工具、文件弹窗等功能异常，因为桌面功能没法正确绑定到会话。

这里有个示例，说明该如何设置 [`Mako（通知弹窗）`](https://github.com/emersion/mako)、[`Waybar（状态栏目）`](https://github.com/Alexays/Waybar)、[`Swaybg（背景壁纸）`](https://github.com/swaywm/swaybg) 、[`Swayidle（自动锁屏）`](https://github.com/swaywm/swayidle) 作为 `systemd` 服务来搭配 `niri` 运行。与被 `niri` 服务 [启动时直接拉起（spawn-at-startup）](https://niri-wm.github.io/niri/Configuration%3A-Miscellaneous.html#spawn-at-startup) 的方式不同，这样做之后可以让您轻松监控它们的状态和输出，并重新启动或重新加载它们（最主要是方便调试）。

```bash
sudo apt install mako waybar swaybg swayidle
```

`Mako` 和 `Waybar` 开箱即用地提供 `systemd units`，所以只需将它们添加到 `Niri` 会话中即可：

```bash
systemctl --user add-wants niri.service mako.service
systemctl --user add-wants niri.service waybar.service
```

> [!IMPORTANT]
>
> 补充：这里的 `add-wants` 其实是在 `~/.config/systemd/user/niri.service.wants/` 中放软链接，这就代表启动 `niri.service` 的同时，也想要启动这些服务，真正的 `.service` 本体文件不在这个文件夹。

`Swaybg` 不提供 `systemd units`，因为您需要将背景图像作为命令行参数传递。所以我们会自己创造。创建包含以下内容的 `~/.config/systemd/user/swaybg.service`（将图像路径替换为你想要的路径，其中 `%h` 已扩展到您的主目录）：

```bash
[Unit]
PartOf=graphical-session.target
After=graphical-session.target
Requisite=graphical-session.target

[Service]
ExecStart=/usr/bin/swaybg -m fill -i "%h/Pictures/LakeSide.png"
Restart=on-failure
```

编辑 `swaybg.service` 后，运行 `systemctl --user daemon-reload`，以便 `systemd` 读取文件中的更改，然后通过 `systemctl --user add-wants niri.service swaybg.service` 把它加入 `niri` 服务中。

`Swayidle` 同样不提供服务，所以我们也会自己制作。创建包含以下内容的 `~/.config/systemd/user/swayidle.service`：

```bash
[Unit]
PartOf=graphical-session.target
After=graphical-session.target
Requisite=graphical-session.target

[Service]
ExecStart=/usr/bin/swayidle -w timeout 601 'niri msg action power-off-monitors' timeout 600 'swaylock -f' before-sleep 'swaylock -f'
Restart=on-failure
```

编辑 `swayidle.service` 后，运行 `systemctl --user daemon-reload`，以便 `systemd` 读取文件中的更改，然后通过 `systemctl --user add-wants niri.service swayidle.service` 把它加入 `niri` 服务中。

大功告成！现在这三个工具会随着 `Niri` 会话一同启动，并在会话退出时停止。你还可以使用类似 `systemctl --user restart waybar.service` 的命令来重启它们，比如修改完它们的配置文件之后。

### 注销保持

当 `Niri` 以图形会话模式运行时，退出 `Niri`（注销）会终止你在这个会话里启动的所有程序。但有时候我们会希望某些程序（例如 `tmux、dtach` 这类）在注销之后依然保持运行。要实现这个效果，可以把它放在临时 `systemd scope` 中运行。

```bash
alias new_tmux='systemd-run --user --scope tmux <new-session>' # 意思就是让 tmux 脱离 niri 会话的进程组，niri 退出的时候不会把它一并杀掉
```

### 重要软件

待补充...

### 工作区域

待补充...

### 窗口标签

待补充...

### 全屏概览

待补充...

### 屏幕录制

待补充...

### 快捷键位

待补充...

把手势也一起放进来把，https://niri-wm.github.io/niri/Gestures.html

### 显卡驱动

待补充...

### 窗口效果

变大 https://niri-wm.github.io/niri/Fullscreen-and-Maximize.html

特效 https://niri-wm.github.io/niri/Window-Effects.html

### 兼容显示

待补充...

### 特定程序

有些程序存在一些特定问题，但是可惜生态圈又太大，几乎没有替代品，只能点对点进行修改。

### 配置语法

https://niri-wm.github.io/niri/Configuration%3A-Introduction.html，待补充...

---

看不懂的，待补充...

？https://niri-wm.github.io/niri/Layer%E2%80%90Shell-Components.html

？https://niri-wm.github.io/niri/IPC.html

涉及到打包的，待补充...

Packaging niri https://niri-wm.github.io/niri/Packaging-niri.html

Integrating niri https://niri-wm.github.io/niri/Integrating-niri.html

其他小点，待补充...

安全问题 https://niri-wm.github.io/niri/Security-Model.html

无障碍（辅助功能） https://niri-wm.github.io/niri/Accessibility.html

常见问题 https://niri-wm.github.io/niri/FAQ.html

