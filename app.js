const STORAGE_KEY = "headache-diary-ready-entries-v1";
const LEGACY_STORAGE_KEYS = [];
const CUSTOM_OPTION_STORAGE_KEY = "headache-diary-ready-custom-options-v1";
const HIDDEN_OPTION_STORAGE_KEY = "headache-diary-ready-hidden-options-v1";

const BASE_OPTIONS = {
  locations: ["太阳穴", "牙龈", "脖子上的筋", "眼眶"],
  triggers: ["睡眠不足", "情绪", "工作", "过度运动", "压力", "天气变化", "饮食不规律"],
  medications: ["布洛芬", "散利痛", "瑞美吉泮"]
};

const FIELD_LABELS = {
  locations: "疼痛位置",
  triggers: "诱因",
  medications: "药物"
};

const ADDER_PLACEHOLDERS = {
  locations: "添加新的疼痛位置",
  triggers: "添加新的诱因",
  medications: "添加新的药物"
};

const DEMO_NOTE_PATTERNS = [
  /你可以(?:试试|直接)改这条[，,\s]*看看交互手感/g,
  /你可以试一下新的总结筛选[和与及\s]*顶部切换按钮/g
];

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const FIELD_KEYS = ["locations", "triggers", "medications"];
const now = new Date();

const state = {
  activeTab: "calendar",
  currentMonth: firstOfMonth(now),
  selectedDateKey: formatDateKey(now),
  entries: loadEntries(),
  customOptions: loadCustomOptions(),
  hiddenOptions: loadHiddenOptions(),
  draftEntry: null,
  openAdderField: null,
  optionDeleteTarget: null,
  customInputs: createBlankCustomInputs(),
  calendarFeedback: "",
  editorFeedback: "",
  summaryFilter: {
    mode: "month",
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    customStart: formatDateKey(firstOfMonth(now)),
    customEnd: formatDateKey(now)
  }
};

const refs = {
  topbarActions: document.querySelector(".topbar-actions"),
  calendarView: document.getElementById("calendarView"),
  editorView: document.getElementById("editorView"),
  summaryView: document.getElementById("summaryView"),
  monthLabel: document.getElementById("monthLabel"),
  monthMeta: document.getElementById("monthMeta"),
  calendarGrid: document.getElementById("calendarGrid"),
  exportButton: document.getElementById("exportButton"),
  selectedDateLabel: document.getElementById("selectedDateLabel"),
  recordStateBadge: document.getElementById("recordStateBadge"),
  dailySummary: document.getElementById("dailySummary"),
  diaryActionButton: document.getElementById("diaryActionButton"),
  deleteButton: document.getElementById("deleteButton"),
  calendarFeedback: document.getElementById("calendarFeedback"),
  editorTitle: document.getElementById("editorTitle"),
  editorDateLabel: document.getElementById("editorDateLabel"),
  painLevelInput: document.getElementById("painLevelInput"),
  painLevelValue: document.getElementById("painLevelValue"),
  vomitingGroup: document.getElementById("vomitingGroup"),
  locationsGroup: document.getElementById("locationsGroup"),
  triggersGroup: document.getElementById("triggersGroup"),
  medicationsGroup: document.getElementById("medicationsGroup"),
  reliefLevelInput: document.getElementById("reliefLevelInput"),
  reliefLevelValue: document.getElementById("reliefLevelValue"),
  notesInput: document.getElementById("notesInput"),
  entryForm: document.getElementById("entryForm"),
  editorFeedback: document.getElementById("editorFeedback"),
  summaryScopeLabel: document.getElementById("summaryScopeLabel"),
  summaryModeButtons: Array.from(document.querySelectorAll("[data-summary-mode]")),
  monthFilterFields: document.getElementById("monthFilterFields"),
  customFilterFields: document.getElementById("customFilterFields"),
  summaryYearSelect: document.getElementById("summaryYearSelect"),
  summaryMonthSelect: document.getElementById("summaryMonthSelect"),
  summaryStartInput: document.getElementById("summaryStartInput"),
  summaryEndInput: document.getElementById("summaryEndInput"),
  summaryFilterFeedback: document.getElementById("summaryFilterFeedback"),
  summaryCards: document.getElementById("summaryCards"),
  distributionTitle: document.getElementById("distributionTitle"),
  distributionHint: document.getElementById("distributionHint"),
  summaryDistribution: document.getElementById("summaryDistribution"),
  triggerRanking: document.getElementById("triggerRanking"),
  locationRanking: document.getElementById("locationRanking"),
  medicationRanking: document.getElementById("medicationRanking"),
  triggerCountLabel: document.getElementById("triggerCountLabel"),
  locationCountLabel: document.getElementById("locationCountLabel"),
  medicationCountLabel: document.getElementById("medicationCountLabel"),
  insightList: document.getElementById("insightList"),
  navButtons: Array.from(document.querySelectorAll("[data-tab]")),
  optionAdders: createOptionAdderRefs()
};

const cleanedEntries = cleanLoadedEntries(state.entries);
if (cleanedEntries.changed) {
  state.entries = cleanedEntries.entries;
  persistEntries();
}

ensureSelectedMonthVisible();
loadDraftForSelectedDate();
render();
bindEvents();

