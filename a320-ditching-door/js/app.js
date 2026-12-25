/**
 * A320 客舱应急开门特情训练 Demo（水上迫降专项）核心交互状态机与评估引擎
 */

(function (global) {
  const {
    AIRCRAFT_REGISTRY,
    DEFAULT_AIRCRAFT_ID,
    DITCHING_SCENARIOS,
    SILL_LEVEL,
    evaluateExpectedOutcome,
    audioEngine,
    OceanSceneRenderer,
  } = global.CabinTrainer;

const $ = (id) => document.getElementById(id);

class A320DitchingTrainerApp {
  constructor() {
    this.aircraft = AIRCRAFT_REGISTRY[DEFAULT_AIRCRAFT_ID];
    this.mode = 'guide'; // 'guide' | 'exam'
    this.currentScenario = DITCHING_SCENARIOS[0];
    this.cfg = { ...this.currentScenario.config };

    // 实时舱门交互状态
    this.sim = this.createInitialSimState();

    // 计时器与提示
    this.startTime = null;
    this.timerInterval = null;
    this.toastTimeout = null;

    // 视景渲染器
    this.renderer = new OceanSceneRenderer();
    this.renderer.registerCanvas($('windowCanvas'), 'window');
    this.renderer.registerCanvas($('zoomCanvas'), 'zoom');
    this.renderer.registerCanvas($('exteriorCanvas'), 'exterior');
    this.renderer.start();

    this.initAircraftSwitcher();
    this.initScenarioList();
    this.bindEvents();
    this.loadScenario(DITCHING_SCENARIOS[0], { silentAudio: true });
  }

  createInitialSimState() {
    return {
      finished: false,
      score: 100,
      deductions: [], // { reason, points }
      inspectedWindow: false,
      assistGripped: false,
      safetyPinInserted: !this.cfg.slideArmedInitial,
      slideArmed: Boolean(this.cfg.slideArmedInitial),
      handleLifted: false,
      doorState: 'closed', // 'closed' | 'ajar_manual_push' | 'open'
      manualPushProgress: 0, // 0..3
      gustLocked: false,
      raftState: 'stowed', // 'stowed' | 'no_slide_disarmed' | 'deflated_limp' | 'inflating' | 'inflated' | 'failed_permanently'
      manualInflatePulled: false,
      flooding: false,
      logs: [],
    };
  }

  initAircraftSwitcher() {
    const container = $('aircraftSwitcher');
    container.innerHTML = '';
    Object.values(AIRCRAFT_REGISTRY).forEach((ac) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `aircraft-pill ${ac.id === this.aircraft.id ? 'active' : ''} ${ac.status === 'planned' ? 'planned' : ''}`;
      btn.textContent = `${ac.id} · ${ac.badge}`;
      btn.addEventListener('click', () => {
        if (ac.status !== 'ready') {
          this.showToast(`${ac.name} 机型模块已预留配置接口（${ac.handleAction}），当前 Demo 以 A320 为主`, 'info', 3600);
          return;
        }
        this.aircraft = ac;
      });
      container.appendChild(btn);
    });
  }

  initScenarioList() {
    const list = $('scenarioList');
    list.innerHTML = '';
    DITCHING_SCENARIOS.forEach((sc) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'scenario-card';
      card.dataset.id = sc.id;
      card.innerHTML = `
        <div>
          <div class="sc-title">${sc.shortTitle}</div>
          <div class="sc-meta">难度：${sc.difficulty}</div>
        </div>
        <span class="sc-pill">${sc.tag}</span>
      `;
      card.addEventListener('click', () => {
        this.loadScenario(sc);
      });
      list.appendChild(card);
    });
  }

  bindEvents() {
    // 模式切换
    $('modeGuideBtn').addEventListener('click', () => this.setMode('guide'));
    $('modeExamBtn').addEventListener('click', () => this.setMode('exam'));

    // 音频开关
    $('audioToggleBtn').addEventListener('click', () => {
      const nextMuted = !audioEngine.muted;
      audioEngine.setMuted(nextMuted);
      $('audioToggleBtn').classList.toggle('active', !nextMuted);
      $('audioToggleBtn').textContent = nextMuted ? '🔇 音效关' : '🔊 音效开';
      if (!nextMuted) audioEngine.startAmbient(this.cfg.seaState);
    });

    $('voiceToggleBtn').addEventListener('click', () => {
      const next = !audioEngine.voiceEnabled;
      audioEngine.setVoiceEnabled(next);
      $('voiceToggleBtn').classList.toggle('active', next);
      $('voiceToggleBtn').textContent = next ? '🗣️ 口令开' : '🗣️ 口令关';
    });

    // 重置
    $('resetBtn').addEventListener('click', () => this.resetCurrentConfig());

    // 右侧 Tab 切换
    $('tabIosBtn').addEventListener('click', () => this.switchIosTab('ios'));
    $('tabSopBtn').addEventListener('click', () => this.switchIosTab('sop'));

    // 随机盲测
    $('randomExamBtn').addEventListener('click', () => this.startRandomBlindExam());

    // 舱门部件交互
    $('windowPortalBtn').addEventListener('click', () => this.openWindowInspector());
    $('actInspectBtn').addEventListener('click', () => this.openWindowInspector());
    $('closeZoomBtn').addEventListener('click', () => this.closeWindowInspector());
    $('confirmInspectBtn').addEventListener('click', () => this.closeWindowInspector());
    $('toggleSillGuide').addEventListener('change', (e) => {
      this.renderer.updateState({ showSillGuide: e.target.checked });
    });

    $('assistHandleBtn').addEventListener('click', () => this.toggleAssistHandle());
    $('actGripBtn').addEventListener('click', () => this.toggleAssistHandle());

    $('safetyPinBtn').addEventListener('click', () => this.toggleSafetyPin());
    $('armingLeverBtn').addEventListener('click', () => this.toggleArmingLever());
    $('doorHandleBtn').addEventListener('click', () => this.operateDoorHandle());
    $('manualPushBtn').addEventListener('click', () => this.handleManualPush());
    $('manualInflateBtn').addEventListener('click', () => this.pullManualInflateHandle());

    // 乘务员最终决策按钮
    $('actEvacBtn').addEventListener('click', () => this.executeEvacuateCommand());
    $('actBlockBtn').addEventListener('click', () => this.executeBlockExitCommand());
    $('actReportBtn').addEventListener('click', () => this.executeReportAbnormalCommand());

    // 结算弹窗按钮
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
        this.onCustomConfigChanged(`教员注入/变更特情：${label}`);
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
      mode === 'exam' ? '已进入盲测考核模式：场景提示已隐藏，请独立通过观察窗与指示灯研判！' : '已切换为教学引导模式：将显示完整 SOP 指引与提示',
      'info',
      3000
    );
  }

  startRandomBlindExam() {
    const pool = DITCHING_SCENARIOS.filter((s) => s.id !== this.currentScenario.id);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.mode = 'exam';
    $('modeGuideBtn').classList.remove('active');
    $('modeExamBtn').classList.add('active');
    this.loadScenario(chosen);
    this.showToast('🎲 已随机抽取水上迫降盲测特情！请立即贴窗观察并按 SOP 处置', 'warn', 3500);
  }

  loadScenario(scenario, opts = {}) {
    this.currentScenario = scenario;
    this.cfg = { ...scenario.config };
    this.syncIosControlsFromConfig();
    this.resetCurrentConfig(opts);

    document.querySelectorAll('.scenario-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.id === scenario.id);
    });
  }

  resetCurrentConfig(opts = {}) {
    this.sim = this.createInitialSimState();
    $('debriefModal').classList.add('hidden');
    $('windowZoomModal').classList.add('hidden');

    this.startTimer();
    this.syncRenderer();
    this.renderAll();
    this.addLog('演练开始：驾驶舱已发出水上迫降撤离指令，请执行 1L 门应急评估', 'info');

    if (!opts.silentAudio) {
      audioEngine.startAmbient(this.cfg.seaState);
      audioEngine.playEvacAlertBurst();
    }
  }

  onCustomConfigChanged(note) {
    this.syncRenderer();
    this.renderAll();
    this.addLog(note, 'warn');
    if (!audioEngine.muted) audioEngine.startAmbient(this.cfg.seaState);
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
    this.renderer.updateState({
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
    const ms = performance.now() - this.startTime;
    const totalSec = ms / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
    return `${String(mins).padStart(2, '0')}:${secs}`;
  }

  addLog(text, level = 'info') {
    this.sim.logs.unshift({
      time: this.formatElapsed(),
      text,
      level,
    });
    this.renderEventLog();
  }

  deductScore(points, reason) {
    this.sim.score = Math.max(0, this.sim.score - points);
    this.sim.deductions.push({ points, reason });
    this.addLog(`扣分 -${points}：${reason}`, 'warn');
    this.renderSopPanel();
  }

  showToast(message, type = 'info', duration = 2800) {
    const el = $('toastBanner');
    el.textContent = message;
    el.className = `toast-banner ${type}`;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      el.classList.add('hidden');
    }, duration);
  }

  triggerCameraShake() {
    const vp = $('cabinViewport');
    vp.classList.remove('shake');
    void vp.offsetWidth;
    vp.classList.add('shake');
  }

  /* ===== 交互操作实现 ===== */

  openWindowInspector() {
    if (this.sim.finished) return;
    audioEngine.startAmbient(this.cfg.seaState);
    audioEngine.playMechanicalClick(680, 0.05);

    if (!this.sim.inspectedWindow) {
      this.sim.inspectedWindow = true;
      const waterDesc =
        this.cfg.waterLevel >= 52
          ? '水线已逼近/高于门槛（危险）'
          : '水线明显低于门槛（安全）';
      const fireDesc = this.cfg.outsideFire ? '，且海面可见明火浓烟！' : '，无明显火情。';
      this.addLog(`已完成观察窗近距离外部评估（${this.mode === 'guide' ? waterDesc + fireDesc : '已目视核查'}）`, 'success');
    }

    // 教学引导模式给出参考观察要点，盲测模式仅提示自主判断
    if (this.mode === 'guide') {
      const notes = [];
      if (this.cfg.waterLevel >= 52) {
        notes.push('⚠ 教学提示：海面水线已高于或持续拍打门槛基准线（SILL LINE），严禁开启此门，避免海水倒灌！');
      } else {
        notes.push('✓ 教学提示：海面水线明显低于门槛基准线（SILL LINE），水位安全。');
      }
      if (this.cfg.outsideFire) {
        notes.push('🔥 警告：窗外水面出现燃油明火与浓烟，该出口不可用！');
      }
      $('zoomGuideNote').textContent = notes.join(' ');
    } else {
      $('zoomGuideNote').textContent =
        '盲测考核模式：请自主对比海面波浪高度与门槛参考线（SILL LINE），同时排查窗外有无明火、浓烟及漂浮物。';
    }

    $('windowZoomModal').classList.remove('hidden');
    this.renderSopPanel();
  }

  closeWindowInspector() {
    $('windowZoomModal').classList.add('hidden');
    audioEngine.playMechanicalClick(520, 0.05);
  }

  toggleAssistHandle() {
    if (this.sim.finished) return;
    audioEngine.startAmbient(this.cfg.seaState);
    this.sim.assistGripped = !this.sim.assistGripped;
    audioEngine.playMechanicalClick(this.sim.assistGripped ? 580 : 380, 0.06);
    this.addLog(this.sim.assistGripped ? '已紧抓门框辅助抓手（Assist Handle）' : '松开辅助抓手', 'info');
    this.renderDoorUI();
    this.renderSopPanel();
  }

  toggleSafetyPin() {
    if (this.sim.finished || this.sim.doorState !== 'closed') return;
    audioEngine.playMechanicalClick(840, 0.08);
    if (this.sim.slideArmed) {
      this.showToast('当前处于 ARMED 状态，仅在解除预位（DISARMED）后才可插入安全销', 'warn');
      return;
    }
    this.sim.safetyPinInserted = !this.sim.safetyPinInserted;
    this.addLog(this.sim.safetyPinInserted ? '已将安全销插入预位锁孔' : '已拔出安全销并收纳，可操作预位杆', 'info');
    this.renderDoorUI();
  }

  toggleArmingLever() {
    if (this.sim.finished || this.sim.doorState !== 'closed') return;
    if (this.sim.safetyPinInserted) {
      audioEngine.playMechanicalClick(220, 0.09);
      this.showToast('预位杆被安全销锁死！请先点击下方红色「安全销」将其拔出', 'warn', 3200);
      return;
    }
    this.sim.slideArmed = !this.sim.slideArmed;
    audioEngine.playMechanicalClick(this.sim.slideArmed ? 640 : 460, 0.09);
    this.addLog(
      this.sim.slideArmed ? '已将滑梯预位杆下压至 ARMED（自动预位）' : '已将滑梯预位杆上抬至 DISARMED（解除预位）',
      this.sim.slideArmed ? 'success' : 'warn'
    );
    this.renderDoorUI();
    this.renderSopPanel();
  }

  operateDoorHandle() {
    if (this.sim.finished) return;
    if (this.sim.doorState !== 'closed') return;

    audioEngine.startAmbient(this.cfg.seaState);

    // 1. 检查是否在客舱余压红灯闪烁时强行开门 -> 致命安全违规！
    if (this.cfg.residualPressure) {
      this.sim.handleLifted = true;
      this.renderDoorUI();
      audioEngine.playHazardCrash();
      this.triggerCameraShake();
      this.addLog('致命违规：在客舱余压红灯（CABIN PRESSURE）闪烁时强行抬起手柄！', 'danger');
      this.finishSession({
        verdict: 'fail',
        score: 0,
        headline: '严重安全违规！余压未释强行开锁',
        auditNote: 'CABIN PRESSURE 红灯闪烁时客舱内外存在危险压差，强行开锁可能导致舱门剧烈弹开造成严重人身伤害。正确做法是中止开锁并报告异常或转移至其他已释压出口。',
      });
      return;
    }

    // 2. 是否未观察外部直接开门？
    if (!this.sim.inspectedWindow) {
      this.deductScore(20, '开门前未贴近观察窗评估外部水位与火情');
    }

    // 3. 是否未抓辅助抓手直接提手柄？
    if (!this.sim.assistGripped) {
      this.deductScore(15, '操作开门手柄时未紧抓门框辅助抓手（Assist Handle）');
      this.triggerCameraShake();
      this.showToast('⚠ 未抓稳辅助抓手！开门瞬间机身摇晃易失衡跌落（-15分）', 'warn', 3200);
    }

    // 4. 致命环境判定：高水位或海面明火强行开门！
    if (this.cfg.waterLevel >= 52) {
      this.sim.handleLifted = true;
      this.sim.doorState = 'open';
      this.sim.flooding = true;
      this.renderer.updateState({ flooding: true, floodProgress: 0.1 });
      this.renderAll();
      audioEngine.playDoorPowerAssist();
      setTimeout(() => audioEngine.playHazardCrash(), 260);
      this.triggerCameraShake();
      this.addLog('致命事故：水线高于门槛仍强行开启 1L 门，大量海水瞬间倒灌客舱！', 'danger');

      setTimeout(() => {
        this.finishSession({
          verdict: 'fail',
          score: 0,
          headline: '严重事故！开启水线以下舱门导致海水倒灌',
          auditNote: '观察窗清晰显示海水已高于或持续拍打门槛基准线。水上迫降中严禁打开水线以下舱门，必须果断「封锁出口（BLOCK EXIT）」并将旅客分流至高处出口。',
        });
      }, 1350);
      return;
    }

    if (this.cfg.outsideFire) {
      this.sim.handleLifted = true;
      this.sim.doorState = 'open';
      this.renderAll();
      audioEngine.playDoorPowerAssist();
      setTimeout(() => audioEngine.playHazardCrash(), 240);
      this.triggerCameraShake();
      this.addLog('致命事故：舱外海面燃油起火仍开启 1L 门，浓烟与火焰涌入客舱！', 'danger');

      setTimeout(() => {
        this.finishSession({
          verdict: 'fail',
          score: 0,
          headline: '严重事故！向外部火情区域开启应急舱门',
          auditNote: '尽管海面水位低于门槛，但窗外存在明显燃油明火与浓烟。应急撤离首要原则是避开火源，应立即封门分流。',
        });
      }, 1100);
      return;
    }

    // 5. 安全环境下正常提手柄开启
    this.sim.handleLifted = true;
    this.addLog('向上抬起 A320 舱门操作手柄，门锁解锁（UNLOCKED）', 'info');

    // 检查是否触发气瓶助力失效
    if (this.cfg.powerAssistFail) {
      this.sim.doorState = 'ajar_manual_push';
      this.sim.manualPushProgress = 0;
      audioEngine.playMechanicalClick(240, 0.15);
      this.addLog('特情触发：应急气瓶助力失效！舱门沉重停滞，需持续用力人工推门至锁定', 'warn');
      this.showToast('⚠ 气瓶助力失效！请保持抓稳并连续点击「用力向外推门」', 'warn', 3600);
      this.renderAll();
      return;
    }

    // 正常气瓶助力全开
    audioEngine.playDoorPowerAssist();
    this.completeDoorFullOpen();
  }

  handleManualPush() {
    if (this.sim.doorState !== 'ajar_manual_push') return;
    this.sim.manualPushProgress += 1;
    audioEngine.playMechanicalClick(300 + this.sim.manualPushProgress * 80, 0.12);
    this.triggerCameraShake();

    if (this.sim.manualPushProgress >= 3) {
      this.addLog('克服助力失效阻力，已成功将舱门完全推开至阵风锁锁定', 'success');
      this.completeDoorFullOpen();
    } else {
      this.renderDoorUI();
    }
  }

  completeDoorFullOpen() {
    this.sim.doorState = 'open';
    this.sim.gustLocked = true;
    this.addLog('舱门完全外摆到位，阵风锁（Gust Lock）已机械锁定', 'success');

    // 判断滑梯展开与充气状态
    if (!this.sim.slideArmed) {
      this.sim.raftState = 'no_slide_disarmed';
      this.deductScore(35, '未将滑梯预位（仍处 DISARMED）即开启舱门，滑梯救生筏未释放！');
      audioEngine.playHazardCrash();
      this.showToast('❌ 严重失误：舱门处于 DISARMED 状态，开门后滑梯救生筏未弹出！', 'danger', 4500);
    } else if (this.cfg.autoInflateFail) {
      this.sim.raftState = 'deflated_limp';
      this.addLog('特情告警：滑梯救生筏已弹出但未自动充气！请立即拉动右侧红色人工充气手柄', 'warn');
      this.showToast('⚠ 滑梯救生筏未自动充气！请立即拉动门框右侧红色「人工充气手柄 (PULL)」', 'warn', 4800);
    } else {
      this.sim.raftState = 'inflating';
      this.renderer.updateState({ raftState: 'inflating', raftInflateProgress: 0.08 });
      audioEngine.playSlideInflate();
      this.addLog('滑梯救生筏自动触发高压充气，正在海面展开成型...', 'success');
      this.showToast('✓ 滑梯救生筏自动充气展开！确认浮稳后请立即下达水上撤离口令', 'success', 3800);
      setTimeout(() => {
        if (this.sim.raftState === 'inflating') {
          this.sim.raftState = 'inflated';
          this.syncRenderer();
          this.renderDoorUI();
          this.renderSopPanel();
        }
      }, 1700);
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
      this.addLog('已拉动红色人工充气手柄，但气瓶/管体彻底失效（持续漏气无法成型）！', 'danger');
      this.showToast('❌ 人工充气依然失效，救生筏无法使用！请立即「封锁出口分流」', 'danger', 4600);
    } else {
      this.sim.raftState = 'inflating';
      this.renderer.updateState({ raftState: 'inflating', raftInflateProgress: 0.1 });
      audioEngine.playSlideInflate();
      this.addLog('拉动红色人工充气手柄成功！滑梯救生筏迅速充气展开', 'success');
      this.showToast('✓ 人工充气成功！待救生筏饱满浮稳后下达水上撤离口令', 'success', 3600);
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

  /* ===== 乘务员最终处置指令 ===== */

  executeEvacuateCommand() {
    if (this.sim.finished) return;
    const expected = evaluateExpectedOutcome(this.cfg);

    if (this.sim.doorState !== 'open') {
      this.showToast('舱门尚未打开，无法指挥旅客从此出口撤离！', 'warn');
      return;
    }

    if (this.sim.raftState === 'no_slide_disarmed') {
      audioEngine.playHazardCrash();
      this.finishSession({
        verdict: 'fail',
        score: 0,
        headline: '严重失误！未释放救生筏即指挥旅客跳水',
        auditNote: '由于开门前未将滑梯拨至 ARMED，门外根本没有救生筏。此时不应让旅客从该门撤离，或应在开门前确认并完成预位。',
      });
      return;
    }

    if (this.sim.raftState === 'deflated_limp') {
      audioEngine.playHazardCrash();
      this.finishSession({
        verdict: 'fail',
        score: 0,
        headline: '严重违规！滑梯救生筏未充气即指挥撤离',
        auditNote: '门外救生筏尚未充气，必须先拉动红色人工充气手柄（PULL）确认救生筏充气成型后，方可允许旅客撤离！',
      });
      return;
    }

    if (this.sim.raftState === 'failed_permanently') {
      audioEngine.playHazardCrash();
      this.finishSession({
        verdict: 'fail',
        score: 0,
        headline: '严重违规！救生筏彻底失效仍指挥旅客撤离',
        auditNote: '人工充气已确认失效，该出口不再具备水上撤离条件，必须立即「封锁出口分流」至其他完好出口！',
      });
      return;
    }

    if (this.sim.raftState === 'inflating') {
      this.showToast('滑梯救生筏正在充气中，请稍候 1 秒确认完全饱满后再下达口令！', 'info', 2000);
      return;
    }

    // 成功完成水上撤离指挥
    const cmd = this.aircraft.commands.evacuate;
    audioEngine.speakCommand(cmd);
    audioEngine.playSuccessChime();
    this.addLog(`下达水上撤离口令：「${cmd}」`, 'success');

    const verdict = this.sim.score >= 90 ? 'pass' : 'warn';
    this.finishSession({
      verdict,
      score: this.sim.score,
      headline: verdict === 'pass' ? '处置完美！水上迫降应急开门与撤离达标' : '撤离成功，但操作过程存在 SOP 扣分项',
      auditNote: expected.reason,
    });
  }

  executeBlockExitCommand() {
    if (this.sim.finished) return;
    const expected = evaluateExpectedOutcome(this.cfg);
    const cmd = this.aircraft.commands.blockExit;
    audioEngine.speakCommand(cmd);
    this.addLog(`执行封门与分流指挥：「${cmd}」`, 'info');

    // 情况 A：本就应该封门（高水位、外部火情、余压）
    if (expected.expectedEndAction === 'block_exit' || expected.expectedEndAction === 'report_or_block') {
      if (!this.sim.inspectedWindow && expected.hazardType !== 'pressure') {
        this.deductScore(20, '未通过观察窗核实外部情况即盲目封门（靠猜决策）');
      }
      audioEngine.playSuccessChime();
      const verdict = this.sim.score >= 85 ? 'pass' : 'warn';
      this.finishSession({
        verdict,
        score: this.sim.score,
        headline: verdict === 'pass' ? '判断果断准确！成功规避高危出口风险' : '封门方向正确，但缺少关键观察步骤',
        auditNote: expected.reason,
      });
      return;
    }

    // 情况 B：开门后滑梯彻底失效 -> 必须先尝试拉动人工充气再封门
    if (expected.expectedEndAction === 'block_exit_after_open') {
      if (this.sim.doorState !== 'open') {
        this.deductScore(30, '外部水位安全却未尝试开启可用舱门即直接封门');
        this.finishSession({
          verdict: 'fail',
          score: this.sim.score,
          headline: '误判封门！外部环境安全应按程序开门检验',
          auditNote: '本场景外部水位低于门槛且无火情，乘务员不应在未开门前主观放弃可用出口。',
        });
        return;
      }
      if (!this.sim.manualInflatePulled) {
        this.deductScore(35, '未拉动红色人工充气手柄尝试补救即放弃出口');
        this.finishSession({
          verdict: 'warn',
          score: this.sim.score,
          headline: '漏掉关键排故步骤：未先拉动人工充气手柄',
          auditNote: '滑梯未自动充气时，SOP 要求必须第一时间拉动红色人工充气手柄；确认人工充气亦失效后，方可判定出口不可用并封门分流。',
        });
        return;
      }
      audioEngine.playSuccessChime();
      const verdict = this.sim.score >= 85 ? 'pass' : 'warn';
      this.finishSession({
        verdict,
        score: this.sim.score,
        headline: '特情处置专业！人工充气失效后及时封门分流',
        auditNote: expected.reason,
      });
      return;
    }

    // 情况 C：其实是安全可撤离出口，却错误封门导致宝贵撤离通道浪费
    audioEngine.playHazardCrash();
    this.finishSession({
      verdict: 'fail',
      score: Math.min(40, this.sim.score - 60),
      headline: '错误封锁可用出口！浪费关键撤离通道',
      auditNote:
        this.sim.raftState === 'deflated_limp'
          ? '门外救生筏仅是自动充气失败，只需拉动右侧红色「人工充气手柄」即可成功充气使用，不应直接放弃出口！'
          : expected.reason,
    });
  }

  executeReportAbnormalCommand() {
    if (this.sim.finished) return;
    const expected = evaluateExpectedOutcome(this.cfg);
    const cmd = this.aircraft.commands.reportAbnormal;
    audioEngine.speakCommand(cmd);
    this.addLog(`向驾驶舱/乘务长报告异常：「${cmd}」`, 'info');

    if (expected.hazardType === 'pressure') {
      audioEngine.playSuccessChime();
      this.finishSession({
        verdict: 'pass',
        score: this.sim.score,
        headline: '处置准确！及时识别客舱余压警示并避免强开',
        auditNote: expected.reason,
      });
      return;
    }

    this.showToast('当前未检测到客舱余压警示，请结合观察窗水位与舱门状态决定开门或封门分流', 'info', 3400);
  }

  finishSession({ verdict, score, headline, auditNote }) {
    this.sim.finished = true;
    this.sim.score = Math.max(0, score);
    if (this.timerInterval) clearInterval(this.timerInterval);

    const elapsed = this.formatElapsed();
    const header = $('debriefHeader');
    header.className = `debrief-header ${verdict}`;
    $('debriefBadge').textContent = verdict === 'pass' ? 'PASS 达标' : verdict === 'warn' ? 'PASS 有瑕疵' : 'FAIL 违规';
    $('debriefTitle').textContent = headline;
    $('debriefSub').textContent = `本次耗时 ${elapsed} · 最终评分 ${this.sim.score} 分`;

    $('debriefTruth').textContent = auditNote;

    const ul = $('debriefAuditList');
    ul.innerHTML = '';
    const items = [];
    items.push(this.sim.inspectedWindow ? '✅ 已执行观察窗外部环境评估' : '❌ 未通过观察窗核查外部环境');
    if (this.sim.doorState === 'open') {
      items.push(this.sim.assistGripped ? '✅ 开门时紧抓辅助抓手（Assist Handle）' : '⚠️ 开门时未抓持辅助抓手');
      items.push(this.sim.slideArmed ? '✅ 滑梯预位状态核查无误（ARMED）' : '❌ 未处于预位状态即开启舱门');
    }
    this.sim.deductions.forEach((d) => {
      items.push(`⚠️ 扣分项 (-${d.points})：${d.reason}`);
    });
    if (items.length === 0) items.push('✅ 全部操作规范到位');

    items.forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      ul.appendChild(li);
    });

    $('debriefTakeaway').textContent = this.currentScenario.debriefKeyPoint;
    $('debriefModal').classList.remove('hidden');
    this.renderSopPanel();
  }

  /* ===== UI 渲染同步 ===== */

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
    const label =
      wl >= SILL_LEVEL
        ? `${wl}%（高于门槛·倒灌危险）`
        : wl >= 50
          ? `${wl}%（临界浪涌·高度警惕）`
          : `${wl}%（低于门槛·安全）`;
    $('waterLevelVal').textContent = label;
    $('waterLevelVal').style.color = wl >= 52 ? '#f87171' : '#34d399';
  }

  renderBriefing() {
    if (this.mode === 'exam') {
      $('briefingTag').textContent = '盲测考核模式';
      $('briefingTitle').textContent = '水上迫降未知特情（已隐藏提示）';
      $('briefingText').textContent =
        '航班已迫降海面，撤离警报已响起。请作为 1L 门乘务员独立通过观察窗评估外部水位与火情，核查舱门指示灯与滑梯预位状态，作出安全决策！';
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
    // 门开合状态
    const door = $('a320Door');
    door.classList.remove('ajar', 'open');
    if (this.sim.doorState === 'ajar_manual_push') door.classList.add('ajar');
    if (this.sim.doorState === 'open') door.classList.add('open');

    // 锁钩机械视窗
    const lockWin = $('lockWindow');
    const isUnlocked = this.sim.handleLifted || this.sim.doorState !== 'closed';
    lockWin.textContent = isUnlocked ? 'UNLOCK' : 'LOCKED';
    lockWin.className = `hs-lock-window ${isUnlocked ? 'unlocked' : 'locked'}`;

    // 双指示灯
    $('cabinPressureLamp').classList.toggle('active-red', this.cfg.residualPressure);
    $('slideArmedLamp').classList.toggle('active-white', this.sim.slideArmed && (this.sim.handleLifted || this.mode === 'guide'));

    // 观察窗警示带（解除预位时可见）
    $('warningStrap').classList.toggle('hidden', this.sim.slideArmed);

    // 舱门手柄状态
    $('doorHandleBtn').classList.toggle('lifted', this.sim.handleLifted);

    // 滑梯预位杆与安全销（实拍照片遮罩：安全销插着时透出原图红色 REMOVE BEFORE FLIGHT 飘带；拔出后无缝遮罩并显示预位杆状态）
    const mask = $('armingPhotoMask');
    if (mask) mask.classList.toggle('pin-removed', !this.sim.safetyPinInserted);

    const leverVis = $('armingLeverVisual');
    if (leverVis) leverVis.className = `arming-lever-visual ${this.sim.slideArmed ? 'armed' : 'disarmed'}`;

    const armPill = $('armingStatusPill');
    armPill.textContent = this.sim.slideArmed ? 'ARMED' : 'DISARM';
    armPill.className = `arming-status-pill ${this.sim.slideArmed ? 'armed' : 'disarmed'}`;

    const armTag = $('armingTagText');
    if (armTag) armTag.textContent = this.sim.slideArmed ? '预位杆 · ARMED' : '预位杆 · DISARMED';

    const lever = $('armingLeverBtn');
    lever.className = `hs-arming-lever ${this.sim.slideArmed ? 'armed' : 'disarmed'}`;

    const pin = $('safetyPinBtn');
    pin.className = `hs-safety-pin ${this.sim.safetyPinInserted ? 'inserted' : 'stowed'}`;
    $('safetyPinText').textContent = this.sim.safetyPinInserted ? '点击拔出安全销' : '安全销已收纳';

    // 辅助抓手
    $('assistHandleBtn').classList.toggle('gripped', this.sim.assistGripped);
    $('assistBadge').textContent = this.sim.assistGripped ? '✓ 已抓稳' : '辅助抓手';
    $('actGripBtn').classList.toggle('active', this.sim.assistGripped);
    $('actGripLabel').textContent = this.sim.assistGripped ? '已抓稳辅助抓手' : '紧抓辅助抓手';

    // 实景角标状态
    const hud = $('hudDoorSummary');
    if (hud) {
      const doorTxt = this.sim.doorState === 'open' ? '门已开启' : this.sim.doorState === 'ajar_manual_push' ? '推门中' : '门关闭';
      const armTxt = this.sim.slideArmed ? '已预位 ARMED' : '未预位 DISARMED';
      hud.textContent = `${doorTxt} · ${armTxt}`;
    }

    // 助力失效人工推门进度
    const pushOverlay = $('manualPushOverlay');
    pushOverlay.classList.toggle('hidden', this.sim.doorState !== 'ajar_manual_push');
    $('pushCountText').textContent = `${this.sim.manualPushProgress}/3`;
    $('pushBarFill').style.width = `${(this.sim.manualPushProgress / 3) * 100}%`;

    // 阵风锁与门外状态提示
    $('gustLockBadge').classList.toggle('hidden', !this.sim.gustLocked);

    const extPill = $('exteriorStatusPill');
    if (this.sim.doorState === 'open') {
      extPill.classList.remove('hidden');
      if (this.sim.flooding) {
        extPill.textContent = '🌊 紧急告警：海水正在倒灌入客舱！';
      } else if (this.sim.raftState === 'inflated') {
        extPill.textContent = '✓ 滑梯救生筏充气饱满 · 可指挥撤离';
      } else if (this.sim.raftState === 'inflating') {
        extPill.textContent = '⏳ 滑梯救生筏高压充气展开中...';
      } else if (this.sim.raftState === 'deflated_limp') {
        extPill.textContent = '⚠ 救生筏未自动充气！请拉动右侧红色人工充气手柄';
      } else if (this.sim.raftState === 'failed_permanently') {
        extPill.textContent = '❌ 救生筏充气彻底失效！请立即封门分流';
      } else if (this.sim.raftState === 'no_slide_disarmed') {
        extPill.textContent = '❌ 滑梯未预位（DISARMED），门外无救生筏！';
      }
    } else {
      extPill.classList.add('hidden');
    }

    // 红色人工充气手柄（门开且曾处于预位时暴露出来）
    const showManualHandle =
      this.sim.doorState === 'open' &&
      this.sim.slideArmed &&
      !this.sim.flooding &&
      (this.sim.raftState === 'deflated_limp' || this.sim.manualInflatePulled);
    const mih = $('manualInflateBtn');
    mih.classList.toggle('hidden', !showManualHandle);
    mih.classList.toggle('pulled', this.sim.manualInflatePulled);
  }

  renderSopPanel() {
    $('scoreChip').textContent = String(this.sim.score);
    $('sopScoreDisplay').textContent = String(this.sim.score);

    // 动态阶段提示
    let phase = '步骤 1：请先点击观察窗评估外部水位与火情';
    if (this.sim.finished) {
      phase = '本次演练已结束';
    } else if (this.mode === 'exam') {
      phase = '盲测考核进行中（不提示下一步）';
    } else if (this.cfg.residualPressure) {
      phase = '⚠ 余压红灯闪烁：严禁抬手柄，请点击「报告余压/异常」或封门';
    } else if (this.sim.inspectedWindow && (this.cfg.waterLevel >= 52 || this.cfg.outsideFire)) {
      phase = '⚠ 外部存在致命风险：请立即点击「封锁出口分流」';
    } else if (this.sim.doorState === 'closed') {
      if (!this.sim.inspectedWindow) phase = '步骤 1：贴窗观察外部水位是否低于门槛';
      else if (!this.sim.slideArmed) phase = '步骤 2：发现未预位！先拔出安全销并将预位杆拨至 ARMED';
      else if (!this.sim.assistGripped) phase = '步骤 3：紧抓右侧门框「辅助抓手 (Assist Handle)」';
      else phase = '步骤 4：向上抬起「舱门操作手柄」并推开舱门';
    } else if (this.sim.doorState === 'ajar_manual_push') {
      phase = '特情处置：气瓶助力失效，请连续用力推门至阵风锁锁定';
    } else if (this.sim.doorState === 'open') {
      if (this.sim.raftState === 'deflated_limp') phase = '特情处置：救生筏未自动充气，请拉动右侧红色「人工充气手柄」';
      else if (this.sim.raftState === 'failed_permanently') phase = '特情处置：人工充气失效，请立即「封锁出口分流」';
      else if (this.sim.raftState === 'inflated') phase = '最终步骤：救生筏已就绪，点击「指挥水上撤离」下达口令';
    }
    $('sopPhaseText').textContent = phase;

    // 关键 SOP 检查点
    const checks = [
      {
        label: '1. 贴窗观察外部水位与火情',
        state: this.sim.inspectedWindow ? 'done' : 'pending',
        badge: this.sim.inspectedWindow ? '已完成' : '待执行',
      },
      {
        label: '2. 核查余压警示灯与滑梯预位 (ARMED)',
        state: this.cfg.residualPressure
          ? 'warn'
          : this.sim.slideArmed
            ? 'done'
            : 'warn',
        badge: this.cfg.residualPressure
          ? '余压告警!'
          : this.sim.slideArmed
            ? '已预位'
            : '未预位!',
      },
      {
        label: '3. 紧抓门框辅助抓手 (Assist Handle)',
        state: this.sim.assistGripped ? 'done' : 'pending',
        badge: this.sim.assistGripped ? '已抓稳' : '未抓持',
      },
      {
        label: '4. 安全开门 & 阵风锁锁定',
        state: this.sim.flooding ? 'fail' : this.sim.gustLocked ? 'done' : 'pending',
        badge: this.sim.flooding ? '违章进水' : this.sim.gustLocked ? '已锁定' : '门关闭',
      },
      {
        label: '5. 滑梯救生筏状态确认 / 人工充气',
        state:
          this.sim.raftState === 'inflated'
            ? 'done'
            : this.sim.raftState === 'deflated_limp'
              ? 'warn'
              : this.sim.raftState === 'failed_permanently' || this.sim.raftState === 'no_slide_disarmed'
                ? 'fail'
                : 'pending',
        badge:
          this.sim.raftState === 'inflated'
            ? '充气饱满'
            : this.sim.raftState === 'deflated_limp'
              ? '未充气!'
              : this.sim.raftState === 'failed_permanently'
                ? '彻底失效'
                : this.sim.raftState === 'no_slide_disarmed'
                  ? '未释放'
                  : '待展开',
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
  window.__trainerApp = new A320DitchingTrainerApp();
});
})(window);
