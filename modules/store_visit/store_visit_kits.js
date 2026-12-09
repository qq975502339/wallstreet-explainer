// modules/store_visit/store_visit_kits.js —— 独立探店模块 6 套横竖屏自适应动效组件（完全原创 Playwright HTML/CSS 实现）
// 依赖顺序：kit.js -> ext_core.js -> modules/store_visit/store_visit_kits.js
(() => {
  const X = window.KIT_EXT;
  if (!X) throw new Error('store_visit_kits.js 需要先加载 ext_core.js');
  const {reg, esc, prog, clamp, f1, f3, lerp} = X;

  const META = {};
  function regSv(id, meta, factory) {
    const full = {id, module: 'store_visit', pack: 'store_visit', group: '本地探店', noHead: true, noNote: true, ...meta};
    META[id] = full;
    return reg(id, full, factory);
  }
  const phImg = (src, fb) => src || fb || 'assets/kit/ph/city.jpg';

  // 1. 门店坐标 & 人均卡（进店前 3 秒交待店名、商圈、人均、排队提示）
  regSv('sv_storecard', {
    name: '门店坐标与人均卡',
    use: '探店开场进门 3 秒内交待关键实用信息：店名、商圈/地铁位置、人均价格与排队情况',
    avoid: '人均价格必须与实际消费账单一致；如为商家合作/邀约请于角标如实注明',
    params: 'img, shop, area, perCapita, hours, queue, disclosure',
    demo: {img: 'assets/kit/ph/city.jpg', shop: '老巷炭火牛腩煲', area: '国贸地铁 B 口步行 400m', perCapita: '¥68', hours: '11:00–22:30', queue: '晚 6 点后需等位约 20 分钟', disclosure: '自费实测'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/city.jpg');
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.35);
      const u2 = prog(t, c.t0 + 0.50, 0.36);
      const z = lerp(1.0, 1.05, clamp((t - c.t0) / Math.max(1.5, c.d)));
      const box = V ? `left:56px;right:56px;top:360px;padding:44px 38px` : `left:150px;right:150px;top:170px;padding:52px 60px`;
      return `<div class="sv-wrap">
        <div class="sv-bg"><img src="${esc(img)}" style="transform:scale(${f3(z)});filter:brightness(.58) saturate(1.12)"></div>
        <div class="sv-scrim"></div>
        <div class="sv-card" style="${box};opacity:${f3(u1)};transform:translateY(${f1((1 - u1) * 44)}px)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">
            <span class="sv-pin" style="font-size:${f1(28 * U)}px">📍 ${esc(p.area || '商圈位置')}</span>
            <span class="sv-chip" style="font-size:${f1(26 * U)}px">${esc(p.disclosure || '实探记录')}</span>
          </div>
          <div class="sv-han" style="font-size:${f1((V ? 66 : 74) * U)}px;margin-top:${f1(26 * U)}px">${esc(p.shop || '探店门店名')}</div>
          <div style="display:grid;grid-template-columns:${V ? '1fr 1fr' : '1.1fr 1fr 1.4fr'};gap:${f1(20 * U)}px;margin-top:${f1(34 * U)}px;opacity:${f3(u2)}">
            <div style="background:rgba(255,212,138,.12);border-radius:18px;padding:${f1(22 * U)}px">
              <div style="font-size:${f1(24 * U)}px;color:rgba(255,244,228,.65)">实测人均</div>
              <div class="sv-num" style="font-size:${f1((V ? 82 : 92) * U)}px;color:#ffd48a;margin-top:6px">${esc(p.perCapita || '¥68')}</div>
            </div>
            <div style="background:rgba(255,255,255,.07);border-radius:18px;padding:${f1(22 * U)}px">
              <div style="font-size:${f1(24 * U)}px;color:rgba(255,244,228,.65)">营业时间</div>
              <div style="font-size:${f1((V ? 32 : 34) * U)}px;font-weight:800;margin-top:12px">${esc(p.hours || '11:00–22:00')}</div>
            </div>
            ${p.queue ? `<div style="background:rgba(255,255,255,.07);border-radius:18px;padding:${f1(22 * U)}px;${V ? 'grid-column:1 / -1' : ''}">
              <div style="font-size:${f1(24 * U)}px;color:rgba(255,244,228,.65)">排队实况</div>
              <div style="font-size:${f1((V ? 30 : 32) * U)}px;font-weight:700;color:#ffd48a;margin-top:10px">${esc(p.queue)}</div>
            </div>` : ''}
          </div>
        </div>
      </div>`;
    };
  });

  // 2. 招牌菜/体验项目实测打分单（3-4 项逐条亮出 + 必点/避雷标）
  regSv('sv_menucheck', {
    name: '招牌实测打分单',
    use: '餐厅招牌菜、酒店隔音/床品/早餐、美业服务等 3–4 项逐条打分，红黑标签直观给出值不值',
    avoid: '严禁全篇无脑满分吹捧；每条点评给出 1 个真实味觉/体感细节',
    params: 'img, title, items(name, price, score, verdict, warn)',
    demo: {img: 'assets/kit/ph/stage.jpg', title: '实测 3 道招牌菜打分', items: [
      {name: '清汤牛腩煲', price: '¥88', score: '9.2', verdict: '必点 · 肉烂入味', warn: false},
      {name: '现炸脆皮豆腐', price: '¥26', score: '8.8', verdict: '推荐 · 外酥里嫩', warn: false},
      {name: '手打柠檬茶', price: '¥22', score: '6.5', verdict: '略甜 · 可不点', warn: true},
    ]}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/stage.jpg');
    const items = (p.items || []).slice(0, 4);
    return t => {
      const u0 = prog(t, c.t0 + 0.05, 0.30);
      const box = V ? `left:56px;right:56px;top:240px;padding:40px 34px` : `left:150px;right:150px;top:145px;padding:48px 56px`;
      const rows = items.map((it, i) => {
        const ui = prog(t, c.t0 + 0.35 + i * 0.42, 0.32);
        return `<div class="sv-row" style="opacity:${f3(ui)};transform:translateY(${f1((1 - ui) * 32)}px)">
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:baseline;gap:14px;flex-wrap:wrap">
              <span style="font-size:${f1((V ? 36 : 40) * U)}px;font-weight:800">${esc(it.name || '')}</span>
              ${it.price ? `<span style="font-size:${f1(28 * U)}px;color:rgba(255,244,228,.65)">${esc(it.price)}</span>` : ''}
            </div>
            <div style="margin-top:10px">
              <span class="${it.warn ? 'sv-tag-warn' : 'sv-tag-ok'}" style="font-size:${f1(24 * U)}px">${esc(it.verdict || '实测')}</span>
            </div>
          </div>
          <div style="text-align:right;flex:0 0 auto">
            <div class="sv-num" style="font-size:${f1((V ? 74 : 84) * U)}px;color:${it.warn ? '#ff8e8e' : '#ffd48a'}">${esc(it.score || '8.5')}</div>
            <div style="font-size:${f1(20 * U)}px;color:rgba(255,244,228,.55)">/ 10 分</div>
          </div>
        </div>`;
      }).join('');
      return `<div class="sv-wrap">
        <div class="sv-bg"><img src="${esc(img)}" style="filter:blur(12px) brightness(.42)"></div>
        <div class="sv-scrim"></div>
        <div class="sv-card" style="${box};opacity:${f3(u0)}">
          <span class="sv-pin" style="font-size:${f1(26 * U)}px">真实体验清单</span>
          <div class="sv-han" style="font-size:${f1((V ? 58 : 64) * U)}px;margin:${f1(20 * U)}px 0 ${f1(28 * U)}px">${esc(p.title || '实测打分单')}</div>
          <div style="display:flex;flex-direction:column;gap:${f1(18 * U)}px">${rows}</div>
        </div>
      </div>`;
    };
  });

  // 3. 团购券价格验真卡（门市挂牌价 vs 团购实付价 + 套券规则核对）
  regSv('sv_dealaudit', {
    name: '团购券价格验真卡',
    use: '核对“挂牌价 vs 团购实付价”值不值（如 99 元双人餐逐菜算账、399 元酒店套券验真）',
    avoid: '套券金额、菜品分量、是否随时退/节假日是否加价必须与团购详情页完全一致',
    params: 'img, title, menuPrice, dealPrice, saveText, rules',
    demo: {img: 'assets/kit/ph/servers.jpg', title: '99 元双人餐 · 按菜单逐项算账', menuPrice: '¥186', dealPrice: '¥99', saveText: '实省 ¥87 · 约 5.3 折', rules: ['含 2 荤 2 素 + 主食 2 份', '周末通用不加价', '未核销随时退 · 过期自动退']}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/servers.jpg');
    const rules = (p.rules || []).slice(0, 4);
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.35);
      const u2 = prog(t, c.t0 + 0.55, 0.38);
      const u3 = prog(t, c.t0 + 1.05, 0.35);
      const box = V ? `left:56px;right:56px;top:290px;padding:44px 38px` : `left:150px;right:150px;top:150px;padding:52px 60px`;
      return `<div class="sv-wrap">
        <div class="sv-bg"><img src="${esc(img)}" style="filter:blur(10px) brightness(.44)"></div>
        <div class="sv-scrim"></div>
        <div class="sv-card" style="${box};opacity:${f3(u1)}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">
            <span class="sv-chip" style="font-size:${f1(26 * U)}px">团购验真账本</span>
            <span class="sv-pin" style="font-size:${f1(28 * U)}px;opacity:${f3(u3)}">${esc(p.saveText || '团购立省')}</span>
          </div>
          <div class="sv-han" style="font-size:${f1((V ? 52 : 60) * U)}px;margin-top:${f1(24 * U)}px">${esc(p.title || '套餐值不值实算')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:${f1(22 * U)}px;margin-top:${f1(28 * U)}px;opacity:${f3(u2)}">
            <div style="background:rgba(255,255,255,.06);border-radius:18px;padding:${f1(24 * U)}px">
              <div style="font-size:${f1(24 * U)}px;color:rgba(255,244,228,.6)">门市单点合计</div>
              <div class="sv-num" style="font-size:${f1((V ? 88 : 98) * U)}px;color:rgba(255,255,255,.5);text-decoration:line-through;margin-top:8px">${esc(p.menuPrice || '¥186')}</div>
            </div>
            <div style="background:rgba(255,138,43,.18);border:1.5px solid #ff9a3c;border-radius:18px;padding:${f1(24 * U)}px">
              <div style="font-size:${f1(24 * U)}px;color:#ffd48a;font-weight:700">团购实付价</div>
              <div class="sv-num" style="font-size:${f1((V ? 104 : 114) * U)}px;color:#ffd48a;margin-top:4px">${esc(p.dealPrice || '¥99')}</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:${f1(12 * U)}px;margin-top:${f1(26 * U)}px;opacity:${f3(u3)}">
            ${rules.map(r => `<div style="font-size:${f1((V ? 28 : 30) * U)}px;color:#eef2f7">✓ ${esc(r)}</div>`).join('')}
          </div>
        </div>
      </div>`;
    };
  });

  // 4. 后厨明档/细节验真放大镜卡（对齐 open_kitchen / overnight_report）
  regSv('sv_kitchen', {
    name: '后厨明档验真镜',
    use: '前厅切后厨明档、食材保质期标签、酒店床垫/隔音分贝等近景放大验真，一眼拉高信任感',
    avoid: '必须使用现场真实实拍画面，严禁用 AI 生成画面冒充真实后厨卫生与食材检验',
    params: 'img, detailImg, title, checks, badge',
    demo: {img: 'assets/kit/ph/site.jpg', detailImg: 'assets/kit/ph/chip.jpg', title: '直拍后厨明档 · 3 处细节验真', badge: '实拍验真', checks: ['现切牛肉无预制包', '台面洁净无积油', '当日食材日期标签清晰']}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/site.jpg');
    const det = phImg(p.detailImg, img);
    const checks = (p.checks || []).slice(0, 4);
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.35);
      const u2 = prog(t, c.t0 + 0.55, 0.45);
      const lensSize = Math.round((V ? 420 : 450) * U);
      const lensPos = V
        ? `left:50%;top:270px;margin-left:${-lensSize / 2}px`
        : `right:130px;top:170px`;
      const cardPos = V
        ? `left:56px;right:56px;top:740px;padding:38px 36px`
        : `left:110px;width:980px;top:190px;padding:48px 52px`;
      return `<div class="sv-wrap">
        <div class="sv-bg"><img src="${esc(img)}" style="filter:brightness(.52)"></div>
        <div class="sv-scrim"></div>
        <div class="sv-lens" style="${lensPos};width:${lensSize}px;height:${lensSize}px;opacity:${f3(u2)};transform:scale(${f3(.72 + .28 * u2)})">
          <img src="${esc(det)}" style="transform:scale(${f3(lerp(1.08, 1.22, clamp((t - c.t0) / Math.max(1.5, c.d))))})">
        </div>
        <div class="sv-card" style="${cardPos};opacity:${f3(u1)}">
          <span class="sv-pin" style="font-size:${f1(26 * U)}px">🔍 ${esc(p.badge || '现场验真')}</span>
          <div class="sv-han" style="font-size:${f1((V ? 52 : 60) * U)}px;margin:${f1(20 * U)}px 0 ${f1(24 * U)}px">${esc(p.title || '细节实拍验真')}</div>
          <div style="display:flex;flex-direction:column;gap:${f1(14 * U)}px">
            ${checks.map((ch, i) => {
              const ui = prog(t, c.t0 + 0.5 + i * 0.35, 0.30);
              return `<div class="sv-row" style="padding:14px 20px;opacity:${f3(ui)};transform:translateX(${f1((1 - ui) * 30)}px)">
                <span style="font-size:${f1((V ? 30 : 32) * U)}px;font-weight:700">${esc(ch)}</span>
                <span class="sv-tag-ok" style="font-size:${f1(22 * U)}px">已实拍 ✓</span>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
    };
  });

  // 5. 探店排队 vs 线上同款对比卡（对齐 store_to_home 探店转同款）
  regSv('sv_store2home', {
    name: '探店转同款对比卡',
    use: '先拍线下名店排队盛况，再转折切居家复刻/线上同款同框对比（探店切电商转化利器）',
    avoid: '线下排队与居家同款须为真实画面；如实说明口味/体验差异，不夸大“一模一样”',
    params: 'storeImg, homeImg, storeLabel, homeLabel, storePrice, homePrice, title',
    demo: {storeImg: 'assets/kit/ph/crowd.jpg', homeImg: 'assets/kit/ph/stage.jpg', storeLabel: '门店现点 · 排队 45 分钟', homeLabel: '同款复刻 · 5 分钟上桌', storePrice: '¥68 / 份', homePrice: '¥19.9 / 份', title: '不用排队 · 在家复刻同款'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const sImg = phImg(p.storeImg, 'assets/kit/ph/crowd.jpg');
    const hImg = phImg(p.homeImg, 'assets/kit/ph/stage.jpg');
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.35);
      const u2 = prog(t, c.t0 + 0.65, 0.38);
      const p1 = V ? `left:56px;right:56px;top:240px;height:520px` : `left:90px;top:190px;width:840px;height:660px`;
      const p2 = V ? `left:56px;right:56px;top:800px;height:520px` : `right:90px;top:190px;width:840px;height:660px`;
      return `<div class="sv-wrap" style="background:#140e0a">
        <div style="position:absolute;left:${V ? 56 : 90}px;top:${V ? 120 : 74}px;right:${V ? 56 : 90}px;display:flex;align-items:center;justify-content:space-between;opacity:${f3(u1)}">
          <div class="sv-han" style="font-size:${f1((V ? 54 : 62) * U)}px">${esc(p.title || '探店 vs 同款')}</div>
          <span class="sv-pin" style="font-size:${f1(24 * U)}px">同框对比</span>
        </div>
        <div class="sv-pane" style="${p1};opacity:${f3(u1)}">
          <img src="${esc(sImg)}" style="filter:brightness(.78)">
          <div style="position:absolute;left:20px;bottom:20px;right:20px;background:rgba(16,11,8,.84);padding:16px 22px;border-radius:16px;display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:${f1(28 * U)}px;font-weight:700">${esc(p.storeLabel || '线下门店')}</span>
            <span class="sv-num" style="font-size:${f1(48 * U)}px;color:rgba(255,255,255,.72)">${esc(p.storePrice || '¥68')}</span>
          </div>
        </div>
        <div class="sv-pane" style="${p2};border-color:#ff9a3c;opacity:${f3(u2)};transform:translateY(${f1((1 - u2) * 32)}px)">
          <img src="${esc(hImg)}">
          <div style="position:absolute;left:20px;bottom:20px;right:20px;background:rgba(232,93,42,.92);padding:16px 22px;border-radius:16px;display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:${f1(28 * U)}px;font-weight:800">${esc(p.homeLabel || '居家同款')}</span>
            <span class="sv-num" style="font-size:${f1(54 * U)}px;color:#fff">${esc(p.homePrice || '¥19.9')}</span>
          </div>
        </div>
      </div>`;
    };
  });

  // 6. 防挡 POI 团购定位 CTA 浮条（严守抖音/小红书左下角定位条与底部 300px 安全区）
  regSv('sv_cta', {
    name: '防挡团购定位 CTA 卡',
    use: '探店片尾团购核销引导：自动避让抖音/小红书左下角 POI 门店定位锚点和右侧互动栏',
    avoid: '不要写虚假限时套话；如实标明套券有效期与退改规则',
    params: 'img, shop, deal, tip',
    demo: {img: 'assets/kit/ph/city.jpg', shop: '老巷炭火牛腩煲（国贸店）', deal: '99 元双人招牌餐 · 随时退', tip: '左下角定位点进去就能直接囤券'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/city.jpg');
    return t => {
      const u1 = prog(t, c.t0 + 0.15, 0.35);
      const pulse = 1 + Math.sin(Math.max(0, t - c.t0 - 0.5) * 5.5) * 0.022;
      // 竖屏严守：bottom >= 370px 彻底避让左下角 POI 定位条 + 标题区，right >= 156px 避让点赞按钮
      const barPos = V
        ? `left:48px;right:156px;bottom:380px;padding:26px 28px`
        : `left:260px;right:260px;bottom:130px;padding:28px 44px`;
      return `<div class="sv-wrap">
        <div class="sv-bg"><img src="${esc(img)}" style="filter:brightness(.66)"></div>
        <div class="sv-scrim"></div>
        <div class="sv-cta-bar" style="${barPos};opacity:${f3(u1)};transform:translateY(${f1((1 - u1) * 48)}px) scale(${f3(pulse)})">
          <div style="min-width:0">
            <div style="font-size:${f1((V ? 24 : 26) * U)}px;font-weight:700;opacity:.92">📍 ${esc(p.shop || '门店定位')}</div>
            <div class="sv-han" style="font-size:${f1((V ? 40 : 48) * U)}px;margin-top:6px">${esc(p.deal || '团购套餐已挂好')}</div>
            ${p.tip ? `<div style="font-size:${f1((V ? 23 : 25) * U)}px;opacity:.92;margin-top:6px">${esc(p.tip)}</div>` : ''}
          </div>
          <div style="flex:0 0 auto;width:${f1(72 * U)}px;height:${f1(72 * U)}px;border-radius:18px;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:${f1(36 * U)}px;font-weight:900">券</div>
        </div>
      </div>`;
    };
  });

  window.KIT_STORE_VISIT = {META};
})();
