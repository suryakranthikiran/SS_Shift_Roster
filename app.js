(function () {
  'use strict';

  /* ======================================================================
     1. Constants & Default State
     ====================================================================== */
  const STORAGE_KEY = 'team_shift_roster_planner_v3';
  const MAX_WORKING_DAYS_PER_WEEK = 5;
  const MORNING_SLOTS = 3;
  const AFTERNOON_SLOTS = 4;

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const DAY_NAMES = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
  ];

  const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const SAMPLE_MEMBERS = [
    { id: 'mem_1', name: 'Surya', active: true, unavailableDates: [], unavailableAllWeekends: false },
    { id: 'mem_2', name: 'Shiva', active: true, unavailableDates: [], unavailableAllWeekends: false },
    { id: 'mem_3', name: 'Kanishk', active: true, unavailableDates: [], unavailableAllWeekends: false },
    { id: 'mem_4', name: 'Maithreyi', active: true, unavailableDates: [], unavailableAllWeekends: false },
    { id: 'mem_5', name: 'Keerthana', active: true, unavailableDates: [], unavailableAllWeekends: false },
    { id: 'mem_6', name: 'Jagan', active: true, unavailableDates: [], unavailableAllWeekends: false },
    { id: 'mem_7', name: 'Anvitha', active: true, unavailableDates: [], unavailableAllWeekends: false }
  ];

  const today = new Date();

  let appState = {
    managerName: 'Rama',
    sunThuMorningName: 'Miao',
    sunThuReplacesMorning: false,
    selectedMonth: today.getMonth(),
    selectedYear: today.getFullYear(),
    viewMode: 'table',
    members: [],
    rosters: {}
  };

  let modalDraftDates = new Set();

  /* ======================================================================
     2. DOM Element References
     ====================================================================== */
  const els = {
    monthSelect: document.getElementById('monthSelect'),
    yearSelect: document.getElementById('yearSelect'),
    managerNameInput: document.getElementById('managerNameInput'),
    saveManagerBtn: document.getElementById('saveManagerBtn'),
    sunThuNameInput: document.getElementById('sunThuNameInput'),
    saveSunThuBtn: document.getElementById('saveSunThuBtn'),
    sunThuReplacesMorningCheckbox: document.getElementById('sunThuReplacesMorningCheckbox'),
    addMemberForm: document.getElementById('addMemberForm'),
    newMemberName: document.getElementById('newMemberName'),
    memberList: document.getElementById('memberList'),
    activeMemberCountBadge: document.getElementById('activeMemberCountBadge'),

    generateBtn: document.getElementById('generateBtn'),
    emptyGenerateBtn: document.getElementById('emptyGenerateBtn'),
    shuffleBtn: document.getElementById('shuffleBtn'),
    resetRosterBtn: document.getElementById('resetRosterBtn'),
    tableViewBtn: document.getElementById('tableViewBtn'),
    calendarViewBtn: document.getElementById('calendarViewBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    printBtn: document.getElementById('printBtn'),

    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonBtn: document.getElementById('importJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    resetAllDataBtn: document.getElementById('resetAllDataBtn'),

    alertBox: document.getElementById('alertBox'),
    rosterCardTitle: document.getElementById('rosterCardTitle'),
    rosterStatusBadge: document.getElementById('rosterStatusBadge'),
    emptyRosterState: document.getElementById('emptyRosterState'),
    tableViewContainer: document.getElementById('tableViewContainer'),
    rosterTableBody: document.getElementById('rosterTableBody'),
    calendarViewContainer: document.getElementById('calendarViewContainer'),
    calendarGrid: document.getElementById('calendarGrid'),

    totalsSubtitle: document.getElementById('totalsSubtitle'),
    totalsTableBody: document.getElementById('totalsTableBody'),

    printTitle: document.getElementById('printTitle'),
    printSubtitle: document.getElementById('printSubtitle'),

    memberModal: document.getElementById('memberModal'),
    modalTitle: document.getElementById('modalTitle'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    cancelModalBtn: document.getElementById('cancelModalBtn'),
    saveMemberModalBtn: document.getElementById('saveMemberModalBtn'),
    editMemberId: document.getElementById('editMemberId'),
    editMemberName: document.getElementById('editMemberName'),
    editMemberActive: document.getElementById('editMemberActive'),
    editMemberNoWeekends: document.getElementById('editMemberNoWeekends'),
    modalWeekendChecks: document.getElementById('modalWeekendChecks'),
    unavailableDatePicker: document.getElementById('unavailableDatePicker'),
    addUnavailableDateBtn: document.getElementById('addUnavailableDateBtn'),
    unavailableDateChips: document.getElementById('unavailableDateChips')
  };

  /* ======================================================================
     3. Utility Functions
     ====================================================================== */

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function formatDateKey(year, month, day) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}`;
  }

  function formatMonthKey(year, month) {
    return `${year}-${pad2(month + 1)}`;
  }

  function formatDisplayDate(year, month, day) {
    const shortMonth = MONTH_NAMES[month].slice(0, 3);
    return `${shortMonth} ${pad2(day)}, ${year}`;
  }

  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function generateId() {
    return 'mem_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /** Return Monday date (YYYY-MM-DD) of the Mon–Sun week containing (year, month, day). */
  function getWeekKey(year, month, day) {
    const dt = new Date(year, month, day);
    const dow = dt.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const diffToMonday = dow === 0 ? -6 : 1 - dow;
    dt.setDate(dt.getDate() + diffToMonday);
    return formatDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
  }

  /** True if dayOfWeek is Sunday (0) through Thursday (4). */
  function isSunThuDay(dayOfWeek) {
    return dayOfWeek >= 0 && dayOfWeek <= 4;
  }

  /** Return all calendar day descriptors for a given month. */
  function getMonthDays(year, month) {
    const count = getDaysInMonth(year, month);
    const days = [];
    for (let d = 1; d <= count; d++) {
      const dateObj = new Date(year, month, d);
      const dayOfWeek = dateObj.getDay();
      days.push({
        year,
        month,
        day: d,
        dateKey: formatDateKey(year, month, d),
        weekKey: getWeekKey(year, month, d),
        displayDate: formatDisplayDate(year, month, d),
        dayOfWeek,
        dayName: DAY_NAMES[dayOfWeek],
        shortDay: SHORT_DAY_NAMES[dayOfWeek],
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        isSunThu: isSunThuDay(dayOfWeek)
      });
    }
    return days;
  }

  /** Group weekend days of a month into weekend blocks: [Sat, Sun], [Sun], or [Sat]. */
  function getWeekendBlocks(year, month) {
    const days = getMonthDays(year, month);
    const blocks = [];
    let i = 0;
    while (i < days.length) {
      const cur = days[i];
      if (cur.dayOfWeek === 6) {
        const block = [cur];
        if (i + 1 < days.length && days[i + 1].dayOfWeek === 0) {
          block.push(days[i + 1]);
          i += 2;
        } else {
          i += 1;
        }
        blocks.push(block);
      } else if (cur.dayOfWeek === 0) {
        blocks.push([cur]);
        i += 1;
      } else {
        i += 1;
      }
    }
    return blocks;
  }

  function isMemberUnavailableOnDate(member, dateKey, isWeekend) {
    if (!member || !member.active) return true;
    if (isWeekend && member.unavailableAllWeekends) return true;
    return Array.isArray(member.unavailableDates) && member.unavailableDates.includes(dateKey);
  }

  function getMemberById(id) {
    return appState.members.find((m) => m.id === id) || null;
  }

  function getMemberName(id) {
    if (!id) return 'Unassigned';
    const m = getMemberById(id);
    return m ? m.name : 'Removed Member';
  }

  /** Normalize a day schedule entry so morning is length 3, afternoon is length 4, and weekend has Morning/Afternoon slots. */
  function normalizeDayEntry(entry) {
    const src = entry || {};
    const toArray = (val, size) => {
      const arr = Array.isArray(val) ? val.slice(0, size) : (val ? [val] : []);
      while (arr.length < size) arr.push('');
      return arr.map((v) => (typeof v === 'string' ? v : ''));
    };
    const legacyWk = typeof src.weekend === 'string' ? src.weekend : '';
    return {
      morning: toArray(src.morning, MORNING_SLOTS),
      afternoon: toArray(src.afternoon, AFTERNOON_SLOTS),
      weekendMorning: typeof src.weekendMorning === 'string' ? src.weekendMorning : '',
      weekendAfternoon: typeof src.weekendAfternoon === 'string' ? src.weekendAfternoon : legacyWk
    };
  }

  /** Return array of non-empty member IDs from a shift value (array or string). */
  function getSlotIds(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    return val ? [val] : [];
  }

  /* ======================================================================
     4. Persistence (localStorage)
     ====================================================================== */

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (err) {
      showAlert('warning', 'Could not save to browser localStorage (storage may be full or restricted).');
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        appState.members = SAMPLE_MEMBERS.map((m) => ({
          ...m,
          unavailableDates: [...m.unavailableDates]
        }));
        saveState();
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const savedManager = typeof parsed.managerName === 'string' ? parsed.managerName.trim() : '';
        appState.managerName = savedManager && savedManager !== 'Alex Morgan' ? savedManager : 'Rama';
        appState.sunThuMorningName = typeof parsed.sunThuMorningName === 'string'
          ? parsed.sunThuMorningName.trim()
          : 'Miao';
        appState.sunThuReplacesMorning = Boolean(parsed.sunThuReplacesMorning);
        appState.selectedMonth = Number.isInteger(parsed.selectedMonth) ? parsed.selectedMonth : today.getMonth();
        appState.selectedYear = Number.isInteger(parsed.selectedYear) ? parsed.selectedYear : today.getFullYear();
        appState.viewMode = parsed.viewMode === 'calendar' ? 'calendar' : 'table';
        appState.members = Array.isArray(parsed.members) ? parsed.members.map(normalizeMember) : [];
        appState.rosters = parsed.rosters && typeof parsed.rosters === 'object' ? parsed.rosters : {};
      }
    } catch (err) {
      appState.members = SAMPLE_MEMBERS.map((m) => ({
        ...m,
        unavailableDates: [...m.unavailableDates]
      }));
      showAlert('warning', 'Saved data could not be parsed. Loaded default sample team.');
    }
  }

  function normalizeMember(m) {
    return {
      id: m.id || generateId(),
      name: String(m.name || 'Unnamed').trim(),
      active: m.active !== false,
      unavailableDates: Array.isArray(m.unavailableDates)
        ? [...new Set(m.unavailableDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort()
        : [],
      unavailableAllWeekends: Boolean(m.unavailableAllWeekends)
    };
  }

  /* ======================================================================
     5. Alerts & Notifications
     ====================================================================== */

  function showAlert(type, message, detailsList) {
    els.alertBox.className = `alert-box visible alert-${type}`;
    let html = `<strong>${escapeHtml(message)}</strong>`;
    if (Array.isArray(detailsList) && detailsList.length > 0) {
      html += '<ul>' + detailsList.map((item) => `<li>${escapeHtml(item)}</li>`).join('') + '</ul>';
    }
    els.alertBox.innerHTML = html;
  }

  function clearAlert() {
    els.alertBox.className = 'alert-box';
    els.alertBox.innerHTML = '';
  }

  /* ======================================================================
     6. Historical Fairness & Fair Roster Generation Engine
     ====================================================================== */

  function getHistoricalStats(year, month) {
    const currentKey = formatMonthKey(year, month);
    const prevMonthDate = new Date(year, month - 1, 1);
    const prevKey = formatMonthKey(prevMonthDate.getFullYear(), prevMonthDate.getMonth());

    const history = {};
    appState.members.forEach((m) => {
      history[m.id] = { morning: 0, afternoon: 0, weekend: 0, total: 0 };
    });

    Object.entries(appState.rosters).forEach(([mKey, roster]) => {
      if (mKey === currentKey || !roster || !roster.days) return;
      Object.values(roster.days).forEach((rawEntry) => {
        const entry = normalizeDayEntry(rawEntry);
        getSlotIds(entry.morning).forEach((id) => {
          if (history[id]) {
            history[id].morning++;
            history[id].total++;
          }
        });
        getSlotIds(entry.afternoon).forEach((id) => {
          if (history[id]) {
            history[id].afternoon++;
            history[id].total++;
          }
        });
        [entry.weekendMorning, entry.weekendAfternoon].filter(Boolean).forEach((id) => {
          if (history[id]) {
            history[id].weekend++;
            history[id].total++;
          }
        });
      });
    });

    const prevMonthLastWeekendMembers = new Set();
    const boundaryWeekWorked = {};
    const prevRoster = appState.rosters[prevKey];
    const firstWeekKeyOfCurrentMonth = getWeekKey(year, month, 1);

    if (prevRoster && prevRoster.days) {
      const prevDays = getMonthDays(prevMonthDate.getFullYear(), prevMonthDate.getMonth());
      let foundLastWeekendKey = null;
      for (let i = prevDays.length - 1; i >= 0; i--) {
        const d = prevDays[i];
        const raw = prevRoster.days[d.dateKey];
        if (!raw) continue;
        const entry = normalizeDayEntry(raw);

        if (d.isWeekend) {
          const wkIds = [entry.weekendMorning, entry.weekendAfternoon].filter(Boolean);
          if (wkIds.length > 0) {
            if (!foundLastWeekendKey) foundLastWeekendKey = d.weekKey;
            if (d.weekKey === foundLastWeekendKey) {
              wkIds.forEach((id) => prevMonthLastWeekendMembers.add(id));
            }
          }
        }

        if (d.weekKey === firstWeekKeyOfCurrentMonth) {
          const workedIds = new Set([
            ...getSlotIds(entry.morning),
            ...getSlotIds(entry.afternoon),
            ...(entry.weekendMorning ? [entry.weekendMorning] : []),
            ...(entry.weekendAfternoon ? [entry.weekendAfternoon] : [])
          ]);
          workedIds.forEach((id) => {
            boundaryWeekWorked[id] = (boundaryWeekWorked[id] || 0) + 1;
          });
        }
      }
    }

    return { history, prevMonthLastWeekendMembers, boundaryWeekWorked };
  }

  function getWeeklyWorkedCount(weeklyWorkedMap, memberId, weekKey) {
    return (weeklyWorkedMap[memberId] && weeklyWorkedMap[memberId][weekKey]) || 0;
  }

  function addWeeklyWorkedDay(weeklyWorkedMap, memberId, weekKey) {
    if (!weeklyWorkedMap[memberId]) weeklyWorkedMap[memberId] = {};
    weeklyWorkedMap[memberId][weekKey] = (weeklyWorkedMap[memberId][weekKey] || 0) + 1;
  }

  /**
   * Generate or shuffle a fair monthly roster for the selected month & year.
   * - Weekdays (Mon–Fri): 3 Morning + 4 Afternoon (disjoint, rotating weekly).
   * - Saturday (2 staff): 1 rotating Morning + 1 rotating Afternoon (distinct people).
   * - Sunday (2 staff): Fixed Sun–Thu Morning (Miao) + 1 rotating Afternoon.
   * - Rotates all rotating team members fairly across Saturdays & Sundays over the month.
   * - Strictly enforces MAX_WORKING_DAYS_PER_WEEK (5 working days/week) with staggered comp-offs.
   */
  function generateMonthlyRoster(isShuffle) {
    const year = appState.selectedYear;
    const month = appState.selectedMonth;
    const monthKey = formatMonthKey(year, month);
    const activeMembers = appState.members.filter((m) => m.active);

    if (activeMembers.length === 0) {
      showAlert(
        'danger',
        'Cannot generate roster: No active team members available.',
        ['Add active team members in the Team Members panel (7 recommended: 3 Morning + 4 Afternoon).']
      );
      return;
    }

    const days = getMonthDays(year, month);
    const weekendBlocks = getWeekendBlocks(year, month);
    const {
      history,
      prevMonthLastWeekendMembers,
      boundaryWeekWorked
    } = getHistoricalStats(year, month);

    const counts = {};
    const weeklyWorked = {};
    const firstWeekKey = days[0].weekKey;
    activeMembers.forEach((m) => {
      counts[m.id] = { morning: 0, afternoon: 0, weekend: 0, total: 0 };
      weeklyWorked[m.id] = {};
      if (boundaryWeekWorked[m.id]) {
        weeklyWorked[m.id][firstWeekKey] = boundaryWeekWorked[m.id];
      }
    });

    const schedule = {};
    days.forEach((d) => {
      schedule[d.dateKey] = {
        morning: Array(MORNING_SLOTS).fill(''),
        afternoon: Array(AFTERNOON_SLOTS).fill(''),
        weekendMorning: '',
        weekendAfternoon: ''
      };
    });

    const warnings = [];
    const jitterScale = isShuffle ? 8.0 : 2.0;

    /** Pick the fairest candidate for a single Saturday/Sunday rotating slot. */
    function pickWeekendSlotCandidate(dayObj, assignedTodaySet, assignedThisWeekendSet, lastWeekendSet) {
      const eligible = activeMembers.filter(
        (m) =>
          !assignedTodaySet.has(m.id) &&
          !isMemberUnavailableOnDate(m, dayObj.dateKey, true) &&
          getWeeklyWorkedCount(weeklyWorked, m.id, dayObj.weekKey) < MAX_WORKING_DAYS_PER_WEEK
      );
      if (eligible.length === 0) return null;

      let best = eligible[0];
      let bestScore = Infinity;
      eligible.forEach((m) => {
        const c = counts[m.id];
        const h = history[m.id] || { weekend: 0, total: 0 };
        let score = 0;

        // Strongly prefer 3 distinct team members across Sat AM, Sat PM, Sun PM
        if (assignedThisWeekendSet.has(m.id)) score += 1500;
        // Avoid consecutive weekends
        if (lastWeekendSet.has(m.id)) score += 1000;
        // Keep weekend counts balanced across the entire team
        score += c.weekend * 80;
        score += h.weekend * 12;
        score += c.total * 4;
        score += Math.random() * jitterScale;

        if (score < bestScore) {
          bestScore = score;
          best = m;
        }
      });
      return best;
    }

    // Step A: Assign Weekend Shifts
    // Saturday: 1 Morning + 1 Afternoon (2 distinct rotating members)
    // Sunday:   Fixed Sun–Thu Morning (Miao) + 1 rotating Afternoon
    let lastWeekendMembers = new Set(prevMonthLastWeekendMembers);

    weekendBlocks.forEach((block) => {
      const assignedThisWeekend = new Set();

      block.forEach((d) => {
        const assignedToday = new Set();

        if (d.dayOfWeek === 6) {
          // Saturday Morning (1 rotating member)
          const satAm = pickWeekendSlotCandidate(d, assignedToday, assignedThisWeekend, lastWeekendMembers);
          if (satAm) {
            schedule[d.dateKey].weekendMorning = satAm.id;
            assignedToday.add(satAm.id);
            assignedThisWeekend.add(satAm.id);
            counts[satAm.id].weekend += 1;
            counts[satAm.id].total += 1;
            addWeeklyWorkedDay(weeklyWorked, satAm.id, d.weekKey);
          } else {
            warnings.push(`No eligible team member available for Saturday Morning on ${d.displayDate}.`);
          }

          // Saturday Afternoon (1 distinct rotating member)
          const satPm = pickWeekendSlotCandidate(d, assignedToday, assignedThisWeekend, lastWeekendMembers);
          if (satPm) {
            schedule[d.dateKey].weekendAfternoon = satPm.id;
            assignedToday.add(satPm.id);
            assignedThisWeekend.add(satPm.id);
            counts[satPm.id].weekend += 1;
            counts[satPm.id].total += 1;
            addWeeklyWorkedDay(weeklyWorked, satPm.id, d.weekKey);
          } else {
            warnings.push(`No eligible team member available for Saturday Afternoon on ${d.displayDate}.`);
          }
        } else if (d.dayOfWeek === 0) {
          // Sunday Morning is fixed to Dedicated Sun–Thu Morning (Miao)
          // Sunday Afternoon (1 rotating member)
          const sunPm = pickWeekendSlotCandidate(d, assignedToday, assignedThisWeekend, lastWeekendMembers);
          if (sunPm) {
            schedule[d.dateKey].weekendAfternoon = sunPm.id;
            assignedToday.add(sunPm.id);
            assignedThisWeekend.add(sunPm.id);
            counts[sunPm.id].weekend += 1;
            counts[sunPm.id].total += 1;
            addWeeklyWorkedDay(weeklyWorked, sunPm.id, d.weekKey);
          } else {
            warnings.push(`No eligible team member available for Sunday Afternoon on ${d.displayDate}.`);
          }
        }
      });

      lastWeekendMembers = assignedThisWeekend;
    });

    // Step B: Weekly Disjoint Cohort Rotation (3 Morning, 4 Afternoon)
    // Stagger weekday comp-off days for weekend workers so every weekday stays evenly staffed
    // while strictly honoring <= 5 working days/week per member and zero Morning/Afternoon overlap.
    const weekOrder = [];
    const weekDaysMap = {};
    days.forEach((d) => {
      if (!weekDaysMap[d.weekKey]) {
        weekDaysMap[d.weekKey] = [];
        weekOrder.push(d.weekKey);
      }
      if (!d.isWeekend) {
        weekDaysMap[d.weekKey].push(d);
      }
    });

    const soleSunThuActive = Boolean(appState.sunThuReplacesMorning && appState.sunThuMorningName);
    let prevWeekMorningSet = new Set();

    weekOrder.forEach((wk) => {
      const weekdaysInWeek = weekDaysMap[wk];
      if (!weekdaysInWeek || weekdaysInWeek.length === 0) return;

      // Score each active member for the Morning cohort (3 members) this week
      const scoredForMorning = activeMembers.map((m) => {
        const c = counts[m.id];
        const h = history[m.id] || { morning: 0, afternoon: 0, total: 0 };
        let score = 0;

        if (prevWeekMorningSet.has(m.id)) {
          score += 120;
        }
        // Balance cumulative Morning vs Afternoon counts
        score += c.morning * 24;
        if (c.morning > c.afternoon) {
          score += (c.morning - c.afternoon) * 18;
        }
        score += h.morning * 3;
        score += Math.random() * jitterScale;

        return { member: m, score };
      });

      scoredForMorning.sort((a, b) => a.score - b.score);

      const morningCohort = scoredForMorning.slice(0, MORNING_SLOTS).map((x) => x.member);
      const morningCohortIds = new Set(morningCohort.map((m) => m.id));
      const afternoonCohort = scoredForMorning.slice(MORNING_SLOTS).map((x) => x.member);

      prevWeekMorningSet = morningCohortIds;

      // Stagger comp-off weekdays for any member who worked weekend shift(s) in this Mon–Sun week
      const compOffDateByMember = {}; // memberId -> Set(dateKey)
      const weekdayCountInWeek = weekdaysInWeek.length;
      let staggerIdx = 0;
      activeMembers.forEach((m) => {
        const preWorked = getWeeklyWorkedCount(weeklyWorked, m.id, wk);
        const maxWeekdaysAllowed = Math.max(0, MAX_WORKING_DAYS_PER_WEEK - preWorked);
        const neededCompOffs = Math.max(0, weekdayCountInWeek - maxWeekdaysAllowed);
        if (neededCompOffs > 0) {
          compOffDateByMember[m.id] = new Set();
          for (let k = 0; k < neededCompOffs; k++) {
            const chosenDay = weekdaysInWeek[(staggerIdx + k * 2) % weekdayCountInWeek];
            compOffDateByMember[m.id].add(chosenDay.dateKey);
          }
          staggerIdx++;
        }
      });

      weekdaysInWeek.forEach((d) => {
        const needRotatingMorning = !(soleSunThuActive && d.isSunThu);
        const assignedToday = new Set();

        const isCompOffToday = (memberId) =>
          Boolean(compOffDateByMember[memberId] && compOffDateByMember[memberId].has(d.dateKey));

        // Fill Morning Shift (3 slots) from Morning cohort
        const morningAssigned = [];
        if (needRotatingMorning) {
          const morningEligible = morningCohort.filter(
            (m) =>
              !isCompOffToday(m.id) &&
              !isMemberUnavailableOnDate(m, d.dateKey, false) &&
              getWeeklyWorkedCount(weeklyWorked, m.id, d.weekKey) < MAX_WORKING_DAYS_PER_WEEK
          );

          morningEligible.slice(0, MORNING_SLOTS).forEach((m) => {
            morningAssigned.push(m.id);
            assignedToday.add(m.id);
            counts[m.id].morning += 1;
            counts[m.id].total += 1;
            addWeeklyWorkedDay(weeklyWorked, m.id, d.weekKey);
          });

          if (morningAssigned.length < MORNING_SLOTS && afternoonCohort.length > AFTERNOON_SLOTS) {
            const standbyPool = afternoonCohort
              .slice(AFTERNOON_SLOTS)
              .filter(
                (m) =>
                  !assignedToday.has(m.id) &&
                  !isCompOffToday(m.id) &&
                  !isMemberUnavailableOnDate(m, d.dateKey, false) &&
                  getWeeklyWorkedCount(weeklyWorked, m.id, d.weekKey) < MAX_WORKING_DAYS_PER_WEEK
              );
            for (const m of standbyPool) {
              if (morningAssigned.length >= MORNING_SLOTS) break;
              morningAssigned.push(m.id);
              assignedToday.add(m.id);
              counts[m.id].morning += 1;
              counts[m.id].total += 1;
              addWeeklyWorkedDay(weeklyWorked, m.id, d.weekKey);
            }
          }

          while (morningAssigned.length < MORNING_SLOTS) {
            morningAssigned.push('');
          }
          schedule[d.dateKey].morning = morningAssigned;
        }

        // Fill Afternoon Shift (4 slots) strictly from non-Morning cohort (zero Morning/Afternoon repeat)
        const afternoonAssigned = [];
        const afternoonEligible = afternoonCohort.filter(
          (m) =>
            !assignedToday.has(m.id) &&
            !morningCohortIds.has(m.id) &&
            !isCompOffToday(m.id) &&
            !isMemberUnavailableOnDate(m, d.dateKey, false) &&
            getWeeklyWorkedCount(weeklyWorked, m.id, d.weekKey) < MAX_WORKING_DAYS_PER_WEEK
        );

        afternoonEligible.sort((a, b) => {
          const diff = counts[a.id].total - counts[b.id].total;
          return diff !== 0 ? diff : Math.random() - 0.5;
        });

        afternoonEligible.slice(0, AFTERNOON_SLOTS).forEach((m) => {
          afternoonAssigned.push(m.id);
          assignedToday.add(m.id);
          counts[m.id].afternoon += 1;
          counts[m.id].total += 1;
          addWeeklyWorkedDay(weeklyWorked, m.id, d.weekKey);
        });

        while (afternoonAssigned.length < AFTERNOON_SLOTS) {
          afternoonAssigned.push('');
        }
        schedule[d.dateKey].afternoon = afternoonAssigned;
      });
    });

    appState.rosters[monthKey] = {
      generatedAt: new Date().toISOString(),
      days: schedule
    };
    saveState();
    renderAll();

    if (activeMembers.length < MORNING_SLOTS + AFTERNOON_SLOTS && !soleSunThuActive) {
      warnings.unshift(
        `You currently have ${activeMembers.length} active team member(s). Need ${MORNING_SLOTS + AFTERNOON_SLOTS} active members to fill all ${MORNING_SLOTS} Morning + ${AFTERNOON_SLOTS} Afternoon slots without overlap.`
      );
    }

    if (warnings.length > 0) {
      showAlert(
        'warning',
        `Roster ${isShuffle ? 'shuffled' : 'generated'} for ${MONTH_NAMES[month]} ${year} with ${warnings.length} notice(s):`,
        warnings.slice(0, 8).concat(warnings.length > 8 ? [`...and ${warnings.length - 8} more notices.`] : [])
      );
    } else {
      showAlert(
        'success',
        `Roster ${isShuffle ? 'shuffled' : 'generated'} for ${MONTH_NAMES[month]} ${year}: 3 Morning + 4 Afternoon weekdays, 2-person Sat/Sun rotation (${appState.sunThuMorningName || 'Sun–Thu'} fixed Sun AM), max 5 days/week.`
      );
    }
  }

  /* ======================================================================
     7. Manual Override & Validation Checks
     ====================================================================== */

  function handleManualShiftChange(dateKey, shiftField, slotIndex, newMemberId) {
    const monthKey = formatMonthKey(appState.selectedYear, appState.selectedMonth);
    const roster = appState.rosters[monthKey];
    if (!roster || !roster.days || !roster.days[dateKey]) return;

    const normalized = normalizeDayEntry(roster.days[dateKey]);
    if (shiftField === 'morning' || shiftField === 'afternoon') {
      normalized[shiftField][slotIndex] = newMemberId;
    } else if (shiftField === 'weekendMorning') {
      normalized.weekendMorning = newMemberId;
    } else if (shiftField === 'weekendAfternoon') {
      normalized.weekendAfternoon = newMemberId;
    }
    roster.days[dateKey] = normalized;
    saveState();

    renderRosterViews();
    renderTotalsTable();
    validateCurrentRoster();
  }

  function computeWeeklyWorkedForRoster(days, scheduleMap) {
    const weekly = {};
    days.forEach((d) => {
      const raw = scheduleMap[d.dateKey];
      if (!raw) return;
      const entry = normalizeDayEntry(raw);
      const workedIds = new Set([
        ...getSlotIds(entry.morning),
        ...getSlotIds(entry.afternoon),
        ...(entry.weekendMorning ? [entry.weekendMorning] : []),
        ...(entry.weekendAfternoon ? [entry.weekendAfternoon] : [])
      ]);
      workedIds.forEach((id) => {
        if (!weekly[id]) weekly[id] = {};
        weekly[id][d.weekKey] = (weekly[id][d.weekKey] || 0) + 1;
      });
    });
    return weekly;
  }

  function validateCurrentRoster() {
    const monthKey = formatMonthKey(appState.selectedYear, appState.selectedMonth);
    const roster = appState.rosters[monthKey];
    if (!roster || !roster.days) return;

    const days = getMonthDays(appState.selectedYear, appState.selectedMonth);
    const issues = [];
    const weekly = computeWeeklyWorkedForRoster(days, roster.days);

    days.forEach((d) => {
      const entry = normalizeDayEntry(roster.days[d.dateKey]);
      if (!d.isWeekend) {
        const morningIds = getSlotIds(entry.morning);
        const afternoonIds = getSlotIds(entry.afternoon);
        const morningSet = new Set(morningIds);
        const afternoonSet = new Set(afternoonIds);

        if (morningSet.size < morningIds.length) {
          issues.push(`${d.displayDate}: Duplicate team member assigned in Morning shift.`);
        }
        if (afternoonSet.size < afternoonIds.length) {
          issues.push(`${d.displayDate}: Duplicate team member assigned in Afternoon shift.`);
        }
        morningSet.forEach((id) => {
          if (afternoonSet.has(id)) {
            issues.push(`${d.displayDate}: ${getMemberName(id)} is assigned to both Morning and Afternoon shifts.`);
          }
        });

        [
          { label: 'Morning', ids: morningIds },
          { label: 'Afternoon', ids: afternoonIds }
        ].forEach(({ label, ids }) => {
          ids.forEach((id) => {
            const mem = getMemberById(id);
            if (!mem) {
              issues.push(`${d.displayDate} (${label}): Assigned member was removed.`);
            } else if (!mem.active) {
              issues.push(`${d.displayDate} (${label}): ${mem.name} is currently inactive.`);
            } else if (isMemberUnavailableOnDate(mem, d.dateKey, false)) {
              issues.push(`${d.displayDate} (${label}): ${mem.name} is marked unavailable on this date.`);
            }
          });
        });
      } else {
        if (d.dayOfWeek === 6 && entry.weekendMorning && entry.weekendAfternoon && entry.weekendMorning === entry.weekendAfternoon) {
          issues.push(`${d.displayDate} (Saturday): ${getMemberName(entry.weekendMorning)} is assigned to both Morning and Afternoon shifts.`);
        }
        const wkSlots = d.dayOfWeek === 6
          ? [
            { label: 'Sat Morning', id: entry.weekendMorning },
            { label: 'Sat Afternoon', id: entry.weekendAfternoon }
          ]
          : [{ label: 'Sun Afternoon', id: entry.weekendAfternoon }];

        wkSlots.forEach(({ label, id }) => {
          if (!id) return;
          const mem = getMemberById(id);
          if (!mem) {
            issues.push(`${d.displayDate} (${label}): Assigned member was removed.`);
          } else if (!mem.active) {
            issues.push(`${d.displayDate} (${label}): ${mem.name} is currently inactive.`);
          } else if (isMemberUnavailableOnDate(mem, d.dateKey, true)) {
            issues.push(`${d.displayDate} (${label}): ${mem.name} is marked unavailable for this weekend/date.`);
          }
        });
      }
    });

    Object.entries(weekly).forEach(([memberId, weekMap]) => {
      Object.entries(weekMap).forEach(([weekKey, count]) => {
        if (count > MAX_WORKING_DAYS_PER_WEEK) {
          issues.push(
            `${getMemberName(memberId)} is scheduled for ${count} working days in the week of ${weekKey} (limit is ${MAX_WORKING_DAYS_PER_WEEK} days/week).`
          );
        }
      });
    });

    if (issues.length > 0) {
      showAlert('warning', `Schedule conflict(s) detected (${issues.length}):`, issues.slice(0, 6));
    } else {
      clearAlert();
    }
  }

  /* ======================================================================
     8. Rendering Functions
     ====================================================================== */

  function renderAll() {
    renderPeriodSelectors();
    renderManagerField();
    renderMemberList();
    renderRosterViews();
    renderTotalsTable();
    updatePrintHeader();
  }

  function renderPeriodSelectors() {
    if (els.monthSelect.options.length === 0) {
      MONTH_NAMES.forEach((name, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = name;
        els.monthSelect.appendChild(opt);
      });
    }
    els.monthSelect.value = String(appState.selectedMonth);

    if (els.yearSelect.options.length === 0) {
      const baseYear = today.getFullYear();
      for (let y = baseYear - 3; y <= baseYear + 5; y++) {
        const opt = document.createElement('option');
        opt.value = String(y);
        opt.textContent = String(y);
        els.yearSelect.appendChild(opt);
      }
    }
    const yearStr = String(appState.selectedYear);
    if (!Array.from(els.yearSelect.options).some((o) => o.value === yearStr)) {
      const opt = document.createElement('option');
      opt.value = yearStr;
      opt.textContent = yearStr;
      els.yearSelect.appendChild(opt);
    }
    els.yearSelect.value = yearStr;
  }

  function renderManagerField() {
    els.managerNameInput.value = appState.managerName;
    els.sunThuNameInput.value = appState.sunThuMorningName;
    els.sunThuReplacesMorningCheckbox.checked = Boolean(appState.sunThuReplacesMorning);
  }

  function renderMemberList() {
    const activeCount = appState.members.filter((m) => m.active).length;
    els.activeMemberCountBadge.textContent = `${activeCount} Active / ${appState.members.length} Total`;

    if (appState.members.length === 0) {
      els.memberList.innerHTML = '<li class="cell-na" style="padding: 0.6rem;">No team members yet. Add your first team member above.</li>';
      return;
    }

    els.memberList.innerHTML = appState.members.map((m) => {
      const unavailCount = m.unavailableDates.length;
      const metaBadges = [];
      metaBadges.push(
        m.active
          ? '<span class="badge badge-blue">Active</span>'
          : '<span class="badge badge-muted">Inactive</span>'
      );
      if (m.unavailableAllWeekends) {
        metaBadges.push('<span class="badge badge-warning">No Weekends</span>');
      }
      if (unavailCount > 0) {
        metaBadges.push(`<span class="badge badge-warning">${unavailCount} Blocked Date${unavailCount > 1 ? 's' : ''}</span>`);
      }

      return `
        <li class="member-item ${m.active ? '' : 'inactive'}" data-id="${escapeHtml(m.id)}">
          <div class="member-top">
            <span class="member-name">${escapeHtml(m.name)}</span>
          </div>
          <div class="member-meta">${metaBadges.join('')}</div>
          <div class="member-actions">
            <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(m.id)}">Edit / Leave</button>
            <button type="button" class="btn btn-outline btn-sm" data-action="toggle" data-id="${escapeHtml(m.id)}">${m.active ? 'Deactivate' : 'Activate'}</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-action="remove" data-id="${escapeHtml(m.id)}">Remove</button>
          </div>
        </li>
      `;
    }).join('');
  }

  function renderRosterViews() {
    const year = appState.selectedYear;
    const month = appState.selectedMonth;
    const monthKey = formatMonthKey(year, month);
    const roster = appState.rosters[monthKey];

    els.rosterCardTitle.textContent = `${MONTH_NAMES[month]} ${year} — Monthly Shift Roster`;

    const isTable = appState.viewMode === 'table';
    els.tableViewBtn.classList.toggle('active', isTable);
    els.tableViewBtn.setAttribute('aria-pressed', String(isTable));
    els.calendarViewBtn.classList.toggle('active', !isTable);
    els.calendarViewBtn.setAttribute('aria-pressed', String(!isTable));

    if (!roster || !roster.days) {
      els.rosterStatusBadge.textContent = 'Not Generated';
      els.rosterStatusBadge.className = 'badge badge-muted';
      els.emptyRosterState.style.display = 'block';
      els.tableViewContainer.style.display = 'none';
      els.calendarViewContainer.style.display = 'none';
      return;
    }

    els.rosterStatusBadge.textContent = 'Saved Locally';
    els.rosterStatusBadge.className = 'badge badge-blue';
    els.emptyRosterState.style.display = 'none';
    els.tableViewContainer.style.display = isTable ? 'block' : 'none';
    els.calendarViewContainer.style.display = isTable ? 'none' : 'block';

    const days = getMonthDays(year, month);
    renderRosterTable(days, roster.days);
    renderCalendarGrid(days, roster.days);
  }

  function buildShiftSelectHtml(dateKey, shiftField, slotIndex, selectedId, isWeekend, hasConflict, emptyLabel) {
    const selectClass =
      shiftField === 'morning'
        ? 'morning-select'
        : shiftField === 'afternoon'
          ? 'afternoon-select'
          : 'weekend-select';

    const options = [`<option value="">${escapeHtml(emptyLabel || '— Unassigned —')}</option>`];

    appState.members.forEach((m) => {
      const unavailable = isMemberUnavailableOnDate(m, dateKey, isWeekend);
      if (m.active && !unavailable) {
        options.push(
          `<option value="${escapeHtml(m.id)}" ${m.id === selectedId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
        );
      } else {
        const reason = !m.active ? 'Inactive' : 'Unavailable';
        options.push(
          `<option value="${escapeHtml(m.id)}" ${m.id === selectedId ? 'selected' : ''}>${escapeHtml(m.name)} (${reason})</option>`
        );
      }
    });

    if (selectedId && !getMemberById(selectedId)) {
      options.push(`<option value="${escapeHtml(selectedId)}" selected>Removed Member</option>`);
    }

    return `
      <select
        class="shift-select ${selectClass} ${hasConflict ? 'conflict-select' : ''}"
        data-date="${escapeHtml(dateKey)}"
        data-field="${escapeHtml(shiftField)}"
        data-slot="${slotIndex}"
        aria-label="${escapeHtml(shiftField)} slot ${slotIndex + 1} on ${escapeHtml(dateKey)}"
      >
        ${options.join('')}
      </select>
    `;
  }

  function buildMultiSlotCellHtml(dateKey, shiftField, slotIds, otherShiftSet, weekly, weekKey) {
    const countsInSameShift = {};
    slotIds.forEach((id) => {
      if (id) countsInSameShift[id] = (countsInSameShift[id] || 0) + 1;
    });

    const selects = slotIds.map((id, idx) => {
      const mem = id ? getMemberById(id) : null;
      const isDupInShift = Boolean(id && countsInSameShift[id] > 1);
      const isCrossShift = Boolean(id && otherShiftSet.has(id));
      const isOverCap = Boolean(id && getWeeklyWorkedCount(weekly, id, weekKey) > MAX_WORKING_DAYS_PER_WEEK);
      const isBadMember = Boolean(id && (!mem || !mem.active || isMemberUnavailableOnDate(mem, dateKey, false)));
      const hasConflict = isDupInShift || isCrossShift || isOverCap || isBadMember;
      const emptyLabel = `— Open / Comp-Off —`;
      return buildShiftSelectHtml(dateKey, shiftField, idx, id, false, hasConflict, emptyLabel);
    });

    const names = slotIds.filter(Boolean).map(getMemberName);
    const printText = names.length ? names.join(', ') : 'Unassigned';

    return `
      <div class="shift-slot-stack">${selects.join('')}</div>
      <span class="print-only-value">${escapeHtml(printText)}</span>
    `;
  }

  function renderRosterTable(days, scheduleMap) {
    const managerLabel = escapeHtml(appState.managerName || 'Manager');
    const sunThuName = (appState.sunThuMorningName || '').trim();
    const soleSunThuActive = Boolean(appState.sunThuReplacesMorning && sunThuName);
    const weekly = computeWeeklyWorkedForRoster(days, scheduleMap);

    els.rosterTableBody.innerHTML = days.map((d) => {
      const entry = normalizeDayEntry(scheduleMap[d.dateKey]);

      const sunThuCellHtml = sunThuName
        ? d.isSunThu
          ? `<span class="sunthu-cell">${escapeHtml(sunThuName)}</span>`
          : '<span class="cell-na">Off (Fri–Sat)</span>'
        : '<span class="cell-na">—</span>';

      if (d.isWeekend) {
        const isSat = d.dayOfWeek === 6;
        const satSameDayDup = Boolean(isSat && entry.weekendMorning && entry.weekendAfternoon && entry.weekendMorning === entry.weekendAfternoon);

        const checkWkConflict = (id) => {
          if (!id) return false;
          const mem = getMemberById(id);
          const overCap = getWeeklyWorkedCount(weekly, id, d.weekKey) > MAX_WORKING_DAYS_PER_WEEK;
          return satSameDayDup || overCap || !mem || !mem.active || isMemberUnavailableOnDate(mem, d.dateKey, true);
        };

        const wkMorningCellHtml = isSat
          ? `${buildShiftSelectHtml(d.dateKey, 'weekendMorning', 0, entry.weekendMorning, true, checkWkConflict(entry.weekendMorning), '— Unassigned —')}
             <span class="print-only-value">${escapeHtml(entry.weekendMorning ? getMemberName(entry.weekendMorning) : 'Unassigned')}</span>`
          : sunThuName
            ? `<span class="sunthu-cell">${escapeHtml(sunThuName)} (Fixed)</span>`
            : '<span class="cell-na">Fixed Sun AM</span>';

        const wkAfternoonCellHtml = `
          ${buildShiftSelectHtml(d.dateKey, 'weekendAfternoon', 0, entry.weekendAfternoon, true, checkWkConflict(entry.weekendAfternoon), '— Unassigned —')}
          <span class="print-only-value">${escapeHtml(entry.weekendAfternoon ? getMemberName(entry.weekendAfternoon) : 'Unassigned')}</span>
        `;

        const amLabel = isSat
          ? (entry.weekendMorning ? getMemberName(entry.weekendMorning) : 'Unassigned')
          : (sunThuName || 'Fixed Sun AM');
        const pmLabel = entry.weekendAfternoon ? getMemberName(entry.weekendAfternoon) : 'Unassigned';

        return `
          <tr class="weekend-row">
            <td><strong>${escapeHtml(d.displayDate)}</strong></td>
            <td><span class="day-pill weekend">${escapeHtml(d.dayName)}</span></td>
            <td>${sunThuCellHtml}</td>
            <td>${wkMorningCellHtml}</td>
            <td>${wkAfternoonCellHtml}</td>
            <td><span class="cell-na">Off (Mon–Fri)</span></td>
            <td>
              <div style="font-size: 0.78rem; line-height: 1.4;">
                <div><strong>AM:</strong> ${escapeHtml(amLabel)}</div>
                <div><strong>PM:</strong> ${escapeHtml(pmLabel)}</div>
              </div>
            </td>
          </tr>
        `;
      }

      const morningSet = new Set(getSlotIds(entry.morning));
      const afternoonSet = new Set(getSlotIds(entry.afternoon));

      const morningCellHtml =
        soleSunThuActive && d.isSunThu && morningSet.size === 0
          ? '<span class="cell-na">Covered (Sun–Thu)</span>'
          : buildMultiSlotCellHtml(d.dateKey, 'morning', entry.morning, afternoonSet, weekly, d.weekKey);

      const afternoonCellHtml = buildMultiSlotCellHtml(
        d.dateKey,
        'afternoon',
        entry.afternoon,
        morningSet,
        weekly,
        d.weekKey
      );

      return `
        <tr>
          <td><strong>${escapeHtml(d.displayDate)}</strong></td>
          <td><span class="day-pill weekday">${escapeHtml(d.dayName)}</span></td>
          <td>${sunThuCellHtml}</td>
          <td>${morningCellHtml}</td>
          <td>${afternoonCellHtml}</td>
          <td><span class="manager-cell">${managerLabel}</span></td>
          <td><span class="cell-na">—</span></td>
        </tr>
      `;
    }).join('');
  }

  function renderCalendarGrid(days, scheduleMap) {
    const managerLabel = escapeHtml(appState.managerName || 'Manager');
    const sunThuName = (appState.sunThuMorningName || '').trim();
    const soleSunThuActive = Boolean(appState.sunThuReplacesMorning && sunThuName);

    const headers = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let html = headers.map((h, idx) =>
      `<div class="cal-weekday-header ${idx >= 5 ? 'weekend' : ''}">${h}</div>`
    ).join('');

    const firstDow = days[0].dayOfWeek;
    const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1;
    for (let i = 0; i < leadingBlanks; i++) {
      html += '<div class="cal-day-card empty" aria-hidden="true"></div>';
    }

    days.forEach((d) => {
      const entry = normalizeDayEntry(scheduleMap[d.dateKey]);
      const sunThuChip =
        sunThuName && d.isSunThu
          ? `<div class="cal-shift-chip chip-sunthu"><strong>Sun–Thu (6a–3p)</strong>${escapeHtml(sunThuName)}</div>`
          : '';

      if (d.isWeekend) {
        const isSat = d.dayOfWeek === 6;
        const amChip = isSat
          ? `<div class="cal-shift-chip ${entry.weekendMorning ? 'chip-morning' : 'chip-unassigned'}">
              <strong>Sat Morning (6a–3p)</strong>
              ${escapeHtml(entry.weekendMorning ? getMemberName(entry.weekendMorning) : 'Unassigned')}
            </div>`
          : `<div class="cal-shift-chip chip-sunthu">
              <strong>Sun Morning (Fixed)</strong>
              ${escapeHtml(sunThuName || 'Miao')}
            </div>`;
        const pmChip = `
          <div class="cal-shift-chip ${entry.weekendAfternoon ? 'chip-afternoon' : 'chip-unassigned'}">
            <strong>${isSat ? 'Sat' : 'Sun'} Afternoon (12p–9p)</strong>
            ${escapeHtml(entry.weekendAfternoon ? getMemberName(entry.weekendAfternoon) : 'Unassigned')}
          </div>
        `;
        html += `
          <div class="cal-day-card weekend">
            <div class="cal-day-num">
              <span>${d.day}</span>
              <span>${escapeHtml(d.shortDay)}</span>
            </div>
            ${amChip}
            ${pmChip}
          </div>
        `;
      } else {
        const mNames = getSlotIds(entry.morning).map(getMemberName);
        const aNames = getSlotIds(entry.afternoon).map(getMemberName);
        const rotatingMorningChip =
          soleSunThuActive && d.isSunThu && mNames.length === 0
            ? ''
            : `<div class="cal-shift-chip ${mNames.length ? 'chip-morning' : 'chip-unassigned'}">
                <strong>Morning (${mNames.length}/${MORNING_SLOTS})</strong>
                ${escapeHtml(mNames.length ? mNames.join(', ') : 'Unassigned')}
              </div>`;

        html += `
          <div class="cal-day-card">
            <div class="cal-day-num">
              <span>${d.day}</span>
              <span>${escapeHtml(d.shortDay)}</span>
            </div>
            ${sunThuChip}
            ${rotatingMorningChip}
            <div class="cal-shift-chip ${aNames.length ? 'chip-afternoon' : 'chip-unassigned'}">
              <strong>Afternoon (${aNames.length}/${AFTERNOON_SLOTS})</strong>
              ${escapeHtml(aNames.length ? aNames.join(', ') : 'Unassigned')}
            </div>
            <div class="cal-shift-chip chip-manager">
              <strong>Manager (11a–9p)</strong>
              ${managerLabel}
            </div>
          </div>
        `;
      }
    });

    els.calendarGrid.innerHTML = html;
  }

  function renderTotalsTable() {
    const year = appState.selectedYear;
    const month = appState.selectedMonth;
    const monthKey = formatMonthKey(year, month);
    const roster = appState.rosters[monthKey];

    els.totalsSubtitle.textContent = `${MONTH_NAMES[month]} ${year}`;

    const statsMap = {};
    appState.members.forEach((m) => {
      statsMap[m.id] = { member: m, morning: 0, afternoon: 0, weekend: 0, total: 0, maxPerWeek: 0 };
    });

    let weekdayCount = 0;
    let sunThuCount = 0;
    const days = getMonthDays(year, month);

    if (roster && roster.days) {
      const weekly = computeWeeklyWorkedForRoster(days, roster.days);
      days.forEach((d) => {
        if (!d.isWeekend) weekdayCount++;
        if (d.isSunThu) sunThuCount++;
        const entry = normalizeDayEntry(roster.days[d.dateKey]);
        getSlotIds(entry.morning).forEach((id) => {
          if (statsMap[id]) {
            statsMap[id].morning++;
            statsMap[id].total++;
          }
        });
        getSlotIds(entry.afternoon).forEach((id) => {
          if (statsMap[id]) {
            statsMap[id].afternoon++;
            statsMap[id].total++;
          }
        });
        [entry.weekendMorning, entry.weekendAfternoon].filter(Boolean).forEach((id) => {
          if (statsMap[id]) {
            statsMap[id].weekend++;
            statsMap[id].total++;
          }
        });
      });

      Object.entries(weekly).forEach(([memberId, weekMap]) => {
        if (statsMap[memberId]) {
          const vals = Object.values(weekMap);
          statsMap[memberId].maxPerWeek = vals.length ? Math.max(...vals) : 0;
        }
      });
    }

    const rows = Object.values(statsMap);
    const maxTotal = Math.max(1, ...rows.map((r) => r.total));

    if (rows.length === 0) {
      els.totalsTableBody.innerHTML = '<tr><td colspan="8" class="cell-na">No team members configured.</td></tr>';
      return;
    }

    let html = rows.map((r) => {
      const pct = Math.round((r.total / maxTotal) * 100);
      const capBadgeClass = r.maxPerWeek > MAX_WORKING_DAYS_PER_WEEK ? 'badge-danger' : 'badge-blue';
      return `
        <tr>
          <td><strong>${escapeHtml(r.member.name)}</strong></td>
          <td>${r.member.active ? '<span class="badge badge-blue">Active</span>' : '<span class="badge badge-muted">Inactive</span>'}</td>
          <td class="num">${r.morning}</td>
          <td class="num">${r.afternoon}</td>
          <td class="num">${r.weekend}</td>
          <td class="num"><strong>${r.total}</strong></td>
          <td class="num"><span class="badge ${capBadgeClass}">${r.maxPerWeek} / ${MAX_WORKING_DAYS_PER_WEEK}</span></td>
          <td class="no-print">
            <div class="bar-track" title="${r.total} total shifts">
              <div class="bar-fill" style="width: ${pct}%;"></div>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    if ((appState.sunThuMorningName || '').trim()) {
      html += `
        <tr style="background: var(--surface-muted);">
          <td><strong>${escapeHtml(appState.sunThuMorningName)}</strong> <span class="badge badge-muted">Sun–Thu</span></td>
          <td><span class="badge badge-muted">Fixed Sun–Thu</span></td>
          <td class="num"><strong>${roster ? sunThuCount : 0}</strong></td>
          <td class="num">—</td>
          <td class="num">—</td>
          <td class="num"><strong>${roster ? sunThuCount : 0}</strong></td>
          <td class="num"><span class="badge badge-blue">${roster ? 5 : 0} / ${MAX_WORKING_DAYS_PER_WEEK}</span></td>
          <td class="no-print"><span class="cell-na">6:00 AM – 3:00 PM Sun–Thu (Off Fri–Sat)</span></td>
        </tr>
      `;
    }

    html += `
      <tr style="background: var(--surface-muted);">
        <td><strong>${escapeHtml(appState.managerName || 'Manager')}</strong> <span class="badge badge-muted">Manager</span></td>
        <td><span class="badge badge-muted">Fixed Mon–Fri</span></td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num"><strong>${roster ? weekdayCount : 0}</strong></td>
        <td class="num"><span class="badge badge-blue">${roster ? 5 : 0} / ${MAX_WORKING_DAYS_PER_WEEK}</span></td>
        <td class="no-print"><span class="cell-na">11:00 AM – 9:00 PM Mon–Fri (excluded from pool)</span></td>
      </tr>
    `;

    els.totalsTableBody.innerHTML = html;
  }

  function updatePrintHeader() {
    const monthName = MONTH_NAMES[appState.selectedMonth];
    const sunThuInfo = (appState.sunThuMorningName || '').trim()
      ? ` | Sun–Thu Morning: ${appState.sunThuMorningName} (6:00 AM – 3:00 PM, Off Fri–Sat)`
      : '';
    els.printTitle.textContent = `Team Shift Roster — ${monthName} ${appState.selectedYear}`;
    els.printSubtitle.textContent =
      `Manager: ${appState.managerName} (Mon–Fri, 11:00 AM – 9:00 PM)${sunThuInfo} | Max 5 Working Days/Week | Printed: ${new Date().toLocaleDateString()}`;
  }

  /* ======================================================================
     9. Team Member CRUD & Unavailability Modal
     ====================================================================== */

  function addMember(name) {
    const trimmed = name.trim();
    if (!trimmed) {
      showAlert('danger', 'Please enter a team member name.');
      return;
    }
    const exists = appState.members.some((m) => m.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      showAlert('warning', `A team member named "${trimmed}" already exists.`);
      return;
    }

    appState.members.push({
      id: generateId(),
      name: trimmed,
      active: true,
      unavailableDates: [],
      unavailableAllWeekends: false
    });
    saveState();
    renderAll();
    showAlert('success', `Added "${trimmed}" to the team.`);
  }

  function toggleMemberActive(id) {
    const member = getMemberById(id);
    if (!member) return;
    member.active = !member.active;
    saveState();
    renderAll();
    validateCurrentRoster();
  }

  function removeMember(id) {
    const member = getMemberById(id);
    if (!member) return;
    if (!confirm(`Remove "${member.name}" from the team? Any existing assignments for this person will show as Removed Member until regenerated.`)) {
      return;
    }
    appState.members = appState.members.filter((m) => m.id !== id);
    saveState();
    renderAll();
    validateCurrentRoster();
  }

  function openEditMemberModal(id) {
    const member = getMemberById(id);
    if (!member) return;

    els.editMemberId.value = member.id;
    els.modalTitle.textContent = `Edit Member — ${member.name}`;
    els.editMemberName.value = member.name;
    els.editMemberActive.checked = member.active;
    els.editMemberNoWeekends.checked = member.unavailableAllWeekends;

    modalDraftDates = new Set(member.unavailableDates);
    els.unavailableDatePicker.value = formatDateKey(appState.selectedYear, appState.selectedMonth, 1);

    renderModalWeekends();
    renderModalDateChips();

    els.memberModal.classList.add('open');
    els.editMemberName.focus();
  }

  function closeEditMemberModal() {
    els.memberModal.classList.remove('open');
  }

  function renderModalWeekends() {
    const blocks = getWeekendBlocks(appState.selectedYear, appState.selectedMonth);
    els.modalWeekendChecks.innerHTML = blocks.map((block, idx) => {
      const keys = block.map((d) => d.dateKey);
      const allChecked = keys.every((k) => modalDraftDates.has(k));
      const label = block.length === 2
        ? `${block[0].shortDay} ${block[0].day} – ${block[1].shortDay} ${block[1].day}`
        : `${block[0].shortDay} ${block[0].day}`;

      return `
        <label class="weekend-check-item">
          <input
            type="checkbox"
            data-weekend-keys="${escapeHtml(keys.join(','))}"
            ${allChecked ? 'checked' : ''}
          />
          <span>Weekend ${idx + 1} (${escapeHtml(label)})</span>
        </label>
      `;
    }).join('');
  }

  function renderModalDateChips() {
    const sorted = Array.from(modalDraftDates).sort();
    if (sorted.length === 0) {
      els.unavailableDateChips.innerHTML = '<span class="cell-na">No specific unavailable dates selected.</span>';
      return;
    }
    els.unavailableDateChips.innerHTML = sorted.map((dKey) => `
      <span class="date-chip">
        ${escapeHtml(dKey)}
        <button type="button" data-remove-date="${escapeHtml(dKey)}" aria-label="Remove ${escapeHtml(dKey)}">&times;</button>
      </span>
    `).join('');
  }

  function saveEditMemberModal() {
    const id = els.editMemberId.value;
    const member = getMemberById(id);
    if (!member) return;

    const newName = els.editMemberName.value.trim();
    if (!newName) {
      alert('Team member name cannot be empty.');
      return;
    }
    const dup = appState.members.some((m) => m.id !== id && m.name.toLowerCase() === newName.toLowerCase());
    if (dup) {
      alert(`Another team member is already named "${newName}".`);
      return;
    }

    member.name = newName;
    member.active = els.editMemberActive.checked;
    member.unavailableAllWeekends = els.editMemberNoWeekends.checked;
    member.unavailableDates = Array.from(modalDraftDates).sort();

    saveState();
    closeEditMemberModal();
    renderAll();
    validateCurrentRoster();
    showAlert('success', `Updated settings and availability for ${member.name}.`);
  }

  /* ======================================================================
     10. CSV Export & JSON Backup Import/Export
     ====================================================================== */

  function csvEscape(value) {
    const str = String(value == null ? '' : value);
    if (/[",\n\r]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCurrentRosterCsv() {
    const year = appState.selectedYear;
    const month = appState.selectedMonth;
    const monthKey = formatMonthKey(year, month);
    const roster = appState.rosters[monthKey];

    if (!roster || !roster.days) {
      showAlert('warning', 'Generate a roster for this month before exporting to CSV.');
      return;
    }

    const days = getMonthDays(year, month);
    const weekly = computeWeeklyWorkedForRoster(days, roster.days);
    const sunThuName = (appState.sunThuMorningName || '').trim();
    const soleSunThuActive = Boolean(appState.sunThuReplacesMorning && sunThuName);
    const lines = [];

    lines.push([
      'Date',
      'Day',
      'Sun-Thu Morning (6:00 AM - 3:00 PM)',
      'Morning Shift (6:00 AM - 3:00 PM)',
      'Afternoon Shift (12:00 PM - 9:00 PM)',
      'Manager Shift (11:00 AM - 9:00 PM)',
      'Weekend Assigned Person'
    ].map(csvEscape).join(','));

    days.forEach((d) => {
      const entry = normalizeDayEntry(roster.days[d.dateKey]);
      const sunThuCol = sunThuName ? (d.isSunThu ? sunThuName : 'Off') : '';
      if (d.isWeekend) {
        const isSat = d.dayOfWeek === 6;
        const amName = isSat
          ? (entry.weekendMorning ? getMemberName(entry.weekendMorning) : 'Unassigned')
          : (sunThuName || 'Miao (Fixed)');
        const pmName = entry.weekendAfternoon ? getMemberName(entry.weekendAfternoon) : 'Unassigned';
        lines.push([
          d.dateKey,
          d.dayName,
          sunThuCol,
          amName,
          pmName,
          'Off',
          `AM: ${amName} | PM: ${pmName}`
        ].map(csvEscape).join(','));
      } else {
        const mNames = getSlotIds(entry.morning).map(getMemberName);
        const aNames = getSlotIds(entry.afternoon).map(getMemberName);
        const morningCol =
          soleSunThuActive && d.isSunThu && mNames.length === 0
            ? 'Covered (Sun-Thu)'
            : mNames.length
              ? mNames.join('; ')
              : 'Unassigned';
        lines.push([
          d.dateKey,
          d.dayName,
          sunThuCol,
          morningCol,
          aNames.length ? aNames.join('; ') : 'Unassigned',
          appState.managerName,
          ''
        ].map(csvEscape).join(','));
      }
    });

    lines.push('');
    lines.push(['Employee Summary', 'Status', 'Morning', 'Afternoon', 'Weekend', 'Total', 'Max Days/Week'].map(csvEscape).join(','));

    appState.members.forEach((m) => {
      let morning = 0, afternoon = 0, weekend = 0;
      days.forEach((d) => {
        const e = normalizeDayEntry(roster.days[d.dateKey]);
        if (getSlotIds(e.morning).includes(m.id)) morning++;
        if (getSlotIds(e.afternoon).includes(m.id)) afternoon++;
        if (e.weekendMorning === m.id) weekend++;
        if (e.weekendAfternoon === m.id) weekend++;
      });
      const wkVals = weekly[m.id] ? Object.values(weekly[m.id]) : [];
      const maxWk = wkVals.length ? Math.max(...wkVals) : 0;
      lines.push([
        m.name,
        m.active ? 'Active' : 'Inactive',
        morning,
        afternoon,
        weekend,
        morning + afternoon + weekend,
        maxWk
      ].map(csvEscape).join(','));
    });

    downloadFile(`shift-roster-${monthKey}.csv`, lines.join('\r\n'), 'text/csv;charset=utf-8;');
    showAlert('success', `Exported shift-roster-${monthKey}.csv`);
  }

  function exportJsonBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: appState
    };
    const stamp = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
    downloadFile(`shift-roster-backup-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json');
    showAlert('success', 'Full JSON backup exported successfully.');
  }

  function importJsonBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const parsed = JSON.parse(ev.target.result);
        const data = parsed && parsed.data ? parsed.data : parsed;
        if (!data || !Array.isArray(data.members) || typeof data.rosters !== 'object') {
          throw new Error('Missing required members or rosters data.');
        }

        appState.managerName = typeof data.managerName === 'string' && data.managerName.trim()
          ? data.managerName.trim()
          : 'Rama';
        appState.sunThuMorningName = typeof data.sunThuMorningName === 'string'
          ? data.sunThuMorningName.trim()
          : 'Miao';
        appState.sunThuReplacesMorning = Boolean(data.sunThuReplacesMorning);
        appState.selectedMonth = Number.isInteger(data.selectedMonth) ? data.selectedMonth : appState.selectedMonth;
        appState.selectedYear = Number.isInteger(data.selectedYear) ? data.selectedYear : appState.selectedYear;
        appState.viewMode = data.viewMode === 'calendar' ? 'calendar' : 'table';
        appState.members = data.members.map(normalizeMember);
        appState.rosters = data.rosters || {};

        saveState();
        renderAll();
        showAlert('success', `Backup imported successfully (${appState.members.length} team members, ${Object.keys(appState.rosters).length} saved month(s)).`);
      } catch (err) {
        showAlert('danger', 'Invalid JSON backup file. Please select a valid backup exported from this app.');
      }
    };
    reader.readAsText(file);
  }

  /* ======================================================================
     11. Event Listeners
     ====================================================================== */

  function bindEvents() {
    els.monthSelect.addEventListener('change', () => {
      appState.selectedMonth = parseInt(els.monthSelect.value, 10);
      saveState();
      clearAlert();
      renderAll();
      validateCurrentRoster();
    });

    els.yearSelect.addEventListener('change', () => {
      appState.selectedYear = parseInt(els.yearSelect.value, 10);
      saveState();
      clearAlert();
      renderAll();
      validateCurrentRoster();
    });

    els.saveManagerBtn.addEventListener('click', () => {
      const name = els.managerNameInput.value.trim();
      if (!name) {
        showAlert('danger', 'Manager name cannot be empty.');
        return;
      }
      appState.managerName = name;
      saveState();
      renderAll();
      showAlert('success', `Manager updated to "${name}".`);
    });

    els.managerNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.saveManagerBtn.click();
      }
    });

    els.saveSunThuBtn.addEventListener('click', () => {
      const name = els.sunThuNameInput.value.trim();
      appState.sunThuMorningName = name;
      saveState();
      renderAll();
      showAlert(
        'success',
        name
          ? `Dedicated Sun–Thu Morning shift updated to "${name}" (6:00 AM – 3:00 PM, Off Fri–Sat).`
          : 'Dedicated Sun–Thu Morning shift cleared.'
      );
    });

    els.sunThuNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.saveSunThuBtn.click();
      }
    });

    els.sunThuReplacesMorningCheckbox.addEventListener('change', () => {
      appState.sunThuReplacesMorning = els.sunThuReplacesMorningCheckbox.checked;
      saveState();
      renderAll();
      showAlert(
        'info',
        appState.sunThuReplacesMorning
          ? 'Sun–Thu Morning person now covers the Morning slot Sun–Thu (only Friday Morning rotates). Click Regenerate to update the schedule.'
          : 'Rotating Morning shift is now active Monday–Friday alongside the dedicated Sun–Thu person. Click Regenerate to update the schedule.'
      );
    });

    els.addMemberForm.addEventListener('submit', (e) => {
      e.preventDefault();
      addMember(els.newMemberName.value);
      els.newMemberName.value = '';
      els.newMemberName.focus();
    });

    els.memberList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (action === 'edit') openEditMemberModal(id);
      if (action === 'toggle') toggleMemberActive(id);
      if (action === 'remove') removeMember(id);
    });

    els.generateBtn.addEventListener('click', () => generateMonthlyRoster(false));
    els.emptyGenerateBtn.addEventListener('click', () => generateMonthlyRoster(false));
    els.shuffleBtn.addEventListener('click', () => generateMonthlyRoster(true));

    els.resetRosterBtn.addEventListener('click', () => {
      const monthKey = formatMonthKey(appState.selectedYear, appState.selectedMonth);
      if (!appState.rosters[monthKey]) {
        showAlert('info', 'There is no generated roster to reset for this month.');
        return;
      }
      if (!confirm(`Reset and clear the roster for ${MONTH_NAMES[appState.selectedMonth]} ${appState.selectedYear}?`)) {
        return;
      }
      delete appState.rosters[monthKey];
      saveState();
      renderAll();
      showAlert('info', `Roster cleared for ${MONTH_NAMES[appState.selectedMonth]} ${appState.selectedYear}.`);
    });

    els.tableViewBtn.addEventListener('click', () => {
      appState.viewMode = 'table';
      saveState();
      renderRosterViews();
    });

    els.calendarViewBtn.addEventListener('click', () => {
      appState.viewMode = 'calendar';
      saveState();
      renderRosterViews();
    });

    els.rosterTableBody.addEventListener('change', (e) => {
      const select = e.target.closest('select.shift-select');
      if (!select) return;
      handleManualShiftChange(
        select.dataset.date,
        select.dataset.field,
        parseInt(select.dataset.slot || '0', 10),
        select.value
      );
    });

    els.exportCsvBtn.addEventListener('click', exportCurrentRosterCsv);
    els.printBtn.addEventListener('click', () => {
      const monthKey = formatMonthKey(appState.selectedYear, appState.selectedMonth);
      if (!appState.rosters[monthKey]) {
        showAlert('warning', 'Generate a roster before printing.');
        return;
      }
      updatePrintHeader();
      window.print();
    });

    els.exportJsonBtn.addEventListener('click', exportJsonBackup);
    els.importJsonBtn.addEventListener('click', () => {
      els.importJsonInput.value = '';
      els.importJsonInput.click();
    });
    els.importJsonInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importJsonBackup(e.target.files[0]);
      }
    });
    els.resetAllDataBtn.addEventListener('click', () => {
      if (!confirm('Reset ALL application data (team members, manager, unavailability, and all saved rosters) back to initial sample data?')) {
        return;
      }
      localStorage.removeItem(STORAGE_KEY);
      appState = {
        managerName: 'Rama',
        sunThuMorningName: 'Miao',
        sunThuReplacesMorning: false,
        selectedMonth: today.getMonth(),
        selectedYear: today.getFullYear(),
        viewMode: 'table',
        members: SAMPLE_MEMBERS.map((m) => ({ ...m, unavailableDates: [] })),
        rosters: {}
      };
      saveState();
      renderAll();
      showAlert('info', 'All application data has been reset to default sample data.');
    });

    els.closeModalBtn.addEventListener('click', closeEditMemberModal);
    els.cancelModalBtn.addEventListener('click', closeEditMemberModal);
    els.saveMemberModalBtn.addEventListener('click', saveEditMemberModal);

    els.memberModal.addEventListener('click', (e) => {
      if (e.target === els.memberModal) closeEditMemberModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.memberModal.classList.contains('open')) {
        closeEditMemberModal();
      }
    });

    els.modalWeekendChecks.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-weekend-keys]');
      if (!cb) return;
      const keys = cb.dataset.weekendKeys.split(',');
      keys.forEach((k) => {
        if (cb.checked) {
          modalDraftDates.add(k);
        } else {
          modalDraftDates.delete(k);
        }
      });
      renderModalDateChips();
    });

    els.addUnavailableDateBtn.addEventListener('click', () => {
      const val = els.unavailableDatePicker.value;
      if (!val) return;
      modalDraftDates.add(val);
      renderModalWeekends();
      renderModalDateChips();
    });

    els.unavailableDateChips.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-remove-date]');
      if (!btn) return;
      modalDraftDates.delete(btn.dataset.removeDate);
      renderModalWeekends();
      renderModalDateChips();
    });
  }

  /* ======================================================================
     12. Initialize Application
     ====================================================================== */

  function init() {
    loadState();
    bindEvents();
    renderAll();

    const initialKey = formatMonthKey(appState.selectedYear, appState.selectedMonth);
    if (!appState.rosters[initialKey] && appState.members.some((m) => m.active)) {
      generateMonthlyRoster(false);
    } else {
      validateCurrentRoster();
    }
  }

  init();
})();
