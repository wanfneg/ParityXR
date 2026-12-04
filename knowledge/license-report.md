# GitHub 授权分级报告

> 基于 SPDX 与 LICENSE 文本的保守分类；不是法律意见。

## 汇总

| 模式 | 数量 | 含义 |
|---|---:|---|
| store | 87 | 可本地保存全文（MIT/Apache/BSD/ISC/0BSD/CC0/CC-BY/Unlicense） |
| link | 68 | 不保存全文，只存元数据 + 链接 |

## link-only 仓库

| 仓库 | SPDX/识别 | 证据 |
|---|---|---|
| Pico-Developer/PICO-Unreal-Integration-SDK | NONE | no license file |
| Pico-Developer/PICO-Unity-SDK | Unknown | unrecognized license |
| Pico-Developer/Unity-MCP-Extensions | Unknown | unrecognized license |
| Pico-Developer/PICO-Unity-Integration-SDK | Unknown | unrecognized license |
| Pico-Developer/PICO-Unity-Project-Templates | NONE | no license file |
| Pico-Developer/Unity-Spatial-Samples-ForProjectSwan | NONE | no license file |
| Pico-Developer/splat_unreal | Unknown | unrecognized license |
| Pico-Developer/MRSample-Unity | NONE | no license file |
| Pico-Developer/PICO-Unity-SDK-Skills | NONE | no license file |
| Pico-Developer/.github | NONE | no license file |
| Pico-Developer/SpatialAudioSample-Unreal | NONE | no license file |
| Pico-Developer/PlatformSample-Unreal | NONE | no license file |
| Pico-Developer/PlatformSample-Unity | NONE | no license file |
| Pico-Developer/Getstarted-Unreal | NONE | no license file |
| Pico-Developer/BasicSample-Unreal | NONE | no license file |
| Pico-Developer/BasicSample-Unity | NONE | no license file |
| Pico-Developer/PICO-Avatar-SDK-Unity | NONE | no license file |
| Pico-Developer/PICO-Emulator-gfxstream | GPL | GPL |
| Pico-Developer/PICOMotionTrackerSample-Unity | NONE | no license file |
| Pico-Developer/CyNativePlayer | LGPL-2.1 | SPDX: LGPL-2.1 |
| Pico-Developer/PICO-UISet | Unknown | unrecognized license |
| Pico-Developer/PICO-Unity-OpenXR-SDK | Unknown | unrecognized license |
| Pico-Developer/InteractionSample-Unity | NONE | no license file |
| Pico-Developer/Unity-Graphics | Unknown | unrecognized license |
| Pico-Developer/PICO-URP-Fork | Unknown | unrecognized license |
| Pico-Developer/PICO-Emulator-manifest | GPL-2.0 | SPDX: GPL-2.0 |
| Pico-Developer/PICO-Emulator-common | GPL-2.0 | SPDX: GPL-2.0 |
| Pico-Developer/PICO-Emulator-qemu | GPL | GPL |
| Pico-Developer/PICOARFoundationSamples-Unity | Unknown | unrecognized license |
| Pico-Developer/AerialDominionVR-Unreal | NONE | no license file |
| oculus-samples/Unity-PassthroughCameraApiSamples | Unknown | unrecognized license |
| oculus-samples/Unreal-SharedSceneSample | Unknown | unrecognized license |
| oculus-samples/Unreal-Phanto | Unknown | unrecognized license |
| oculus-samples/Unity-Movement | Unknown | unrecognized license |
| oculus-samples/Unreal-Movement | Unknown | unrecognized license |
| oculus-samples/Unity-InteractionSDK-Samples | Unknown | unrecognized license |
| oculus-samples/Unreal-HandPoseShowcase | Unknown | unrecognized license |
| oculus-samples/Unreal-SharedSpaces | Unknown | unrecognized license |
| oculus-samples/Unity-DepthAPI | Unknown | unrecognized license |
| oculus-samples/Unreal-InteractionSDK-Sample | Unknown | unrecognized license |
| oculus-samples/Unreal-SharedAnchorsSample | Unknown | unrecognized license |
| oculus-samples/Unreal-MRUtilityKitSample | Unknown | unrecognized license |
| oculus-samples/Unreal-CoLocationHS | Unknown | unrecognized license |
| oculus-samples/Unreal-RenderingTechniques | Unknown | unrecognized license |
| oculus-samples/Unreal-HandsTrainSample | Unknown | unrecognized license |
| oculus-samples/Unreal-LayerSample | Unknown | unrecognized license |
| oculus-samples/Unreal-SpatialAnchorsSample | Unknown | unrecognized license |
| oculus-samples/Unreal-PassthroughSample | Unknown | unrecognized license |
| oculus-samples/Unreal-HandSample | Unknown | unrecognized license |
| oculus-samples/Unreal-OcclusionSample | Unknown | unrecognized license |
| oculus-samples/Unreal-Locomotion | Unknown | unrecognized license |
| oculus-samples/Unreal-OculusInputTest | Unknown | unrecognized license |
| oculus-samples/Unreal-PerformanceSettings | Unknown | unrecognized license |
| oculus-samples/Unreal-OBBSample | Unknown | unrecognized license |
| oculus-samples/Unreal-AndroidPermissions | Unknown | unrecognized license |
| oculus-samples/Unreal-GraphicsShowcase | Unknown | unrecognized license |
| oculus-samples/Unity-VirtualCameraPublisher | Unknown | unrecognized license |
| oculus-samples/Unreal-Discover | Unknown | unrecognized license |
| oculus-samples/haptics-studio-examples | Unknown | unrecognized license |
| oculus-samples/Unreal-MetaXRAudioSDK | Unknown | unrecognized license |
| oculus-samples/Unity-MetaXRAudioSDK | Unknown | unrecognized license |
| oculus-samples/Unity-MetaXRInteractionSDK-AvatarSample | Unknown | unrecognized license |
| oculus-samples/Unreal-Showdown | Unknown | unrecognized license |
| oculus-samples/Unreal-Scene | Unknown | unrecognized license |
| meta-quest/Meta-OpenXR-SDK | Unknown | unrecognized license |
| meta-quest/Unity-MCP-Extensions | Unknown | unrecognized license |
| meta-quest/orchestrator | Unknown | unrecognized license |
| meta-quest/Meta-Horizon-Platform-SDK-Samples | Unknown | unrecognized license |

## 需要人工确认

- NOASSERTION 但文本可识别为 MIT/Apache 的仓库已按文本归入 store；请抽查。
- GPL/LGPL/AGPL/MPL、无 LICENSE、未知文本一律 link-only。
- 公开可读不等于可再分发；对外产品仍需法务确认。