function bindEvents() {
  document.getElementById("todayButton").addEventListener("click", () => {
    const today = new Date();
    state.currentMonth = firstOfMonth(today);
    state.selectedDateKey = formatDateKey(today);
    loadDraftForSelectedDate();
    resetEditorUi();
    setCalendarFeedback("");
    render();
  });

  document.getElementById("prevMonthButton").addEventListener("click", () => shiftCalendarMonth(-1));
  document.getElementById("nextMonthButton").addEventListener("click", () => shiftCalendarMonth(1));
  refs.exportButton.addEventListener("click", exportEntriesAsCsv);

  refs.calendarGrid.addEventListener("click", (event) => {
    const target = event.target.closest("[data-date-key]");
    if (!target) {
      return;
    }

    state.selectedDateKey = target.dataset.dateKey;
    state.currentMonth = firstOfMonth(parseDateKey(state.selectedDateKey));
    loadDraftForSelectedDate();
    resetEditorUi();
    setCalendarFeedback("");
    render();
  });

  refs.navButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (state.activeTab === button.dataset.tab) {
        return;
      }

      if (state.activeTab === "editor") {
        loadDraftForSelectedDate();
        resetEditorUi();
      }

      state.activeTab = button.dataset.tab;
      setEditorFeedback("");
      render();
    });
  });

  refs.diaryActionButton.addEventListener("click", openEditor);
  document.getElementById("backToCalendarButton").addEventListener("click", returnToCalendar);
  document.getElementById("cancelButton").addEventListener("click", returnToCalendar);

  refs.deleteButton.addEventListener("click", () => {
    if (!state.entries[state.selectedDateKey]) {
      return;
    }

    const confirmed = window.confirm("删除这一天的头疼日记后，会恢复成默认不头疼。要继续吗？");
    if (!confirmed) {
      return;
    }

    delete state.entries[state.selectedDateKey];
    persistEntries();
    loadDraftForSelectedDate();
    resetEditorUi();
    setCalendarFeedback("已删除记录，这一天恢复为默认无头痛。");
    render();
  });

  refs.vomitingGroup.addEventListener("click", handleSegmentClick);
  refs.locationsGroup.addEventListener("click", handleChipGroupClick);
  refs.triggersGroup.addEventListener("click", handleChipGroupClick);
  refs.medicationsGroup.addEventListener("click", handleChipGroupClick);

  refs.painLevelInput.addEventListener("input", (event) => {
    state.draftEntry.painLevel = Number(event.target.value);
    refs.painLevelValue.textContent = String(state.draftEntry.painLevel);
  });

  refs.reliefLevelInput.addEventListener("input", (event) => {
    state.draftEntry.reliefLevel = Number(event.target.value);
    refs.reliefLevelValue.textContent = String(state.draftEntry.reliefLevel);
  });

  refs.notesInput.addEventListener("input", (event) => {
    state.draftEntry.notes = event.target.value;
  });

  refs.entryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    state.entries[state.selectedDateKey] = sanitizeEntry(state.draftEntry);
    persistEntries();
    loadDraftForSelectedDate();
    resetEditorUi();
    state.activeTab = "calendar";
    setCalendarFeedback("已保存这一天的头疼日记。");
    render();
  });

  Object.entries(refs.optionAdders).forEach(([field, adder]) => {
    adder.button.addEventListener("click", () => toggleOptionAdder(field));
    adder.confirm.addEventListener("click", () => commitCustomOption(field));
    adder.cancel.addEventListener("click", () => closeOptionAdder(field));

    adder.input.addEventListener("input", (event) => {
      state.customInputs[field] = event.target.value;
      setEditorFeedback("");
    });

    adder.input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitCustomOption(field);
      }

      if (event.key === "Escape") {
        event.preventDefault();
        closeOptionAdder(field);
      }
    });
  });

  refs.summaryModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.summaryFilter.mode = button.dataset.summaryMode;
      setSummaryFilterFeedback("");
      render();
    });
  });

  refs.summaryYearSelect.addEventListener("change", (event) => {
    state.summaryFilter.year = Number(event.target.value);
    setSummaryFilterFeedback("");
    render();
  });

  refs.summaryMonthSelect.addEventListener("change", (event) => {
    state.summaryFilter.month = Number(event.target.value);
    setSummaryFilterFeedback("");
    render();
  });

  refs.summaryStartInput.addEventListener("change", (event) => {
    state.summaryFilter.customStart = event.target.value || state.summaryFilter.customStart;
    render();
  });

  refs.summaryEndInput.addEventListener("change", (event) => {
    state.summaryFilter.customEnd = event.target.value || state.summaryFilter.customEnd;
    render();
  });

  document.getElementById("summaryResetButton").addEventListener("click", () => {
    const today = new Date();
    state.summaryFilter = {
      mode: "month",
      year: today.getFullYear(),
      month: today.getMonth() + 1,
      customStart: formatDateKey(firstOfMonth(today)),
      customEnd: formatDateKey(today)
    };
    setSummaryFilterFeedback("");
    render();
  });
}

function render() {
  renderTabs();
  renderCalendar();
  renderDailySummary();
  renderEditor();
  renderSummary();
}

function renderTabs() {
  refs.calendarView.classList.toggle("is-active", state.activeTab === "calendar");
  refs.editorView.classList.toggle("is-active", state.activeTab === "editor");
  refs.summaryView.classList.toggle("is-active", state.activeTab === "summary");
  refs.topbarActions.classList.toggle("is-hidden", state.activeTab === "editor");

  refs.navButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tab === state.activeTab);
  });
}

function renderCalendar() {
  refs.monthLabel.textContent = formatMonthTitle(state.currentMonth);

  const monthEntries = getEntriesForMonth(state.currentMonth);
  const totalDays = daysInMonth(state.currentMonth);
  refs.monthMeta.textContent = `本月头痛 ${monthEntries.length} 天，其余 ${totalDays - monthEntries.length} 天默认无头痛`;
  refs.calendarFeedback.textContent = state.calendarFeedback;

  refs.calendarGrid.innerHTML = getCalendarCells(state.currentMonth)
    .map((cell) => renderCalendarCell(cell))
    .join("");
}

function renderCalendarCell(cell) {
  const entry = state.entries[cell.dateKey];
  const recordType = getRecordType(entry);
  const classes = [
    "calendar-day",
    cell.isCurrentMonth ? "" : "is-outside",
    state.selectedDateKey === cell.dateKey ? "is-selected" : ""
  ].filter(Boolean).join(" ");

  const mark = entry
    ? `<span class="day-mark"><i class="day-dot headache"></i>${entry.painLevel}级</span>`
    : "";

  return `
    <button type="button" class="${classes}" data-date-key="${cell.dateKey}" data-record="${recordType}">
      <span class="day-number">${cell.date.getDate()}</span>
      ${mark}
    </button>
  `;
}

