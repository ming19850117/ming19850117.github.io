/**
 * 机型舱门配置注册表
 * 当前以 Airbus A320 1L 主客舱门为主，预留 B737 / C919 扩展结构
 */
(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  const AIRCRAFT_REGISTRY = {
  A320: {
    id: 'A320',
    name: 'Airbus A320-200',
    doorLabel: '1L 前主客舱门 (FWD L1)',
    status: 'ready',
    badge: '已就绪',
    handleAction: '向上抬起操作手柄至顶部',
    armingMechanism: 'lever_and_pin', // 预位杆 + 安全销
    slideType: '单通道滑梯救生筏 (Slide/Raft)',
    hasCabinPressureLight: true,
    hasSlideArmedLight: true,
    hasPowerAssist: true,
    sillHeightNote: '门槛基准线（Door Sill）：水面须明显低于门槛方可开启',
    commands: {
      evacuate: '解开安全带！穿好救生衣，出舱后再充气！上救生筏！',
      blockExit: '出口不可用！不要过来！转向其他出口！',
      reportAbnormal: '报告机长/乘务长！1L 门存在余压或机械异常，暂缓开启！',
    },
  },
  B737: {
    id: 'B737',
    name: 'Boeing 737 NG / MAX',
    doorLabel: '1L 主客舱门 (扩展预留)',
    status: 'planned',
    badge: '规划中',
    handleAction: '顺时针旋转大手柄 180° 并向外推开',
    armingMechanism: 'girt_bar_manual', // 地板人工挂接滑梯杆
    slideType: '撤离滑梯（水上迫降需注意各门配置差异）',
    hasCabinPressureLight: false,
    hasSlideArmedLight: false,
    hasPowerAssist: false,
    sillHeightNote: '检查地板 Girt Bar 挂接及观察窗水位高度',
    commands: {
      evacuate: '解开安全带！穿好救生衣，出舱后再充气！',
      blockExit: '出口不可用！转向翼上出口或后舱门！',
      reportAbnormal: '报告乘务长！1L 门状态异常！',
    },
  },
  C919: {
    id: 'C919',
    name: 'COMAC C919',
    doorLabel: 'L1 前登机门 (扩展预留)',
    status: 'planned',
    badge: '规划中',
    handleAction: '向上提拉应急手柄开启',
    armingMechanism: 'lever_and_pin',
    slideType: '双通道/单通道滑梯救生筏',
    hasCabinPressureLight: true,
    hasSlideArmedLight: true,
    hasPowerAssist: true,
    sillHeightNote: '观察窗核查水线与状态指示灯',
    commands: {
      evacuate: '解开安全带！穿好救生衣，出舱后再充气！上救生筏！',
      blockExit: '出口不可用！不要过来！转向其他出口！',
      reportAbnormal: '报告乘务长！L1 门状态异常！',
    },
  },
};

  const DEFAULT_AIRCRAFT_ID = 'A320';

  ns.AIRCRAFT_REGISTRY = AIRCRAFT_REGISTRY;
  ns.DEFAULT_AIRCRAFT_ID = DEFAULT_AIRCRAFT_ID;
})(window);
