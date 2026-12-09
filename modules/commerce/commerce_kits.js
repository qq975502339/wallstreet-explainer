// modules/commerce/commerce_kits.js —— 独立卖货模块 6 套横竖屏自适应动效组件（完全原创 Playwright HTML/CSS 实现）
// 依赖顺序：kit.js -> ext_core.js -> modules/commerce/commerce_kits.js
(() => {
  const X = window.KIT_EXT;
  if (!X) throw new Error('commerce_kits.js 需要先加载 ext_core.js');
  const {reg, esc, prog, clamp, f1, f3, lerp} = X;

  const META = {};
  function regCm(id, meta, factory) {
    const full = {id, module: 'commerce', pack: 'commerce', group: '卖货转化', noHead: true, noNote: true, ...meta};
    META[id] = full;
    return reg(id, full, factory);
  }
  const phImg = (src, fb) => src || fb || 'assets/kit/ph/chip.jpg';

  // 1. 价格直降卡（原价划掉 -> 到手价大字 + 立省折扣徽章）
  regCm('cm_pricedrop', {
    name: '价格直降卡',
    use: '带货报价高潮：原价划线划掉，促销到手价大字弹出并亮出折扣/立省角标，纯代码渲染零乱码',
    avoid: '严禁编造虚假划线原价；避免出现“全网最低价”等广告法违禁词',
    params: 'img, title, orig, price, badge, sub, note',
    demo: {img: 'assets/kit/ph/stage.jpg', title: '旗舰便携榨汁杯 · 6叶刀头', orig: '¥299', price: '¥149', badge: '直降 ¥150 · 5折', sub: '日常价对比活动到手价', note: '具体以当前下单页实时活动价为准'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/stage.jpg');
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.35);
      const u2 = prog(t, c.t0 + 0.55, 0.40);
      const u3 = prog(t, c.t0 + 1.05, 0.35);
      const z = lerp(1.0, 1.05, clamp((t - c.t0) / Math.max(1.5, c.d)));
      const cardStyle = V
        ? `left:64px;right:64px;top:360px;padding:44px 40px`
        : `left:140px;right:140px;top:175px;padding:54px 64px`;
      return `<div class="cm-wrap">
        <div class="cm-bg"><img src="${esc(img)}" style="transform:scale(${f3(z)});filter:brightness(.52) saturate(1.08)"></div>
        <div class="cm-scrim"></div>
        <div class="cm-card" style="${cardStyle};opacity:${f3(u1)};transform:translateY(${f1((1 - u1) * 44)}px)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
            <span class="cm-pill-gold" style="font-size:${f1(28 * U)}px">${esc(p.sub || '限时活动报价')}</span>
            <span class="cm-badge" style="font-size:${f1(30 * U)}px;opacity:${f3(u3)};transform:scale(${f3(.75 + .25 * u3)})">${esc(p.badge || '限时直降')}</span>
          </div>
          <div class="cm-han" style="font-size:${f1((V ? 56 : 62) * U)}px;margin-top:${f1(28 * U)}px">${esc(p.title || '主力单品')}</div>
          <div style="display:flex;align-items:baseline;gap:${f1(34 * U)}px;margin-top:${f1(34 * U)}px;flex-wrap:wrap">
            <div>
              <div style="font-size:${f1(24 * U)}px;color:rgba(255,255,255,.55);margin-bottom:4px">日常参考价</div>
              <div class="cm-num cm-strike" style="font-size:${f1((V ? 78 : 88) * U)}px">${esc(p.orig || '¥299')}</div>
            </div>
            <div style="font-size:${f1(56 * U)}px;color:#ffd970;opacity:${f3(u2)}">→</div>
            <div style="opacity:${f3(u2)};transform:scale(${f3(.82 + .18 * u2)})">
              <div style="font-size:${f1(26 * U)}px;color:#ffd970;font-weight:700;margin-bottom:4px">活动到手价</div>
              <div class="cm-num" style="font-size:${f1((V ? 168 : 188) * U)}px;color:#ffd970;text-shadow:0 10px 34px rgba(255,217,112,.32)">${esc(p.price || '¥149')}</div>
            </div>
          </div>
          ${p.note ? `<div class="cm-note" style="margin-top:${f1(24 * U)}px;font-size:${f1(22 * U)}px">${esc(p.note)}</div>` : ''}
        </div>
      </div>`;
    };
  });

  // 2. 硬核卖点胶囊卡（3-4 条量化参数/成分逐条弹亮）
  regCm('cm_bullets', {
    name: '硬核卖点胶囊卡',
    use: '展示商品 3–4 条可验证的量化核心参数（配料、续航、容量、质保），逐条按口播节拍亮出',
    avoid: '不要写空泛形容词（“超好用/顶级质感”），超过 4 条会太密看不清',
    params: 'img, title, tag, items(label, val)',
    demo: {img: 'assets/kit/ph/chip.jpg', title: '拆开看 3 个硬指标', tag: '参数实测', items: [
      {label: '电池容量', val: '20000mAh · 登机合规'},
      {label: '快充功率', val: '65W 双向 · 30分钟充半电'},
      {label: '机身重量', val: '318g · 单手轻松握持'},
    ]}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/chip.jpg');
    const items = (p.items || []).slice(0, 4);
    return t => {
      const u0 = prog(t, c.t0 + 0.05, 0.30);
      const z = lerp(1.0, 1.04, clamp((t - c.t0) / Math.max(1.5, c.d)));
      const box = V
        ? `left:60px;right:60px;top:240px;padding:40px 36px`
        : `left:100px;width:1060px;top:150px;padding:48px 52px`;
      const rows = items.map((it, i) => {
        const ui = prog(t, c.t0 + 0.35 + i * 0.42, 0.32);
        const lb = typeof it === 'string' ? it : (it.label || '');
        const vl = typeof it === 'string' ? '' : (it.val || '');
        return `<div class="cm-bullet" style="opacity:${f3(ui)};transform:translateX(${f1((1 - ui) * 44)}px)">
          <div class="cm-bullet-idx" style="font-size:${f1(28 * U)}px">0${i + 1}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:${f1((V ? 34 : 36) * U)}px;font-weight:800;color:#fff">${esc(lb)}</div>
            ${vl ? `<div style="font-size:${f1((V ? 28 : 30) * U)}px;color:#ffd970;margin-top:4px;font-weight:600">${esc(vl)}</div>` : ''}
          </div>
        </div>`;
      }).join('');
      const sidePic = V ? '' : `<div class="cm-split-pane" style="right:100px;top:150px;width:620px;height:760px;opacity:${f3(u0)}">
        <img src="${esc(img)}" style="transform:scale(${f3(z)})">
        <div class="cm-tag-corner" style="font-size:26px">${esc(p.tag || '实物实拍')}</div>
      </div>`;
      return `<div class="cm-wrap">
        <div class="cm-bg"><img src="${esc(img)}" style="transform:scale(${f3(z)});filter:blur(14px) brightness(.36)"></div>
        <div class="cm-card" style="${box};opacity:${f3(u0)}">
          <span class="cm-pill-gold" style="font-size:${f1(26 * U)}px">${esc(p.tag || '核心卖点')}</span>
          <div class="cm-han" style="font-size:${f1((V ? 60 : 64) * U)}px;margin:${f1(20 * U)}px 0 ${f1(30 * U)}px">${esc(p.title || '三大硬核参数')}</div>
          <div style="display:flex;flex-direction:column;gap:${f1(20 * U)}px">${rows}</div>
        </div>
        ${sidePic}
      </div>`;
    };
  });

  // 3. 前后/竞品实测对比卡
  regCm('cm_beforeafter', {
    name: '前后实测对比卡',
    use: '展示使用前 vs 使用后，或旧款 vs 新款的直观实测反差，底部强制留出测试条件说明位',
    avoid: '严禁 P 图伪造使用效果；涉及护肤/清洁/性能测试须标明真实测试条件',
    params: 'beforeImg, afterImg, beforeLabel, afterLabel, delta, title, note',
    demo: {beforeImg: 'assets/kit/ph/site.jpg', afterImg: 'assets/kit/ph/city.jpg', beforeLabel: '使用前 · 传统方式', afterLabel: '使用后 · 实测效果', delta: '耗时缩减 60%', title: '同场景实测对比', note: '同一台设备/同一环境实拍，个体体验存在差异'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const imgA = phImg(p.beforeImg, 'assets/kit/ph/site.jpg');
    const imgB = phImg(p.afterImg, 'assets/kit/ph/city.jpg');
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.35);
      const u2 = prog(t, c.t0 + 0.65, 0.38);
      const u3 = prog(t, c.t0 + 1.25, 0.32);
      const p1 = V ? `left:60px;right:60px;top:240px;height:520px` : `left:90px;top:190px;width:840px;height:660px`;
      const p2 = V ? `left:60px;right:60px;top:800px;height:520px` : `right:90px;top:190px;width:840px;height:660px`;
      const deltaPos = V ? `left:50%;top:750px;transform:translate(-50%,-50%) scale(${f3(.7 + .3 * u3)})` : `left:50%;top:520px;transform:translate(-50%,-50%) scale(${f3(.7 + .3 * u3)})`;
      return `<div class="cm-wrap" style="background:#0d1017">
        <div style="position:absolute;left:${V ? 60 : 90}px;top:${V ? 118 : 74}px;right:${V ? 60 : 90}px;display:flex;align-items:center;justify-content:space-between;opacity:${f3(u1)}">
          <div class="cm-han" style="font-size:${f1((V ? 58 : 64) * U)}px">${esc(p.title || '实测对比')}</div>
          <span class="cm-pill-gold" style="font-size:${f1(26 * U)}px">实拍对比</span>
        </div>
        <div class="cm-split-pane" style="${p1};opacity:${f3(u1)};transform:translateX(${f1((1 - u1) * -40)}px)">
          <img src="${esc(imgA)}" style="filter:saturate(.75) brightness(.86)">
          <div class="cm-tag-corner" style="font-size:${f1(28 * U)}px">${esc(p.beforeLabel || '使用前')}</div>
        </div>
        <div class="cm-split-pane" style="${p2};border-color:#ffd970;opacity:${f3(u2)};transform:translateX(${f1((1 - u2) * 40)}px)">
          <img src="${esc(imgB)}">
          <div class="cm-tag-corner" style="background:#ff4757;border-color:transparent;font-size:${f1(28 * U)}px">${esc(p.afterLabel || '使用后')}</div>
        </div>
        <div class="cm-badge" style="position:absolute;z-index:5;${deltaPos};font-size:${f1(36 * U)}px;padding:${f1(14 * U)}px ${f1(30 * U)}px;opacity:${f3(u3)}">${esc(p.delta || '差异明显')}</div>
        ${p.note ? `<div class="cm-note" style="position:absolute;left:${V ? 60 : 90}px;right:${V ? 60 : 90}px;bottom:${V ? 340 : 66}px;text-align:center;font-size:${f1(22 * U)}px">${esc(p.note)}</div>` : ''}
      </div>`;
    };
  });

  // 4. 活动阶梯进度/倒计时条
  regCm('cm_countdown', {
    name: '活动阶梯进度条',
    use: '展示大促档期、赠品库存档位或活动截止节点，带平滑充能动画',
    avoid: '严禁编造“最后3分钟/全网断货”等虚假紧迫信息，进度与节点必须真实可查',
    params: 'img, label, timer, progress, sub, note',
    demo: {img: 'assets/kit/ph/servers.jpg', label: '本档活动截止', timer: '今晚 24:00', progress: 0.76, sub: '下单附赠原装替换配件（以商品页实时展示为准）', note: '真实活动节点提示'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/servers.jpg');
    const target = clamp(p.progress ?? 0.72);
    return t => {
      const u1 = prog(t, c.t0 + 0.08, 0.32);
      const bar = lerp(0.05, target, prog(t, c.t0 + 0.45, 1.35));
      const box = V ? `left:64px;right:64px;top:520px;padding:48px 42px` : `left:200px;right:200px;top:270px;padding:56px 64px`;
      return `<div class="cm-wrap">
        <div class="cm-bg"><img src="${esc(img)}" style="filter:blur(10px) brightness(.42)"></div>
        <div class="cm-scrim"></div>
        <div class="cm-card" style="${box};opacity:${f3(u1)};transform:scale(${f3(.92 + .08 * u1)})">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
            <span class="cm-badge" style="font-size:${f1(28 * U)}px">${esc(p.label || '活动档期')}</span>
            <span class="cm-num" style="font-size:${f1((V ? 68 : 78) * U)}px;color:#ffd970">${esc(p.timer || '今晚 24:00')}</span>
          </div>
          <div class="cm-bar-track" style="margin-top:${f1(34 * U)}px;height:${f1(32 * U)}px">
            <div class="cm-bar-fill" style="width:${f1(bar * 100)}%"></div>
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:${f1(16 * U)}px;font-size:${f1(26 * U)}px;color:rgba(255,255,255,.78)">
            <span>当前档位进度</span>
            <span style="color:#ffd970;font-weight:800">${Math.round(bar * 100)}%</span>
          </div>
          ${p.sub ? `<div class="cm-han" style="font-size:${f1((V ? 40 : 44) * U)}px;margin-top:${f1(32 * U)}px;color:#fff">${esc(p.sub)}</div>` : ''}
          ${p.note ? `<div class="cm-note" style="margin-top:${f1(18 * U)}px;font-size:${f1(22 * U)}px">${esc(p.note)}</div>` : ''}
        </div>
      </div>`;
    };
  });

  // 5. 防挡小黄车/购买 CTA 浮条（严守竖屏底部 300px 与右侧按钮安全区）
  regCm('cm_cta', {
    name: '防挡小黄车 CTA 浮条',
    use: '收尾转化或中途软引导：自动避让抖音/视频号/小红书底部 300px 字幕区和右侧点赞栏',
    avoid: '文案别喊硬广口号（“不买后悔”），用自然口语（“同款放左下角了，刚需再看”）',
    params: 'img, text, sub, badge',
    demo: {img: 'assets/kit/ph/stage.jpg', text: '同款链接放左下角了', sub: '运费险已配齐 · 刚需点开看实时价', badge: '左下角小黄车'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/stage.jpg');
    return t => {
      const u1 = prog(t, c.t0 + 0.15, 0.35);
      const pulse = 1 + Math.sin(Math.max(0, t - c.t0 - 0.5) * 6) * 0.025;
      // 竖屏严守：bottom >= 340px 且 right >= 150px 避开右侧互动按钮
      const barPos = V
        ? `left:48px;right:156px;bottom:360px;padding:24px 28px`
        : `left:280px;right:280px;bottom:130px;padding:28px 44px`;
      return `<div class="cm-wrap">
        <div class="cm-bg"><img src="${esc(img)}" style="filter:brightness(.68)"></div>
        <div class="cm-scrim"></div>
        <div class="cm-cta-bar" style="${barPos};opacity:${f3(u1)};transform:translateY(${f1((1 - u1) * 50)}px) scale(${f3(pulse)})">
          <div style="min-width:0">
            <div style="font-size:${f1((V ? 24 : 26) * U)}px;font-weight:700;opacity:.92">${esc(p.badge || '同款入口')}</div>
            <div class="cm-han" style="font-size:${f1((V ? 42 : 52) * U)}px;margin-top:4px">${esc(p.text || '链接放在左下角了')}</div>
            ${p.sub ? `<div style="font-size:${f1((V ? 23 : 26) * U)}px;opacity:.9;margin-top:4px">${esc(p.sub)}</div>` : ''}
          </div>
          <div style="flex:0 0 auto;width:${f1(74 * U)}px;height:${f1(74 * U)}px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:${f1(40 * U)}px;font-weight:900">↙</div>
        </div>
      </div>`;
    };
  });

  // 6. 扫码下单尾卡（支持外部 QR PNG 或内置矢量定位示意码）
  function fallbackQrSvg(sz) {
    // 确定性矢量示意二维码图案（未传真二维码图时用于选景预览）
    const cells = [];
    const n = 15, cs = sz / n;
    const finder = (r0, c0) => {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
        if (r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2)) {
          cells.push(`<rect x="${f1((c0 + c) * cs)}" y="${f1((r0 + r) * cs)}" width="${f1(cs + .4)}" height="${f1(cs + .4)}" fill="#111"/>`);
        }
      }
    };
    finder(0, 0); finder(0, 10); finder(10, 0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6)) continue;
      if (((r * 7 + c * 13 + r * c) % 3) === 0) {
        cells.push(`<rect x="${f1(c * cs)}" y="${f1(r * cs)}" width="${f1(cs + .4)}" height="${f1(cs + .4)}" fill="#111"/>`);
      }
    }
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}">${cells.join('')}</svg>`;
  }

  regCm('cm_shopqr', {
    name: '扫码下单收尾卡',
    use: '配合 modules/commerce/shop_qr.py 生成的二维码 PNG，放在横屏/私域/视频号收尾扫码直达',
    avoid: '二维码必须清晰可扫（不少于 220px）；抖音公域不鼓励站外导流二维码，按平台规则选用',
    params: 'img, qrImg, title, price, tip, brand',
    demo: {img: 'assets/kit/ph/city.jpg', title: '扫码查看同款详情', price: '¥149', tip: '微信长按 / 扫码直达商品页', brand: '好物实测间'}
  }, (p, c, B) => {
    const V = B.V, W = B.W, H = B.H, U = Math.min(W, H) / 1080;
    const img = phImg(p.img, 'assets/kit/ph/city.jpg');
    const qsz = Math.round((V ? 300 : 320) * U);
    return t => {
      const u1 = prog(t, c.t0 + 0.10, 0.38);
      const u2 = prog(t, c.t0 + 0.45, 0.35);
      const box = V
        ? `left:76px;right:76px;top:300px;padding:48px 40px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:28px`
        : `left:200px;right:200px;top:210px;padding:56px 68px;display:flex;align-items:center;justify-content:space-between;gap:52px`;
      const qrInner = p.qrImg ? `<img src="${esc(p.qrImg)}" style="width:${qsz}px;height:${qsz}px;display:block">` : fallbackQrSvg(qsz);
      return `<div class="cm-wrap">
        <div class="cm-bg"><img src="${esc(img)}" style="filter:blur(12px) brightness(.4)"></div>
        <div class="cm-scrim"></div>
        <div class="cm-card" style="${box};opacity:${f3(u1)};transform:scale(${f3(.92 + .08 * u1)})">
          <div style="flex:1">
            ${p.brand ? `<span class="cm-pill-gold" style="font-size:${f1(26 * U)}px">${esc(p.brand)}</span>` : ''}
            <div class="cm-han" style="font-size:${f1((V ? 56 : 64) * U)}px;margin-top:${f1(22 * U)}px">${esc(p.title || '扫码查看详情')}</div>
            ${p.price ? `<div class="cm-num" style="font-size:${f1((V ? 110 : 124) * U)}px;color:#ffd970;margin-top:${f1(16 * U)}px">${esc(p.price)}</div>` : ''}
            <div style="font-size:${f1((V ? 28 : 30) * U)}px;color:rgba(255,255,255,.8);margin-top:${f1(14 * U)}px">${esc(p.tip || '扫码直达')}</div>
          </div>
          <div class="cm-qr-box" style="opacity:${f3(u2)};transform:scale(${f3(.82 + .18 * u2)})">${qrInner}</div>
        </div>
      </div>`;
    };
  });

  window.KIT_COMMERCE = {META};
})();
