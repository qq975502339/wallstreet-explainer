# 独立模块 2：本地探店（`modules/store_visit/`）

本模块为 `wallstreet-explainer` 的**完全独立可插拔本地探店模块**，与主仓库财经/知识管线及卖货模块彻底隔离。

## 包含内容
1. **16 套原版探店/美食/酒店/团购模板**（`templates.json`，原版拷贝自 ClipForge `ad-templates.ts`）+ **22 款原版运镜预设**（`camera_presets.json`）+ **14 款原版色调预设**（`look_presets.json`）。
2. **6 个原生 Playwright 横竖屏探店动效组件**（`store_visit.css` + `store_visit_kits.js`，带实渲 GIF 于 `gallery/`）：
   * `sv_storecard` 门店坐标与人均卡
   * `sv_menucheck` 招牌实测打分单
   * `sv_dealaudit` 团购券价格验真卡
   * `sv_kitchen` 后厨明档验真镜
   * `sv_store2home` 探店转同款对比卡
   * `sv_cta` 防挡团购定位 CTA 卡（避让左下角 POI 定位条与右侧按钮）
3. **探店专属 4 评委口语审稿法**（`script_judge.md`）。
4. **2 个独立工具脚本**：
   * `visit_check.py`：探店绝对化吹捧 / 虚假紧迫 / 油腻模板腔扫雷与真实性提醒
   * `match_store_visit.py`：探店模板检索 + 探店分镜自动匹配（联动 `visit_check.py`）

## 快速开工命令
```bash
# 1. 按需挂载探店模块建竖屏新片
node scripts/new_film.mjs out/my-visit --vertical --module store_visit

# 2. 查原版探店模板
python modules/store_visit/match_store_visit.py --list

# 3. 写好稿后先过探店 4 评委审稿（script_judge.md），再跑扫雷与分镜匹配
python modules/store_visit/visit_check.py out/my-visit --strict
python modules/store_visit/match_store_visit.py --script out/my-visit/script.json --template store_visit --out out/my-visit/shots.md
```