function renderDailySummary() {
  const selectedDate = parseDateKey(state.selectedDateKey);
  const entry = state.entries[state.selectedDateKey];

  refs.selectedDateLabel.textContent = formatDateTitle(selectedDate);
  refs.recordStateBadge.textContent = entry ? "已记录症状" : "默认平稳";
  refs.diaryActionButton.textContent = entry ? "编辑当天记录" : "添加当天记录";
  refs.deleteButton.hidden = !entry;

  if (!entry) {
    refs.dailySummary.innerHTML = `
      <div class="summary-empty compact-empty">
        <strong>这一天默认无头痛</strong>
        <div class="support-text">如果有不适，再点下面按钮补记当天症状。</div>
      </div>
    `;
    return;
  }

  refs.dailySummary.innerHTML = `
    <div class="summary-metrics summary-metrics-compact">
      ${renderMetric("疼痛", `${entry.painLevel}/10`)}
      ${renderMetric("呕吐", entry.vomiting === "yes" ? "是" : "否")}
      ${renderMetric("缓解", formatReliefLevelText(entry.reliefLevel))}
    </div>
    <div class="summary-block compact-summary-block">
      ${renderCompactSummaryRows([
        { key: "位置", value: renderCompactTagList(entry.locations, "未填") },
        { key: "诱因", value: renderCompactTagList(entry.triggers, "未填") },
        { key: "用药", value: renderCompactTagList(entry.medications, "未填") }
      ])}
    </div>
  `;
}

function renderEditor() {
  const selectedDate = parseDateKey(state.selectedDateKey);
  const entry = state.entries[state.selectedDateKey];

  refs.editorTitle.textContent = `${entry ? "编辑" : "添加"}头疼日记`;
  refs.editorDateLabel.textContent = formatDateTitle(selectedDate);
  refs.editorFeedback.textContent = state.editorFeedback;

  if (state.activeTab !== "editor") {
    return;
  }

  refs.painLevelInput.value = String(state.draftEntry.painLevel);
  refs.painLevelValue.textContent = String(state.draftEntry.painLevel);
  refs.reliefLevelInput.value = String(state.draftEntry.reliefLevel);
  refs.reliefLevelValue.textContent = String(state.draftEntry.reliefLevel);

  renderSegmentGroup(refs.vomitingGroup, "vomiting", [
    { label: "是", value: "yes" },
    { label: "否", value: "no" }
  ], state.draftEntry.vomiting);

  renderChipGroup(
    refs.locationsGroup,
    "locations",
    getSelectableOptions("locations", state.draftEntry.locations),
    state.draftEntry.locations
  );

  renderChipGroup(
    refs.triggersGroup,
    "triggers",
    getSelectableOptions("triggers", state.draftEntry.triggers),
    state.draftEntry.triggers
  );

  renderChipGroup(
    refs.medicationsGroup,
    "medications",
    getSelectableOptions("medications", state.draftEntry.medications),
    state.draftEntry.medications
  );

  renderOptionAdder("locations");
  renderOptionAdder("triggers");
  renderOptionAdder("medications");
  refs.notesInput.value = state.draftEntry.notes;
}

function renderSummary() {
  const filterFeedback = normalizeSummaryFilter();
  renderSummaryFilterControls(filterFeedback);

  const summaryContext = getSummaryContext();
  const rangeEntries = getEntriesForRange(summaryContext.start, summaryContext.end);
  const summary = buildSummary(rangeEntries, summaryContext.totalDays, summaryContext.label);

  refs.summaryScopeLabel.textContent = summaryContext.scopeText;
  refs.summaryCards.innerHTML = [
    { label: "头痛天数", value: summary.headacheDays, note: `占这段时间 ${summary.headacheRatio}` },
    { label: "默认无头痛", value: summary.defaultNoHeadacheDays, note: "没有头疼日记的日期" },
    { label: "平均疼痛", value: summary.averagePainText, note: summary.highPainNote },
    { label: "呕吐天数", value: summary.vomitingDays, note: `平均缓解 ${summary.averageReliefText}/10` },
    { label: "最高频诱因", value: summary.topTrigger || "暂无", note: summary.topTriggerCount ? `${summary.topTriggerCount} 次` : "继续记录" },
    { label: "最高频位置", value: summary.topLocation || "暂无", note: summary.topLocationCount ? `${summary.topLocationCount} 次` : "继续记录" }
  ].map((card) => `
    <article class="summary-card">
      <div class="card-label">${card.label}</div>
      <div class="card-value">${card.value}</div>
      <div class="card-note">${card.note}</div>
    </article>
  `).join("");

  renderSummaryDistribution(summaryContext);

  refs.triggerCountLabel.textContent = summary.triggerTotal ? `这段时间共出现 ${summary.triggerTotal} 次诱因` : "这段时间没有头疼诱因记录";
  refs.locationCountLabel.textContent = summary.locationTotal ? `这段时间共记录 ${summary.locationTotal} 次疼痛位置` : "这段时间没有疼痛位置记录";
  refs.medicationCountLabel.textContent = summary.medicationTotal ? `这段时间共记录 ${summary.medicationTotal} 次用药` : "这段时间没有用药记录";

  renderRanking(refs.triggerRanking, summary.triggerRanking, "这段时间还没有可统计的诱因。");
  renderRanking(refs.locationRanking, summary.locationRanking, "这段时间还没有可统计的疼痛位置。");
  renderRanking(refs.medicationRanking, summary.medicationRanking, "这段时间还没有可统计的用药。");

  if (summary.insights.length === 0) {
    refs.insightList.innerHTML = '<div class="empty-state">这段时间还没有头疼日记，默认都算作无头痛日。</div>';
  } else {
    refs.insightList.innerHTML = summary.insights.map((item) => `<div class="insight-item">${item}</div>`).join("");
  }
}

function renderSummaryFilterControls(filterFeedback) {
  refs.summaryModeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.summaryMode === state.summaryFilter.mode);
  });

  refs.monthFilterFields.classList.toggle("is-hidden", state.summaryFilter.mode !== "month");
  refs.customFilterFields.classList.toggle("is-hidden", state.summaryFilter.mode !== "custom");

  const years = getSummaryYearOptions();
  refs.summaryYearSelect.innerHTML = years.map((year) => `<option value="${year}">${year} 年</option>`).join("");
  refs.summaryYearSelect.value = String(state.summaryFilter.year);

  refs.summaryMonthSelect.innerHTML = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    return `<option value="${month}">${month} 月</option>`;
  }).join("");
  refs.summaryMonthSelect.value = String(state.summaryFilter.month);

  refs.summaryStartInput.value = state.summaryFilter.customStart;
  refs.summaryEndInput.value = state.summaryFilter.customEnd;
  setSummaryFilterFeedback(filterFeedback);
}

