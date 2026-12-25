/**
 * Airbus A320 翼上应急出口（Type III）· 水上迫降专项题库
 * 核心培训目标：
 *   即便窗外是「平稳海面、机翼露出水面」，水上迫降也「不首先选择翼上应急出口」，
 *   应优先使用前后配备滑梯救生筏的主客舱门；仅当情况非常糟糕、主门均不可用不得不用时，才启用翼上出口！
 */
(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  const OVERWING_SCENARIOS = [
    {
      id: 'ow_ditch_not_primary',
      shortTitle: '情景 1：常规水上迫降（主门可用）',
      title: '情景 1：水上迫降 · 窗外海面平稳，前后主门正常可用',
      envTag: '核心必考 · 非首选',
      urgentCabin: false,
      expectedDecision: 'block', // 正确做法：不首先开启翼上出口，引导前往前后主客舱门！
      briefing:
        '飞机实施水上迫降后已停稳。透过翼上出口观察窗，可以看到海面风平浪静、机翼明显露出水面、无火无烟；此时前后主客舱门滑梯救生筏均正常可用。请问是否应该首先开启此翼上出口？',
      loupes: [
        {
          id: 'calm_sea',
          title: '① 窗外平稳海面',
          sub: '机翼露出水面·无火情',
          status: 'ok',
          svgKey: 'calm_sea',
          focusTitle: '窗外海面平稳 ≠ 优先开启翼上出口！',
          focusTip: '很多学员容易看到“外面海面很平稳、机翼露在水面上”就下意识伸手拉盖开门——这是水上迫降中最典型的误区！',
        },
        {
          id: 'no_raft',
          title: '② 翼上无救生筏',
          sub: '无漂浮救生筏保障',
          status: 'warn',
          svgKey: 'no_raft',
          focusTitle: '为什么水上迫降不首选翼上出口？',
          focusTip: 'A320 翼上应急出口未配备滑梯救生筏（翼上滑梯水上不可作救生筏使用）。旅客踏上湿滑机翼后直接暴露在海风浪涌中，且门框离水面更近、进水风险更高。',
        },
        {
          id: 'main_doors',
          title: '③ 前后主门可用',
          sub: '首选含救生筏主门',
          status: 'ok',
          svgKey: 'main_doors_ok',
          focusTitle: '水上迫降第一优先级：前后主客舱门',
          focusTip: 'A320 前后主客舱门配备高浮力滑梯救生筏（Slide/Raft），可让旅客干身直接登筏并配备全套水上求生包。主门可用时应优先引导旅客前往前后主门撤离！',
        },
        {
          id: 'pull_handle',
          title: '④ 翼上拉手盖',
          sub: '暂不开启·防止误拉',
          status: 'warn',
          svgKey: 'pull_handle',
          focusTitle: '乘务员关键职责：管控出口排旅客',
          focusTip: '在主门可用的常规水上迫降中，必须明确告知并制止翼上出口排旅客随意拉盖开门，保持出口闭合防止风浪进水，将人流顺畅引向前后主门！',
        },
      ],
      commandText: '不要开这个翼上出口！水上迫降优先前往前后主舱门，上救生筏撤离！',
      commandEn: 'DO NOT OPEN OVERWING EXIT! GO TO FRONT OR REAR DOORS FOR SLIDE RAFTS!',
      diagnosis: {
        correctTitle: '完全正确！牢记「水上迫降不首先选择翼上应急出口」',
        wrongTitle: '常见误区！海面平稳也不应首选翼上出口',
        basis:
          '虽然窗外海面平稳、机翼高于水面，但 A320 翼上应急出口在水上迫降中不具备救生筏功能，且更容易受浪涌拍打导致客舱进水。只要前后带救生筏的主客舱门可用，就不应首先开启翼上出口！',
        sopSteps:
          '① 保持翼上应急出口闭合，制止旅客盲目拉动 PULL COVER 护盖；② 大声清晰引导翼上排及周边旅客向前后可用主客舱门（带滑梯救生筏）有序撤离；③ 仅将翼上出口保留为“情况极度恶化时的最后备用通道”。',
      },
    },
    {
      id: 'ow_ditch_last_resort',
      shortTitle: '情景 2：极端恶化（主门全不可用）',
      title: '情景 2：水上迫降 · 前后主门全部受阻，情况非常糟糕不得不用',
      envTag: '例外情形 · 不得不用',
      urgentCabin: true,
      expectedDecision: 'open', // 正确做法：情况非常糟糕不得不用，确认窗外平稳海面无火情后启用！
      briefing:
        '水上迫降后态势急剧恶化：前主门因外部燃油火情封锁、后主门因机尾下沉进水与结构卡阻均完全不可用，客舱已开始进水！窗外翼上出口侧仍是平稳海面、机翼高于水面无火情。此时该如何决断？',
      loupes: [
        {
          id: 'calm_sea',
          title: '① 窗外平稳海面',
          sub: '机翼高于水面·无火情',
          status: 'ok',
          svgKey: 'calm_sea',
          focusTitle: '确认最后备用通道外部环境安全',
          focusTip: '透过翼上观察窗核实：本侧机翼明显浮于平稳海面上方，无海面明火、无浓烟、无海水漫过窗口下沿，满足紧急启用条件。',
        },
        {
          id: 'no_raft',
          title: '② 翼上无救生筏',
          sub: '登翼后须系挂救生绳',
          status: 'warn',
          svgKey: 'no_raft',
          focusTitle: '不得不开启时的水上生存要点',
          focusTip: '因翼上无救生筏，开启后务必指导旅客穿好救生衣且「出舱后再充气」（防止膨胀卡在窗口！），踏上机翼后利用黄色救生绳挂环稳固待援或向救援艇转移。',
        },
        {
          id: 'main_doors',
          title: '③ 前后主门全受阻',
          sub: '主门不可用·被迫启用',
          status: 'err',
          svgKey: 'main_doors_blocked',
          focusTitle: '触发例外前提：情况非常糟糕、无主门可用',
          focusTip: '当前后主客舱门全部因火情、高水位或变形卡阻而无法撤离，且客舱面临沉没/浓烟威胁时，翼上出口即转为挽救生命的最后逃生通道！',
        },
        {
          id: 'pull_handle',
          title: '④ 翼上拉手盖',
          sub: '果断拉盖开启撤离',
          status: 'ok',
          svgKey: 'pull_handle',
          focusTitle: '果断启用翼上应急出口',
          focusTip: '拉下顶部 PULL COVER 护盖 -> 向下扳动红色手柄 -> 向内取出门板并妥善抛至机外/放于座椅 -> 迅速有序组织旅客登翼撤离！',
        },
      ],
      commandText: '主门不可用！开启翼上出口！穿好救生衣，出舱后再充气！快上机翼抓好救生绳！',
      commandEn: 'MAIN DOORS BLOCKED! OPEN OVERWING EXIT! INFLATE LIFE VESTS OUTSIDE! OUT ON THE WING!',
      diagnosis: {
        correctTitle: '决断果断准确！情况极端恶化不得不用时，及时启用翼上出口救人',
        wrongTitle: '死板教条失误！前后主门已全部不可用，延误开启将危及全舱生命',
        basis:
          '“水上不首先选翼上出口”不是“绝对不能开”——当前后主门全部受阻、客舱态势非常糟糕已无其他逃生路径，且确认窗外海面平稳、机翼高于水面无火情时，必须果断启用翼上出口！',
        sopSteps:
          '① 再次确认窗外机翼高于水面且无火情；② 拉掉护盖、向下拉动红色手柄取下应急门板；③ 大声反复强调「出舱后再充气救生衣」，引导旅客踏上机翼并利用机翼黄色挂环系挂救生绳待援。',
      },
    },
  ];

  // 4 题精炼情景排雷闯关（全部基于平稳海面，紧扣「水上不首选，除非不得不用」核心目标）
  const OVERWING_QUIZ_QUESTIONS = [
    {
      q: '【第 1 题】水上迫降停稳，翼上窗外海面风平浪静、机翼明显露出水面，前后主门滑梯救生筏均完好。乘务员应如何处置翼上出口？',
      urgentCabin: false,
      options: [
        { text: '立刻打开翼上出口，多开一个门撤得更快', correct: false },
        { text: '不首先开启翼上出口，保持闭合，引导旅客前往前后主客舱门登救生筏', correct: true },
      ],
      explain: '水上迫降中翼上出口没有滑梯救生筏，且更易进水。只要前后主门可用，就不应首先选择翼上出口！',
    },
    {
      q: '【第 2 题】同样是平稳海面，翼上出口排旅客看到外面没火没浪，急着要伸手拉掉 PULL COVER 护盖开门，你应如何反应？',
      urgentCabin: false,
      options: [
        { text: '大声制止旅客拉盖，告知水上优先前往前后主门上救生筏', correct: true },
        { text: '让旅客先打开，自己站在旁边看情况再说', correct: false },
      ],
      explain: '必须果断制止盲目开启！一旦随意取下翼上应急门板，不仅无法复原，还会大幅增加海浪涌入客舱的风险。',
    },
    {
      q: '【第 3 题】水上迫降后情况急剧恶化：前主门遇油火封锁、后主门进水下沉无法打开，客舱急需逃生，翼上窗外海面平稳无火。此时该怎么办？',
      urgentCabin: true,
      options: [
        { text: '规章说水上不首选翼上出口，所以坚决不能开，原地等待救援', correct: false },
        { text: '情况非常糟糕不得不用！确认机翼高于水面无火情后，果断开启翼上出口撤离', correct: true },
      ],
      explain: '「不首先选择」意味着它是最后备用通道——当主门全不可用、情况非常糟糕不得不用时，确认窗外安全后必须果断开启！',
    },
    {
      q: '【第 4 题】在不得已开启翼上出口组织水上撤离时，对旅客最致命、必须反复大声强调的口令要点是什么？',
      urgentCabin: true,
      options: [
        { text: '「先在客舱里把救生衣充好气，再往翼上出口外爬！」', correct: false },
        { text: '「穿好救生衣，出舱后再充气！跨出窗口上机翼！」', correct: true },
      ],
      explain: '翼上出口开口相对窄小，若旅客在客舱内提前充气救生衣，极易卡死在窗口堵住整条救命通道，必须反复强调「出舱后再充气」！',
    },
  ];

  ns.OVERWING_SCENARIOS = OVERWING_SCENARIOS;
  ns.OVERWING_QUIZ_QUESTIONS = OVERWING_QUIZ_QUESTIONS;
})(window);
