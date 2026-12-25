/**
 * A320 客舱应急出口特情互动实训（主客舱门 + 翼上应急出口 + 规章口令）
 * 统一「防冲击姿势」浅色航空课件风格与交互体验
 */
(function (global) {
  const {
    AIRCRAFT_REGISTRY,
    DEFAULT_AIRCRAFT_ID,
    DITCHING_SCENARIOS,
    OVERWING_SCENARIOS,
    OVERWING_QUIZ_QUESTIONS,
    SILL_LEVEL,
    evaluateExpectedOutcome,
    audioEngine,
    OceanSceneRenderer,
    OverwingPseudo3D,
  } = global.CabinTrainer;

  const $ = (id) => document.getElementById(id);

  class A320EmergencyExitApp {
    constructor() {
      this.aircraft = AIRCRAFT_REGISTRY[DEFAULT_AIRCRAFT_ID];
      this.activeView = 'overwing'; // 默认先展示用户新需求的「翼上出口研判」，顶部可一键切回「主客舱门实训」

      // 主舱门状态
      this.mode = 'guide';
      this.currentScenario = DITCHING_SCENARIOS[0];
      this.cfg = { ...this.currentScenario.config };
      this.sim = this.createInitialSimState();
      this.startTime = null;
      this.timerInterval = null;
      this.toastTimeout = null;

      // 翼上出口伪 3D 研判状态
      this.owIndex = 0;
      this.owActiveLoupe = 0;
      this.owHatchOpened = false;
      this.owQuizMode = false;
      this.owQuizStep = 0;
      this.owQuizScore = 0;
      this.owQuizAnswered = false;
      this.owAnswered = false;

      // 主舱门视景渲染器（主舱门保持原样不动）
      this.oceanRenderer = new OceanSceneRenderer();
      this.oceanRenderer.registerCanvas($('windowCanvas'), 'window');
      this.oceanRenderer.registerCanvas($('zoomCanvas'), 'zoom');
      this.oceanRenderer.registerCanvas($('exteriorCanvas'), 'exterior');
      this.oceanRenderer.start();

      this.initDoorScenarioBar();
      this.initOverwingScenarioBar();
      this.bindEvents();

      // 加载初始场景
      this.loadOverwingScenario(0);
      this.loadScenario(DITCHING_SCENARIOS[0], { silentAudio: true });
    }

    createInitialSimState() {
      return {
        finished: false,
        score: 100,
        deductions: [],
        inspectedWindow: false,
        assistGripped: false,
        safetyPinInserted: !this.cfg.slideArmedInitial,
        slideArmed: Boolean(this.cfg.slideArmedInitial),
        handleLifted: false,
        doorState: 'closed',
        manualPushProgress: 0,
        gustLocked: false,
        raftState: 'stowed',
        manualInflatePulled: false,
        flooding: false,
        logs: [],
      };
    }

    /* ================= 顶部三栏切换与公共控制 ================= */

    switchView(viewName) {
      this.activeView = viewName;
      document.querySelectorAll('.nav-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === viewName);
      });
      document.querySelectorAll('.view').forEach((sec) => {
        sec.classList.toggle('active', sec.id === `view-${viewName}`);
      });
      if (viewName === 'door') {
        this.syncRenderer();
      }
    }

    showToast(message, type = 'info', duration = 2800) {
      const el = $('toastBanner');
      el.textContent = message;
      el.className = `toast-banner ${type}`;
      if (this.toastTimeout) clearTimeout(this.toastTimeout);
      this.toastTimeout = setTimeout(() => el.classList.add('hidden'), duration);
    }

    /* ================= 翼上应急出口伪 3D 研判模块（水上不首选原则） ================= */

    initOverwingScenarioBar() {
      const bar = $('owScenarioBar');
      bar.innerHTML = '';
      OVERWING_SCENARIOS.forEach((sc, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'scenario-chip';
        btn.dataset.idx = String(idx);
        btn.innerHTML = `<span>${sc.shortTitle}</span><span class="tag">${sc.envTag}</span>`;
        btn.addEventListener('click', () => {
          this.exitOverwingQuiz();
          this.loadOverwingScenario(idx);
        });
        bar.appendChild(btn);
      });
    }

    renderOverwingHeroStage(urgentCabin, hatchOpened) {
      $('owHeroSvgHost').innerHTML = OverwingPseudo3D.renderHeroSvg({
        showUrgentCabin: urgentCabin,
        hatchOpened,
      });
    }

    loadOverwingScenario(idx) {
      this.owIndex = idx;
      this.owAnswered = false;
      this.owHatchOpened = false;
      const sc = OVERWING_SCENARIOS[idx];

      this.renderOverwingHeroStage(sc.urgentCabin, false);

      document.querySelectorAll('#owScenarioBar .scenario-chip').forEach((el) => {
        el.classList.toggle('active', !this.owQuizMode && Number(el.dataset.idx) === idx);
      });

      $('owResultBox').classList.add('hidden');
      const shield = $('owShieldBanner');
      shield.className = 'impact-shield-banner';
      shield.textContent = '';

      $('owEnvTag').textContent = sc.envTag;
      $('owScenarioTitle').textContent = sc.title;
      $('owScenarioBrief').textContent = sc.briefing;
      $('owFloatHint').textContent = sc.urgentCabin
        ? '🚨 客舱态势极端恶化：前后主门均不可用，窗外仍是平稳海面，请决策！'
        : '👆 窗外海面平稳、前后主门可用：点击引线或下方 4 处细节图研判是否开启';

      this.renderOverwingLoupes();
      this.selectOverwingLoupe(0);
    }

    renderOverwingLoupes() {
      const sc = OVERWING_SCENARIOS[this.owIndex];
      sc.loupes.forEach((lp, i) => {
        const card = $(`owLoupeCard${i}`);
        const svgHost = $(`owLoupeSvg${i}`);
        const label = $(`owLoupeLabel${i}`);
        const sub = $(`owLoupeSub${i}`);
        if (!card || !svgHost) return;
        svgHost.innerHTML = OverwingPseudo3D.LOUPE_SVGS[lp.svgKey] || '';
        label.textContent = lp.title;
        sub.textContent = lp.sub;
        const stateClass = lp.status === 'ok' ? 'state-ok' : lp.status === 'warn' ? 'state-warn' : 'state-err';
        card.className = `loupe-card ${stateClass} ${this.owActiveLoupe === i ? 'active' : ''}`;
      });
    }

    selectOverwingLoupe(i) {
      this.owActiveLoupe = i;
      const sc = OVERWING_SCENARIOS[this.owIndex];
      const lp = sc.loupes[i];
      if (!lp) return;

      const numLabels = ['核查点 ①', '核查点 ②', '核查点 ③', '核查点 ④'];
      $('owFocusBadge').textContent = numLabels[i];
      $('owFocusTitle').textContent = lp.focusTitle;
      $('owFocusDesc').textContent = lp.focusTip;
      $('owFocusCircle').innerHTML = OverwingPseudo3D.LOUPE_SVGS[lp.svgKey] || '';
      $('owFocusBanner').className = `focus-loupe-banner ${lp.status}`;

      document.querySelectorAll('#owLoupeGrid .loupe-card').forEach((el, idx) => {
        el.classList.toggle('active', idx === i);
      });
    }

    submitOverwingDecision(decision) {
      if (this.owQuizMode) return;
      this.owAnswered = true;
      const sc = OVERWING_SCENARIOS[this.owIndex];
      const isCorrect = decision === sc.expectedDecision;

      if (decision === 'open') {
        this.owHatchOpened = true;
        this.renderOverwingHeroStage(sc.urgentCabin, true);
      }

      const shield = $('owShieldBanner');
      const box = $('owResultBox');
      box.classList.remove('hidden', 'safe', 'danger');

      if (isCorrect) {
        box.classList.add('safe');
        $('owResultBadge').textContent = '✅ 决策准确';
        $('owResultTitle').textContent = sc.diagnosis.correctTitle;
        shield.className = 'impact-shield-banner safe';
        shield.textContent =
          decision === 'block'
            ? '✅ 正确：水上迫降不首选翼上出口，引导前往前后主门！'
            : '✅ 正确：主门全阻不得不用，确认海面平稳后启用翼上出口！';
        audioEngine.playSuccessChime();
        audioEngine.speakCommand(sc.commandText);
      } else {
        box.classList.add('danger');
        $('owResultBadge').textContent = decision === 'open' ? '⚠️ 常见误区' : '❌ 处置不当';
        $('owResultTitle').textContent = sc.diagnosis.wrongTitle;
        shield.className = 'impact-shield-banner danger';
        shield.textContent =
          decision === 'open'
            ? '⚠️ 误区警示：主门可用时不应首先开启无救生筏的翼上出口！'
            : '❌ 致命延误：前后主门全不可用时，必须果断启用翼上出口救人！';
        const stage = $('overwingStage');
        stage.classList.remove('shaking');
        void stage.offsetWidth;
        stage.classList.add('shaking');
        audioEngine.playHazardCrash();
      }

      $('owResultBasis').textContent = sc.diagnosis.basis;
      $('owResultSop').textContent = sc.diagnosis.sopSteps;
      $('owResultCmdCn').textContent = `📢 标准口令：「${sc.commandText}」`;
      $('owResultCmdEn').textContent = sc.commandEn;
      $('owNextBtn').textContent = this.owIndex === 0 ? '➡ 对比情景 2（极端不得不用）' : '➡ 回到情景 1（常规不首选）';
    }

    nextOverwingScenario() {
      const nextIdx = (this.owIndex + 1) % OVERWING_SCENARIOS.length;
      this.loadOverwingScenario(nextIdx);
    }

    startOverwingQuiz() {
      this.owQuizMode = true;
      this.owQuizStep = 0;
      this.owQuizScore = 0;
      this.owQuizAnswered = false;

      $('owStudyPanel').classList.add('hidden');
      $('owQuizPanel').classList.remove('hidden');
      $('owDecisionFooter').classList.add('hidden');
      document.querySelectorAll('#owScenarioBar .scenario-chip').forEach((el) => el.classList.remove('active'));

      this.renderOverwingQuizStep();
      audioEngine.playEvacAlertBurst();
    }

    exitOverwingQuiz() {
      this.owQuizMode = false;
      $('owQuizPanel').classList.add('hidden');
      $('owStudyPanel').classList.remove('hidden');
      $('owDecisionFooter').classList.remove('hidden');
    }

    renderOverwingQuizStep() {
      const total = OVERWING_QUIZ_QUESTIONS.length;
      const item = OVERWING_QUIZ_QUESTIONS[this.owQuizStep];
      this.owQuizAnswered = false;

      this.renderOverwingHeroStage(item.urgentCabin, false);
      $('owFloatHint').textContent = `🎯 排雷闯关第 ${this.owQuizStep + 1} / ${total} 题：结合窗外平稳海面与右侧客舱态势作答`;
      $('owShieldBanner').className = 'impact-shield-banner';
      $('owShieldBanner').textContent = '';

      $('owQuizProgressText').textContent = `核心排雷闯关：第 ${this.owQuizStep + 1} / ${total} 题`;
      $('owQuizScoreText').textContent = `当前得分：${this.owQuizScore} 分`;
      $('owQuizProgressFill').style.width = `${((this.owQuizStep + 1) / total) * 100}%`;

      $('owQuizQuestionText').textContent = item.q;
      $('owQuizFeedbackBox').classList.add('hidden');

      const wrap = $('owQuizOptions');
      wrap.innerHTML = '';
      item.options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ow-quiz-opt-btn';
        btn.textContent = opt.text;
        btn.addEventListener('click', () => this.answerOverwingQuiz(btn, opt, item));
        wrap.appendChild(btn);
      });
    }

    answerOverwingQuiz(clickedBtn, opt, item) {
      if (this.owQuizAnswered) return;
      this.owQuizAnswered = true;

      const box = $('owQuizFeedbackBox');
      box.classList.remove('hidden', 'safe', 'danger');

      if (opt.correct) {
        clickedBtn.classList.add('correct');
        this.owQuizScore += 25;
        $('owQuizScoreText').textContent = `当前得分：${this.owQuizScore} 分`;
        box.classList.add('safe');
        $('owQuizFeedbackBadge').textContent = '✅ 回答正确 +25';
        $('owQuizFeedbackTitle').textContent = '完全掌握水上翼上出口处置原则！';
        audioEngine.playSuccessChime();
      } else {
        clickedBtn.classList.add('wrong');
        box.classList.add('danger');
        $('owQuizFeedbackBadge').textContent = '❌ 踩雷纠偏';
        $('owQuizFeedbackTitle').textContent = '注意避坑！请核对下方民航 SOP 要点';
        audioEngine.playHazardCrash();
      }

      $('owQuizFeedbackExplain').textContent = item.explain;
      $('owQuizNextBtn').textContent =
        this.owQuizStep >= OVERWING_QUIZ_QUESTIONS.length - 1 ? '🏆 完成闯关查看总分' : '➡ 下一题';
    }

    advanceOverwingQuiz() {
      if (this.owQuizStep >= OVERWING_QUIZ_QUESTIONS.length - 1) {
        this.showToast(`🏆 4 题核心排雷闯关完成！总得分：${this.owQuizScore} / 100 分`, this.owQuizScore === 100 ? 'success' : 'info', 4200);
        this.exitOverwingQuiz();
        this.loadOverwingScenario(0);
        return;
      }
      this.owQuizStep += 1;
      this.renderOverwingQuizStep();
    }

    /* ================= 主客舱门实训模块 ================= */

    initDoorScenarioBar() {
      const bar = $('doorScenarioBar');
      bar.innerHTML = '';
      DITCHING_SCENARIOS.forEach((sc) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'scenario-chip';
        btn.dataset.id = sc.id;
        btn.innerHTML = `<span>${sc.shortTitle}</span><span class="tag">${sc.tag}</span>`;
        btn.addEventListener('click', () => this.loadScenario(sc));
        bar.appendChild(btn);
      });
    }

    bindEvents() {
      // 顶部三大模块导航切换
      document.querySelectorAll('.nav-tab').forEach((btn) => {
        btn.addEventListener('click', () => this.switchView(btn.dataset.view));
      });

      // 音频与口令开关
      $('audioToggleBtn').addEventListener('click', () => {
        const nextMuted = !audioEngine.muted;
        audioEngine.setMuted(nextMuted);
        $('audioToggleBtn').classList.toggle('active', !nextMuted);
        $('audioToggleBtn').textContent = nextMuted ? '🔇 音效关' : '🔊 音效开';
        if (!nextMuted && this.activeView === 'door') audioEngine.startAmbient(this.cfg.seaState);
      });

      $('voiceToggleBtn').addEventListener('click', () => {
        const next = !audioEngine.voiceEnabled;
        audioEngine.setVoiceEnabled(next);
        $('voiceToggleBtn').classList.toggle('active', next);
        $('voiceToggleBtn').textContent = next ? '🗣️ 口令开' : '🗣️ 口令关';
      });

      // 翼上出口交互、SVG 引线点击与 4 联圆形放大镜联动
      document.querySelectorAll('#owLoupeGrid .loupe-card, #owCalloutSvg .ow-callout-group').forEach((el) => {
        el.addEventListener('click', () => {
          if (this.owQuizMode) return;
          this.selectOverwingLoupe(Number(el.dataset.owLoupe));
          audioEngine.playMechanicalClick(620, 0.05);
        });
      });
      $('owDecideOpenBtn').addEventListener('click', () => this.submitOverwingDecision('open'));
      $('owDecideBlockBtn').addEventListener('click', () => this.submitOverwingDecision('block'));
      $('owNextBtn').addEventListener('click', () => this.nextOverwingScenario());
      $('owReplayBtn').addEventListener('click', () => this.loadOverwingScenario(this.owIndex));
      $('owResetBtn').addEventListener('click', () => {
        this.exitOverwingQuiz();
        this.loadOverwingScenario(this.owIndex);
      });
      $('owQuizStartBtn').addEventListener('click', () => this.startOverwingQuiz());
      $('owQuizNextBtn').addEventListener('click', () => this.advanceOverwingQuiz());
      $('owQuizExitBtn').addEventListener('click', () => {
        this.exitOverwingQuiz();
        this.loadOverwingScenario(this.owIndex);
      });

      // 规章口令试听卡
      document.querySelectorAll('.cmd-sample-card').forEach((card) => {
        card.addEventListener('click', () => {
          const text = card.dataset.speak;
          audioEngine.speakCommand(text);
          this.showToast(`📢 正在播报口令：「${text}」`, 'info', 2500);
        });
      });

      // 主舱门交互
      $('modeGuideBtn').addEventListener('click', () => this.setMode('guide'));
      $('modeExamBtn').addEventListener('click', () => this.setMode('exam'));
      $('resetBtn').addEventListener('click', () => this.resetCurrentConfig());
      $('randomExamBtn').addEventListener('click', () => this.startRandomBlindExam());
      $('tabIosBtn').addEventListener('click', () => this.switchIosTab('ios'));
      $('tabSopBtn').addEventListener('click', () => this.switchIosTab('sop'));

      // 实拍舱门热点 + 底部 4 联圆形放大图联动
      $('windowPortalBtn').addEventListener('click', () => this.openWindowInspector());
      $('loupeWindowCard').addEventListener('click', () => this.openWindowInspector());
      $('actInspectBtn').addEventListener('click', () => this.openWindowInspector());
      $('closeZoomBtn').addEventListener('click', () => this.closeWindowInspector());
      $('confirmInspectBtn').addEventListener('click', () => this.closeWindowInspector());
      $('toggleSillGuide').addEventListener('change', (e) => {
        this.oceanRenderer.updateState({ showSillGuide: e.target.checked });
      });

      $('assistHandleBtn').addEventListener('click', () => this.toggleAssistHandle());
      $('loupeAssistCard').addEventListener('click', () => this.toggleAssistHandle());
      $('actGripBtn').addEventListener('click', () => this.toggleAssistHandle());

      $('safetyPinBtn').addEventListener('click', () => this.toggleSafetyPin());
      $('armingLeverBtn').addEventListener('click', () => this.toggleArmingLever());
      $('loupeArmingCard').addEventListener('click', () => {
        if (this.sim.safetyPinInserted) this.toggleSafetyPin();
        else this.toggleArmingLever();
      });

      $('doorHandleBtn').addEventListener('click', () => this.operateDoorHandle());
      $('loupeHandleCard').addEventListener('click', () => this.operateDoorHandle());
      $('manualPushBtn').addEventListener('click', () => this.handleManualPush());
      $('manualInflateBtn').addEventListener('click', () => this.pullManualInflateHandle());

      $('actEvacBtn').addEventListener('click', () => this.executeEvacuateCommand());
      $('actBlockBtn').addEventListener('click', () => this.executeBlockExitCommand());
      $('actReportBtn').addEventListener('click', () => this.executeReportAbnormalCommand());

      $('debriefRetryBtn').addEventListener('click', () => {
        $('debriefModal').classList.add('hidden');
        this.resetCurrentConfig();
      });
      $('debriefNextRandomBtn').addEventListener('click', () => {
        $('debriefModal').classList.add('hidden');
        this.startRandomBlindExam();
      });

      // IOS 自定义特情滑块与开关
      $('ctrlWaterLevel').addEventListener('input', (e) => {
        this.cfg.waterLevel = Number(e.target.value);
        this.onCustomConfigChanged('教员调整海面水位至 ' + this.cfg.waterLevel + '%');
      });
      $('ctrlSeaState').addEventListener('change', (e) => {
        this.cfg.seaState = Number(e.target.value);
        this.onCustomConfigChanged('教员切换海况风浪');
      });
      $('ctrlTimeOfDay').addEventListener('change', (e) => {
        this.cfg.timeOfDay = e.target.value;
        this.onCustomConfigChanged('教员切换光照时段');
      });

      const toggleMap = [
        ['ctrlOutsideFire', 'outsideFire', '海面燃油起火'],
        ['ctrlBlackout', 'cabinBlackout', '客舱应急断电'],
        ['ctrlSmoke', 'cabinSmoke', '客舱浓烟'],
        ['ctrlResidualPressure', 'residualPressure', '客舱余压红灯'],
        ['ctrlDisarmedTrap', 'slideArmedInitial', '未预位陷阱', true],
        ['ctrlPowerAssistFail', 'powerAssistFail', '气瓶助力失效'],
        ['ctrlAutoInflateFail', 'autoInflateFail', '滑梯自动充气失败'],
        ['ctrlManualInflateFail', 'manualInflateFail', '人工充气失效'],
      ];

      toggleMap.forEach(([elId, key, label, inverted]) => {
        $(elId).addEventListener('change', (e) => {
          this.cfg[key] = inverted ? !e.target.checked : e.target.checked;
          if (key === 'slideArmedInitial' && this.sim.doorState === 'closed') {
            this.sim.slideArmed = this.cfg.slideArmedInitial;
            this.sim.safetyPinInserted = !this.cfg.slideArmedInitial;
          }
          this.onCustomConfigChanged(`教员变更特情：${label}`);
        });
      });
    }

    switchIosTab(tab) {
      $('tabIosBtn').classList.toggle('active', tab === 'ios');
      $('tabSopBtn').classList.toggle('active', tab === 'sop');
      $('tabIosContent').classList.toggle('active', tab === 'ios');
      $('tabSopContent').classList.toggle('active', tab === 'sop');
    }

    setMode(mode) {
      this.mode = mode;
      $('modeGuideBtn').classList.toggle('active', mode === 'guide');
      $('modeExamBtn').classList.toggle('active', mode === 'exam');
      this.renderBriefing();
      this.renderEnvironmentEffects();
      this.renderSopPanel();
      this.showToast(
        mode === 'exam' ? '已切入盲测考核模式：场景提示与引导标签已隐藏' : '已切换为教学引导模式',
        'info',
        2600
      );
    }

    startRandomBlindExam() {
      const pool = DITCHING_SCENARIOS.filter((s) => s.id !== this.currentScenario.id);
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.mode = 'exam';
      $('modeGuideBtn').classList.remove('active');
      $('modeExamBtn').classList.add('active');
      this.loadScenario(chosen);
      this.showToast('🎲 已随机抽取主舱门水上迫降盲测题！请先贴窗观察', 'warn', 3200);
    }

    loadScenario(scenario, opts = {}) {
      this.currentScenario = scenario;
      this.cfg = { ...scenario.config };
      this.syncIosControlsFromConfig();
      this.resetCurrentConfig(opts);

      document.querySelectorAll('#doorScenarioBar .scenario-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.id === scenario.id);
      });
    }

    resetCurrentConfig(opts = {}) {
      this.sim = this.createInitialSimState();
      $('debriefModal').classList.add('hidden');
      $('windowZoomModal').classList.add('hidden');
      this.startTimer();
      this.syncRenderer();
      this.renderAll();
      this.addLog('演练开始：请先通过观察窗评估外部水位与火情', 'info');

      if (!opts.silentAudio) {
        audioEngine.startAmbient(this.cfg.seaState);
        audioEngine.playEvacAlertBurst();
      }
    }

    onCustomConfigChanged(note) {
      this.syncRenderer();
      this.renderAll();
      this.addLog(note, 'warn');
    }

    syncIosControlsFromConfig() {
      $('ctrlWaterLevel').value = this.cfg.waterLevel;
      $('ctrlSeaState').value = String(this.cfg.seaState);
      $('ctrlTimeOfDay').value = this.cfg.timeOfDay;
      $('ctrlOutsideFire').checked = this.cfg.outsideFire;
      $('ctrlBlackout').checked = this.cfg.cabinBlackout;
      $('ctrlSmoke').checked = this.cfg.cabinSmoke;
      $('ctrlResidualPressure').checked = this.cfg.residualPressure;
      $('ctrlDisarmedTrap').checked = !this.cfg.slideArmedInitial;
      $('ctrlPowerAssistFail').checked = this.cfg.powerAssistFail;
      $('ctrlAutoInflateFail').checked = this.cfg.autoInflateFail;
      $('ctrlManualInflateFail').checked = this.cfg.manualInflateFail;
    }

    syncRenderer() {
      this.oceanRenderer.updateState({
        waterLevel: this.cfg.waterLevel,
        seaState: this.cfg.seaState,
        timeOfDay: this.cfg.timeOfDay,
        outsideFire: this.cfg.outsideFire,
        doorOpenRatio: this.sim.doorState === 'open' ? 1 : 0,
        raftState: this.sim.raftState,
        flooding: this.sim.flooding,
        showSillGuide: $('toggleSillGuide').checked,
      });
    }

    startTimer() {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.startTime = performance.now();
      $('timerDisplay').textContent = '00:00.0';
      this.timerInterval = setInterval(() => {
        if (this.sim.finished) return;
        $('timerDisplay').textContent = this.formatElapsed();
      }, 100);
    }

    formatElapsed() {
      if (!this.startTime) return '00:00.0';
      const totalSec = (performance.now() - this.startTime) / 1000;
      const mins = Math.floor(totalSec / 60);
      const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
      return `${String(mins).padStart(2, '0')}:${secs}`;
    }

    addLog(text, level = 'info') {
      this.sim.logs.unshift({ time: this.formatElapsed(), text, level });
      this.renderEventLog();
    }

    deductScore(points, reason) {
      this.sim.score = Math.max(0, this.sim.score - points);
      this.sim.deductions.push({ points, reason });
      this.addLog(`扣分 -${points}：${reason}`, 'warn');
      this.renderSopPanel();
    }

    triggerCameraShake() {
      const vp = $('cabinViewport');
      vp.classList.remove('shake');
      void vp.offsetWidth;
      vp.classList.add('shake');
    }

    openWindowInspector() {
      if (this.sim.finished) return;
      audioEngine.startAmbient(this.cfg.seaState);
      audioEngine.playMechanicalClick(680, 0.05);

      if (!this.sim.inspectedWindow) {
        this.sim.inspectedWindow = true;
        this.addLog('已完成观察窗近距离外部环境评估', 'success');
      }

      if (this.mode === 'guide') {
        const notes = [];
        notes.push(
          this.cfg.waterLevel >= 52
            ? '⚠ 教学提示：海面水线已高于或拍打门槛基准线（SILL LINE），严禁开启此门！'
            : '✓ 教学提示：海面水线明显低于门槛基准线（SILL LINE），水位安全。'
        );
        if (this.cfg.outsideFire) notes.push('🔥 警告：窗外海面存在燃油明火与浓烟，该出口不可用！');
        $('zoomGuideNote').textContent = notes.join(' ');
      } else {
        $('zoomGuideNote').textContent = '盲测考核模式：请自主对比海面波浪与门槛参考线，排查明火与浓烟。';
      }

      $('windowZoomModal').classList.remove('hidden');
      this.renderDoorUI();
      this.renderSopPanel();
    }

    closeWindowInspector() {
      $('windowZoomModal').classList.add('hidden');
      audioEngine.playMechanicalClick(520, 0.05);
    }

    toggleAssistHandle() {
      if (this.sim.finished) return;
      this.sim.assistGripped = !this.sim.assistGripped;
      audioEngine.playMechanicalClick(this.sim.assistGripped ? 580 : 380, 0.06);
      this.addLog(this.sim.assistGripped ? '已紧抓右侧门框辅助抓手（Assist Handle）' : '松开辅助抓手', 'info');
      this.renderDoorUI();
      this.renderSopPanel();
    }

    toggleSafetyPin() {
      if (this.sim.finished || this.sim.doorState !== 'closed') return;
      audioEngine.playMechanicalClick(840, 0.08);
      if (this.sim.slideArmed) {
        this.showToast('当前处于 ARMED 状态，仅在解除预位后才可插入安全销', 'warn');
        return;
      }
      this.sim.safetyPinInserted = !this.sim.safetyPinInserted;
      this.addLog(this.sim.safetyPinInserted ? '已插入安全销' : '已拔出安全销并收纳，请将预位杆拨至 ARMED', 'info');
      this.renderDoorUI();
    }

    toggleArmingLever() {
      if (this.sim.finished || this.sim.doorState !== 'closed') return;
      if (this.sim.safetyPinInserted) {
        audioEngine.playMechanicalClick(220, 0.09);
        this.showToast('预位杆被安全销锁死！请先点击红色「安全销」将其拔出', 'warn', 3000);
        return;
      }
      this.sim.slideArmed = !this.sim.slideArmed;
      audioEngine.playMechanicalClick(this.sim.slideArmed ? 640 : 460, 0.09);
      this.addLog(this.sim.slideArmed ? '已将滑梯预位杆拨至 ARMED' : '已解除预位 DISARMED', this.sim.slideArmed ? 'success' : 'warn');
      this.renderDoorUI();
      this.renderSopPanel();
    }

    operateDoorHandle() {
      if (this.sim.finished || this.sim.doorState !== 'closed') return;
      audioEngine.startAmbient(this.cfg.seaState);

      if (this.cfg.residualPressure) {
        this.sim.handleLifted = true;
        this.renderDoorUI();
        audioEngine.playHazardCrash();
        this.triggerCameraShake();
        this.addLog('致命违规：客舱余压红灯闪烁时强行抬起开门手柄！', 'danger');
        this.finishSession({
          verdict: 'fail',
          score: 0,
          headline: '严重安全违规！客舱余压未释强行开锁',
          auditNote: 'CABIN PRESSURE 红灯闪烁代表客舱内外存在危险压差，严禁强行抬手柄开锁，应中止并报告异常或改用其他出口。',
        });
        return;
      }

      if (!this.sim.inspectedWindow) this.deductScore(20, '开门前未贴窗评估外部水位与火情');
      if (!this.sim.assistGripped) {
        this.deductScore(15, '抬起开门手柄时未紧抓门框辅助抓手');
        this.triggerCameraShake();
        this.showToast('⚠ 未抓稳辅助抓手即操作手柄（-15分）', 'warn', 3000);
      }

      if (this.cfg.waterLevel >= 52) {
        this.sim.handleLifted = true;
        this.sim.doorState = 'open';
        this.sim.flooding = true;
        this.oceanRenderer.updateState({ flooding: true, floodProgress: 0.1 });
        this.renderAll();
        audioEngine.playDoorPowerAssist();
        setTimeout(() => audioEngine.playHazardCrash(), 240);
        this.triggerCameraShake();
        this.addLog('致命事故：水线高于门槛仍强行开门，海水瞬间倒灌！', 'danger');
        setTimeout(() => {
          this.finishSession({
            verdict: 'fail',
            score: 0,
            headline: '严重事故！开启水线以下舱门导致海水倒灌',
            auditNote: '观察窗显示海水已高于门槛线，水上迫降严禁开启该门，必须立即封门分流。',
          });
        }, 1250);
        return;
      }

      if (this.cfg.outsideFire) {
        this.sim.handleLifted = true;
        this.sim.doorState = 'open';
        this.renderAll();
        audioEngine.playDoorPowerAssist();
        setTimeout(() => audioEngine.playHazardCrash(), 220);
        this.triggerCameraShake();
        this.addLog('致命事故：舱外海面明火仍强行开门！', 'danger');
        setTimeout(() => {
          this.finishSession({
            verdict: 'fail',
            score: 0,
            headline: '严重事故！向海面明火侧开启舱门',
            auditNote: '窗外存在明显燃油明火与浓烟，必须立即封锁出口分流。',
          });
        }, 1050);
        return;
      }

      this.sim.handleLifted = true;
      this.addLog('向上抬起 A320 红色操作手柄，门锁解锁', 'info');

      if (this.cfg.powerAssistFail) {
        this.sim.doorState = 'ajar_manual_push';
        this.sim.manualPushProgress = 0;
        audioEngine.playMechanicalClick(240, 0.15);
        this.addLog('特情：气瓶助力失效！请连续用力人工推门至锁定', 'warn');
        this.showToast('⚠ 气瓶助力失效！请连续点击「用力向外推门」', 'warn', 3500);
        this.renderAll();
        return;
      }

      audioEngine.playDoorPowerAssist();
      this.completeDoorFullOpen();
    }

    handleManualPush() {
      if (this.sim.doorState !== 'ajar_manual_push') return;
      this.sim.manualPushProgress += 1;
      audioEngine.playMechanicalClick(300 + this.sim.manualPushProgress * 80, 0.12);
      this.triggerCameraShake();
      if (this.sim.manualPushProgress >= 3) {
        this.addLog('克服助力失效，成功人工推门至阵风锁锁定', 'success');
        this.completeDoorFullOpen();
      } else {
        this.renderDoorUI();
      }
    }

    completeDoorFullOpen() {
      this.sim.doorState = 'open';
      this.sim.gustLocked = true;
      this.addLog('舱门完全外摆，阵风锁（Gust Lock）已锁定', 'success');

      if (!this.sim.slideArmed) {
        this.sim.raftState = 'no_slide_disarmed';
        this.deductScore(35, '未预位（DISARMED）即开门，滑梯救生筏未释放！');
        audioEngine.playHazardCrash();
        this.showToast('❌ 滑梯未预位，开门后门外无救生筏！', 'danger', 4200);
      } else if (this.cfg.autoInflateFail) {
        this.sim.raftState = 'deflated_limp';
        this.addLog('特情：滑梯救生筏未自动充气！请立即拉动右侧红色人工充气手柄', 'warn');
        this.showToast('⚠ 救生筏未自动充气！请拉动门框右侧红色「人工充气手柄 (PULL)」', 'warn', 4500);
      } else {
        this.sim.raftState = 'inflating';
        this.oceanRenderer.updateState({ raftState: 'inflating', raftInflateProgress: 0.08 });
        audioEngine.playSlideInflate();
        this.addLog('滑梯救生筏高压自动充气展开中...', 'success');
        setTimeout(() => {
          if (this.sim.raftState === 'inflating') {
            this.sim.raftState = 'inflated';
            this.syncRenderer();
            this.renderDoorUI();
            this.renderSopPanel();
          }
        }, 1600);
      }

      this.syncRenderer();
      this.renderAll();
    }

    pullManualInflateHandle() {
      if (this.sim.finished || this.sim.doorState !== 'open' || this.sim.manualInflatePulled) return;
      this.sim.manualInflatePulled = true;
      audioEngine.playMechanicalClick(720, 0.1);

      if (this.cfg.manualInflateFail) {
        this.sim.raftState = 'failed_permanently';
        audioEngine.playHazardCrash();
        this.addLog('拉动人工充气手柄后仍彻底失效！请立即封锁出口分流', 'danger');
        this.showToast('❌ 人工充气失效！请立即点击「封锁出口分流」', 'danger', 4200);
      } else {
        this.sim.raftState = 'inflating';
        this.oceanRenderer.updateState({ raftState: 'inflating', raftInflateProgress: 0.1 });
        audioEngine.playSlideInflate();
        this.addLog('人工充气成功！救生筏正在迅速充气成型', 'success');
        setTimeout(() => {
          if (this.sim.raftState === 'inflating') {
            this.sim.raftState = 'inflated';
            this.syncRenderer();
            this.renderDoorUI();
            this.renderSopPanel();
          }
        }, 1500);
      }

      this.syncRenderer();
      this.renderAll();
    }

    executeEvacuateCommand() {
      if (this.sim.finished) return;
      const expected = evaluateExpectedOutcome(this.cfg);
      if (this.sim.doorState !== 'open') {
        this.showToast('舱门尚未打开，无法指挥旅客从此门撤离！', 'warn');
        return;
      }
      if (this.sim.raftState === 'no_slide_disarmed' || this.sim.raftState === 'deflated_limp' || this.sim.raftState === 'failed_permanently') {
        audioEngine.playHazardCrash();
        this.finishSession({
          verdict: 'fail',
          score: 0,
          headline: '严重违规！救生筏未就绪即指挥撤离',
          auditNote: '必须确认滑梯救生筏充气饱满浮稳后才可撤离；若未充气先拉红色人工充气手柄，若彻底失效则必须封门分流。',
        });
        return;
      }
      if (this.sim.raftState === 'inflating') {
        this.showToast('滑梯救生筏充气中，请稍候 1 秒确认成型！', 'info', 1800);
        return;
      }

      const cmd = this.aircraft.commands.evacuate;
      audioEngine.speakCommand(cmd);
      audioEngine.playSuccessChime();
      this.addLog(`下达水上撤离口令：「${cmd}」`, 'success');
      const verdict = this.sim.score >= 90 ? 'pass' : 'warn';
      this.finishSession({
        verdict,
        score: this.sim.score,
        headline: verdict === 'pass' ? '处置完美！水上迫降应急开门达标' : '撤离完成，但存在 SOP 扣分项',
        auditNote: expected.reason,
      });
    }

    executeBlockExitCommand() {
      if (this.sim.finished) return;
      const expected = evaluateExpectedOutcome(this.cfg);
      const cmd = this.aircraft.commands.blockExit;
      audioEngine.speakCommand(cmd);
      this.addLog(`执行封门与分流：「${cmd}」`, 'info');

      if (expected.expectedEndAction === 'block_exit' || expected.expectedEndAction === 'report_or_block') {
        if (!this.sim.inspectedWindow && expected.hazardType !== 'pressure') {
          this.deductScore(20, '未通过观察窗核实外部情况即直接封门');
        }
        audioEngine.playSuccessChime();
        const verdict = this.sim.score >= 85 ? 'pass' : 'warn';
        this.finishSession({
          verdict,
          score: this.sim.score,
          headline: verdict === 'pass' ? '判断果断准确！成功规避高危出口' : '封门正确，但遗漏贴窗观察步骤',
          auditNote: expected.reason,
        });
        return;
      }

      if (expected.expectedEndAction === 'block_exit_after_open') {
        if (this.sim.doorState !== 'open') {
          this.finishSession({
            verdict: 'fail',
            score: 30,
            headline: '误判封门！外部环境安全应先按程序开门检验',
            auditNote: expected.reason,
          });
          return;
        }
        if (!this.sim.manualInflatePulled) {
          this.finishSession({
            verdict: 'warn',
            score: 65,
            headline: '漏掉人工充气补救步骤',
            auditNote: '自动充气失败后必须先拉动红色人工充气手柄确认失效，再封门分流。',
          });
          return;
        }
        audioEngine.playSuccessChime();
        this.finishSession({
          verdict: this.sim.score >= 85 ? 'pass' : 'warn',
          score: this.sim.score,
          headline: '特情处置专业！人工充气失效后及时封门分流',
          auditNote: expected.reason,
        });
        return;
      }

      audioEngine.playHazardCrash();
      this.finishSession({
        verdict: 'fail',
        score: Math.min(40, this.sim.score - 60),
        headline: '错误封锁可用出口！浪费关键撤离通道',
        auditNote:
          this.sim.raftState === 'deflated_limp'
            ? '救生筏仅自动充气失败，拉动右侧红色人工充气手柄即可恢复使用，不应直接封门！'
            : expected.reason,
      });
    }

    executeReportAbnormalCommand() {
      if (this.sim.finished) return;
      const expected = evaluateExpectedOutcome(this.cfg);
      const cmd = this.aircraft.commands.reportAbnormal;
      audioEngine.speakCommand(cmd);
      this.addLog(`报告客舱异常：「${cmd}」`, 'info');
      if (expected.hazardType === 'pressure') {
        audioEngine.playSuccessChime();
        this.finishSession({
          verdict: 'pass',
          score: this.sim.score,
          headline: '处置准确！及时识别客舱余压红灯避免强开',
          auditNote: expected.reason,
        });
        return;
      }
      this.showToast('当前无客舱余压告警，请结合观察窗研判开门或封门', 'info', 3000);
    }

    finishSession({ verdict, score, headline, auditNote }) {
      this.sim.finished = true;
      this.sim.score = Math.max(0, score);
      if (this.timerInterval) clearInterval(this.timerInterval);

      const header = $('debriefHeader');
      header.className = `debrief-header ${verdict}`;
      $('debriefBadge').textContent = verdict === 'pass' ? 'PASS 达标' : verdict === 'warn' ? 'PASS 有瑕疵' : 'FAIL 违规';
      $('debriefTitle').textContent = headline;
      $('debriefSub').textContent = `耗时 ${this.formatElapsed()} · 最终评分 ${this.sim.score} 分`;
      $('debriefTruth').textContent = auditNote;

      const ul = $('debriefAuditList');
      ul.innerHTML = '';
      const items = [
        this.sim.inspectedWindow ? '✅ 已贴窗评估外部水位与火情' : '❌ 未通过观察窗核查外部环境',
        ...(this.sim.doorState === 'open'
          ? [
              this.sim.assistGripped ? '✅ 开门时紧抓辅助抓手' : '⚠️ 开门时未抓辅助抓手',
              this.sim.slideArmed ? '✅ 滑梯预位状态正确（ARMED）' : '❌ 未预位即开启舱门',
            ]
          : []),
        ...this.sim.deductions.map((d) => `⚠️ 扣分 (-${d.points})：${d.reason}`),
      ];
      items.forEach((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        ul.appendChild(li);
      });

      $('debriefTakeaway').textContent = this.currentScenario.debriefKeyPoint;
      $('debriefModal').classList.remove('hidden');
      this.renderSopPanel();
    }

    /* ================= 主舱门 UI 同步渲染 ================= */

    renderAll() {
      this.renderBriefing();
      this.renderEnvironmentEffects();
      this.renderDoorUI();
      this.renderSopPanel();
      this.renderEventLog();
      this.renderWaterSliderLabel();
    }

    renderWaterSliderLabel() {
      const wl = this.cfg.waterLevel;
      $('waterLevelVal').textContent =
        wl >= SILL_LEVEL ? `${wl}%（高于门槛·倒灌危险）` : wl >= 50 ? `${wl}%（临界浪涌）` : `${wl}%（低于门槛·安全）`;
      $('waterLevelVal').style.color = wl >= 52 ? '#e11d48' : '#0fa968';
    }

    renderBriefing() {
      if (this.mode === 'exam') {
        $('briefingTag').textContent = '盲测考核模式';
        $('briefingTitle').textContent = '水上迫降未知特情（已隐藏剧透）';
        $('briefingText').textContent = '请通过观察窗研判水位与火情，核查指示灯与预位杆状态后作出安全决策！';
      } else {
        $('briefingTag').textContent = `${this.currentScenario.difficulty} · ${this.currentScenario.tag}`;
        $('briefingTitle').textContent = this.currentScenario.title;
        $('briefingText').textContent = this.currentScenario.briefing;
      }
    }

    renderEnvironmentEffects() {
      const vp = $('cabinViewport');
      vp.classList.toggle('blackout', this.cfg.cabinBlackout);
      vp.classList.toggle('smoke', this.cfg.cabinSmoke);
      vp.classList.toggle('alarm-strobe', this.cfg.residualPressure || this.sim.flooding);
      vp.classList.toggle('exam-mode', this.mode === 'exam');

      const rig = $('cabinRig');
      rig.classList.remove('sway-1', 'sway-2');
      if (this.cfg.seaState === 1) rig.classList.add('sway-1');
      if (this.cfg.seaState === 2) rig.classList.add('sway-2');
    }

    renderDoorUI() {
      const door = $('a320Door');
      door.classList.remove('ajar', 'open');
      if (this.sim.doorState === 'ajar_manual_push') door.classList.add('ajar');
      if (this.sim.doorState === 'open') door.classList.add('open');

      const isUnlocked = this.sim.handleLifted || this.sim.doorState !== 'closed';
      $('lockWindow').textContent = isUnlocked ? 'UNLOCK' : 'LOCKED';
      $('lockWindow').className = `hs-lock-window ${isUnlocked ? 'unlocked' : 'locked'}`;

      $('cabinPressureLamp').classList.toggle('active-red', this.cfg.residualPressure);
      $('slideArmedLamp').classList.toggle('active-white', this.sim.slideArmed && (this.sim.handleLifted || this.mode === 'guide'));
      $('warningStrap').classList.toggle('hidden', this.sim.slideArmed);
      $('doorHandleBtn').classList.toggle('lifted', this.sim.handleLifted);

      $('armingPhotoMask').classList.toggle('pin-removed', !this.sim.safetyPinInserted);
      $('armingLeverVisual').className = `arming-lever-visual ${this.sim.slideArmed ? 'armed' : 'disarmed'}`;
      $('armingStatusPill').textContent = this.sim.slideArmed ? 'ARMED' : 'DISARM';
      $('armingStatusPill').className = `arming-status-pill ${this.sim.slideArmed ? 'armed' : 'disarmed'}`;
      $('armingTagText').textContent = this.sim.slideArmed ? '② 预位杆 · ARMED' : '② 预位杆 · 未预位';
      $('armingLeverBtn').className = `hs-arming-lever ${this.sim.slideArmed ? 'armed' : 'disarmed'}`;

      $('safetyPinBtn').className = `hs-safety-pin ${this.sim.safetyPinInserted ? 'inserted' : 'stowed'}`;
      $('safetyPinText').textContent = this.sim.safetyPinInserted ? '点击拔出安全销' : '安全销已收纳';

      $('assistHandleBtn').classList.toggle('gripped', this.sim.assistGripped);
      $('assistBadge').textContent = this.sim.assistGripped ? '✓ 已抓稳' : '④ 辅助抓手';
      $('actGripBtn').classList.toggle('active', this.sim.assistGripped);
      $('actGripLabel').textContent = this.sim.assistGripped ? '已抓稳辅助抓手' : '抓辅助抓手';

      const doorTxt = this.sim.doorState === 'open' ? '门已开启' : this.sim.doorState === 'ajar_manual_push' ? '推门中' : '门关闭';
      const armTxt = this.sim.slideArmed ? '已预位 ARMED' : '未预位 DISARMED';
      $('hudDoorSummary').textContent = `${doorTxt} · ${armTxt}`;

      $('manualPushOverlay').classList.toggle('hidden', this.sim.doorState !== 'ajar_manual_push');
      $('pushCountText').textContent = `${this.sim.manualPushProgress}/3`;
      $('pushBarFill').style.width = `${(this.sim.manualPushProgress / 3) * 100}%`;
      $('gustLockBadge').classList.toggle('hidden', !this.sim.gustLocked);

      const extPill = $('exteriorStatusPill');
      if (this.sim.doorState === 'open') {
        extPill.classList.remove('hidden');
        if (this.sim.flooding) extPill.textContent = '🌊 紧急告警：海水倒灌客舱！';
        else if (this.sim.raftState === 'inflated') extPill.textContent = '✓ 滑梯救生筏充气饱满 · 可撤离';
        else if (this.sim.raftState === 'inflating') extPill.textContent = '⏳ 救生筏充气展开中...';
        else if (this.sim.raftState === 'deflated_limp') extPill.textContent = '⚠ 未自动充气！拉动右侧红色手柄';
        else if (this.sim.raftState === 'failed_permanently') extPill.textContent = '❌ 救生筏彻底失效！请立即封门';
        else if (this.sim.raftState === 'no_slide_disarmed') extPill.textContent = '❌ 未预位，门外无救生筏！';
      } else {
        extPill.classList.add('hidden');
      }

      const showManualHandle =
        this.sim.doorState === 'open' &&
        this.sim.slideArmed &&
        !this.sim.flooding &&
        (this.sim.raftState === 'deflated_limp' || this.sim.manualInflatePulled);
      $('manualInflateBtn').classList.toggle('hidden', !showManualHandle);
      $('manualInflateBtn').classList.toggle('pulled', this.sim.manualInflatePulled);

      // 同步底部 4 联圆形放大镜状态（仿防冲击课件的绿/黄/红状态环）
      this.syncLoupeCard('loupeWindowCard', 'loupeWindowSub',
        this.cfg.residualPressure ? 'state-err' : this.sim.inspectedWindow ? 'state-ok' : '',
        this.cfg.residualPressure ? '余压红灯闪烁!' : this.sim.inspectedWindow ? '✓ 已评估外部' : '点击贴窗观察'
      );
      this.syncLoupeCard('loupeArmingCard', 'loupeArmingSub',
        this.sim.slideArmed ? 'state-ok' : 'state-warn',
        this.sim.safetyPinInserted ? '安全销未拔!' : this.sim.slideArmed ? '✓ ARMED 已预位' : '未预位(点击预位)'
      );
      this.syncLoupeCard('loupeHandleCard', 'loupeHandleSub',
        this.sim.flooding ? 'state-err' : this.sim.gustLocked ? 'state-ok' : '',
        this.sim.flooding ? '违章进水' : this.sim.gustLocked ? '✓ 阵风锁已锁' : '点击向上抬起'
      );
      this.syncLoupeCard('loupeAssistCard', 'loupeAssistSub',
        this.sim.assistGripped ? 'state-ok' : '',
        this.sim.assistGripped ? '✓ 已抓稳' : '点击抓持防坠'
      );
    }

    syncLoupeCard(cardId, subId, stateClass, subText) {
      const el = $(cardId);
      el.className = `loupe-card ${stateClass}`;
      $(subId).textContent = subText;
    }

    renderSopPanel() {
      $('scoreChip').textContent = String(this.sim.score);

      let phase = '步骤 1：点击实拍观察窗（或下方 ① 号放大镜）评估水位与火情';
      if (this.sim.finished) phase = '本次演练已结束，可点击重置或随机盲测';
      else if (this.mode === 'exam') phase = '盲测考核模式：不提示下一步，请独立处置';
      else if (this.cfg.residualPressure) phase = '⚠ 余压红灯闪烁：严禁抬手柄，请点「报告余压/异常」或封门';
      else if (this.sim.inspectedWindow && (this.cfg.waterLevel >= 52 || this.cfg.outsideFire)) phase = '⚠ 外部存在高危风险：请立即「封锁出口分流」';
      else if (this.sim.doorState === 'closed') {
        if (!this.sim.inspectedWindow) phase = '步骤 1：贴窗观察外部水位是否低于门槛';
        else if (!this.sim.slideArmed) phase = '步骤 2：先拔出红色安全销，再将预位杆拨至 ARMED';
        else if (!this.sim.assistGripped) phase = '步骤 3：紧抓门框右侧 ④ 号「辅助抓手」';
        else phase = '步骤 4：点击 ③ 号红色手柄向上抬起推门';
      } else if (this.sim.doorState === 'ajar_manual_push') phase = '助力失效：请连续点击「用力向外推门」至锁定';
      else if (this.sim.doorState === 'open') {
        if (this.sim.raftState === 'deflated_limp') phase = '救生筏未自动充气：请拉动右侧红色「人工充气手柄」';
        else if (this.sim.raftState === 'failed_permanently') phase = '人工充气彻底失效：请立即「封锁出口分流」';
        else if (this.sim.raftState === 'inflated') phase = '救生筏已饱满就绪：点击「指挥水上撤离」完成演练';
      }
      $('sopPhaseText').textContent = phase;

      const checks = [
        { label: '1. 贴窗评估外部水位与火情', state: this.sim.inspectedWindow ? 'done' : '', badge: this.sim.inspectedWindow ? '已完成' : '待执行' },
        { label: '2. 核查余压灯与预位 (ARMED)', state: this.cfg.residualPressure ? 'warn' : this.sim.slideArmed ? 'done' : 'warn', badge: this.cfg.residualPressure ? '余压告警!' : this.sim.slideArmed ? '已预位' : '未预位!' },
        { label: '3. 紧抓门框辅助抓手', state: this.sim.assistGripped ? 'done' : '', badge: this.sim.assistGripped ? '已抓稳' : '未抓持' },
        { label: '4. 应急开门 & 阵风锁锁定', state: this.sim.flooding ? 'fail' : this.sim.gustLocked ? 'done' : '', badge: this.sim.flooding ? '违章进水' : this.sim.gustLocked ? '已锁定' : '门关闭' },
        {
          label: '5. 滑梯救生筏状态确认',
          state: this.sim.raftState === 'inflated' ? 'done' : this.sim.raftState === 'deflated_limp' ? 'warn' : (this.sim.raftState === 'failed_permanently' || this.sim.raftState === 'no_slide_disarmed') ? 'fail' : '',
          badge: this.sim.raftState === 'inflated' ? '充气饱满' : this.sim.raftState === 'deflated_limp' ? '未充气!' : this.sim.raftState === 'failed_permanently' ? '彻底失效' : this.sim.raftState === 'no_slide_disarmed' ? '未释放' : '待展开',
        },
      ];

      const ul = $('sopChecklist');
      ul.innerHTML = '';
      checks.forEach((c) => {
        const li = document.createElement('li');
        li.className = `sop-item ${c.state}`;
        li.innerHTML = `<span>${c.label}</span><strong>${c.badge}</strong>`;
        ul.appendChild(li);
      });
    }

    renderEventLog() {
      const box = $('eventLog');
      box.innerHTML = '';
      this.sim.logs.forEach((item) => {
        const div = document.createElement('div');
        div.className = `log-line ${item.level}`;
        div.textContent = `[${item.time}] ${item.text}`;
        box.appendChild(div);
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.__trainerApp = new A320EmergencyExitApp();
  });
})(window);