function renderSummaryDistribution(summaryContext) {
  if (summaryContext.mode === "month") {
    refs.distributionTitle.textContent = `${summaryContext.label} 热度`;
    refs.distributionHint.textContent = "颜色越深代表疼痛越重";
    refs.summaryDistribution.className = "mini-calendar";
    refs.summaryDistribution.innerHTML = getCalendarCells(summaryContext.start).map((cell) => {
      const entry = state.entries[cell.dateKey];
      const recordType = getRecordType(entry);
      const outsideClass = cell.isCurrentMonth ? "" : "is-outside";
      return `<div class="mini-day ${outsideClass}" data-record="${recordType}">${cell.date.getDate()}</div>`;
    }).join("");
    return;
  }

  refs.distributionTitle.textContent = "时间范围热度";
  refs.distributionHint.textContent = "按日期顺序展示，颜色越深代表疼痛越重";
  refs.summaryDistribution.className = "mini-calendar";
  refs.summaryDistribution.innerHTML = getDateKeysInRange(summaryContext.start, summaryContext.end).map((dateKey) => {
    const date = parseDateKey(dateKey);
    const entry = state.entries[dateKey];
    return `
      <div class="mini-day range-day" data-record="${getRecordType(entry)}">
        <span class="range-day-label">${date.getMonth() + 1}/${date.getDate()}</span>
        <span class="range-day-date">${WEEKDAYS[date.getDay()].slice(1)}</span>
      </div>
    `;
  }).join("");
}

function renderSegmentGroup(container, field, options, selectedValue) {
  container.innerHTML = options.map((option) => {
    const activeClass = option.value === selectedValue ? "is-active" : "";
    return `
      <button
        type="button"
        class="segment-button ${activeClass}"
        data-kind="segment"
        data-field="${field}"
        data-value="${option.value}"
      >
        ${option.label}
      </button>
    `;
  }).join("");
}

function renderChipGroup(container, field, options, selectedValues) {
  container.innerHTML = options.map((option) => {
    const isActive = selectedValues.includes(option);
    const subtleClass = field === "medications" && isActive ? "subtle-active" : "";
    const shouldShowDelete = state.optionDeleteTarget
      && state.optionDeleteTarget.field === field
      && state.optionDeleteTarget.value === option;
    return `
      <span class="chip-item">
        <button
          type="button"
          class="chip-button ${isActive ? "is-active" : ""} ${subtleClass}"
          data-kind="chip"
          data-field="${field}"
          data-value="${escapeHtml(option)}"
        >
          ${escapeHtml(option)}
        </button>
        ${shouldShowDelete ? `
          <button
            type="button"
            class="chip-delete-button"
            data-kind="delete-option"
            data-field="${field}"
            data-value="${escapeHtml(option)}"
            aria-label="删除 ${escapeHtml(option)}"
          >
            🗑
          </button>
        ` : ""}
      </span>
    `;
  }).join("");
}

function renderOptionAdder(field) {
  const adder = refs.optionAdders[field];
  const isOpen = state.openAdderField === field;

  adder.row.classList.toggle("is-hidden", !isOpen);
  adder.button.textContent = "+";
  adder.input.placeholder = ADDER_PLACEHOLDERS[field];
  adder.input.value = state.customInputs[field];
}

function renderRanking(container, ranking, emptyText) {
  if (ranking.length === 0) {
    container.innerHTML = `<div class="empty-state">${emptyText}</div>`;
    return;
  }

  const maxCount = ranking[0].count || 1;
  container.innerHTML = ranking.map((item, index) => {
    const width = Math.max(22, Math.round((item.count / maxCount) * 100));
    return `
      <div class="ranking-row">
        <div class="ranking-index">${index + 1}</div>
        <div class="ranking-bar">
          <div class="ranking-fill" style="width: ${width}%"></div>
          <div class="ranking-label">${item.label}</div>
        </div>
        <div class="ranking-count">${item.count} 次</div>
      </div>
    `;
  }).join("");
}

function renderMetric(label, value) {
  return `
    <div class="metric-pill">
      <span class="metric-label">${label}</span>
      <span class="metric-value">${value}</span>
    </div>
  `;
}

function renderSummaryBlock(label, valueMarkup) {
  return `
    <div class="summary-block">
      <div class="summary-block-label">${label}</div>
      <div class="summary-block-content">${valueMarkup}</div>
    </div>
  `;
}

function renderInlineSummaryGroup(items) {
  return `
    <div class="summary-inline-items">
      ${items.map((item) => `
        <span class="summary-inline-item">
          <span class="summary-inline-key">${item.key}</span>
          <span class="summary-inline-value">${item.value}</span>
        </span>
      `).join("")}
    </div>
  `;
}

function renderTagList(values, emptyLabel) {
  if (!values.length) {
    return `<span class="summary-block-content is-muted">${emptyLabel}</span>`;
  }

  return `<div class="tag-list">${values.map((value) => `<span class="tag">${escapeHtml(value)}</span>`).join("")}</div>`;
}

function renderCompactTagList(values, emptyLabel) {
  if (!values.length) {
    return `<span class="summary-block-content is-muted">${emptyLabel}</span>`;
  }

  return `<div class="tag-list tag-list-compact">${values.map((value) => `<span class="tag">${escapeHtml(value)}</span>`).join("")}</div>`;
}

function renderCompactSummaryRows(items) {
  return `
    <div class="compact-detail-list">
      ${items.map((item) => `
        <div class="compact-detail-row">
          <span class="compact-detail-key">${item.key}</span>
          <div class="compact-detail-value">${item.value}</div>
        </div>
      `).join("")}
    </div>
  `;
}

