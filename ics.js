(function (global) {
  'use strict';

  const SafetyApp = (global.SafetyApp = global.SafetyApp || {});

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateYmd(date) {
    return (
      String(date.getFullYear()) +
      pad2(date.getMonth() + 1) +
      pad2(date.getDate())
    );
  }

  function addDays(date, days) {
    const d = new Date(date.getTime());
    d.setDate(d.getDate() + days);
    return d;
  }

  function escapeIcsText(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function nextDatesForRule(rule, now) {
    const y = now.getFullYear();
    const today = new Date(y, now.getMonth(), now.getDate());
    const out = [];

    if (rule.type === 'semiannual') {
      const candidates = [
        new Date(y, 5, 15), // Jun 15
        new Date(y, 11, 15), // Dec 15
        new Date(y + 1, 5, 15),
        new Date(y + 1, 11, 15)
      ];
      for (let i = 0; i < candidates.length && out.length < 2; i++) {
        if (candidates[i] >= today) out.push(candidates[i]);
      }
      return out;
    }

    if (rule.type === 'quarterly') {
      const months = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec
      for (let yr = y; yr <= y + 1; yr++) {
        for (let m = 0; m < months.length; m++) {
          const d = new Date(yr, months[m], 20);
          if (d >= today && out.length < 4) out.push(d);
        }
      }
      return out;
    }

    if (rule.type === 'monthly') {
      const targetDay = rule.day || 20;
      for (let offset = 0; offset < 4 && out.length < 3; offset++) {
        const d = new Date(y, now.getMonth() + offset, targetDay);
        if (d >= today) out.push(d);
      }
      return out;
    }

    if (rule.type === 'annual') {
      const m = (rule.month || 6) - 1;
      const day = rule.day || 15;
      let d = new Date(y, m, day);
      if (d < today) d = new Date(y + 1, m, day);
      out.push(d);
      return out;
    }

    return out;
  }

  function buildIcsString(docs, profile) {
    const now = new Date();
    const dtStamp =
      now.getUTCFullYear() +
      pad2(now.getUTCMonth() + 1) +
      pad2(now.getUTCDate()) +
      'T' +
      pad2(now.getUTCHours()) +
      pad2(now.getUTCMinutes()) +
      pad2(now.getUTCSeconds()) +
      'Z';
    const prefix = profile && profile.companyName ? '[' + profile.companyName + '] ' : '[안전서류] ';

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SafetyDocHelper//KR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];

    let eventCount = 0;
    for (let i = 0; i < docs.length; i++) {
      const doc = docs[i];
      if (!doc.icsRule) continue;
      const dates = nextDatesForRule(doc.icsRule, now);
      for (let j = 0; j < dates.length; j++) {
        const start = dates[j];
        const end = addDays(start, 1);
        const uid = 'safety-' + doc.id + '-' + formatDateYmd(start) + '@safetydochelper.local';
        lines.push('BEGIN:VEVENT');
        lines.push('UID:' + uid);
        lines.push('DTSTAMP:' + dtStamp);
        lines.push('DTSTART;VALUE=DATE:' + formatDateYmd(start));
        lines.push('DTEND;VALUE=DATE:' + formatDateYmd(end));
        lines.push('SUMMARY:' + escapeIcsText(prefix + doc.icsRule.summary));
        lines.push('DESCRIPTION:' + escapeIcsText(doc.icsRule.desc + ' (근거: ' + doc.lawRef + ')'));
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push('TRIGGER:-P7D');
        lines.push('DESCRIPTION:' + escapeIcsText(prefix + doc.title + ' 마감 7일 전'));
        lines.push('END:VALARM');
        lines.push('END:VEVENT');
        eventCount++;
      }
    }

    lines.push('END:VCALENDAR');
    return { ics: lines.join('\r\n') + '\r\n', count: eventCount };
  }

  function downloadIcs(docs, profile) {
    const res = buildIcsString(docs, profile);
    if (!res.count) {
      return 0;
    }
    const comp = (profile && profile.companyName ? profile.companyName + '_' : '')
      .replace(/[\\/:*?"<>|]/g, '_');
    const blob = new Blob([res.ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = comp + '안전법정서류_일정알림.ics';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
    return res.count;
  }

  SafetyApp.ICS = {
    buildIcsString: buildIcsString,
    downloadIcs: downloadIcs
  };
})(window);
