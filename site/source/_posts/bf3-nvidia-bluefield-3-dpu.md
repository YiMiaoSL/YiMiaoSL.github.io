---
title: 【网络】BF3 网卡到底是什么？一文讲清 NVIDIA BlueField-3 DPU 的定位、参数与运维要点
slug: 【网络】BF3-网卡到底是什么？一文讲清-NVIDIA-BlueField-3-DPU-的定位、参数与运维要点
permalink: 2026/12/19/【网络】BF3-网卡到底是什么？一文讲清-NVIDIA-BlueField-3-DPU-的定位、参数与运维要点/
date: '2026-12-19 16:11:33'
updated: '2026-12-19 16:15:28'
tags:
  - 技术
  - 网络
  - 运维
categories:
  - [技术]
  - [网络]
  - [运维]
cover: ''
top: false
description: >-
  摘要：我们常听到的「BF3 网卡」，指的就是 NVIDIA BlueField-3。它不是一块普通网卡，而是一台 "长在 PCIe
  插槽上的小服务器"。本文从定位、规格

  、三种工作模式、典型场景到运维命令，一次讲透。
published: true
---

# 【网络】BF3 网卡到底是什么？一文讲清 NVIDIA BlueField-3 DPU 的定位、参数与运维要点

> 摘要：我们常听到的「BF3 网卡」，指的就是 NVIDIA BlueField-3。它不是一块普通网卡，而是一台 "长在 PCIe 插槽上的小服务器"。本文从定位、规格
>
> 、三种工作模式、典型场景到运维命令，一次讲透。