function handleSegmentClick(event) {
  const button = event.target.closest("[data-kind='segment']");
  if (!button) {
    return;
  }

  const { field, value } = button.dataset;
  state.draftEntry[field] = value;
  renderEditor();
}

function handleChipGroupClick(event) {
  const deleteButton = event.target.closest("[data-kind='delete-option']");
  if (deleteButton) {
    deleteOption(deleteButton.dataset.field, deleteButton.dataset.value);
    return;
  }

  const button = event.target.closest("[data-kind='chip']");
  if (!button) {
    return;
  }

  const { field, value } = button.dataset;
  const currentValues = state.draftEntry[field];
  state.draftEntry[field] = currentValues.includes(value)
    ? currentValues.filter((item) => item !== value)
    : unique([...currentValues, value]);
  state.optionDeleteTarget = { field, value };

  renderEditor();
}

function deleteOption(field, value) {
  const normalizedValue = normalizeOptionLabel(value);
  const confirmed = window.confirm(`删除“${normalizedValue}”这个${FIELD_LABELS[field]}选项？它会从选项列表和已有记录里一起移除。`);
  if (!confirmed) {
    return;
  }

  if (BASE_OPTIONS[field].includes(normalizedValue)) {
    state.hiddenOptions[field] = unique([...state.hiddenOptions[field], normalizedValue]);
    persistHiddenOptions();
  } else {
    state.customOptions[field] = state.customOptions[field].filter((item) => item !== normalizedValue);
    persistCustomOptions();
  }

  removeOptionFromEntries(field, normalizedValue);
  state.draftEntry[field] = state.draftEntry[field].filter((item) => item !== normalizedValue);
  state.optionDeleteTarget = null;
  setEditorFeedback(`已删除这个${FIELD_LABELS[field]}选项。`);
  renderEditor();
}

function openEditor() {
  loadDraftForSelectedDate();
  resetEditorUi();
  state.activeTab = "editor";
  setCalendarFeedback("");
  render();
}

function returnToCalendar() {
  loadDraftForSelectedDate();
  resetEditorUi();
  state.activeTab = "calendar";
  render();
}

function toggleOptionAdder(field) {
  if (state.openAdderField === field) {
    closeOptionAdder(field);
    return;
  }

  if (state.openAdderField) {
    state.customInputs[state.openAdderField] = "";
  }

  state.openAdderField = field;
  state.optionDeleteTarget = null;
  setEditorFeedback("");
  renderEditor();
  refs.optionAdders[field].input.focus();
}

function closeOptionAdder(field) {
  state.customInputs[field] = "";
  if (state.openAdderField === field) {
    state.openAdderField = null;
  }
  setEditorFeedback("");
  renderEditor();
}

function commitCustomOption(field) {
  const value = normalizeOptionLabel(state.customInputs[field]);

  if (!value) {
    setEditorFeedback(`先输入新的${FIELD_LABELS[field]}。`);
    refs.optionAdders[field].input.focus();
    return;
  }

  const existingOptions = getSelectableOptions(field);
  if (!existingOptions.includes(value)) {
    state.customOptions[field] = [...state.customOptions[field], value];
    persistCustomOptions();
  }

  if (state.hiddenOptions[field].includes(value)) {
    state.hiddenOptions[field] = state.hiddenOptions[field].filter((item) => item !== value);
    persistHiddenOptions();
  }

  state.draftEntry[field] = unique([...state.draftEntry[field], value]);
  state.customInputs[field] = "";
  state.openAdderField = null;
  state.optionDeleteTarget = { field, value };
  setEditorFeedback(existingOptions.includes(value) ? `已选中这个${FIELD_LABELS[field]}。` : "");
  renderEditor();
}

function resetEditorUi() {
  state.openAdderField = null;
  state.optionDeleteTarget = null;
  state.customInputs = createBlankCustomInputs();
  setEditorFeedback("");
}

function shiftCalendarMonth(offset) {
  state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() + offset, 1);

  const selectedDate = parseDateKey(state.selectedDateKey);
  if (
    selectedDate.getFullYear() !== state.currentMonth.getFullYear()
    || selectedDate.getMonth() !== state.currentMonth.getMonth()
  ) {
    const fallbackDay = Math.min(selectedDate.getDate(), daysInMonth(state.currentMonth));
    state.selectedDateKey = formatDateKey(
      new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth(), fallbackDay)
    );
  }

  loadDraftForSelectedDate();
  resetEditorUi();
  setCalendarFeedback("");
  render();
}

function exportEntriesAsCsv() {
  const rows = buildExportRows();
  const csvLines = [
    ["日期", "是否头痛", "疼痛等级", "是否呕吐", "疼痛位置", "可能诱因", "吃了什么药", "缓解程度", "备注"],
    ...rows
  ].map((row) => row.map(csvEscape).join(","));

  downloadFile(
    `头疼日记ready_${formatDateKey(new Date())}.csv`,
    `\ufeff${csvLines.join("\r\n")}`,
    "text/csv;charset=utf-8;"
  );

  setCalendarFeedback(rows.length ? `已导出 ${rows.length} 条头痛记录。` : "已导出表头，目前还没有头痛记录。");
  render();
}

function buildExportRows() {
  return Object.entries(state.entries)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, entry]) => ([
      dateKey,
      "是",
      String(entry.painLevel),
      entry.vomiting === "yes" ? "是" : "否",
      joinExportValues(entry.locations),
      joinExportValues(entry.triggers),
      joinExportValues(entry.medications),
      String(entry.reliefLevel),
      entry.notes || ""
    ]));
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

