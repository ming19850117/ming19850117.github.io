/**
 * 「防冲击姿势」同款柔和拟物伪 3D 航空插画生成器（纯矢量高精光影，零粗糙拼贴）
 * 严格对齐防冲击课件的配色基因：
 * - 空客客舱浅灰白磨砂壁板 (#eef2f7 / #dce4ee)
 * - 航空藏青灰座椅 (#3b5578 / #2b4260) 与白色头巾 (#f8fafc)
 * - 柔和顶棚暖白漫射光、立体倒角、真实窗框景深与窗外平稳蔚蓝海面
 */
(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  /**
   * 生成 16:9 (1000x562) 伪 3D A320 翼上应急出口客舱全景图（窗外固定为平稳海面）
   * @param {Object} opts { showUrgentCabin: boolean, hatchOpened: boolean, blockedBanner: boolean }
   */
  function renderOverwingHeroSvg(opts = {}) {
    const urgent = Boolean(opts.showUrgentCabin);
    const opened = Boolean(opts.hatchOpened);

    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 562" width="1000" height="562" class="pseudo3d-svg">
  <defs>
    <!-- 客舱壁板柔和伪3D渐变 -->
    <linearGradient id="cabinWall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f6f8fb"/>
      <stop offset="52%" stop-color="#e5ebf3"/>
      <stop offset="100%" stop-color="#cfd8e4"/>
    </linearGradient>
    <linearGradient id="overheadBin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="70%" stop-color="#e3e9f2"/>
      <stop offset="100%" stop-color="#c6d1df"/>
    </linearGradient>
    <linearGradient id="doorPanel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8fafd"/>
      <stop offset="55%" stop-color="#e4eaf2"/>
      <stop offset="100%" stop-color="#cbd5e1"/>
    </linearGradient>
    <linearGradient id="seatBlue" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4e6b92"/>
      <stop offset="55%" stop-color="#354f73"/>
      <stop offset="100%" stop-color="#223654"/>
    </linearGradient>
    <linearGradient id="carpet" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#334663"/>
      <stop offset="100%" stop-color="#1e2d45"/>
    </linearGradient>
    <!-- 平稳海面与明朗天空渐变 -->
    <linearGradient id="calmSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#9cc6e8"/>
      <stop offset="65%" stop-color="#d7eaf8"/>
      <stop offset="100%" stop-color="#eaf4fc"/>
    </linearGradient>
    <linearGradient id="calmOcean" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2d7ea6"/>
      <stop offset="48%" stop-color="#1e648a"/>
      <stop offset="100%" stop-color="#124768"/>
    </linearGradient>
    <linearGradient id="wingMetal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f1f5f9"/>
      <stop offset="55%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#94a3b8"/>
    </linearGradient>
    <linearGradient id="redHandle" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f43f5e"/>
      <stop offset="100%" stop-color="#be123c"/>
    </linearGradient>
    <filter id="softShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#0f2544" flood-opacity="0.18"/>
    </filter>
    <filter id="innerGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f2544" flood-opacity="0.22"/>
    </filter>
    <clipPath id="owOvalClip">
      <rect x="442" y="218" width="134" height="170" rx="58"/>
    </clipPath>
    <clipPath id="sideWinLeft">
      <rect x="122" y="214" width="84" height="114" rx="36"/>
    </clipPath>
    <clipPath id="sideWinRight">
      <rect x="786" y="214" width="84" height="114" rx="36"/>
    </clipPath>
  </defs>

  <!-- 1. 客舱整体内景背景壁板 -->
  <rect width="1000" height="562" fill="url(#cabinWall)"/>

  <!-- 顶棚行李架与柔和漫射灯槽（完全对标防冲击姿势舱顶质感） -->
  <path d="M0 0 H1000 V92 Q500 108 0 92 Z" fill="url(#overheadBin)"/>
  <line x1="0" y1="92" x2="1000" y2="92" stroke="#b8c5d6" stroke-width="2"/>
  <rect x="0" y="94" width="1000" height="8" fill="#ffffff" opacity="0.85"/>
  <!-- 行李架接缝与拉手 -->
  <line x1="290" y1="0" x2="290" y2="93" stroke="#c3cfde" stroke-width="2"/>
  <line x1="710" y1="0" x2="710" y2="93" stroke="#c3cfde" stroke-width="2"/>
  <rect x="135" y="42" width="44" height="12" rx="6" fill="#cbd5e1" stroke="#94a3b8"/>
  <rect x="478" y="46" width="44" height="12" rx="6" fill="#cbd5e1" stroke="#94a3b8"/>
  <rect x="820" y="42" width="44" height="12" rx="6" fill="#cbd5e1" stroke="#94a3b8"/>

  <!-- 顶部主舱门方向指引牌（体现水上迫降应首选前后主门） -->
  <g filter="url(#innerGlow)">
    <rect x="52" y="108" width="210" height="36" rx="9" fill="${urgent ? '#7f1d1d' : '#065f46'}" stroke="${urgent ? '#fca5a5' : '#6ee7b7'}" stroke-width="2"/>
    <text x="157" y="131" text-anchor="middle" fill="#ffffff" font-family="-apple-system, PingFang SC, sans-serif" font-size="13.5" font-weight="800">
      ${urgent ? '⚠ 前主门 1L 阻塞不可用' : '⬅ 首选：前主门（含救生筏）'}
    </text>

    <rect x="738" y="108" width="210" height="36" rx="9" fill="${urgent ? '#7f1d1d' : '#065f46'}" stroke="${urgent ? '#fca5a5' : '#6ee7b7'}" stroke-width="2"/>
    <text x="843" y="131" text-anchor="middle" fill="#ffffff" font-family="-apple-system, PingFang SC, sans-serif" font-size="13.5" font-weight="800">
      ${urgent ? '⚠ 后主门 2L 进水不可用' : '首选：后主门（含救生筏）➡'}
    </text>
  </g>

  <!-- 顶部翼上 EXIT 标志灯 -->
  <g filter="url(#innerGlow)">
    <rect x="444" y="105" width="130" height="30" rx="7" fill="#0f2544" stroke="#94a3b8" stroke-width="1.5"/>
    <text x="509" y="125" text-anchor="middle" fill="#f8fafc" font-family="-apple-system, sans-serif" font-size="13" font-weight="900" letter-spacing="1.5">EXIT · 翼上出口</text>
  </g>

  <!-- 客舱左右相邻普通舷窗（露出同一片平稳海面，强化空间真实感） -->
  <g>
    <rect x="114" y="206" width="100" height="130" rx="44" fill="#d0dae6" stroke="#b6c4d6" stroke-width="2"/>
    <g clip-path="url(#sideWinLeft)">
      <rect x="122" y="214" width="84" height="58" fill="url(#calmSky)"/>
      <rect x="122" y="272" width="84" height="60" fill="url(#calmOcean)"/>
      <path d="M122 288 Q148 284 172 288 T210 287" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.8"/>
    </g>
    <rect x="122" y="214" width="84" height="114" rx="36" fill="none" stroke="#94a3b8" stroke-width="3"/>

    <rect x="778" y="206" width="100" height="130" rx="44" fill="#d0dae6" stroke="#b6c4d6" stroke-width="2"/>
    <g clip-path="url(#sideWinRight)">
      <rect x="786" y="214" width="84" height="58" fill="url(#calmSky)"/>
      <rect x="786" y="272" width="84" height="60" fill="url(#calmOcean)"/>
      <path d="M786 288 Q812 284 842 288 T876 287" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.8"/>
    </g>
    <rect x="786" y="214" width="84" height="114" rx="36" fill="none" stroke="#94a3b8" stroke-width="3"/>
  </g>

  <!-- 2. 中央 Airbus A320 翼上应急出口门框与门板（精致伪 3D 立体倒角） -->
  <g filter="url(#softShadow)">
    <!-- 门框凹槽 -->
    <rect x="374" y="146" width="270" height="332" rx="30" fill="#b8c4d4" stroke="#8ea0b8" stroke-width="3"/>

    ${opened ? `
      <!-- 开启后：直接露出明亮完整的窗外平稳海面与银白 A320 机翼 -->
      <clipPath id="openDoorClip"><rect x="386" y="158" width="246" height="308" rx="22"/></clipPath>
      <g clip-path="url(#openDoorClip)">
        <rect x="386" y="158" width="246" height="145" fill="url(#calmSky)"/>
        <rect x="386" y="298" width="246" height="168" fill="url(#calmOcean)"/>
        <!-- 平稳海面细腻波光 -->
        <path d="M386 318 Q445 312 508 318 T632 316" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="2"/>
        <path d="M386 342 Q465 336 538 342 T632 340" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
        <!-- 完整 A320 银白机翼浮于水面之上 -->
        <polygon points="386,385 606,336 632,354 532,466 386,466" fill="url(#wingMetal)" stroke="#64748b" stroke-width="2"/>
        <!-- 黑色撤离路线边界与黄色水上救生绳挂环 -->
        <line x1="418" y1="422" x2="565" y2="372" stroke="#1e293b" stroke-width="3.5" stroke-dasharray="10 6"/>
        <ellipse cx="478" cy="396" rx="9" ry="5" fill="#facc15" stroke="#a16207" stroke-width="2"/>
        <ellipse cx="536" cy="378" rx="7" ry="4" fill="#facc15" stroke="#a16207" stroke-width="1.8"/>
      </g>
      <rect x="386" y="158" width="246" height="308" rx="22" fill="none" stroke="#10b981" stroke-width="4"/>
    ` : `
      <!-- 闭合状态：精致伪 3D A320 翼上出口门板 -->
      <rect x="386" y="158" width="246" height="308" rx="22" fill="url(#doorPanel)" stroke="#cbd5e1" stroke-width="2"/>
      <!-- 顶部 PULL COVER 护盖槽与红色提示 -->
      <rect x="436" y="166" width="146" height="44" rx="10" fill="#dce4ef" stroke="#b5c3d6" stroke-width="1.5"/>
      <path d="M476 174 H542 Q536 202 509 202 Q482 202 476 174 Z" fill="#1e293b"/>
      <rect x="488" y="180" width="42" height="14" rx="4" fill="url(#redHandle)"/>
      <text x="509" y="191" text-anchor="middle" fill="#fff" font-family="-apple-system, sans-serif" font-size="8.5" font-weight="900">PULL</text>
      <!-- 右侧简约 5 步图示标牌 -->
      <rect x="588" y="172" width="34" height="34" rx="4" fill="#fef3c7" stroke="#f59e0b" stroke-width="1"/>
      <line x1="594" y1="181" x2="616" y2="181" stroke="#b45309" stroke-width="2"/>
      <line x1="594" y1="189" x2="612" y2="189" stroke="#b45309" stroke-width="1.5"/>
      <line x1="594" y1="197" x2="616" y2="197" stroke="#b45309" stroke-width="1.5"/>

      <!-- 立体椭圆观察窗边框 -->
      <rect x="430" y="208" width="158" height="190" rx="68" fill="#ccd6e4" stroke="#a6b6cc" stroke-width="2.5"/>
      <g clip-path="url(#owOvalClip)">
        <!-- 窗外：干净明朗的平稳海面 + 露出水面的银白 A320 机翼 -->
        <rect x="442" y="218" width="134" height="82" fill="url(#calmSky)"/>
        <!-- 柔和远云 -->
        <ellipse cx="476" cy="256" rx="28" ry="10" fill="#ffffff" opacity="0.72"/>
        <ellipse cx="538" cy="248" rx="34" ry="12" fill="#ffffff" opacity="0.65"/>
        <!-- 平稳蔚蓝海面 -->
        <rect x="442" y="296" width="134" height="96" fill="url(#calmOcean)"/>
        <path d="M442 308 Q476 304 510 308 T576 307" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.8"/>
        <path d="M442 324 Q482 320 520 324 T576 323" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.6"/>
        <!-- 机翼水面投影 -->
        <polygon points="442,356 566,326 576,342 518,390 442,390" fill="#0c344f" opacity="0.45"/>
        <!-- 银白 A320 机翼浮于平稳海面上方 -->
        <polygon points="442,346 564,316 576,328 506,390 442,390" fill="url(#wingMetal)" stroke="#64748b" stroke-width="1.5"/>
        <!-- 机翼黑色撤离路线 + 黄色水上救生绳挂环 -->
        <line x1="456" y1="368" x2="544" y2="338" stroke="#1e293b" stroke-width="2.5" stroke-dasharray="6 4"/>
        <ellipse cx="496" cy="350" rx="6.5" ry="3.5" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
        <ellipse cx="532" cy="338" rx="5" ry="2.8" fill="#facc15" stroke="#a16207" stroke-width="1.2"/>
        <!-- 斜向玻璃柔和反光 -->
        <polygon points="442,218 502,218 456,388 442,388" fill="#ffffff" opacity="0.14"/>
      </g>
      <rect x="442" y="218" width="134" height="170" rx="58" fill="none" stroke="#8597b0" stroke-width="4"/>

      <!-- 底部把手凹槽与无救生筏警示牌 -->
      <rect x="446" y="408" width="126" height="24" rx="12" fill="#d0dae6" stroke="#a7b7cc" stroke-width="1.5"/>
      <rect x="430" y="438" width="158" height="20" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.2"/>
      <text x="509" y="452" text-anchor="middle" fill="#92400e" font-family="-apple-system, PingFang SC, sans-serif" font-size="10.5" font-weight="800">
        水上无救生筏 · 非首选出口
      </text>
    `}
  </g>

  <!-- 3. 客舱地板与应急荧光撤离带 -->
  <rect x="0" y="486" width="1000" height="76" fill="url(#carpet)"/>
  <rect x="0" y="484" width="1000" height="5" fill="#94a3b8"/>
  <!-- 地板荧光撤离指引带 -->
  <rect x="40" y="516" width="920" height="7" rx="3.5" fill="#a7f3d0" opacity="0.72"/>

  <!-- 4. 前景左右客舱座椅轮廓（完全复刻防冲击姿势的藏青蓝航空座椅 + 白色头巾！） -->
  <!-- 左侧座椅 -->
  <g filter="url(#softShadow)">
    <path d="M24 316 Q24 294 48 294 H158 Q178 294 182 318 L196 472 H24 Z" fill="url(#seatBlue)"/>
    <rect x="42" y="294" width="118" height="44" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect x="166" y="410" width="88" height="20" rx="9" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.5"/>
    <rect x="24" y="446" width="212" height="58" rx="16" fill="#2b4260"/>
  </g>
  <!-- 右侧座椅 -->
  <g filter="url(#softShadow)">
    <path d="M818 318 Q822 294 842 294 H952 Q976 294 976 316 V472 H804 Z" fill="url(#seatBlue)"/>
    <rect x="840" y="294" width="118" height="44" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect x="746" y="410" width="88" height="20" rx="9" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.5"/>
    <rect x="764" y="446" width="212" height="58" rx="16" fill="#2b4260"/>
  </g>

  ${urgent ? `
    <!-- 极端恶化情形：客舱底部微弱警示红光与前后主门阻断氛围提示 -->
    <rect width="1000" height="562" fill="rgba(225, 29, 72, 0.08)" pointer-events="none"/>
  ` : ''}
</svg>`;
  }

  /**
   * 4 张独立高清伪 3D 圆形放大特写 SVG（完全对齐防冲击姿势的 96px/112px 圆形放大镜质感）
   */
  const LOUPE_SVGS = {
    // ① 窗外平稳海面与机翼
    calm_sea: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <defs>
    <linearGradient id="lsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#93c5fd"/><stop offset="100%" stop-color="#e0f2fe"/></linearGradient>
    <linearGradient id="lsSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2d7ea6"/><stop offset="100%" stop-color="#0f4466"/></linearGradient>
    <linearGradient id="lsWing" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient>
  </defs>
  <rect width="160" height="72" fill="url(#lsSky)"/>
  <rect y="70" width="160" height="90" fill="url(#lsSea)"/>
  <path d="M0 84 Q40 79 80 84 T160 83" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2.5"/>
  <path d="M0 102 Q45 97 95 102 T160 100" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
  <polygon points="0,126 146,92 160,104 92,160 0,160" fill="url(#lsWing)" stroke="#64748b" stroke-width="2"/>
  <line x1="22" y1="142" x2="124" y2="112" stroke="#1e293b" stroke-width="3" stroke-dasharray="6 4"/>
  <ellipse cx="74" cy="126" rx="9" ry="5" fill="#facc15" stroke="#a16207" stroke-width="2"/>
</svg>`,

    // ② 水上无救生筏（非首选原因）
    no_raft: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <rect width="160" height="160" fill="#fef5e7"/>
  <rect x="20" y="96" width="120" height="44" rx="10" fill="#1e648a" opacity="0.22"/>
  <!-- 黄色救生筏示意 + 禁止斜杠（翼上无救生筏） -->
  <ellipse cx="80" cy="86" rx="46" ry="24" fill="#fde047" stroke="#ca8a04" stroke-width="5"/>
  <ellipse cx="80" cy="86" rx="28" ry="12" fill="#e2e8f0"/>
  <circle cx="80" cy="80" r="54" fill="none" stroke="#e11d48" stroke-width="9"/>
  <line x1="42" y1="42" x2="118" y2="118" stroke="#e11d48" stroke-width="9" stroke-linecap="round"/>
  <rect x="26" y="126" width="108" height="22" rx="11" fill="#0f2544"/>
  <text x="80" y="141" text-anchor="middle" fill="#fff" font-family="-apple-system, PingFang SC, sans-serif" font-size="11" font-weight="800">翼上无救生筏</text>
</svg>`,

    // ③ 首选前后主客舱门（含滑梯救生筏）
    main_doors_ok: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <rect width="160" height="160" fill="#e7f9f1"/>
  <!-- 简约飞机俯视轮廓，高亮前后 4 个主客舱门 -->
  <rect x="64" y="16" width="32" height="128" rx="16" fill="#cbd5e1" stroke="#475569" stroke-width="2.5"/>
  <polygon points="64,66 16,90 16,104 64,92" fill="#94a3b8"/>
  <polygon points="96,66 144,90 144,104 96,92" fill="#94a3b8"/>
  <!-- 前后主门绿点高亮（首选！） -->
  <circle cx="62" cy="36" r="10" fill="#0fa968" stroke="#fff" stroke-width="2.5"/>
  <circle cx="98" cy="36" r="10" fill="#0fa968" stroke="#fff" stroke-width="2.5"/>
  <circle cx="62" cy="124" r="10" fill="#0fa968" stroke="#fff" stroke-width="2.5"/>
  <circle cx="98" cy="124" r="10" fill="#0fa968" stroke="#fff" stroke-width="2.5"/>
  <!-- 翼上出口灰置 -->
  <rect x="57" y="74" width="7" height="14" rx="2" fill="#94a3b8"/>
  <rect x="96" y="74" width="7" height="14" rx="2" fill="#94a3b8"/>
  <text x="80" y="154" text-anchor="middle" fill="#065f46" font-family="-apple-system, PingFang SC, sans-serif" font-size="11" font-weight="800">首选前后主门</text>
</svg>`,

    // ③-B 前后主门全部受阻（极端恶化态）
    main_doors_blocked: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <rect width="160" height="160" fill="#ffe9ee"/>
  <rect x="64" y="16" width="32" height="128" rx="16" fill="#cbd5e1" stroke="#475569" stroke-width="2.5"/>
  <polygon points="64,66 16,90 16,104 64,92" fill="#94a3b8"/>
  <polygon points="96,66 144,90 144,104 96,92" fill="#94a3b8"/>
  <!-- 前后主门全部红叉不可用 -->
  <circle cx="62" cy="36" r="10" fill="#e11d48" stroke="#fff" stroke-width="2"/>
  <circle cx="98" cy="36" r="10" fill="#e11d48" stroke="#fff" stroke-width="2"/>
  <circle cx="62" cy="124" r="10" fill="#e11d48" stroke="#fff" stroke-width="2"/>
  <circle cx="98" cy="124" r="10" fill="#e11d48" stroke="#fff" stroke-width="2"/>
  <!-- 仅翼上出口成为最后绿色救命通道 -->
  <circle cx="58" cy="80" r="11" fill="#0fa968" stroke="#fff" stroke-width="2.5"/>
  <circle cx="102" cy="80" r="11" fill="#0fa968" stroke="#fff" stroke-width="2.5"/>
  <text x="80" y="154" text-anchor="middle" fill="#9f1239" font-family="-apple-system, PingFang SC, sans-serif" font-size="10.5" font-weight="800">主门受阻·被迫启用</text>
</svg>`,

    // ④ 翼上拉手盖 PULL COVER
    pull_handle: `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <defs>
    <linearGradient id="phBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fafd"/><stop offset="100%" stop-color="#cfd8e4"/></linearGradient>
    <linearGradient id="phRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#be123c"/></linearGradient>
  </defs>
  <rect width="160" height="160" fill="url(#phBg)"/>
  <rect x="24" y="24" width="112" height="112" rx="18" fill="#dce4ef" stroke="#94a3b8" stroke-width="2.5"/>
  <path d="M44 46 H116 Q110 98 80 98 Q50 98 44 46 Z" fill="#1e293b"/>
  <rect x="52" y="56" width="56" height="24" rx="7" fill="url(#phRed)" stroke="#fecdd3" stroke-width="2"/>
  <text x="80" y="73" text-anchor="middle" fill="#fff" font-family="-apple-system, sans-serif" font-size="13" font-weight="900">PULL</text>
  <text x="80" y="124" text-anchor="middle" fill="#0f2544" font-family="-apple-system, PingFang SC, sans-serif" font-size="11.5" font-weight="800">仅极端情况开启</text>
</svg>`,
  };

  ns.OverwingPseudo3D = {
    renderHeroSvg: renderOverwingHeroSvg,
    LOUPE_SVGS,
  };
})(window);
