# 独立模块 1：卖货带货（`modules/commerce/`）

本模块为 `wallstreet-explainer` 的**完全独立可插拔卖货模块**，与主仓库财经/知识管线隔离，按需挂载使用。

## 包含内容
1. **375 套原版卖货模板**（`templates.json`，原版拷贝自 ClipForge `ad-templates.ts`）+ **22 款原版运镜预设**（`camera_presets.json`）+ **14 款原版色调预设**（`look_presets.json`）。
2. **6 个原生 Playwright 横竖屏卖货动效组件**（`commerce.css` + `commerce_kits.js`，带实渲 GIF 于 `gallery/`）：
   * `cm_pricedrop` 价格直降卡
   * `cm_bullets` 硬核卖点胶囊卡
   * `cm_beforeafter` 前后实测对比卡
   * `cm_countdown` 活动阶梯进度条
   * `cm_cta` 防挡小黄车 CTA 浮条（严守底部 300px 与右侧按钮安全区）
   * `cm_shopqr` 扫码下单收尾卡
3. **卖货专属 4 评委口语审稿法**（`script_judge.md`）。
4. **4 个独立工具脚本**：
   * `ad_check.py`：《广告法》4 类违禁词扫雷器
   * `match_commerce.py`：模板检索 + 卖货分镜自动匹配（联动 `ad_check.py`）
   * `ab_variants.py`：Hook × CTA 批量 A/B 变体矩阵（联动 `render.mjs --cache`）
   * `shop_qr.py`：UTM 商品链接与二维码尾卡 PNG 生成器

## 快速开工命令
```bash
# 1. 按需挂载卖货模块建竖屏新片
node scripts/new_film.mjs out/my-shop --vertical --module commerce

# 2. 按品类/关键词查原版卖货模板
python modules/commerce/match_commerce.py --list --category beauty --search 实测

# 3. 写好稿后先过 4 评委口语审稿（script_judge.md），再跑广告法扫雷与分镜匹配
python modules/commerce/ad_check.py out/my-shop --strict
python modules/commerce/match_commerce.py --script out/my-shop/script.json --template turntable_hero --out out/my-shop/shots.md

# 4. 投流测素材时编译 Hook × CTA A/B 变体（默认预演，确认后加 --apply）
python modules/commerce/ab_variants.py out/my-shop --hooks "钩子A|钩子B" --ctas "收尾1|收尾2"
```