![BF3](https://img.shields.io/badge/NVIDIA-BlueField--3-76B900)

![速率](https://img.shields.io/badge/400Gb%2Fs-NDR%20%2F%20400GbE-blue)

![总线](https://img.shields.io/badge/PCIe-Gen5.0%20x16-orange)

***

## 目录

* [一、先说结论：BF3 是什么](#一先说结论bf3-是什么)

* [二、它和普通网卡差在哪](#二它和普通网卡差在哪)

* [三、核心规格参数](#三核心规格参数)

* [四、同一个芯片的三种身份](#四同一个芯片的三种身份)

* [五、典型应用场景](#五典型应用场景)

* [六、和上一代、和纯网卡的对比](#六和上一代和纯网卡的对比)

* [七、运维实操：上线要做哪几步](#七运维实操上线要做哪几步)

* [八、几个容易踩的坑](#八几个容易踩的坑)

* [九、总结](#九总结)

* [参考链接](#参考链接)

***

## 一、先说结论：BF3 是什么

**BF3 = NVIDIA BlueField-3**，第三代 DPU（Data Processing Unit，数据处理单元），官方也叫 "数据中心基础设施处理器"。它把 **网络接口 + 一组 ARM CPU + 板载 DDR5 内存 + 一堆硬件加速引擎** 集成在同一块 PCIe 卡上，通过 NVIDIA DOCA 软件框架做全编程。

一句话理解：

> 传统网卡只负责 "把包收进来、把包发出去"；BF3 除了收发包，还能自己跑操作系统、跑防火墙、跑存储网关，把原本压在主机 CPU 上的活儿接过去干。

NVIDIA 官方对它的定义是：BlueField-3 DPU 是一颗云基础设施处理器，用于构建软件定义、硬件加速的数据中心，把网络、存储、安全与管理功能从主机上卸载、加速并隔离出来，从而实现基础设施与业务应用的解耦，构建零信任的数据中心。\["[https://networking-docs.nvidia.com/bf3dpu/introduction.md](https://networking-docs.nvidia.com/bf3dpu/introduction.md)"]

需要提醒的一点：**在机房语境里说 BF3，基本就是它**；如果上下文是化工或材料，"BF₃" 是三氟化硼，两者毫无关系。

***

## 二、它和普通网卡差在哪

| 维度         | 普通网卡（NIC）                | BF3（DPU）                                               |
| ------------ | ------------------------------ | -------------------------------------------------------- |
| 核心部件     | 网络控制器 + 少量固件          | 网络控制器 + 16 核 ARM CPU + DDR5 + BMC                  |
| 能否独立运行 | 不能，完全依赖主机             | 能，卡上有独立 OS（DOCA / BFB 镜像）                     |
| 卸载能力     | 校验和、TSO、SR-IOV 等基础卸载 | OVS/eSwitch 全卸载、IPsec/MACsec/TLS、存储协议、正则匹配 |
| 故障域       | 与主机绑定                     | 可做到主机不可信（零信任），管理面与业务面隔离           |
| 运维方式     | 装驱动即可                     | 装驱动 + 灌 BFB 镜像 + 切模式 + 管固件 + 带外 BMC        |
| 功耗         | 10\~30W 级                     | 100W 级（需外接供电）                                    |

最直观的差别是**它自带一颗 CPU**。所以你在系统里能看到两个 "世界"：主机侧看到一张 `mlx5_core` 网卡；卡内部还有一个独立的 Linux 系统，可以从 BMC 或 rshim 通道登进去。

***

## 三、核心规格参数

以 B3220 / B3240 这两款主力 P 系列为例：\["[https://networking-docs.nvidia.com/bf3dpu/](https://networking-docs.nvidia.com/bf3dpu/)"]

| 项目        | 规格                                                         |
| ----------- | ------------------------------------------------------------ |
| 计算        | 16 个 ARM Cortex-A78 核心，220 亿晶体管                      |
| 网络接口    | 双端口 QSFP112（铜缆 / 光模块均可）                          |
| 速率        | 以太网最高 400GbE；InfiniBand NDR 400G 单口 / NDR200 200G 双口 |
| 主机总线    | PCIe Gen 5.0 x16（向下兼容 4.0/3.0/2.0/1.1），支持 x16 扩展与 NTB 非透明桥 |
| 板载内存    | 32GB DDR5（E 系列存储型可达 48GB），带 ECC                   |
| 存储        | 40GB pSLC eMMC + 128GB SSD（部分型号）                       |
| 带外管理    | 集成 BMC，可独立带外登录                                     |
| 安全        | 安全启动（PKA 信任根）、安全固件更新、Flash 加密、MACsec/IPsec/TLS、AES-GCM 128/256、AES-XTS 256/512、有状态防火墙连接跟踪 |
| 供电 / 形态 | FHHL 单槽或双槽，需外接供电，冷通道机型有专门 SKU            |

相比第二代，BlueField-3 的网络带宽翻倍、计算能力提升 4 倍、内存带宽提升近 5 倍，官方给出的整体工作负载运行速度提升最高可达 8 倍。\["[https://developer.nvidia.cn/blog/power-the-next-wave-of-applications-with-nvidia-bluefield-3-dpus/](https://developer.nvidia.cn/blog/power-the-next-wave-of-applications-with-nvidia-bluefield-3-dpus/)"]

一个容易被忽略的细节：**最多支持 4 个 MAC，端口形态可拆**—— 可以是 1 个 400G 口（4 通道 PAM4 112G），也可以拆成 4 个 25G/50G/100G 口。这对边缘和存储节点很实用。

***

## 四、同一个芯片的三种身份

这是新手最容易搞混的地方：BF3 有三个 "人格"，靠固件配置切换，硬件是同一颗。

| 模式           | ARM 核状态 | 行为                                               | 典型用途                           |
| -------------- | ---------- | -------------------------------------------------- | ---------------------------------- |
| **DPU 模式**   | 启用       | 卡上 ARM 系统接管 NIC 资源与数据面，可跑 DOCA 服务 | 云基础设施卸载、零信任、存储网关   |
| **NIC 模式**   | 关闭       | 退化为一块 ConnectX 网卡，主机完全掌控             | 追求极致性能、省电、低主机内存占用 |
| **零信任模式** | 启用       | ARM 核跑服务，同时对宿主做隔离限制                 | 多租户、裸金属云                   |

官方说明：SuperNIC 的 SKU 出厂默认是 NIC 模式，DPU 的 SKU 出厂默认是 DPU 模式，三种模式之间可以互相切换。\["[https://docs.nvidia.com/networking/display/bluefieldbsp4131/initial-configuration.pdf](https://docs.nvidia.com/networking/display/bluefieldbsp4131/initial-configuration.pdf)"]

至于 **DPU 和 SuperNIC 的分野**：SuperNIC 是为超大规模 AI 训练专门做的品类，核心卖点是 GPU 服务器之间 400Gb/s 的 RoCE 互联、确定性性能和租户间性能隔离；DPU 则更偏 "基础设施处理器"，强调卸载与隔离。\["[https://networking-docs.nvidia.com/bf3dpu/introduction.md](https://networking-docs.nvidia.com/bf3dpu/introduction.md)"]

> 记忆口诀：
>
> **DPU 管 "基础设施"，SuperNIC 管 "AI 参数面"，NIC 模式就是 "当普通网卡用"。**

***

## 五、典型应用场景

### 5.1 AI / GPU 集群的参数面网络

这是当下 BF3 出现频率最高的地方。GPU 服务器之间跑 RoCEv2，用 BF3 做前端网卡，配合 PFC/ECN 做无损以太网。相比普通网卡，它在集合通信上的卸载能力能显著降低 GPU 等待时间。

### 5.2 云与虚拟化卸载

把 OVS 数据面整体下沉到卡上，宿主机 CPU 核可以全部卖给租户；eSwitch 做硬件转发，vSwitch 只剩控制面。裸金属云场景下还能用零信任模式让租户 "看不见" 宿主机。

### 5.3 存储

* NVMe-oF 前端：initiator 侧协议栈卸载；

* 存储节点：E 系列（如 B3220SH，48GB DDR5）本身就是 "存储控制器" 定位，可做 NVMe 加速和本地盘管理。\["[https://docs.nvidia.com/networking/display/bf3dpucontroller/introduction](https://docs.nvidia.com/networking/display/bf3dpucontroller/introduction)"]

### 5.4 安全下沉

防火墙、加密、正则内容匹配放到卡上做，主机侧即使被攻破也绕不过卡上的策略 —— 这就是 "零信任数据中心" 的物理基础。

***

## 六、和上一代、和纯网卡的对比

| 项目     | BlueField-2    | **BlueField-3**     | ConnectX-7    |
| -------- | -------------- | ------------------- | ------------- |
| ARM 核   | 8×A72          | **16×A78**          | 无            |
| 最大速率 | 200Gb/s        | **400Gb/s**         | 400Gb/s       |
| 主机总线 | PCIe Gen4 x16  | **PCIe Gen5 x16**   | PCIe Gen5 x16 |
| 板载内存 | 16GB DDR4      | **32GB DDR5**       | 无            |
| 编程框架 | DOCA           | **DOCA**            | —             |
| 定位     | 第一代成熟 DPU | 主力 DPU / SuperNIC | 纯高性能网卡  |

选型思路很简单：

* 只要**带宽和低延迟**，不需要卡上跑业务 → ConnectX-7 更便宜、更省心；

* 需要**卸载基础设施、做隔离、卡上跑服务** → BF3；

* 存量 BF2 集群要升级 → 注意 PCIe Gen4→Gen5、驱动与固件基线、OS 版本都要一起动，不是换卡就能跑。

***

## 七、运维实操：上线要做哪几步

> 以下命令为通用参考，不同 OS / DOCA 版本存在差异，
>
> **执行前务必对照对应版本的官方文档**
>
> 。

### 7.1 确认卡在不在、识别对不对

```
# 查看 Mellanox 设备
mst start
mst status -v

# 确认 PCIe 链路速率与宽度（应为 32GT/s x16）
lspci -vv -s $(lspci | grep -i mellanox | awk '{print $1}') | grep -E "LnkCap|LnkSta"

# 看驱动与固件
ethtool -i ens1f0np0
```

`ethtool -i` 输出里 `driver: mlx5_core`、`firmware-version: 32.xx.xxxx` 是正常形态；BF3 的 PCI device id 通常对应 `mt41692` 前缀的设备节点。

### 7.2 查固件、对 PSID

```
flint -d /dev/mst/mt41692_pciconf0 q
mlxfwmanager --query
```

**PSID 必须和型号严格对应**，例如 `MT_0000000884` 对应 B3220，`MT_0000000883` 对应 B3240。\["[https://docs.nvidia.com/networking/display/nvidia-bluefield-3-dpu-nic-firmware-release-notes-v32-43-1014.1014.pdf](https://docs.nvidia.com/networking/display/nvidia-bluefield-3-dpu-nic-firmware-release-notes-v32-43-1014.1014.pdf)"] 刷错 PSID 的卡基本等于报废，务必先备份、先核对。

### 7.3 切换工作模式

```
# 查看当前配置
mlxconfig -d /dev/mst/mt41692_pciconf0 q | grep -i INTERNAL_CPU_MODEL

# 切到 DPU 模式（ARM 启用）
mlxconfig -d /dev/mst/mt41692_pciconf0 set INTERNAL_CPU_MODEL=1

# 切回 NIC 模式（ARM 关闭）
mlxconfig -d /dev/mst/mt41692_pciconf0 set INTERNAL_CPU_MODEL=0

# 改动需重启主机或做 PCI 复位后生效
reboot
```

### 7.4 灌 BFB 镜像（DPU 模式的必做项）

BFB 就是 "卡上那颗 ARM 的系统安装包"。

```
# 在主机侧通过 rshim 通道安装
bfb-install --bfb /path/to/bf-bundle-xxx.bfb --rshim rshim0 --config /path/to/install.json
```

安装完成后，可以从主机 `ssh ubuntu@<rshim 分配的 tmfifo IP，如 192.168.100.2>` 进入卡内系统，或用 BMC 带外登录。

### 7.5 RoCE 与无损配置要点

```
# 查看 GID 表（RoCEv2 一般是 GID index 3 或 5，视配置而定）
show_gids

# 网卡侧 PFC / ECN 由交换机与主机协同配置，注意 DCQCN 参数一致性
cma_roce_mode -d mlx5_0 -p 1 -m 2
```

实际调优中，**BF3 上的 RoCE 无损链路必须端到端对齐**：交换机 PFC 优先级、DSCP、MTU、ECN 门限，任何一处不一致都会出现 "跑得动但偶发丢包重传" 的怪现象。

***

## 八、几个容易踩的坑

1. **把 BF3 当普通网卡买回来直接插上就用。** SuperNIC SKU 出厂是 NIC 模式，能用；DPU SKU 出厂是 DPU 模式，不灌 BFB 就 "半残"，主机侧可能连链路都起不来。

2. **PCIe 插在 Gen4 槽上。** 会协商成 Gen4，400G 跑不满，性能腰斩还查不出原因。

3. **散热与供电忽略。** FHHL 双槽、需外接供电，部分 SKU 仅限冷通道机箱，塞进老机箱会降频甚至掉卡。

4. **固件版本与主机驱动不匹配。** DOCA、OFED、固件、OS 内核四者要成套，跨版本升级前先看 release notes 的兼容矩阵。

5. **误以为 "卡上系统挂了不影响业务"。** DPU 模式下卡的 ARM 系统承载数据面服务，它挂了主机网络就断 —— 监控必须覆盖卡内系统，不能只看主机。

6. **PSID 混乱导致固件刷错。** 批量机器尤其要建台账，按 PSID 分组管理。

***

## 九、总结

* **BF3 = NVIDIA BlueField-3**，第三代 DPU，本质是 "网卡 + ARM 服务器" 的合体；

* 关键规格：16 核 A78、400Gb/s（400GbE 或 NDR IB）、PCIe Gen5 x16、32GB DDR5、集成 BMC、全套加解密卸载；

* 三种模式：**DPU（干活）/ NIC（当网卡）/ 零信任（隔离）**，靠 `mlxconfig` 切换；

* 主力用途：AI 集群 RoCE 互联、云网络卸载、NVMe-oF 存储、安全下沉；

* 运维比普通网卡多三件事：**灌 BFB、管固件 PSID、监控卡内系统**。

如果你的集群正在上 AI 训练或者做裸金属云，BF3 基本是绕不开的一环；但如果只是普通业务服务器要个 25G/100G 口，买它属于 "高射炮打蚊子"，ConnectX 系列更合适。

***

## 参考链接

* [NVIDIA BlueField-3 Networking Platform 官方文档（Introduction）](https://networking-docs.nvidia.com/bf3dpu/introduction.md)

* [BlueField-3 Networking Platform User Guide](https://networking-docs.nvidia.com/bf3dpu/)

* [BlueField-3 DPU 产品简介（中文）](https://developer.nvidia.cn/blog/power-the-next-wave-of-applications-with-nvidia-bluefield-3-dpus/)

* [BlueField-3 DPU Controller Introduction](https://docs.nvidia.com/networking/display/bf3dpucontroller/introduction)

* [Modes of Operation（NIC / DPU / 零信任）](https://docs.nvidia.com/networking/display/bluefieldbsp4131/initial-configuration.pdf)

* [BlueField-3 DPU NIC Firmware Release Notes](https://docs.nvidia.com/networking/display/nvidia-bluefield-3-dpu-nic-firmware-release-notes-v32-43-1014.1014.pdf)

* [BlueField-3 DPU 数据手册（PDF）](https://www.nvidia.cn/content/dam/en-zz/Solutions/networking/data-processing-unit/datasheets/NVIDIA-BLUEFIELD-3-DPU%E5%8F%AF%E7%BC%96%E7%A8%8B%E7%89%87%E4%B8%8A%E6%95%B0%E6%8D%AE%E4%B8%AD%E5%BF%83%E5%9F%BA%E7%A1%80%E8%AE%BE%E6%96%BD.pdf)

***

*版权声明：本文为博主原创 / 整理文章，遵循 CC 4.0 BY-SA 版权协议，转载请注明出处。*
