# Q1–Q18 最终状态（2026-12-04）

当前语料：**5,854** 篇（meta 2,726 / pico 624 / openxr 2,500 / android 4）。

## 判定

| 判定 | 题号 |
|---|---|
| pass（16） | Q2 Q3 Q4 Q5 Q6 Q7 Q8 Q9 Q10 Q11 Q12 Q13 Q14 Q16 Q17 Q18 |
| partial（2） | Q1 Q15 |
| fail（0） | — |

## 本轮关闭

- Q6：补 XrRenderModelFlagBitsFB，SUBSET_2 可引用；
- Q7：补 55,255 字符完整 EXT 源，确认 9 个 EXT 函数、xrEnumerateRenderModelPathsEXT 不存在；
- Q9：规范字段契约 + 项目事故证据均已复核；
- Q17：Android BLE/位置/通知权限链闭环；
- Q18：Android 16 KB + p_align + zipalign + OpenXR SDK 1.1.48 闭环。

## 剩余 partial

- Q1：Meta 未公开 Quest OpenXR 合成层默认行序；PC SDK 的 ovrLayerFlag 不能外推。已删除错误断言，保留实测要求。
- Q15：官方有成对声明与 Passthrough/Hand Tracking 的因果边界；但 RENDER_MODEL 专属的 skipping extension 日志无官方原文，仓库也无原始日志。

## 相关文件

- Q1-RECHECK.md
- Q6-RECHECK.md
- Q7-RECHECK.md
- Q9-RECHECK.md
- Q15-RECHECK.md
- Q17-Q18-RECHECK.md