function buildSummary(rangeEntries, totalDays, label) {
  const headacheDays = rangeEntries.length;
  const painValues = rangeEntries.map(({ entry }) => entry.painLevel);
  const averagePain = headacheDays ? (painValues.reduce((sum, value) => sum + value, 0) / headacheDays) : 0;
  const vomitingDays = rangeEntries.filter(({ entry }) => entry.vomiting === "yes").length;
  const reliefValues = rangeEntries.map(({ entry }) => entry.reliefLevel);
  const averageRelief = headacheDays ? (reliefValues.reduce((sum, value) => sum + value, 0) / headacheDays) : 0;

  const triggerRanking = countValues(rangeEntries.flatMap(({ entry }) => entry.triggers));
  const locationRanking = countValues(rangeEntries.flatMap(({ entry }) => entry.locations));
  const medicationRanking = countValues(rangeEntries.flatMap(({ entry }) => entry.medications));

  const mostPainful = rangeEntries.reduce((best, current) => {
    if (!best || current.entry.painLevel > best.entry.painLevel) {
      return current;
    }
    return best;
  }, null);

  const longestStreak = getLongestStreak(rangeEntries.map(({ dateKey }) => dateKey));
  const insights = [];

  if (headacheDays > 0) {
    insights.push(`${label} 一共写了 ${headacheDays} 天头疼日记，其余 ${Math.max(0, totalDays - headacheDays)} 天默认视为无头痛。`);

    if (triggerRanking[0]) {
      insights.push(`最常见诱因是“${triggerRanking[0].label}”，这段时间出现了 ${triggerRanking[0].count} 次。`);
    }

    if (locationRanking[0]) {
      insights.push(`疼痛最常出现在“${locationRanking[0].label}”，后续很适合继续做月份之间的对比。`);
    }

    if (medicationRanking[0]) {
      insights.push(`最常用药物是“${medicationRanking[0].label}”，这段时间记录了 ${medicationRanking[0].count} 次。`);
    }

    if (mostPainful) {
      insights.push(`最重的一次发生在 ${formatShortDateWithYear(parseDateKey(mostPainful.dateKey))}，疼痛等级 ${mostPainful.entry.painLevel}。`);
    }

    if (longestStreak > 1) {
      insights.push(`最长连续头痛是 ${longestStreak} 天，可以重点回看那几天前后的诱因。`);
    }
  }

  return {
    headacheDays,
    defaultNoHeadacheDays: Math.max(0, totalDays - headacheDays),
    headacheRatio: totalDays ? `${Math.round((headacheDays / totalDays) * 100)}%` : "0%",
    averagePainText: headacheDays ? averagePain.toFixed(1) : "0.0",
    highPainNote: mostPainful ? `最重 ${mostPainful.entry.painLevel} 级` : "这段时间无头疼日记",
    vomitingDays,
    averageReliefText: headacheDays ? averageRelief.toFixed(1) : "0.0",
    topTrigger: triggerRanking[0]?.label || "",
    topTriggerCount: triggerRanking[0]?.count || 0,
    topLocation: locationRanking[0]?.label || "",
    topLocationCount: locationRanking[0]?.count || 0,
    triggerRanking: triggerRanking.slice(0, 5),
    locationRanking: locationRanking.slice(0, 5),
    medicationRanking: medicationRanking.slice(0, 5),
    triggerTotal: rangeEntries.flatMap(({ entry }) => entry.triggers).length,
    locationTotal: rangeEntries.flatMap(({ entry }) => entry.locations).length,
    medicationTotal: rangeEntries.flatMap(({ entry }) => entry.medications).length,
    insights
  };
}

function getSummaryContext() {
  if (state.summaryFilter.mode === "month") {
    const start = new Date(state.summaryFilter.year, state.summaryFilter.month - 1, 1);
    return {
      mode: "month",
      start,
      end: new Date(state.summaryFilter.year, state.summaryFilter.month, 0),
      totalDays: daysInMonth(start),
      label: `${state.summaryFilter.year} 年 ${state.summaryFilter.month} 月`,
      scopeText: `按月查看 ${state.summaryFilter.year} 年 ${state.summaryFilter.month} 月的数据`
    };
  }

  const start = parseDateKey(state.summaryFilter.customStart);
  const end = parseDateKey(state.summaryFilter.customEnd);
  return {
    mode: "custom",
    start,
    end,
    totalDays: getDaysBetweenInclusive(start, end),
    label: `${formatShortDateWithYear(start)} 到 ${formatShortDateWithYear(end)}`,
    scopeText: `自定义范围：${formatShortDateWithYear(start)} 到 ${formatShortDateWithYear(end)}`
  };
}

function normalizeSummaryFilter() {
  if (state.summaryFilter.mode === "month") {
    state.summaryFilter.month = clamp(Number(state.summaryFilter.month || now.getMonth() + 1), 1, 12);
    state.summaryFilter.year = Number(state.summaryFilter.year || now.getFullYear());
    return "";
  }

  const fallbackStart = formatDateKey(firstOfMonth(now));
  const fallbackEnd = formatDateKey(now);
  let startKey = state.summaryFilter.customStart || fallbackStart;
  let endKey = state.summaryFilter.customEnd || fallbackEnd;

  if (startKey > endKey) {
    [startKey, endKey] = [endKey, startKey];
    state.summaryFilter.customStart = startKey;
    state.summaryFilter.customEnd = endKey;
    return "开始日期和结束日期已自动调整顺序。";
  }

  state.summaryFilter.customStart = startKey;
  state.summaryFilter.customEnd = endKey;
  return "";
}

function getSummaryYearOptions() {
  const years = Object.keys(state.entries).map((dateKey) => Number(dateKey.slice(0, 4)));
  const currentYear = now.getFullYear();
  const minYear = Math.min(currentYear - 1, state.currentMonth.getFullYear(), ...years);
  const maxYear = Math.max(currentYear + 1, state.currentMonth.getFullYear(), ...years);

  return Array.from({ length: maxYear - minYear + 1 }, (_, index) => minYear + index);
}

function getCalendarCells(monthDate) {
  const firstDay = firstOfMonth(monthDate);
  const offset = (firstDay.getDay() + 6) % 7;
  const startDate = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - offset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + index);
    return {
      date,
      dateKey: formatDateKey(date),
      isCurrentMonth: date.getMonth() === monthDate.getMonth()
    };
  });
}

function getDateKeysInRange(startDate, endDate) {
  const result = [];
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());

  while (cursor <= endDate) {
    result.push(formatDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return result;
}

function getEntriesForMonth(monthDate) {
  const prefix = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
  return Object.entries(state.entries)
    .filter(([dateKey]) => dateKey.startsWith(prefix))
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, entry]) => ({ dateKey, entry }));
}

