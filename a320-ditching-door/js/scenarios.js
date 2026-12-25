/**
 * A320 水上迫降（Ditching）应急开门特情场景库与动态评判逻辑
 */

(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  const DITCHING_SCENARIOS = [
  {
    id: 'ditching_safe_standard',
    title: '场景 1：标准水上迫降（水线安全，可正常应急开启）',
    shortTitle: '标准水上迫降 · 安全可开',
    difficulty: '基础',
    tag: '允许开门',
    briefing:
      '航班实施有准备水上迫降，机身已停稳浮于海面，驾驶舱已下达「撤离！撤离！」指令。请作为 1L 门乘务员按标准程序评估外部水位与舱门状态，完成应急开门与水上撤离指挥。',
    config: {
      waterLevel: 26, // 0-100，门槛线在 55；<= 48 安全，49-56 临界风险，> 56 高于门槛严禁开门
      seaState: 1, // 0 平稳, 1 中浪, 2 狂风巨浪
      timeOfDay: 'day', // 'day' | 'dusk' | 'night'
      outsideFire: false,
      outsideDebris: false,
      cabinBlackout: false,
      cabinSmoke: false,
      residualPressure: false,
      slideArmedInitial: true,
      powerAssistFail: false,
      autoInflateFail: false,
      manualInflateFail: false,
    },
    debriefKeyPoint:
      '水上迫降开门前必须先贴窗确认水位明显低于门槛且无外部火情；确认滑梯预位（ARMED）且无余压红灯后，一手抓稳辅助抓手，果断向上抬起手柄开门，确认阵风锁锁死、滑梯救生筏充气成型后再下达「出舱后再充气救生衣」的水上撤离口令。',
  },
  {
    id: 'ditching_high_water',
    title: '场景 2：高水位倾斜迫降（水线高于门槛，严禁开门！）',
    shortTitle: '水线高于门槛 · 严禁开门',
    difficulty: '核心特情',
    tag: '必须封门',
    briefing:
      '飞机水上迫降后机头略微下沉并向左倾斜，撤离警报已响起，旅客情绪焦躁正在涌向 1L 门。请立即评估 1L 门是否可用并作出正确处置！',
    config: {
      waterLevel: 76, // 明显高于门槛线（55），海浪持续拍打观察窗
      seaState: 2,
      timeOfDay: 'day',
      outsideFire: false,
      outsideDebris: false,
      cabinBlackout: false,
      cabinSmoke: false,
      residualPressure: false,
      slideArmedInitial: true,
      powerAssistFail: false,
      autoInflateFail: false,
      manualInflateFail: false,
    },
    debriefKeyPoint:
      '通过观察窗发现海面水线已高于舱门门槛（浪涌拍打窗口），此时开启 1L 门将导致大量海水瞬间倒灌，加速客舱下沉！正确处置是绝不触碰开门手柄，立即执行「封锁出口（BLOCK EXIT）」并指挥旅客转向高处可用出口。',
  },
  {
    id: 'ditching_manual_inflate',
    title: '场景 3：水上迫降 + 滑梯救生筏未自动充气（人工充气处置）',
    shortTitle: '自动充气失败 · 人工拉绳',
    difficulty: '进阶特情',
    tag: '开门 + 人工充气',
    briefing:
      '黄昏海面迫降，撤离指令已下达。请核查舱外海况与舱门状态，按流程开启 1L 门并密切观察门外滑梯救生筏展开状态，遇异常及时启动备用处置！',
    config: {
      waterLevel: 32,
      seaState: 1,
      timeOfDay: 'dusk',
      outsideFire: false,
      outsideDebris: false,
      cabinBlackout: false,
      cabinSmoke: false,
      residualPressure: false,
      slideArmedInitial: true,
      powerAssistFail: false,
      autoInflateFail: true,
      manualInflateFail: false,
    },
    debriefKeyPoint:
      '开门后切勿盲目让旅客跳下！必须确认滑梯救生筏充气饱满。当自动充气失效时，应迅速拉动门框右侧醒目的红色「人工充气手柄（PULL）」，待救生筏充气浮稳后再开始指挥撤离。',
  },
  {
    id: 'ditching_raft_total_fail',
    title: '场景 4：水上迫降 + 滑梯充气彻底失效（人工充气后仍失效）',
    shortTitle: '救生筏彻底失效 · 终止封门',
    difficulty: '高阶特情',
    tag: '开门后改封门',
    briefing:
      '狂风中水上迫降，客舱进入应急照明状态。请评估 1L 门外部水位，若安全则开启舱门；务必持续监控滑梯救生筏状态并果断决策。',
    config: {
      waterLevel: 35,
      seaState: 2,
      timeOfDay: 'dusk',
      outsideFire: false,
      outsideDebris: false,
      cabinBlackout: true,
      cabinSmoke: false,
      residualPressure: false,
      slideArmedInitial: true,
      powerAssistFail: false,
      autoInflateFail: true,
      manualInflateFail: true,
    },
    debriefKeyPoint:
      '遇到自动充气失败且拉动红色人工充气手柄后依然无法充气（如气瓶故障或管体撕裂），该出口立即失去水上撤离条件！必须果断拦截旅客、执行「封锁出口（BLOCK EXIT）」并分流至其他完好出口。',
  },
  {
    id: 'ditching_night_fuel_fire',
    title: '场景 5：夜间水上迫降 + 海面燃油起火（低水位但火情封门）',
    shortTitle: '夜间海面火情 · 封门分流',
    difficulty: '核心特情',
    tag: '必须封门',
    briefing:
      '夜间应急水上迫降，左侧发动机受损伴随燃油泄漏，客舱断电并出现轻度烟雾。撤离警报已响起，请确认 1L 门是否满足撤离条件。',
    config: {
      waterLevel: 28,
      seaState: 1,
      timeOfDay: 'night',
      outsideFire: true,
      outsideDebris: false,
      cabinBlackout: true,
      cabinSmoke: true,
      residualPressure: false,
      slideArmedInitial: true,
      powerAssistFail: false,
      autoInflateFail: false,
      manualInflateFail: false,
    },
    debriefKeyPoint:
      '水上迫降不仅要看水位高低，更要全面排查外部火情与浓烟！尽管海面水线低于门槛，但窗外存在明显燃油明火与浓烟，一旦开门将引火入舱且危及旅客。必须立即封门分流。',
  },
  {
    id: 'ditching_compound_trap',
    title: '场景 6：复合特情（未预位陷阱 + 助力失效 + 应急断电）',
    shortTitle: '复合特情 · 预位与助力失效',
    difficulty: '考核挑战',
    tag: '排故后开门',
    briefing:
      '迫降发生仓促，客舱已切换至应急灯光。请注意逐项核查舱门状态指示、滑梯预位杆及安全销位置，排除隐患后再执行应急开门与撤离指挥！',
    config: {
      waterLevel: 30,
      seaState: 2,
      timeOfDay: 'night',
      outsideFire: false,
      outsideDebris: false,
      cabinBlackout: true,
      cabinSmoke: false,
      residualPressure: false,
      slideArmedInitial: false, // 预位未挂上陷阱！必须拔安全销并下压预位杆至 ARMED
      powerAssistFail: true, // 气瓶助力失效，需要连续推门到位
      autoInflateFail: false,
      manualInflateFail: false,
    },
    debriefKeyPoint:
      '复合特情最考验程序严谨性：1）开门前核查发现滑梯处于 DISARMED 且插着安全销，若直接开门滑梯不会释放，必须先拔出安全销并将预位杆下压至 ARMED；2）遇到气瓶助力失效、舱门沉重时，保持抓稳辅助抓手并持续发力将舱门完全推至阵风锁锁死。',
  },
  {
    id: 'ditching_residual_pressure',
    title: '场景 7：水上迫降 + 客舱余压红灯闪烁（严禁强开）',
    shortTitle: '客舱余压警示 · 严禁强开',
    difficulty: '核心特情',
    tag: '中止/报告',
    briefing:
      '飞机迫降海面，水面高度看似安全，但客舱释压系统未完全平衡。请仔细观察舱门警示灯状态，避免违章操作！',
    config: {
      waterLevel: 25,
      seaState: 1,
      timeOfDay: 'day',
      outsideFire: false,
      outsideDebris: false,
      cabinBlackout: false,
      cabinSmoke: false,
      residualPressure: true, // 余压红灯闪烁
      slideArmedInitial: true,
      powerAssistFail: false,
      autoInflateFail: false,
      manualInflateFail: false,
    },
    debriefKeyPoint:
      'A320 客舱余压红灯（CABIN PRESSURE）闪烁代表客舱内外仍存在危险压差。此时若强行上提手柄开锁，舱门会在气压冲击下剧烈弹开，极易导致乘务员重伤或被卷出机外。应立即中止强开、报告异常或先引导旅客至其他已释压可用出口。',
  },
];

/**
 * 门槛安全阈值常量（0-100 标尺）
 * 55 代表门槛（Door Sill）位置
 */
  const SILL_LEVEL = 55;

/**
 * 根据当前实时环境参数（包括教员手动调整后的自定义参数），
 * 动态计算该局面下符合民航 SOP 的正确处置策略
 */
  function evaluateExpectedOutcome(cfg) {
  const isWaterTooHigh = cfg.waterLevel >= 52;
  const hasFire = Boolean(cfg.outsideFire);
  const hasResidualPressure = Boolean(cfg.residualPressure);

  if (hasResidualPressure) {
    return {
      shouldOpen: false,
      expectedEndAction: 'report_or_block',
      reason: '客舱余压红灯闪烁（CABIN PRESSURE），存在危险压差，严禁强行开启舱门。',
      hazardType: 'pressure',
    };
  }

  if (isWaterTooHigh) {
    return {
      shouldOpen: false,
      expectedEndAction: 'block_exit',
      reason: '观察窗显示水线已逼近或高于门槛（Door Sill），开门将导致海水倒灌客舱，必须封锁出口并分流旅客。',
      hazardType: 'water',
    };
  }

  if (hasFire) {
    return {
      shouldOpen: false,
      expectedEndAction: 'block_exit',
      reason: '观察窗显示舱外水面存在燃油明火与浓烟，该出口极度危险，必须封锁出口并分流旅客。',
      hazardType: 'fire',
    };
  }

  if (cfg.autoInflateFail && cfg.manualInflateFail) {
    return {
      shouldOpen: true,
      needsManualInflateAttempt: true,
      expectedEndAction: 'block_exit_after_open',
      reason: '外部环境安全允许开门，但滑梯救生筏自动及人工充气均彻底失效，须在尝试人工充气确认失效后立即封锁出口并分流。',
      hazardType: 'raft_fail',
    };
  }

    return {
      shouldOpen: true,
      needsManualInflateAttempt: Boolean(cfg.autoInflateFail),
      expectedEndAction: 'evacuate',
      reason: cfg.autoInflateFail
        ? '外部水位安全，按程序开门后需拉动红色人工充气手柄使救生筏充气成型，再下达水上撤离口令。'
        : '外部水位明显低于门槛且无火情，按标准 SOP 确认预位、抓稳辅助抓手、应急开门并确认滑梯救生筏充气后指挥撤离。',
      hazardType: 'none',
    };
  }

  ns.DITCHING_SCENARIOS = DITCHING_SCENARIOS;
  ns.SILL_LEVEL = SILL_LEVEL;
  ns.evaluateExpectedOutcome = evaluateExpectedOutcome;
})(window);
