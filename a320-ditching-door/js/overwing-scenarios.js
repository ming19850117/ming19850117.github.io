/**
 * Airbus A320 翼上应急出口（Type III）· 水上迫降（Ditching）专项实景研判题库
 * 仅聚焦水上迫降（Ditching）：结合真实 A320 翼上出口与机翼/海面实拍合成，训练「观外判险 -> 决断开/不开门」
 */
(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  const OVERWING_SCENARIOS = [
    {
      id: 'ow_ditch_safe_day',
      shortTitle: '平稳海面 · 机翼高于水面',
      title: '情景 1：水上迫降（机翼明显浮于水面之上 · 安全可用）',
      envTag: '水上安全',
      expectedDecision: 'open',
      briefing:
        '航班实施有准备水上迫降，机身已停稳浮于海面，驾驶舱已下达撤离指令。请透过 A320 翼上出口观察窗并结合下方 4 处细节放大图，判断该出口能否开启！',
      photoScene: {
        theme: 'safe_day',
        waterSubmerged: false,
        seaFire: false,
        nightMode: false,
        rainMode: false,
        wingTiltDeg: 0,
      },
      loupes: [
        { title: '水线高度', sub: '海面明显低于机翼', status: 'ok', crop: 'water_low' },
        { title: '火情与浓烟', sub: '翼外无明火无黑烟', status: 'ok', crop: 'no_fire' },
        { title: '翼面与挂环', sub: '机翼完整·黄环清晰', status: 'ok', crop: 'wing_ring' },
        { title: '应急拉手盖', sub: '可拉盖下扳开窗', status: 'ok', crop: 'hatch_handle' },
      ],
      commandText: '解开安全带！不要拿行李！穿好救生衣，出舱后再充气！快上机翼！',
      commandEn: 'UNFASTEN SEATBELTS! LEAVE BAGS! INFLATE LIFE VESTS OUTSIDE! OUT ON THE WING!',
      diagnosis: {
        correctTitle: '研判准确！机翼明显高于水线且无火情，应立即开启翼上出口',
        wrongTitle: '误判封门！水上迫降中浮于水面的机翼是极其关键的撤离与待援区域',
        basis:
          '通过观察窗及细节核查：A320 机翼结构完整、黄色救生绳挂环与黑色撤离边界线清晰可见；海面明显低于机翼上表面，海水不会倒灌，且无燃油起火与浓烟。',
        sopSteps:
          '① 确认机外安全后，拉下顶部护盖并向下拉动红色手柄；② 向内取出应急门板抛至机外（或按航司程序妥善放置）；③ 反复大声强调「出舱后再充气救生衣」（防卡在窄小窗口），引导旅客踏上机翼并系挂救生绳待援。',
      },
    },
    {
      id: 'ow_ditch_submerged',
      shortTitle: '机身侧倾 · 海浪淹没机翼',
      title: '情景 2：水上迫降倾斜（海水漫过机翼并拍打窗口 · 严禁开门）',
      envTag: '高水位倒灌',
      expectedDecision: 'block',
      briefing:
        '飞机迫降海面后向本侧明显倾斜，风浪持续涌动，翼上出口排旅客正焦急伸手准备拉盖开门。请立刻通过观察窗核查水位高度并果断处置！',
      photoScene: {
        theme: 'submerged',
        waterSubmerged: true,
        seaFire: false,
        nightMode: false,
        rainMode: true,
        wingTiltDeg: 7,
      },
      loupes: [
        { title: '水线高度', sub: '海浪已淹没机翼下沿!', status: 'err', crop: 'water_high' },
        { title: '火情与浓烟', sub: '暂未见海面明火', status: 'ok', crop: 'no_fire' },
        { title: '翼面与挂环', sub: '机翼浸水倾斜湿滑', status: 'err', crop: 'wing_wet' },
        { title: '应急拉手盖', sub: '严禁触碰·制止旅客!', status: 'err', crop: 'hatch_stop' },
      ],
      commandText: '出口不可用！水位太高！不要开这个门！向高处另一侧出口撤离！',
      commandEn: 'BLOCK EXIT! WATER TOO HIGH! DO NOT OPEN! GO TO THE OTHER SIDE!',
      diagnosis: {
        correctTitle: '果断准确！及时识别海水淹没机翼，成功避免客舱倒灌沉没',
        wrongTitle: '致命事故！开启被海水淹没侧的翼上出口，大量海水瞬间涌入客舱！',
        basis:
          '机身侧倾导致本侧机翼已被涌浪淹没，海水逼近并拍打观察窗下沿。一旦移开应急门板，海量海水将直接从门槛倒灌进客舱，大幅缩短飞机浮水时间。',
        sopSteps:
          '① 立即大声喝止翼上出口排旅客触碰拉手；② 身体/手势果断封锁该出口（BLOCK EXIT）；③ 指挥旅客迅速向机身较高一侧的翼上出口或未进水主客舱门转移。',
      },
    },
    {
      id: 'ow_ditch_fuel_fire',
      shortTitle: '海面起火 · 燃油明火浓烟',
      title: '情景 3：水上迫降 + 海面燃油起火与浓烟（严禁开门）',
      envTag: '水面火情',
      expectedDecision: 'block',
      briefing:
        '水上迫降过程中左侧发动机受损导致航空燃油泄漏并在海面引燃。尽管机翼露出水面，请全面排查观察窗外环境后立即作出决定！',
      photoScene: {
        theme: 'fuel_fire',
        waterSubmerged: false,
        seaFire: true,
        nightMode: false,
        rainMode: false,
        wingTiltDeg: 1.5,
      },
      loupes: [
        { title: '水线高度', sub: '水位低于机翼表面', status: 'ok', crop: 'water_low' },
        { title: '火情与浓烟', sub: '海面燃油明火与浓烟!', status: 'err', crop: 'sea_fire' },
        { title: '翼面与挂环', sub: '翼外火势逼近不可通行', status: 'err', crop: 'wing_fire' },
        { title: '应急拉手盖', sub: '严禁开启·封门分流!', status: 'err', crop: 'hatch_stop' },
      ],
      commandText: '出口不可用！外面海面起火！不要开门！转向另一侧出口！',
      commandEn: 'BLOCK EXIT! FIRE ON THE WATER! GO TO THE OTHER SIDE!',
      diagnosis: {
        correctTitle: '判断精准！水上迫降同样严防海面火情，成功规避致命热烟',
        wrongTitle: '致命事故！向水面燃油大火侧开启翼上出口，高温火焰与毒烟直冲客舱！',
        basis:
          '水上迫降绝不能只看水位高低！虽然本侧机翼高于水线，但翼外海面已有明显燃油燃烧明火与翻滚黑烟，属于绝对不可用出口。',
        sopSteps:
          '严禁打开该侧翼上出口！立即制止旅客并大声下达封门分流口令，引导全体旅客从无火一侧的翼上出口或主客舱门撤离。',
      },
    },
    {
      id: 'ow_ditch_night_safe',
      shortTitle: '夜间海面 · 低能见度安全可开',
      title: '情景 4：夜间暴雨水上迫降（暗夜辨别 · 安全可用）',
      envTag: '夜间辨别',
      expectedDecision: 'open',
      briefing:
        '夜间海面迫降，客舱切换至应急灯光，窗外漆黑并伴有海风降雨，旅客因看不清外面而不敢操作。请你冷静贴窗仔细确认真实海况与机翼状态！',
      photoScene: {
        theme: 'night_safe',
        waterSubmerged: false,
        seaFire: false,
        nightMode: true,
        rainMode: true,
        wingTiltDeg: -1,
      },
      loupes: [
        { title: '水线高度', sub: '暗夜中水线仍低于翼面', status: 'ok', crop: 'water_night_low' },
        { title: '火情与浓烟', sub: '夜幕下无任何异常火光', status: 'ok', crop: 'no_fire_night' },
        { title: '翼面与挂环', sub: '应急微光下机翼完整', status: 'ok', crop: 'wing_night_ok' },
        { title: '应急拉手盖', sub: '果断开启·建立信心', status: 'ok', crop: 'hatch_handle' },
      ],
      commandText: '这里安全！穿好救生衣，出舱后再充气！快从这里上机翼！',
      commandEn: 'THIS EXIT IS SAFE! INFLATE LIFE VESTS OUTSIDE! GO OUT ON THE WING!',
      diagnosis: {
        correctTitle: '非常专业！暗夜暴雨干扰下保持冷静研判，没有误封可用出口',
        wrongTitle: '误判封门！天黑和下雨本身不是封门理由，确认无火无淹没应果断开启',
        basis:
          '夜间虽视线受限，但仔细透过观察窗可辨别：机翼完整且明显浮于水面之上，窗外没有火光、没有浓烟、没有海水漫过窗口下沿。',
        sopSteps:
          '夜间水上迫降极易因恐惧心理导致错误封门。确认翼面高于水线且无火情后，应果断开启翼上出口，并用坚定清晰的口令引导旅客有序登翼。',
      },
    },
    {
      id: 'ow_ditch_night_fire',
      shortTitle: '夜间海面 · 暗夜燃油起火',
      title: '情景 5：夜间水上迫降 + 海面燃油暗火与黑烟（严禁开门）',
      envTag: '夜间高危',
      expectedDecision: 'block',
      briefing:
        '夜间海面迫降停稳，客舱应急灯亮起，撤离警报响彻客舱。请立即检查窗外夜幕下的翼面与海面，防止遗漏暗火隐患！',
      photoScene: {
        theme: 'night_fire',
        waterSubmerged: false,
        seaFire: true,
        nightMode: true,
        rainMode: false,
        wingTiltDeg: 2,
      },
      loupes: [
        { title: '水线高度', sub: '水位虽低于机翼', status: 'ok', crop: 'water_night_low' },
        { title: '火情与浓烟', sub: '暗夜海面橙红火光映翼!', status: 'err', crop: 'sea_fire_night' },
        { title: '翼面与挂环', sub: '翼外火海阻断撤离路径', status: 'err', crop: 'wing_fire_night' },
        { title: '应急拉手盖', sub: '严禁开启·立刻封门!', status: 'err', crop: 'hatch_stop' },
      ],
      commandText: '出口不可用！外面水面起火！不要开门！往另一侧撤离！',
      commandEn: 'BLOCK EXIT! FIRE ON WATER! GO TO THE OTHER SIDE!',
      diagnosis: {
        correctTitle: '研判精准！敏锐识别夜间海面燃油火光，果断封锁高危出口',
        wrongTitle: '致命事故！夜间向燃油火海侧开启翼上出口，危及全舱人员生命！',
        basis:
          '夜幕中机翼外侧海面火光跳跃、倒映在机翼表面并伴随黑烟升腾，说明海面存在大面积燃油燃烧，绝对不可开启该出口。',
        sopSteps:
          '立即拦截出口排旅客，高喊封锁出口口令并迅速指挥向无火一侧的可用出口撤离。',
      },
    },
  ];

  ns.OVERWING_SCENARIOS = OVERWING_SCENARIOS;
})(window);