function getEntriesForRange(startDate, endDate) {
  const startKey = formatDateKey(startDate);
  const endKey = formatDateKey(endDate);

  return Object.entries(state.entries)
    .filter(([dateKey]) => dateKey >= startKey && dateKey <= endKey)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, entry]) => ({ dateKey, entry }));
}

function getSelectableOptions(field, selectedValues = []) {
  const hiddenValues = state.hiddenOptions[field] || [];
  return unique([
    ...BASE_OPTIONS[field].filter((value) => !hiddenValues.includes(value)),
    ...state.customOptions[field].filter((value) => !hiddenValues.includes(value)),
    ...selectedValues.map(normalizeOptionLabel)
  ].filter(Boolean));
}

function removeOptionFromEntries(field, value) {
  let changed = false;

  Object.entries(state.entries).forEach(([dateKey, entry]) => {
    const currentValues = Array.isArray(entry[field]) ? entry[field] : [];
    const nextValues = currentValues.filter((item) => item !== value);
    if (nextValues.length === currentValues.length) {
      return;
    }

    state.entries[dateKey] = {
      ...entry,
      [field]: nextValues
    };
    changed = true;
  });

  if (changed) {
    persistEntries();
  }
}

function loadDraftForSelectedDate() {
  const storedEntry = state.entries[state.selectedDateKey];
  state.draftEntry = storedEntry ? cloneEntry(storedEntry) : createBlankEntry();
}

function loadEntries() {
  try {
    const storageKey = [STORAGE_KEY, ...LEGACY_STORAGE_KEYS].find((key) => window.localStorage.getItem(key));
    if (!storageKey) {
      return {};
    }

    const raw = window.localStorage.getItem(storageKey);
    return normalizeStoredEntries(JSON.parse(raw));
  } catch (error) {
    return {};
  }
}

function loadCustomOptions() {
  try {
    const raw = window.localStorage.getItem(CUSTOM_OPTION_STORAGE_KEY);
    if (!raw) {
      return createBlankCustomOptions();
    }

    return normalizeStoredCustomOptions(JSON.parse(raw));
  } catch (error) {
    return createBlankCustomOptions();
  }
}

function loadHiddenOptions() {
  try {
    const raw = window.localStorage.getItem(HIDDEN_OPTION_STORAGE_KEY);
    if (!raw) {
      return createBlankHiddenOptions();
    }

    return normalizeStoredHiddenOptions(JSON.parse(raw));
  } catch (error) {
    return createBlankHiddenOptions();
  }
}

function normalizeStoredEntries(entries) {
  if (!entries || typeof entries !== "object") {
    return {};
  }

  return Object.entries(entries).reduce((collection, [dateKey, entry]) => {
    if (!entry || entry.headache === "no") {
      return collection;
    }

    const hasSignal = entry.headache === "yes"
      || typeof entry.painLevel === "number"
      || entry.vomiting === "yes"
      || Array.isArray(entry.locations) && entry.locations.length > 0
      || Array.isArray(entry.triggers) && entry.triggers.length > 0
      || Array.isArray(entry.medications) && entry.medications.length > 0
      || typeof entry.notes === "string" && entry.notes.trim() !== ""
      || typeof entry.reliefLevel === "number"
      || entry.relief;

    if (!hasSignal) {
      return collection;
    }

    collection[dateKey] = sanitizeEntry({
      painLevel: entry.painLevel,
      vomiting: entry.vomiting,
      locations: entry.locations,
      triggers: entry.triggers,
      medications: entry.medications,
      reliefLevel: entry.reliefLevel,
      relief: entry.relief,
      notes: entry.notes
    });

    return collection;
  }, {});
}

function normalizeStoredCustomOptions(options) {
  const normalized = createBlankCustomOptions();

  FIELD_KEYS.forEach((field) => {
    normalized[field] = unique(
      (Array.isArray(options?.[field]) ? options[field] : [])
        .map(normalizeOptionLabel)
        .filter(Boolean)
        .filter((value) => !BASE_OPTIONS[field].includes(value))
    );
  });

  return normalized;
}

function normalizeStoredHiddenOptions(options) {
  const normalized = createBlankHiddenOptions();

  FIELD_KEYS.forEach((field) => {
    normalized[field] = unique(
      (Array.isArray(options?.[field]) ? options[field] : [])
        .map(normalizeOptionLabel)
        .filter(Boolean)
    );
  });

  return normalized;
}

function cleanLoadedEntries(entries) {
  let changed = false;
  const cleaned = Object.entries(entries).reduce((collection, [dateKey, entry]) => {
    const nextEntry = sanitizeEntry(entry);
    if (JSON.stringify(nextEntry) !== JSON.stringify(entry)) {
      changed = true;
    }
    collection[dateKey] = nextEntry;
    return collection;
  }, {});

  return { entries: cleaned, changed };
}

function persistEntries() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function persistCustomOptions() {
  window.localStorage.setItem(CUSTOM_OPTION_STORAGE_KEY, JSON.stringify(state.customOptions));
}

function persistHiddenOptions() {
  window.localStorage.setItem(HIDDEN_OPTION_STORAGE_KEY, JSON.stringify(state.hiddenOptions));
}

function seedEntries(baseMonth) {
  const year = baseMonth.getFullYear();
  const month = baseMonth.getMonth();

  const samples = {
    4: { painLevel: 6, vomiting: "no", locations: ["太阳穴"], triggers: ["工作", "情绪"], medications: ["布洛芬"], reliefLevel: 5, notes: "下午开会后开始痛。" },
    7: { painLevel: 8, vomiting: "yes", locations: ["太阳穴", "眼眶"], triggers: ["睡眠不足", "工作"], medications: ["散利痛"], reliefLevel: 4, notes: "早上醒来就不太舒服。" },
    12: { painLevel: 5, vomiting: "no", locations: ["脖子上的筋"], triggers: ["过度运动"], medications: ["布洛芬"], reliefLevel: 8, notes: "运动后到晚上开始不舒服。" },
    15: { painLevel: 7, vomiting: "no", locations: ["太阳穴", "牙龈"], triggers: ["情绪", "压力"], medications: ["瑞美吉泮"], reliefLevel: 7, notes: "晚上缓下来一些。" },
    18: { painLevel: 4, vomiting: "no", locations: ["眼眶"], triggers: ["天气变化"], medications: [], reliefLevel: 3, notes: "下雨前有点闷痛。" },
    20: { painLevel: 7, vomiting: "yes", locations: ["太阳穴", "眼眶"], triggers: ["工作", "情绪", "睡眠不足"], medications: ["布洛芬", "瑞美吉泮"], reliefLevel: 4, notes: "白天连着开会后更明显。" }
  };

  return Object.entries(samples).reduce((collection, [day, entry]) => {
    const key = formatDateKey(new Date(year, month, Number(day)));
    collection[key] = sanitizeEntry({ ...createBlankEntry(), ...entry });
    return collection;
  }, {});
}

function sanitizeEntry(entry) {
  return {
    painLevel: clamp(Number(entry.painLevel ?? 5), 0, 10),
    vomiting: entry.vomiting === "yes" ? "yes" : "no",
    locations: unique((entry.locations || []).map(normalizeOptionLabel).filter(Boolean)),
    triggers: unique((entry.triggers || []).map(normalizeOptionLabel).filter(Boolean)),
    medications: unique((entry.medications || []).map(normalizeOptionLabel).filter(Boolean)),
    reliefLevel: clamp(Number.isFinite(Number(entry.reliefLevel)) ? Number(entry.reliefLevel) : mapLegacyReliefToLevel(entry.relief), 0, 10),
    notes: cleanNotesText(entry.notes)
  };
}

function createBlankEntry() {
  return {
    painLevel: 5,
    vomiting: "no",
    locations: [],
    triggers: [],
    medications: [],
    reliefLevel: 0,
    notes: ""
  };
}

function cloneEntry(entry) {
  return {
    painLevel: entry.painLevel ?? 5,
    vomiting: entry.vomiting ?? "no",
    locations: [...(entry.locations || [])],
    triggers: [...(entry.triggers || [])],
    medications: [...(entry.medications || [])],
    reliefLevel: clamp(Number(entry.reliefLevel ?? mapLegacyReliefToLevel(entry.relief)), 0, 10),
    notes: entry.notes ?? ""
  };
}

function createBlankCustomOptions() {
  return {
    locations: [],
    triggers: [],
    medications: []
  };
}

function createBlankCustomInputs() {
  return {
    locations: "",
    triggers: "",
    medications: ""
  };
}

function createBlankHiddenOptions() {
  return {
    locations: [],
    triggers: [],
    medications: []
  };
}

function createOptionAdderRefs() {
  return FIELD_KEYS.reduce((collection, field) => {
    collection[field] = {
      button: document.querySelector(`[data-add-toggle="${field}"]`),
      row: document.querySelector(`[data-add-row="${field}"]`),
      input: document.querySelector(`[data-add-input="${field}"]`),
      confirm: document.querySelector(`[data-add-confirm="${field}"]`),
      cancel: document.querySelector(`[data-add-cancel="${field}"]`)
    };
    return collection;
  }, {});
}

function countValues(values) {
  const counts = values.reduce((map, value) => {
    map[value] = (map[value] || 0) + 1;
    return map;
  }, {});

  return Object.entries(counts)
    .sort((left, right) => {
      if (right[1] !== left[1]) {
        return right[1] - left[1];
      }
      return left[0].localeCompare(right[0], "zh-CN");
    })
    .map(([label, count]) => ({ label, count }));
}

function getLongestStreak(dateKeys) {
  if (dateKeys.length === 0) {
    return 0;
  }

  const sorted = [...dateKeys].sort();
  let best = 1;
  let current = 1;

  for (let index = 1; index < sorted.length; index += 1) {
    const previous = parseDateKey(sorted[index - 1]);
    const currentDate = parseDateKey(sorted[index]);
    const diffDays = Math.round((currentDate - previous) / 86400000);

    if (diffDays === 1) {
      current += 1;
      best = Math.max(best, current);
    } else {
      current = 1;
    }
  }

  return best;
}

function getRecordType(entry) {
  if (!entry) {
    return "default-calm";
  }

  if (entry.painLevel >= 7) {
    return "headache-high";
  }

  if (entry.painLevel >= 4) {
    return "headache-mid";
  }

  return "headache-low";
}

function normalizeOptionLabel(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function cleanNotesText(text) {
  let result = String(text || "").trim();

  DEMO_NOTE_PATTERNS.forEach((pattern) => {
    result = result.replace(pattern, "");
  });

  result = result.replace(/^[，。；、\s]+|[，。；、\s]+$/g, "").trim();
  return result;
}

function unique(values) {
  return [...new Set(values)];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function ensureSelectedMonthVisible() {
  const selectedDate = parseDateKey(state.selectedDateKey);
  state.currentMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
}

function firstOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function daysInMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

function getDaysBetweenInclusive(startDate, endDate) {
  return Math.floor((endDate - startDate) / 86400000) + 1;
}

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatMonthTitle(date) {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
}

function formatDateTitle(date) {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日 ${WEEKDAYS[date.getDay()]}`;
}

function formatShortDateWithYear(date) {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function mapLegacyReliefToLevel(relief) {
  if (relief === "yes") {
    return 10;
  }

  if (relief === "partial") {
    return 5;
  }

  if (relief === "no") {
    return 0;
  }

  return 0;
}

function formatReliefLevelText(reliefLevel) {
  return `${clamp(Number(reliefLevel) || 0, 0, 10)}/10`;
}

function joinExportValues(values) {
  return values.join("、");
}

function csvEscape(value) {
  const text = String(value ?? "");

  if (text.includes('"') || text.includes(",") || text.includes("\n") || text.includes("\r")) {
    return `"${text.replaceAll('"', '""')}"`;
  }

  return text;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setCalendarFeedback(message) {
  state.calendarFeedback = message;
}

function setEditorFeedback(message) {
  state.editorFeedback = message;
}

function setSummaryFilterFeedback(message) {
  refs.summaryFilterFeedback.textContent = message;
}
