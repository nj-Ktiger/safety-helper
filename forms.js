(function (global) {
  'use strict';

  const SafetyApp = (global.SafetyApp = global.SafetyApp || {});

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nl2br(val) {
    return esc(val).replace(/\r?\n/g, '<br>');
  }

  function todayStr() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  const PERMIT_PRESETS = {
    electrical: {
      label: '정전(전기)작업계획서',
      lawRef: '산업안전보건기준에 관한 규칙 제319조 (정전작업 시 조치)',
      checks: [
        '작업책임자 임명 및 작업자 간 역할·신호체계 공유',
        '대상 전로·설비의 정전 범위 및 차단 순서 확인',
        '개폐기(차단기) 잠금장치(LOTO) 체결 및 "전기작업 중·조작금지" 표지판 부착',
        '검전기를 이용한 정전 여부 확인 및 잔류전하 방전 조치',
        '감전·혼촉 방지를 위한 단락접지(Earth) 시행 및 절연보호구 착용',
        '작업 완료 후 전원 재투입 순서 및 시운전 절차 확인'
      ]
    },
    hotwork: {
      label: '화기작업 허가서 (용접·용단)',
      lawRef: '산업안전보건기준에 관한 규칙 제241조 (화재의 예방)',
      checks: [
        '작업 반경 11m 이내 가연성 물질 제거 또는 방화포 격리',
        '용접 불티 비산 방지포 설치 및 하부 틈새 밀폐 확인',
        '작업 장소 주변 적정 소화기(2대 이상) 및 소화수 비치',
        '가연성 가스·증기 농도 측정 실시 (폭발하한농도 미만 확인)',
        '용접·절단기 전선 절연 상태 및 자동전격방지기 작동 확인',
        '전담 화기감시자 배치 및 작업 종료 후 30분 이상 잔불 감시'
      ]
    },
    general_risk: {
      label: '위험작업계획서 (중량물·지게차·고소·굴착)',
      lawRef: '산업안전보건기준에 관한 규칙 제38조 (사전조사 및 작업계획서)',
      checks: [
        '작업장 지형·지반·매설물 및 주변 장애물 사전조사 완료',
        '장비(크레인·지게차·고소작업대) 운행경로 및 작업반경 내 출입통제',
        '전도·낙하·붕괴 예방 조치(아웃트리거 최대 인출, 유도자 배치)',
        '안전모·안전대(고소작업 시 생명줄 체결) 등 개인보호구 착용 확인',
        '기상 조건(강풍·폭우·결빙) 확인 및 비상 시 작업중지 기준 공유'
      ]
    }
  };

  const SAPA_ITEMS = [
    {
      no: '1',
      title: '유해·위험요인 확인 및 개선 여부',
      basis: '시행령 제4조 제3호',
      defaultEvidence: '위험성평가 결과 보고서, 개선 전·후 사진'
    },
    {
      no: '2',
      title: '안전보건관리책임자 등 업무 수행 평가',
      basis: '시행령 제4조 제5호',
      defaultEvidence: '직무수행 평가표, 권한·예산 부여 내역'
    },
    {
      no: '3',
      title: '종사자 의견 청취 및 개선방안 이행',
      basis: '시행령 제4조 제7호',
      defaultEvidence: '의견 청취함/간담회 회의록, 조치결과 통보서'
    },
    {
      no: '4',
      title: '비상조치 매뉴얼 마련 및 훈련 점검',
      basis: '시행령 제4조 제8호',
      defaultEvidence: '중대산업재해 대응 매뉴얼, 비상훈련 결과보고서'
    },
    {
      no: '5',
      title: '도급·용역·위탁 시 안전보건 확보 이행',
      basis: '시행령 제4조 제9호',
      defaultEvidence: '적격수급인 평가표, 협의체 회의록, 합동점검 일지'
    },
    {
      no: '6',
      title: '안전보건 관계 법령 의무 이행 여부',
      basis: '시행령 제5조 제2항 제1호',
      defaultEvidence: '법령 이행 자체점검표, 작업환경측정·특검·안전검사 결과'
    },
    {
      no: '7',
      title: '법정 의무 안전보건교육 실시 여부',
      basis: '시행령 제5조 제2항 제3호',
      defaultEvidence: '안전보건교육 일지, 참석자 서명부, 위탁 수료증'
    }
  ];

  const CONTRACTOR_CRITERIA_PRESET = [
    { cat: '안전보건관리체계', item: '1. 안전보건방침 수립 및 안전목표 설정 여부', max: 10 },
    { cat: '안전보건관리체계', item: '2. 안전보건 조직·역할·책임 및 권한 부여 여부', max: 10 },
    { cat: '실행수준', item: '3. 도급작업 위험성평가 실시 및 감소대책 수립 실적', max: 10 },
    { cat: '실행수준', item: '4. 작업절차서·안전작업허가 및 비상대응 매뉴얼 구비', max: 10 },
    { cat: '실행수준', item: '5. 유해·위험기계·기구 방호장치 및 안전검사 이행 상태', max: 10 },
    { cat: '실행수준', item: '6. 법정 안전보건교육(정기·신규·특별) 및 TBM 실시 능력', max: 10 },
    { cat: '운영관리', item: '7. 개인보호구 지급·착용 관리 및 MSDS 게시·교육 수준', max: 10 },
    { cat: '운영관리', item: '8. 안전점검(순회·합동) 지적사항 개선 및 예산 확보 여부', max: 10 },
    { cat: '재해발생수준', item: '9. 최근 3년간 산업재해율(동종업종 평균 대비) 및 중대재해 이력', max: 10 },
    { cat: '재해발생수준', item: '10. 산재은폐·법령 위반 행정처분 이력 및 재발방지 조치', max: 10 }
  ];

  const COUNCIL_AGENDA_PRESET = [
    { topic: '작업의 시작 및 종료 시간', detail: '도급인·수급인 작업시간 조정 및 동시·혼재 작업 구간 출입 통제', actionOwner: '도급·수급 반장' },
    { topic: '작업 및 작업장 간 연락방법', detail: '무전기·비상연락망 공유 및 작업 변경·이상 발생 시 즉시 보고 체계', actionOwner: '안전담당자' },
    { topic: '재해 발생 위험 시 대피방법', detail: '화재·질식·감전 등 비상경보 신호 및 대피집결지·비상구 확인', actionOwner: '전원' },
    { topic: '위험성평가 실시 및 감소대책 공유', detail: '도급작업 위험요인·MSDS·기계기구 안전조치 상호 공유', actionOwner: '안전담당자' },
    { topic: '순회·합동안전점검 및 개선결과', detail: '현장 점검 지적사항 조치 완료 확인 및 미비점 개선 기한 지정', actionOwner: '수급인 대표' }
  ];

  function computeRiskLevel(frequency, severity) {
    const f = Math.max(1, Math.min(5, Number(frequency) || 1));
    const s = Math.max(1, Math.min(4, Number(severity) || 1));
    const score = f * s;
    let grade = '하';
    let cls = 'low';
    if (score >= 12) {
      grade = '상';
      cls = 'high';
    } else if (score >= 6) {
      grade = '중';
      cls = 'mid';
    }
    return {
      score: score,
      grade: grade,
      cls: cls,
      label: grade + ' (' + score + '점)'
    };
  }

  function computeContractorSummary(criteria) {
    let total = 0;
    let maxTotal = 0;
    (criteria || []).forEach(function (c) {
      const mx = Number(c.max) || 10;
      const sc = Math.max(0, Math.min(mx, Number(c.score) || 0));
      total += sc;
      maxTotal += mx;
    });
    let grade = 'D (부적격 · 60점 미만)';
    let passText = '계약 보류 / 보완 필수';
    if (total >= 90) {
      grade = 'S (최우수 · 90점 이상)';
      passText = '적격 (선정 가능)';
    } else if (total >= 80) {
      grade = 'A (우수 · 80점 이상)';
      passText = '적격 (선정 가능)';
    } else if (total >= 70) {
      grade = 'B (보통 · 70점 이상)';
      passText = '적격 (선정 가능)';
    } else if (total >= 60) {
      grade = 'C (미흡 · 60점 이상)';
      passText = '조건부 적격 (보완계획서 제출 후 계약)';
    }
    return {
      total: total,
      maxTotal: maxTotal || 100,
      grade: grade,
      passText: passText
    };
  }

  function createDefaultFormData(formId, profile) {
    const d = (profile && profile.docDate) || todayStr();
    const mgr = (profile && profile.managerName) || '';
    const site = (profile && profile.siteName) || '';

    if (formId === 'education') {
      return {
        eduType: '정기교육 (상반기)',
        eduDateTime: d + ' 09:00 ~ 11:00',
        eduPlace: site ? site + ' 회의실' : '사내 회의실',
        eduHours: '2시간',
        instructor: mgr ? mgr + ' (안전보건관리담당)' : '',
        targetGroup: '현장직 근로자 (반기 12시간 중 2시간)',
        includeRiskEval: true,
        eduContent:
          '1. 사업장 위험성평가 실시 결과 및 주요 유해·위험요인 공유\n' +
          '2. 작업 전 안전점검(TBM) 및 개인보호구 올바른 착용법\n' +
          '3. 비상상황(화재·감전·질식) 발생 시 작업중지 및 대피 요령',
        attendees: [
          { name: '', dept: '', note: '' },
          { name: '', dept: '', note: '' },
          { name: '', dept: '', note: '' }
        ]
      };
    }

    if (formId === 'tbm') {
      return {
        workDateTime: d + ' 08:00 ~ 08:15',
        workPlace: site || '',
        leader: mgr || '',
        workContent: '',
        ppeChecked: ['안전모', '안전화'],
        healthCheckNote: '전원 건강상태 양호 및 작업 전 음주 미감지 확인',
        hazards: [
          { factor: '', measure: '', owner: mgr || '' },
          { factor: '', measure: '', owner: '' }
        ],
        attendees: [
          { name: '', role: '작업자', health: '양호' },
          { name: '', role: '작업자', health: '양호' },
          { name: '', role: '작업자', health: '양호' }
        ]
      };
    }

    if (formId === 'risk') {
      return {
        evalType: '정기평가 (연 1회)',
        evalPeriod: d,
        processName: site ? site + ' 주요 공정' : '',
        participants: mgr ? mgr + ' 외 현장 근로자 2명' : '',
        rows: [
          {
            task: '',
            hazard: '',
            currentControl: '',
            frequency: '3',
            severity: '2',
            level: computeRiskLevel(3, 2).label,
            reduction: '',
            dueDate: d,
            completedDate: '',
            owner: mgr || ''
          }
        ]
      };
    }

    if (formId === 'sapa') {
      const month = Number(d.slice(5, 7)) || 6;
      return {
        halfYear: month <= 6 ? d.slice(0, 4) + '년 상반기 (1~6월)' : d.slice(0, 4) + '년 하반기 (7~12월)',
        checkDate: d,
        checker: mgr || '',
        items: SAPA_ITEMS.map(function (it) {
          return {
            no: it.no,
            title: it.title,
            basis: it.basis,
            status: '양호',
            evidence: it.defaultEvidence,
            actionPlan: '-'
          };
        }),
        ceoComment: '점검 결과를 확인하였으며, 미흡 사항에 대하여 개선 기한 내 조치 및 필요 예산을 집행할 것을 지시함.'
      };
    }

    if (formId === 'permit') {
      const preset = PERMIT_PRESETS.electrical;
      return {
        mode: 'electrical',
        workDateTime: d + ' 09:00 ~ 17:00',
        workLocation: site || '',
        supervisor: mgr || '',
        workersCount: '3명',
        workProcedure: '',
        emergencyContact: '119 / 안전담당자 ' + (mgr || '010-0000-0000'),
        checks: preset.checks.map(function (c) {
          return { item: c, status: '적합', note: '' };
        })
      };
    }

    if (formId === 'contractor_eval') {
      return {
        contractorName: '',
        contractorCeo: '',
        workTitle: site ? site + ' 도급·용역 작업' : '',
        contractPeriod: d + ' ~ ',
        evalDate: d,
        evaluator: mgr || '',
        criteria: CONTRACTOR_CRITERIA_PRESET.map(function (c) {
          return { cat: c.cat, item: c.item, max: c.max, score: 8, note: '' };
        }),
        overallNote: '위험성평가 및 안전보건교육 체계를 갖추고 있어 적격 수급인으로 선정함.'
      };
    }

    if (formId === 'council_minutes') {
      return {
        roundTitle: d.slice(0, 4) + '년 ' + Number(d.slice(5, 7)) + '월 정기 협의체',
        meetingDateTime: d + ' 14:00 ~ 15:00',
        meetingPlace: site ? site + ' 현장 사무실' : '회의실',
        hostAttendees: mgr ? mgr + ' (도급인 안전담당)' : '',
        subAttendees: '',
        jointCheckResult: '작업구간 통행로 확보 및 개인보호구 착용 상태 양호',
        agendas: COUNCIL_AGENDA_PRESET.map(function (a) {
          return { topic: a.topic, detail: a.detail, actionOwner: a.actionOwner };
        }),
        signers: [
          { side: '도급인', org: (profile && profile.companyName) || '', name: mgr || '' },
          { side: '수급인', org: '', name: '' }
        ]
      };
    }

    return {
      memo: ''
    };
  }

  function fillSampleData(formId, profile) {
    const d = (profile && profile.docDate) || todayStr();
    const mgr = (profile && profile.managerName) || '김안전';
    const site = (profile && profile.siteName) || '제1생산동 및 변전실';

    if (formId === 'education') {
      return {
        eduType: '정기교육 (상반기)',
        eduDateTime: d + ' 09:00 ~ 11:00',
        eduPlace: site + ' 안전교육장',
        eduHours: '2시간',
        instructor: mgr + ' (안전보건관리담당자)',
        targetGroup: '현장직 근로자 5명 (반기 12시간 중 누적 6시간차)',
        includeRiskEval: true,
        eduContent:
          '1. [위험성평가] 컨베이어·혼합기 끼임 및 지게차 충돌 위험요인 공유\n' +
          '2. 작업 전 비상정지장치(인터록) 점검 및 LOTO(잠금·표지) 절차 실습\n' +
          '3. 여름철/밀폐공간 질식 예방 및 중대재해 발생 시 작업중지권 행사 방법',
        attendees: [
          { name: '김철수', dept: '생산1팀 / 반장', note: '자필서명 완료' },
          { name: '이영희', dept: '생산1팀 / 사원', note: '자필서명 완료' },
          { name: '박민수', dept: '품질관리팀 / 주임', note: '자필서명 완료' },
          { name: '정지훈', dept: '설비보전팀 / 대리', note: '자필서명 완료' }
        ]
      };
    }

    if (formId === 'tbm') {
      return {
        workDateTime: d + ' 08:00 ~ 08:15',
        workPlace: site + ' 배전반 및 포장라인',
        leader: mgr + ' (작업반장)',
        workContent: '포장라인 컨베이어 구동부 청소·점검 및 상부 배관 보온재 교체',
        ppeChecked: ['안전모', '안전화', '안전대', '절연장갑'],
        healthCheckNote: '작업자 4명 전원 발열·피로 이상 없음, 음주 미감지 확인 완료',
        hazards: [
          { factor: '컨베이어 청소 중 오작동으로 인한 말림·끼임', measure: '주전원 차단 후 LOTO 잠금장치·작업중 표지판 부착', owner: '김철수' },
          { factor: '고소(2.5m) 배관 보온재 교체 중 추락', measure: '이동식 비계 아웃트리거 고정 및 안전대 고리 체결', owner: '정지훈' },
          { factor: '전기 판넬 인근 작업 중 감전 위험', measure: '절연장갑 착용 및 검전기 정전 확인 후 작업', owner: mgr }
        ],
        attendees: [
          { name: '김철수', role: '기계점검', health: '양호' },
          { name: '정지훈', role: '고소작업', health: '양호' },
          { name: '박민수', role: '신호·감시', health: '양호' },
          { name: mgr, role: '작업반장', health: '양호' }
        ]
      };
    }

    if (formId === 'risk') {
      return {
        evalType: '정기평가 (연 1회)',
        evalPeriod: d + ' ~ ' + d,
        processName: '원료 혼합·파쇄 및 포장 공정',
        participants: mgr + '(안전담당), 김철수(반장), 이영희(근로자대표)',
        rows: [
          {
            task: '원료 투입 및 혼합기 가동',
            hazard: '덮개 개방 상태에서 회전 날개에 손 끼임 위험',
            currentControl: '구두 주의 및 비상정지 스위치 설치',
            frequency: '4',
            severity: '3',
            level: computeRiskLevel(4, 3).label,
            reduction: '투입구 덮개 연동 인터록(개방 시 자동정지) 설치',
            dueDate: d,
            completedDate: d,
            owner: '설비팀 정지훈'
          },
          {
            task: '제품 적재 및 지게차 운반',
            hazard: '통로 교차 구간에서 작업자와 지게차 충돌',
            currentControl: '경광등 및 후진 경보기 작동',
            frequency: '3',
            severity: '3',
            level: computeRiskLevel(3, 3).label,
            reduction: '보행자 통로 황색 구획선 도색 및 코너 반사경 설치',
            dueDate: d,
            completedDate: '',
            owner: '물류팀 박민수'
          },
          {
            task: '세척제(MSDS 대상) 희석 및 세척',
            hazard: '화학물질 비산에 의한 안구·피부 자극',
            currentControl: '일반 면장갑 착용 작업',
            frequency: '3',
            severity: '2',
            level: computeRiskLevel(3, 2).label,
            reduction: '내화학장갑·보안경 지급 및 세척실 MSDS 경고표시 게시',
            dueDate: d,
            completedDate: d,
            owner: mgr
          }
        ]
      };
    }

    if (formId === 'sapa') {
      return {
        halfYear: d.slice(0, 4) + '년 하반기 (7~12월)',
        checkDate: d,
        checker: mgr,
        items: [
          {
            no: '1',
            title: '유해·위험요인 확인 및 개선 여부',
            basis: '시행령 제4조 제3호',
            status: '양호',
            evidence: '정기 위험성평가 보고서(12건 발굴, 11건 개선 완료·사진 별첨)',
            actionPlan: '잔여 1건(반사경 추가) 차주 완료 예정'
          },
          {
            no: '2',
            title: '안전보건관리책임자 등 업무 수행 평가',
            basis: '시행령 제4조 제5호',
            status: '양호',
            evidence: '관리책임자·관리감독자 직무평가표 및 안전예산 집행내역서',
            actionPlan: '-'
          },
          {
            no: '3',
            title: '종사자 의견 청취 및 개선방안 이행',
            basis: '시행령 제4조 제7호',
            status: '양호',
            evidence: '분기 안전간담회 회의록(2회) 및 건의함 조치결과 게시판 공고',
            actionPlan: '-'
          },
          {
            no: '4',
            title: '비상조치 매뉴얼 마련 및 훈련 점검',
            basis: '시행령 제4조 제8호',
            status: '미흡',
            evidence: '대응 매뉴얼 비치 완료, 하반기 합동 모의훈련 미실시',
            actionPlan: '이달 말 전 직원 화재·질식 대피훈련 실시 및 결과보고 (담당: ' + mgr + ')'
          },
          {
            no: '5',
            title: '도급·용역·위탁 시 안전보건 확보 이행',
            basis: '시행령 제4조 제9호',
            status: '양호',
            evidence: '적격수급인 선정 평가표(3개사), 월간 협의체 및 합동점검 일지',
            actionPlan: '-'
          },
          {
            no: '6',
            title: '안전보건 관계 법령 의무 이행 여부',
            basis: '시행령 제5조 제2항 제1호',
            status: '양호',
            evidence: '작업환경측정·특수건강진단(상·하반기) 및 혼합기 안전검사 합격증',
            actionPlan: '-'
          },
          {
            no: '7',
            title: '법정 의무 안전보건교육 실시 여부',
            basis: '시행령 제5조 제2항 제3호',
            status: '양호',
            evidence: '근로자 정기교육 일지(상·하반기), 관리감독자 위탁 수료증',
            actionPlan: '-'
          }
        ],
        ceoComment: '제4호 비상조치 모의훈련을 이달 내 즉시 실시하고, 위험성평가 잔여 개선사항 완료 후 재보고할 것.'
      };
    }

    if (formId === 'permit') {
      const preset = PERMIT_PRESETS.electrical;
      return {
        mode: 'electrical',
        workDateTime: d + ' 13:00 ~ 16:30',
        workLocation: site + ' 메인 수배전반(ACB-02)',
        supervisor: mgr + ' (전기안전관리자)',
        workersCount: '3명 (특고압·저압 정전작업조)',
        workProcedure:
          '1. 13:00 부하 측 분전반 순차 차단 후 메인 VCB/ACB 개방\n' +
          '2. 13:10 차단기 인출 및 LOTO 잠금장치·"작업중 조작금지" 표지 부착\n' +
          '3. 13:15 검전기 무전압 확인 및 단락접지 기구 체결 후 부스바 청소·체결\n' +
          '4. 16:00 단락접지 철거, 절연저항 측정(100MΩ↑ 확인) 후 역순 전원 투입',
        emergencyContact: '119 / 한전(123) / 안전보건책임자 010-1234-5678',
        checks: preset.checks.map(function (c) {
          return { item: c, status: '적합', note: '현장 확인 완료' };
        })
      };
    }

    if (formId === 'contractor_eval') {
      const sampleScores = [9, 8, 9, 8, 8, 9, 8, 8, 9, 9];
      const sampleNotes = [
        '안전보건방침 서명·게시 확인',
        '현장소장·관리감독자 지정서 확인',
        '동종 공정 위험성평가표 제출',
        '화기·고소작업 절차서 구비',
        '운반장비 일상점검표 확인',
        '정기교육·TBM 실시 일지 제출',
        'KCs 보호구 지급대장 확인',
        '안전관리비 집행계획 적정',
        '최근 3년 무재해 확인서 제출',
        '행정처분·은폐 이력 없음'
      ];
      return {
        contractorName: '(주)고블린기전설비',
        contractorCeo: '이수급',
        workTitle: site + ' 배관 및 전기설비 유지보수 도급',
        contractPeriod: d + ' ~ 2027-12-31',
        evalDate: d,
        evaluator: mgr + ' (안전보건관리담당)',
        criteria: CONTRACTOR_CRITERIA_PRESET.map(function (c, i) {
          return { cat: c.cat, item: c.item, max: c.max, score: sampleScores[i], note: sampleNotes[i] };
        }),
        overallNote: '총점 85점(A등급)으로 안전보건 관리 역량이 우수하여 적격 수급인으로 선정함.'
      };
    }

    if (formId === 'council_minutes') {
      return {
        roundTitle: d.slice(0, 4) + '년 ' + Number(d.slice(5, 7)) + '월 제1차 안전보건협의체',
        meetingDateTime: d + ' 14:00 ~ 15:00',
        meetingPlace: site + ' 안전회의실',
        hostAttendees: mgr + '(도급인 안전담당), 박관리(시설팀장)',
        subAttendees: '(주)고블린기전설비 이수급 소장, (주)슬라임클린환경 최반장',
        jointCheckResult: '합동점검 결과: 분전반 LOTO 잠금장치 양호 / 자재 적치장 통로 정리 1건 즉시 시정 완료',
        agendas: [
          { topic: '작업의 시작 및 종료 시간', detail: '평일 08:00~17:00 준수, 야간·휴일 작업 시 1일 전 사전 승인 필수', actionOwner: '도급·수급 반장' },
          { topic: '작업 및 작업장 간 연락방법', detail: '현장 무전기(채널 3) 상시 휴대 및 위험작업 개시 10분 전 도급인 통보', actionOwner: '김안전 / 이수급' },
          { topic: '재해 발생 위험 시 대피방법', detail: '비상사이렌 울림 시 작업 즉시 중지 후 정문 앞 제1집결지로 대피', actionOwner: '전원' },
          { topic: '위험성평가 실시 및 감소대책 공유', detail: '기계실 배관 용접 화기작업 및 변전실 정전작업 위험성평가 결과 상호 공유', actionOwner: '김안전' },
          { topic: '순회·합동안전점검 및 개선결과', detail: '금월 합동점검 시 지적된 자재 적치 통로 침범 즉시 정리 완료 확인', actionOwner: '최반장' }
        ],
        signers: [
          { side: '도급인', org: (profile && profile.companyName) || '(주)오크가끓인마녀국수', name: mgr },
          { side: '도급인', org: (profile && profile.companyName) || '(주)오크가끓인마녀국수', name: '박관리' },
          { side: '수급인', org: '(주)고블린기전설비', name: '이수급' },
          { side: '수급인', org: '(주)슬라임클린환경', name: '최반장' }
        ]
      };
    }

    return { memo: '현장 서류 비치 및 주기 점검 완료' };
  }

  // === Unified Document Model Builder (Shared by Printable HTML & HWPX) ===
  function buildDocModel(formId, data, profile) {
    const comp = (profile && profile.companyName) || '(주)사업장명';
    const site = (profile && profile.siteName) || '-';
    const ceo = (profile && profile.ceoName) || '-';
    const mgr = (profile && profile.managerName) || '-';
    const docDate = (profile && profile.docDate) || todayStr();

    if (formId === 'education') {
      return {
        filename: '안전보건교육일지_' + docDate,
        title: '안전보건교육 실시 일지',
        subtitle: comp + '  |  ' + (data.eduType || '정기교육'),
        lawRef: '근거: 산업안전보건법 제29조 및 시행규칙 별표4·5',
        approvalRoles: ['강사', '안전담당', '관리책임자'],
        metaPairs: [
          { label: '사업장명', value: comp },
          { label: '현장/부서', value: site },
          { label: '교육구분', value: data.eduType },
          { label: '교육일시', value: data.eduDateTime },
          { label: '교육장소', value: data.eduPlace },
          { label: '인정시간', value: data.eduHours },
          { label: '교육강사', value: data.instructor },
          { label: '교육대상', value: data.targetGroup }
        ],
        sections: [
          {
            heading: '1. 교육 내용 및 주요 전달사항' + (data.includeRiskEval ? ' (※ 위험성평가 사항 포함)' : ''),
            type: 'text',
            content: data.eduContent,
            minHeight: 4200
          },
          {
            heading: '2. 교육 참석자 명단 및 서명부',
            type: 'table',
            columns: ['연번', '성명', '소속 / 직책', '비고', '서명'],
            ratios: [10, 20, 30, 22, 18],
            aligns: ['center', 'center', 'left', 'left', 'center'],
            rows: (data.attendees || []).map(function (a, idx) {
              return [String(idx + 1), a.name || '', a.dept || '', a.note || '', '(서명)'];
            })
          }
        ],
        footerNote: '※ 보존기간: 법정 3년 (과태료 부과 제척기간 고려 실무상 5년 보관 권장) | 교육 사진 또는 위탁 수료증 별첨'
      };
    }

    if (formId === 'tbm') {
      const ppeList = (data.ppeChecked || []).join(', ') || '해당 없음';
      return {
        filename: 'TBM_작업전안전점검일지_' + docDate,
        title: 'TBM (작업 전 안전점검회의) 일지',
        subtitle: comp + '  |  매일 작업 투입 전 10분 안전미팅',
        lawRef: '근거: 고용노동부 TBM 가이드 / 중대재해처벌법 종사자 위험성 공유',
        approvalRoles: ['작업반장', '안전담당', '현장소장'],
        metaPairs: [
          { label: '사업장명', value: comp },
          { label: '작업일시', value: data.workDateTime },
          { label: '작업위치', value: data.workPlace },
          { label: '작업반장', value: data.leader },
          { label: '착용 보호구', value: ppeList },
          { label: '건강·음주확인', value: data.healthCheckNote }
        ],
        sections: [
          {
            heading: '1. 금일 주요 작업 내용',
            type: 'text',
            content: data.workContent || '작업 내용을 입력하세요.',
            minHeight: 2400
          },
          {
            heading: '2. 핵심 유해·위험요인 및 안전대책 공유',
            type: 'table',
            columns: ['No', '예상 위험요인', '핵심 안전조치 대책', '확인자'],
            ratios: [8, 38, 38, 16],
            aligns: ['center', 'left', 'left', 'center'],
            rows: (data.hazards || []).map(function (h, i) {
              return [String(i + 1), h.factor || '', h.measure || '', h.owner || ''];
            })
          },
          {
            heading: '3. 작업 전 건강상태 확인 및 참석자 서명',
            type: 'table',
            columns: ['No', '성명', '담당 역할', '건강·음주 상태', '서명'],
            ratios: [10, 22, 26, 24, 18],
            aligns: ['center', 'center', 'left', 'center', 'center'],
            rows: (data.attendees || []).map(function (a, i) {
              return [String(i + 1), a.name || '', a.role || '', a.health || '양호', '(서명)'];
            })
          }
        ],
        footerNote: '※ 작업 내용 변경 또는 신규 근로자 투입 시 추가 TBM 실시 후 서명 보완'
      };
    }

    if (formId === 'risk') {
      return {
        filename: '위험성평가_실시결과표_' + docDate,
        title: '위험성평가 실시 결과 및 개선대책표',
        subtitle: comp + '  |  ' + (data.evalType || '정기평가'),
        lawRef: '근거: 산업안전보건법 제36조 및 시행규칙 제37조 (보존 3년)',
        approvalRoles: ['평가담당', '안전책임자', '대표자'],
        metaPairs: [
          { label: '사업장명', value: comp },
          { label: '현장/부서', value: site },
          { label: '평가구분', value: data.evalType },
          { label: '평가기간', value: data.evalPeriod },
          { label: '대상 공정', value: data.processName },
          { label: '평가 참여자', value: data.participants }
        ],
        sections: [
          {
            heading: '1. 유해·위험요인 파악, 위험성 결정(빈도×강도) 및 감소대책 (KOSHA 표준)',
            type: 'table',
            columns: ['단위작업', '유해·위험요인', '현재 안전조치', '빈도/강도', '위험성', '감소대책(개선계획)', '기한/완료/담당'],
            ratios: [14, 21, 15, 9, 8, 20, 13],
            aligns: ['left', 'left', 'left', 'center', 'center', 'left', 'center'],
            rows: (data.rows || []).map(function (r) {
              const fs = (r.frequency || '3') + ' × ' + (r.severity || '2');
              const computed = computeRiskLevel(r.frequency || 3, r.severity || 2).label;
              return [
                r.task || '',
                r.hazard || '',
                r.currentControl || '',
                fs,
                computed,
                r.reduction || '',
                [r.dueDate, r.completedDate ? '완료:' + r.completedDate : '', r.owner].filter(Boolean).join('\n')
              ];
            })
          }
        ],
        footerNote: '※ 근로자 참여 및 개선 전·후 현장 사진 증빙 별첨 필수 (법적 보존기간 3년)'
      };
    }

    if (formId === 'sapa') {
      return {
        filename: '중대재해처벌법_반기이행점검표_' + docDate,
        title: '중대재해처벌법 반기 이행점검 결과 보고서',
        subtitle: comp + '  |  ' + (data.halfYear || '반기 점검'),
        lawRef: '근거: 중대재해처벌법 제4조·시행령 제4조 및 제5조 (반기 1회 이상)',
        approvalRoles: ['점검자', '안전책임자', '경영책임자'],
        metaPairs: [
          { label: '사업장명', value: comp },
          { label: '경영책임자', value: ceo },
          { label: '점검 반기', value: data.halfYear },
          { label: '점검 일자', value: data.checkDate },
          { label: '현장/대상', value: site },
          { label: '점검자', value: data.checker }
        ],
        sections: [
          {
            heading: '1. 안전보건 확보의무 7대 핵심 항목 반기 점검표',
            type: 'table',
            columns: ['No', '점검 항목 (법령 근거)', '판정', '확인 증빙 서류', '미흡 시 개선계획'],
            ratios: [7, 30, 10, 28, 25],
            aligns: ['center', 'left', 'center', 'left', 'left'],
            rows: (data.items || []).map(function (it) {
              return [
                it.no,
                it.title + '\n(' + it.basis + ')',
                it.status || '양호',
                it.evidence || '',
                it.actionPlan || '-'
              ];
            })
          },
          {
            heading: '2. 경영책임자 확인 및 조치 지시사항',
            type: 'text',
            content: data.ceoComment || '',
            minHeight: 2800
          }
        ],
        footerNote: '※ 점검표와 함께 위험성평가표·회의록·교육일지·훈련사진 등 증빙 자료를 반드시 별첨 편철하고 경영책임자 서명 보관'
      };
    }

    if (formId === 'permit') {
      const preset = PERMIT_PRESETS[data.mode] || PERMIT_PRESETS.electrical;
      return {
        filename: preset.label.replace(/\s+/g, '') + '_' + docDate,
        title: preset.label,
        subtitle: comp + '  |  사전 안전조치 확인 및 작업 승인',
        lawRef: '근거: ' + preset.lawRef,
        approvalRoles: ['작업책임자', '안전담당', '관리책임자'],
        metaPairs: [
          { label: '사업장명', value: comp },
          { label: '작업일시', value: data.workDateTime },
          { label: '작업장소', value: data.workLocation },
          { label: '작업책임자', value: data.supervisor },
          { label: '작업인원', value: data.workersCount },
          { label: '비상연락처', value: data.emergencyContact }
        ],
        sections: [
          {
            heading: '1. 작업 내용 및 안전작업 절차 (순서·범위)',
            type: 'text',
            content: data.workProcedure || '',
            minHeight: 3200
          },
          {
            heading: '2. 착수 전 필수 안전조치 확인 체크리스트',
            type: 'table',
            columns: ['No', '안전조치 확인 항목', '확인', '조치 메모'],
            ratios: [8, 56, 12, 24],
            aligns: ['center', 'left', 'center', 'left'],
            rows: (data.checks || []).map(function (c, i) {
              return [String(i + 1), c.item, c.status || '적합', c.note || ''];
            })
          }
        ],
        footerNote: '※ 허가 시간 외 작업 연장 또는 현장 조건 변경 시 재점검·재승인 후 작업 착수 (안전담당 ' + mgr + ')'
      };
    }

    if (formId === 'contractor_eval') {
      const summary = computeContractorSummary(data.criteria);
      return {
        filename: '적격수급인_선정평가표_' + docDate,
        title: '도급인 적격수급인 안전보건수준 평가표',
        subtitle: comp + '  |  평가대상: ' + (data.contractorName || '수급업체'),
        lawRef: '근거: 산업안전보건법 제61조 · 중대재해처벌법 시행령 제4조 제9호',
        approvalRoles: ['평가자', '안전책임자', '계약승인'],
        metaPairs: [
          { label: '도급인(발주)', value: comp },
          { label: '수급업체명', value: data.contractorName },
          { label: '수급인 대표', value: data.contractorCeo },
          { label: '도급 작업명', value: data.workTitle },
          { label: '계약 기간', value: data.contractPeriod },
          { label: '평가일/평가자', value: [data.evalDate, data.evaluator].filter(Boolean).join(' / ') },
          { label: '종합 점수', value: summary.total + ' / ' + summary.maxTotal + '점' },
          { label: '평가 등급/판정', value: summary.grade + ' — ' + summary.passText }
        ],
        sections: [
          {
            heading: '1. 안전보건 관리역량 세부 평가 결과 (100점 만점)',
            type: 'table',
            columns: ['분야', '평가 항목', '배점', '득점', '확인 근거 및 비고'],
            ratios: [16, 42, 8, 8, 26],
            aligns: ['center', 'left', 'center', 'center', 'left'],
            rows: (data.criteria || []).map(function (c) {
              return [c.cat, c.item, String(c.max || 10), String(c.score != null ? c.score : 0), c.note || ''];
            })
          },
          {
            heading: '2. 종합 평가 의견 및 선정 판정',
            type: 'text',
            content: '[' + summary.grade + ' / ' + summary.passText + ']\n' + (data.overallNote || ''),
            minHeight: 2400
          }
        ],
        footerNote: '※ 평가표와 수급인 제출 증빙(산재율 확인서, 안전관리계획서 등)을 함께 편철하여 3년간 보존'
      };
    }

    if (formId === 'council_minutes') {
      return {
        filename: '안전보건협의체_회의록_' + docDate,
        title: '도급·수급인 안전보건협의체 회의록',
        subtitle: comp + '  |  ' + (data.roundTitle || '정기 회의'),
        lawRef: '근거: 산업안전보건법 제64조·시행규칙 제79조 (매월 1회, 보존 3년)',
        approvalRoles: ['작성자', '안전책임자', '현장소장'],
        metaPairs: [
          { label: '도급인(원청)', value: comp },
          { label: '회의 회차', value: data.roundTitle },
          { label: '회의 일시', value: data.meetingDateTime },
          { label: '회의 장소', value: data.meetingPlace },
          { label: '도급인 참석자', value: data.hostAttendees },
          { label: '수급인 참석자', value: data.subAttendees }
        ],
        sections: [
          {
            heading: '1. 순회·합동안전점검 실시 및 조치 결과',
            type: 'text',
            content: data.jointCheckResult || '',
            minHeight: 2200
          },
          {
            heading: '2. 법정 필수 협의 사항 및 결정 내용 (시행규칙 제79조)',
            type: 'table',
            columns: ['No', '협의 안건', '협의 및 결정 사항', '이행 담당'],
            ratios: [7, 25, 50, 18],
            aligns: ['center', 'left', 'left', 'center'],
            rows: (data.agendas || []).map(function (a, i) {
              return [String(i + 1), a.topic || '', a.detail || '', a.actionOwner || ''];
            })
          },
          {
            heading: '3. 도급·수급인 참석자 확인 서명',
            type: 'table',
            columns: ['No', '구분', '소속 업체명', '성명', '서명'],
            ratios: [8, 16, 36, 20, 20],
            aligns: ['center', 'center', 'left', 'center', 'center'],
            rows: (data.signers || []).map(function (s, i) {
              return [String(i + 1), s.side || '', s.org || '', s.name || '', '(서명)'];
            })
          }
        ],
        footerNote: '※ 매월 1회 정기 개최 및 도급인·수급인 합동안전점검 결과 연계 보관 (보존기간 3년)'
      };
    }

    return {
      filename: '안전서류_' + docDate,
      title: '안전보건 서류',
      subtitle: comp,
      lawRef: '',
      approvalRoles: ['담당', '검토', '승인'],
      metaPairs: [
        { label: '사업장명', value: comp },
        { label: '작성일자', value: docDate }
      ],
      sections: [],
      footerNote: ''
    };
  }

  function buildGenericGuideDocModel(doc, profile, memoText) {
    const comp = (profile && profile.companyName) || '(주)사업장명';
    const site = (profile && profile.siteName) || '-';
    const mgr = (profile && profile.managerName) || '-';
    const docDate = (profile && profile.docDate) || todayStr();

    return {
      filename: doc.title + '_점검가이드_' + docDate,
      title: doc.title + ' 관리 체크시트',
      subtitle: comp + '  |  ' + doc.category,
      lawRef: '근거: ' + doc.lawRef,
      approvalRoles: ['담당', '안전관리자', '책임자'],
      metaPairs: [
        { label: '사업장명', value: comp },
        { label: '현장/부서', value: site },
        { label: '점검 주기', value: doc.cycle },
        { label: '법적 보존', value: doc.retention },
        { label: '안전담당자', value: mgr },
        { label: '확인 일자', value: docDate }
      ],
      sections: [
        {
          heading: '1. 서류 개요',
          type: 'text',
          content: doc.summary,
          minHeight: 2200
        },
        {
          heading: '2. 실무 필수 확인 체크포인트',
          type: 'table',
          columns: ['No', '실무 확인 항목', '이행 여부', '비고'],
          ratios: [8, 62, 14, 16],
          aligns: ['center', 'left', 'center', 'left'],
          rows: (doc.checkpoints || []).map(function (cp, idx) {
            return [String(idx + 1), cp, '□ 완료  □ 미완', ''];
          })
        },
        {
          heading: '3. 우리 사업장 관리 메모 · 보관 위치',
          type: 'text',
          content: memoText || '보관 파일명 / 전자문서 경로 / 차기 점검 예정일 등을 기재하세요.',
          minHeight: 2600
        }
      ],
      footerNote: '※ 본 체크시트는 실무 점검 및 서류 편철 표지로 활용하실 수 있습니다.'
    };
  }

  // === Live A4 Printable HTML Preview Renderer ===
  function renderPrintableHtml(docModel) {
    const roles = docModel.approvalRoles || ['담당', '검토', '승인'];
    const subParts = [docModel.subtitle, docModel.lawRef].filter(Boolean).join('  |  ');

    const approvalHead =
      '<tr><th rowspan="2" style="width:36px;">결재</th>' +
      roles
        .map(function (r) {
          return '<th>' + esc(r) + '</th>';
        })
        .join('') +
      '</tr><tr>' +
      roles
        .map(function () {
          return '<td class="sign-cell">(서명)</td>';
        })
        .join('') +
      '</tr>';

    let metaRowsHtml = '';
    const pairs = docModel.metaPairs || [];
    for (let i = 0; i < pairs.length; i += 2) {
      const left = pairs[i];
      const right = pairs[i + 1] || { label: '', value: '' };
      metaRowsHtml +=
        '<tr>' +
        '<th>' + esc(left.label) + '</th>' +
        '<td>' + nl2br(left.value || '-') + '</td>' +
        '<th>' + esc(right.label || '') + '</th>' +
        '<td>' + nl2br(right.value || '') + '</td>' +
        '</tr>';
    }

    const sectionsHtml = (docModel.sections || [])
      .map(function (sec) {
        if (sec.type === 'text') {
          return (
            '<div class="sheet-section">' +
            '<h4>' + esc(sec.heading) + '</h4>' +
            '<div class="sheet-textbox">' + (nl2br(sec.content) || '<span class="muted">(기재 내용 없음)</span>') + '</div>' +
            '</div>'
          );
        }
        const cols = sec.columns || [];
        const aligns = sec.aligns || [];
        const ths = cols
          .map(function (c, i) {
            const w = sec.ratios ? ' style="width:' + sec.ratios[i] + '%;"' : '';
            return '<th' + w + '>' + esc(c) + '</th>';
          })
          .join('');
        const trs = (sec.rows || [])
          .map(function (row) {
            return (
              '<tr>' +
              row
                .map(function (cell, ci) {
                  const al = aligns[ci] || 'left';
                  return '<td style="text-align:' + al + ';">' + nl2br(cell) + '</td>';
                })
                .join('') +
              '</tr>'
            );
          })
          .join('');
        return (
          '<div class="sheet-section">' +
          '<h4>' + esc(sec.heading) + '</h4>' +
          '<table class="sheet-table"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<div class="a4-sheet">' +
      '<div class="sheet-header">' +
      '<div class="sheet-title-wrap">' +
      '<h2 class="sheet-title">' + esc(docModel.title) + '</h2>' +
      (subParts ? '<p class="sheet-sub">' + esc(subParts) + '</p>' : '') +
      '</div>' +
      '<table class="approval-table">' + approvalHead + '</table>' +
      '</div>' +
      (metaRowsHtml ? '<table class="sheet-table meta-table"><tbody>' + metaRowsHtml + '</tbody></table>' : '') +
      sectionsHtml +
      (docModel.footerNote ? '<p class="sheet-footer">' + esc(docModel.footerNote) + '</p>' : '') +
      '</div>'
    );
  }

  // === Form Editor HTML Builders ===
  function renderFormEditorHtml(formId, data) {
    if (formId === 'education') {
      const eduOptions = [
        '정기교육 (상반기)',
        '정기교육 (하반기)',
        '신규채용 시 교육',
        '작업내용 변경 시 교육',
        '특별안전보건교육',
        '관리감독자 정기교육'
      ];
      return (
        '<div class="form-grid">' +
        '<div class="field"><label>교육 구분</label><select data-field="eduType">' +
        eduOptions
          .map(function (o) {
            return '<option value="' + esc(o) + '"' + (data.eduType === o ? ' selected' : '') + '>' + esc(o) + '</option>';
          })
          .join('') +
        '</select></div>' +
        '<div class="field"><label>교육 일시</label><input type="text" data-field="eduDateTime" value="' + esc(data.eduDateTime) + '"></div>' +
        '<div class="field"><label>교육 장소</label><input type="text" data-field="eduPlace" value="' + esc(data.eduPlace) + '"></div>' +
        '<div class="field"><label>인정 시간</label><input type="text" data-field="eduHours" value="' + esc(data.eduHours) + '" placeholder="예: 2시간"></div>' +
        '<div class="field"><label>교육 강사 (성명/자격)</label><input type="text" data-field="instructor" value="' + esc(data.instructor) + '"></div>' +
        '<div class="field"><label>교육 대상</label><input type="text" data-field="targetGroup" value="' + esc(data.targetGroup) + '"></div>' +
        '</div>' +
        '<label class="inline-check"><input type="checkbox" data-field="includeRiskEval"' + (data.includeRiskEval ? ' checked' : '') + '> <span>정기·채용 교육 필수 항목인 <strong>"위험성평가에 관한 사항"</strong> 포함</span></label>' +
        '<div class="field"><label>교육 주요 내용</label><textarea rows="4" data-field="eduContent">' + esc(data.eduContent) + '</textarea></div>' +
        '<div class="subtable-head"><strong>참석자 명단 (' + (data.attendees || []).length + '명)</strong><button type="button" class="btn-mini" data-action="add-row" data-list="attendees">+ 참석자 추가</button></div>' +
        '<div class="edit-rows">' +
        (data.attendees || [])
          .map(function (a, i) {
            return (
              '<div class="edit-row cols-3">' +
              '<input type="text" placeholder="성명" data-list="attendees" data-idx="' + i + '" data-key="name" value="' + esc(a.name) + '">' +
              '<input type="text" placeholder="소속 / 직책" data-list="attendees" data-idx="' + i + '" data-key="dept" value="' + esc(a.dept) + '">' +
              '<div class="row-tail"><input type="text" placeholder="비고" data-list="attendees" data-idx="' + i + '" data-key="note" value="' + esc(a.note) + '"><button type="button" class="btn-del" data-action="del-row" data-list="attendees" data-idx="' + i + '">×</button></div>' +
              '</div>'
            );
          })
          .join('') +
        '</div>'
      );
    }

    if (formId === 'tbm') {
      const ppeItems = ['안전모', '안전화', '안전대', '보안경', '방진마스크', '절연장갑'];
      return (
        '<div class="form-grid">' +
        '<div class="field"><label>작업 일시</label><input type="text" data-field="workDateTime" value="' + esc(data.workDateTime) + '"></div>' +
        '<div class="field"><label>작업 위치</label><input type="text" data-field="workPlace" value="' + esc(data.workPlace) + '"></div>' +
        '<div class="field"><label>작업반장 (리더)</label><input type="text" data-field="leader" value="' + esc(data.leader) + '"></div>' +
        '<div class="field"><label>건강상태·음주 확인</label><input type="text" data-field="healthCheckNote" value="' + esc(data.healthCheckNote) + '"></div>' +
        '</div>' +
        '<div class="field"><label>금일 주요 작업 내용</label><textarea rows="2" data-field="workContent" placeholder="예: 배전반 청소 및 상부 배관 보온재 교체">' + esc(data.workContent) + '</textarea></div>' +
        '<div class="field"><label>개인보호구 착용 확인</label><div class="chip-row">' +
        ppeItems
          .map(function (p) {
            const checked = (data.ppeChecked || []).indexOf(p) !== -1;
            return '<label class="mini-chip' + (checked ? ' active' : '') + '"><input type="checkbox" data-ppe="' + esc(p) + '"' + (checked ? ' checked' : '') + '> ' + esc(p) + '</label>';
          })
          .join('') +
        '</div></div>' +
        '<div class="subtable-head"><strong>핵심 위험요인 및 안전대책</strong><button type="button" class="btn-mini" data-action="add-row" data-list="hazards">+ 위험요인 추가</button></div>' +
        '<div class="edit-rows">' +
        (data.hazards || [])
          .map(function (h, i) {
            return (
              '<div class="edit-row cols-3">' +
              '<input type="text" placeholder="예상 위험요인" data-list="hazards" data-idx="' + i + '" data-key="factor" value="' + esc(h.factor) + '">' +
              '<input type="text" placeholder="안전조치 대책" data-list="hazards" data-idx="' + i + '" data-key="measure" value="' + esc(h.measure) + '">' +
              '<div class="row-tail"><input type="text" placeholder="확인자" data-list="hazards" data-idx="' + i + '" data-key="owner" value="' + esc(h.owner) + '"><button type="button" class="btn-del" data-action="del-row" data-list="hazards" data-idx="' + i + '">×</button></div>' +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="subtable-head"><strong>작업자 참석 및 건강확인 (' + (data.attendees || []).length + '명)</strong><button type="button" class="btn-mini" data-action="add-row" data-list="attendees">+ 작업자 추가</button></div>' +
        '<div class="edit-rows">' +
        (data.attendees || [])
          .map(function (a, i) {
            return (
              '<div class="edit-row cols-3">' +
              '<input type="text" placeholder="성명" data-list="attendees" data-idx="' + i + '" data-key="name" value="' + esc(a.name) + '">' +
              '<input type="text" placeholder="담당 역할" data-list="attendees" data-idx="' + i + '" data-key="role" value="' + esc(a.role) + '">' +
              '<div class="row-tail"><input type="text" placeholder="건강/음주" data-list="attendees" data-idx="' + i + '" data-key="health" value="' + esc(a.health) + '"><button type="button" class="btn-del" data-action="del-row" data-list="attendees" data-idx="' + i + '">×</button></div>' +
              '</div>'
            );
          })
          .join('') +
        '</div>'
      );
    }

    if (formId === 'risk') {
      const evalTypes = ['최초평가', '정기평가 (연 1회)', '수시평가 (설비·공정 변경 등)'];
      return (
        '<div class="form-grid">' +
        '<div class="field"><label>평가 구분</label><select data-field="evalType">' +
        evalTypes
          .map(function (t) {
            return '<option value="' + esc(t) + '"' + (data.evalType === t ? ' selected' : '') + '>' + esc(t) + '</option>';
          })
          .join('') +
        '</select></div>' +
        '<div class="field"><label>평가 기간</label><input type="text" data-field="evalPeriod" value="' + esc(data.evalPeriod) + '"></div>' +
        '<div class="field"><label>대상 공정 / 작업명</label><input type="text" data-field="processName" value="' + esc(data.processName) + '"></div>' +
        '<div class="field"><label>평가 참여자 (근로자 포함)</label><input type="text" data-field="participants" value="' + esc(data.participants) + '"></div>' +
        '</div>' +
        '<div class="subtable-head"><strong>유해·위험요인 및 감소대책 (' + (data.rows || []).length + '건)</strong><button type="button" class="btn-mini" data-action="add-row" data-list="rows">+ 항목 추가</button></div>' +
        '<div class="edit-rows">' +
        (data.rows || [])
          .map(function (r, i) {
            const calc = computeRiskLevel(r.frequency || 3, r.severity || 2);
            return (
              '<div class="risk-card">' +
              '<div class="risk-card-top"><strong>항목 #' + (i + 1) + '</strong><button type="button" class="btn-del" data-action="del-row" data-list="rows" data-idx="' + i + '">삭제</button></div>' +
              '<div class="form-grid">' +
              '<div class="field"><label>단위작업</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="task" value="' + esc(r.task) + '"></div>' +
              '<div class="field"><label>위험성 수준 (빈도×강도 자동 계산)</label><div class="risk-level-pill ' + calc.cls + '" data-risk-badge="' + i + '">' + esc(calc.label) + '</div></div>' +
              '<div class="field"><label>가능성 (빈도 1~5)</label><select data-list="rows" data-idx="' + i + '" data-key="frequency">' +
              ['1', '2', '3', '4', '5']
                .map(function (n) {
                  return '<option value="' + n + '"' + (String(r.frequency || '3') === n ? ' selected' : '') + '>' + n + '</option>';
                })
                .join('') +
              '</select></div>' +
              '<div class="field"><label>중대성 (강도 1~4)</label><select data-list="rows" data-idx="' + i + '" data-key="severity">' +
              ['1', '2', '3', '4']
                .map(function (n) {
                  return '<option value="' + n + '"' + (String(r.severity || '2') === n ? ' selected' : '') + '>' + n + '</option>';
                })
                .join('') +
              '</select></div>' +
              '<div class="field full"><label>유해·위험요인</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="hazard" value="' + esc(r.hazard) + '"></div>' +
              '<div class="field"><label>현재 안전조치</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="currentControl" value="' + esc(r.currentControl) + '"></div>' +
              '<div class="field"><label>감소대책 (개선계획)</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="reduction" value="' + esc(r.reduction) + '"></div>' +
              '<div class="field"><label>개선 예정일</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="dueDate" value="' + esc(r.dueDate) + '"></div>' +
              '<div class="field"><label>개선 완료일</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="completedDate" placeholder="미완료 시 공란" value="' + esc(r.completedDate || '') + '"></div>' +
              '<div class="field full"><label>개선 담당자</label><input type="text" data-list="rows" data-idx="' + i + '" data-key="owner" value="' + esc(r.owner) + '"></div>' +
              '</div></div>'
            );
          })
          .join('') +
        '</div>'
      );
    }

    if (formId === 'sapa') {
      return (
        '<div class="form-grid">' +
        '<div class="field"><label>점검 반기</label><input type="text" data-field="halfYear" value="' + esc(data.halfYear) + '"></div>' +
        '<div class="field"><label>점검 일자</label><input type="text" data-field="checkDate" value="' + esc(data.checkDate) + '"></div>' +
        '<div class="field"><label>점검자</label><input type="text" data-field="checker" value="' + esc(data.checker) + '"></div>' +
        '</div>' +
        '<div class="subtable-head"><strong>중대재해처벌법 7대 핵심 이행점검 항목</strong></div>' +
        '<div class="edit-rows">' +
        (data.items || [])
          .map(function (it, i) {
            return (
              '<div class="risk-card">' +
              '<div class="risk-card-top"><strong>' + esc(it.no + '. ' + it.title) + '</strong><span class="basis-tag">' + esc(it.basis) + '</span></div>' +
              '<div class="form-grid">' +
              '<div class="field"><label>점검 판정</label><select data-list="items" data-idx="' + i + '" data-key="status">' +
              ['양호', '미흡', '해당없음']
                .map(function (st) {
                  return '<option value="' + st + '"' + (it.status === st ? ' selected' : '') + '>' + st + '</option>';
                })
                .join('') +
              '</select></div>' +
              '<div class="field"><label>확인 증빙 서류</label><input type="text" data-list="items" data-idx="' + i + '" data-key="evidence" value="' + esc(it.evidence) + '"></div>' +
              '<div class="field full"><label>미흡 시 개선계획 (담당자·예정일)</label><input type="text" data-list="items" data-idx="' + i + '" data-key="actionPlan" value="' + esc(it.actionPlan) + '"></div>' +
              '</div></div>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="field"><label>경영책임자 확인 및 조치 지시사항</label><textarea rows="3" data-field="ceoComment">' + esc(data.ceoComment) + '</textarea></div>'
      );
    }

    if (formId === 'permit') {
      const modes = [
        { id: 'electrical', label: '정전(전기)작업계획서' },
        { id: 'hotwork', label: '화기작업 허가서' },
        { id: 'general_risk', label: '위험작업계획서 (중량물·지게차·고소)' }
      ];
      return (
        '<div class="field"><label>허가서 / 작업계획서 유형 선택</label><div class="chip-row">' +
        modes
          .map(function (m) {
            return (
              '<button type="button" class="mode-pill' + (data.mode === m.id ? ' active' : '') + '" data-permit-mode="' + m.id + '">' +
              esc(m.label) +
              '</button>'
            );
          })
          .join('') +
        '</div></div>' +
        '<div class="form-grid">' +
        '<div class="field"><label>작업 일시</label><input type="text" data-field="workDateTime" value="' + esc(data.workDateTime) + '"></div>' +
        '<div class="field"><label>작업 장소</label><input type="text" data-field="workLocation" value="' + esc(data.workLocation) + '"></div>' +
        '<div class="field"><label>작업책임자</label><input type="text" data-field="supervisor" value="' + esc(data.supervisor) + '"></div>' +
        '<div class="field"><label>작업 인원</label><input type="text" data-field="workersCount" value="' + esc(data.workersCount) + '"></div>' +
        '<div class="field full"><label>비상연락처</label><input type="text" data-field="emergencyContact" value="' + esc(data.emergencyContact) + '"></div>' +
        '</div>' +
        '<div class="field"><label>작업 내용 및 절차 (정전순서·작업범위 등)</label><textarea rows="4" data-field="workProcedure" placeholder="작업 단계별 순서와 안전 주의사항을 입력하세요.">' + esc(data.workProcedure) + '</textarea></div>' +
        '<div class="subtable-head"><strong>착수 전 필수 안전조치 체크리스트</strong></div>' +
        '<div class="edit-rows">' +
        (data.checks || [])
          .map(function (c, i) {
            return (
              '<div class="edit-row cols-check">' +
              '<div class="check-label">' + esc((i + 1) + '. ' + c.item) + '</div>' +
              '<select data-list="checks" data-idx="' + i + '" data-key="status">' +
              ['적합', '미흡', '해당없음']
                .map(function (st) {
                  return '<option value="' + st + '"' + (c.status === st ? ' selected' : '') + '>' + st + '</option>';
                })
                .join('') +
              '</select>' +
              '<input type="text" placeholder="메모" data-list="checks" data-idx="' + i + '" data-key="note" value="' + esc(c.note) + '">' +
              '</div>'
            );
          })
          .join('') +
        '</div>'
      );
    }

    if (formId === 'contractor_eval') {
      const summary = computeContractorSummary(data.criteria);
      return (
        '<div class="score-summary-bar" id="contractorScoreSummary">' +
        '<span>실시간 합산 점수: <strong>' + summary.total + ' / ' + summary.maxTotal + '점</strong></span>' +
        '<span>판정: <strong>' + esc(summary.grade + ' · ' + summary.passText) + '</strong></span>' +
        '</div>' +
        '<div class="form-grid">' +
        '<div class="field"><label>수급업체명</label><input type="text" data-field="contractorName" value="' + esc(data.contractorName) + '" placeholder="예: (주)고블린기전설비"></div>' +
        '<div class="field"><label>수급인 대표자</label><input type="text" data-field="contractorCeo" value="' + esc(data.contractorCeo) + '"></div>' +
        '<div class="field"><label>도급·용역 작업명</label><input type="text" data-field="workTitle" value="' + esc(data.workTitle) + '"></div>' +
        '<div class="field"><label>계약 기간</label><input type="text" data-field="contractPeriod" value="' + esc(data.contractPeriod) + '"></div>' +
        '<div class="field"><label>평가 일자</label><input type="text" data-field="evalDate" value="' + esc(data.evalDate) + '"></div>' +
        '<div class="field"><label>평가자</label><input type="text" data-field="evaluator" value="' + esc(data.evaluator) + '"></div>' +
        '</div>' +
        '<div class="subtable-head"><strong>KOSHA 적격수급인 10대 평가 항목 (각 10점 만점)</strong></div>' +
        '<div class="edit-rows">' +
        (data.criteria || [])
          .map(function (c, i) {
            return (
              '<div class="edit-row cols-check">' +
              '<div class="check-label"><strong>[' + esc(c.cat) + ']</strong> ' + esc(c.item) + '</div>' +
              '<select data-list="criteria" data-idx="' + i + '" data-key="score">' +
              [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
                .map(function (sc) {
                  return '<option value="' + sc + '"' + (Number(c.score) === sc ? ' selected' : '') + '>' + sc + '점 / ' + (c.max || 10) + '</option>';
                })
                .join('') +
              '</select>' +
              '<input type="text" placeholder="확인 근거·메모" data-list="criteria" data-idx="' + i + '" data-key="note" value="' + esc(c.note) + '">' +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="field"><label>종합 평가 의견</label><textarea rows="3" data-field="overallNote">' + esc(data.overallNote) + '</textarea></div>'
      );
    }

    if (formId === 'council_minutes') {
      return (
        '<div class="form-grid">' +
        '<div class="field"><label>회의 회차</label><input type="text" data-field="roundTitle" value="' + esc(data.roundTitle) + '"></div>' +
        '<div class="field"><label>회의 일시</label><input type="text" data-field="meetingDateTime" value="' + esc(data.meetingDateTime) + '"></div>' +
        '<div class="field"><label>회의 장소</label><input type="text" data-field="meetingPlace" value="' + esc(data.meetingPlace) + '"></div>' +
        '<div class="field"><label>도급인 참석자</label><input type="text" data-field="hostAttendees" value="' + esc(data.hostAttendees) + '"></div>' +
        '<div class="field full"><label>수급인(협력업체) 참석자</label><input type="text" data-field="subAttendees" value="' + esc(data.subAttendees) + '"></div>' +
        '</div>' +
        '<div class="field"><label>순회·합동안전점검 실시 및 조치 결과</label><textarea rows="2" data-field="jointCheckResult">' + esc(data.jointCheckResult) + '</textarea></div>' +
        '<div class="subtable-head"><strong>법정 협의 안건 (' + (data.agendas || []).length + '건)</strong><button type="button" class="btn-mini" data-action="add-row" data-list="agendas">+ 안건 추가</button></div>' +
        '<div class="edit-rows">' +
        (data.agendas || [])
          .map(function (a, i) {
            return (
              '<div class="edit-row cols-3">' +
              '<input type="text" placeholder="협의 안건" data-list="agendas" data-idx="' + i + '" data-key="topic" value="' + esc(a.topic) + '">' +
              '<input type="text" placeholder="협의 및 결정 내용" data-list="agendas" data-idx="' + i + '" data-key="detail" value="' + esc(a.detail) + '">' +
              '<div class="row-tail"><input type="text" placeholder="이행 담당" data-list="agendas" data-idx="' + i + '" data-key="actionOwner" value="' + esc(a.actionOwner) + '"><button type="button" class="btn-del" data-action="del-row" data-list="agendas" data-idx="' + i + '">×</button></div>' +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="subtable-head"><strong>참석자 서명 명단 (' + (data.signers || []).length + '명)</strong><button type="button" class="btn-mini" data-action="add-row" data-list="signers">+ 참석자 추가</button></div>' +
        '<div class="edit-rows">' +
        (data.signers || [])
          .map(function (s, i) {
            return (
              '<div class="edit-row cols-3">' +
              '<select data-list="signers" data-idx="' + i + '" data-key="side">' +
              ['도급인', '수급인']
                .map(function (sd) {
                  return '<option value="' + sd + '"' + (s.side === sd ? ' selected' : '') + '>' + sd + '</option>';
                })
                .join('') +
              '</select>' +
              '<input type="text" placeholder="소속 업체명" data-list="signers" data-idx="' + i + '" data-key="org" value="' + esc(s.org) + '">' +
              '<div class="row-tail"><input type="text" placeholder="성명" data-list="signers" data-idx="' + i + '" data-key="name" value="' + esc(s.name) + '"><button type="button" class="btn-del" data-action="del-row" data-list="signers" data-idx="' + i + '">×</button></div>' +
              '</div>'
            );
          })
          .join('') +
        '</div>'
      );
    }

    return '<p class="muted">편집 양식이 없습니다.</p>';
  }

  // === Official HWPX Placeholder Map & Starter Template Builder ===
  function buildPlaceholderMap(doc, formId, draft, profile) {
    const comp = (profile && profile.companyName) || '';
    const site = (profile && profile.siteName) || '';
    const ceo = (profile && profile.ceoName) || '';
    const mgr = (profile && profile.managerName) || '';
    const docDate = (profile && profile.docDate) || todayStr();

    const map = {
      사업장명: comp,
      회사명: comp,
      현장명: site,
      부서명: site,
      대표자: ceo,
      경영책임자: ceo,
      안전담당자: mgr,
      작성자: mgr,
      작성일: docDate,
      서류명: (doc && doc.title) || '',
      법령근거: (doc && doc.lawRef) || '',
      점검주기: (doc && doc.cycle) || '',
      보존기간: (doc && doc.retention) || '',
      메모: (draft && draft.memo) || ''
    };

    if (!draft) return map;

    if (formId === 'education') {
      map['교육구분'] = draft.eduType || '';
      map['교육일시'] = draft.eduDateTime || '';
      map['교육장소'] = draft.eduPlace || '';
      map['교육시간'] = draft.eduHours || '';
      map['강사'] = draft.instructor || '';
      map['교육대상'] = draft.targetGroup || '';
      map['교육내용'] = draft.eduContent || '';
      map['위험성평가포함'] = draft.includeRiskEval ? '포함' : '미포함';
      map['참석인원'] = String((draft.attendees || []).length) + '명';
      map['참석자명단'] = (draft.attendees || [])
        .map(function (a, i) {
          return (i + 1) + '. ' + [a.name, a.dept].filter(Boolean).join('(') + (a.dept ? ')' : '');
        })
        .join(', ');
      (draft.attendees || []).forEach(function (a, i) {
        map['참석자' + (i + 1) + '_성명'] = a.name || '';
        map['참석자' + (i + 1) + '_소속'] = a.dept || '';
        map['참석자' + (i + 1) + '_비고'] = a.note || '';
      });
    } else if (formId === 'tbm') {
      map['작업일시'] = draft.workDateTime || '';
      map['작업위치'] = draft.workPlace || '';
      map['작업반장'] = draft.leader || '';
      map['작업내용'] = draft.workContent || '';
      map['보호구'] = (draft.ppeChecked || []).join(', ');
      map['건강확인'] = draft.healthCheckNote || '';
      map['위험요인요약'] = (draft.hazards || [])
        .map(function (h, i) {
          return (i + 1) + ') ' + (h.factor || '') + ' → ' + (h.measure || '');
        })
        .join(' / ');
      (draft.hazards || []).forEach(function (h, i) {
        map['위험' + (i + 1) + '_요인'] = h.factor || '';
        map['위험' + (i + 1) + '_대책'] = h.measure || '';
        map['위험' + (i + 1) + '_담당'] = h.owner || '';
      });
      (draft.attendees || []).forEach(function (a, i) {
        map['작업자' + (i + 1) + '_성명'] = a.name || '';
        map['작업자' + (i + 1) + '_역할'] = a.role || '';
        map['작업자' + (i + 1) + '_건강'] = a.health || '';
      });
    } else if (formId === 'risk') {
      map['평가구분'] = draft.evalType || '';
      map['평가기간'] = draft.evalPeriod || '';
      map['대상공정'] = draft.processName || '';
      map['평가참여자'] = draft.participants || '';
      (draft.rows || []).forEach(function (r, i) {
        const idx = i + 1;
        map['항목' + idx + '_작업'] = r.task || '';
        map['항목' + idx + '_유해요인'] = r.hazard || '';
        map['항목' + idx + '_현재조치'] = r.currentControl || '';
        map['항목' + idx + '_빈도'] = r.frequency || '';
        map['항목' + idx + '_강도'] = r.severity || '';
        map['항목' + idx + '_위험성'] = r.level || '';
        map['항목' + idx + '_감소대책'] = r.reduction || '';
        map['항목' + idx + '_기한'] = r.dueDate || '';
        map['항목' + idx + '_완료일'] = r.completedDate || '';
        map['항목' + idx + '_담당자'] = r.owner || '';
      });
    } else if (formId === 'sapa') {
      map['점검반기'] = draft.halfYear || '';
      map['점검일자'] = draft.checkDate || '';
      map['점검자'] = draft.checker || '';
      map['경영책임자의견'] = draft.ceoComment || '';
      (draft.items || []).forEach(function (it, i) {
        const idx = i + 1;
        map['점검' + idx + '_판정'] = it.status || '';
        map['점검' + idx + '_증빙'] = it.evidence || '';
        map['점검' + idx + '_개선계획'] = it.actionPlan || '';
      });
    } else if (formId === 'permit') {
      const preset = PERMIT_PRESETS[draft.mode] || PERMIT_PRESETS.electrical;
      map['허가유형'] = preset.label;
      map['작업일시'] = draft.workDateTime || '';
      map['작업장소'] = draft.workLocation || '';
      map['작업책임자'] = draft.supervisor || '';
      map['작업인원'] = draft.workersCount || '';
      map['비상연락처'] = draft.emergencyContact || '';
      map['작업절차'] = draft.workProcedure || '';
      (draft.checks || []).forEach(function (c, i) {
        const idx = i + 1;
        map['체크' + idx + '_결과'] = c.status || '';
        map['체크' + idx + '_메모'] = c.note || '';
      });
    } else if (formId === 'contractor_eval') {
      const summary = computeContractorSummary(draft.criteria);
      map['수급업체명'] = draft.contractorName || '';
      map['수급인대표'] = draft.contractorCeo || '';
      map['도급작업명'] = draft.workTitle || '';
      map['계약기간'] = draft.contractPeriod || '';
      map['평가일자'] = draft.evalDate || '';
      map['평가자'] = draft.evaluator || '';
      map['총점'] = summary.total + '점';
      map['평가등급'] = summary.grade;
      map['적격판정'] = summary.passText;
      map['종합의견'] = draft.overallNote || '';
      (draft.criteria || []).forEach(function (c, i) {
        const idx = i + 1;
        map['평가' + idx + '_점수'] = String(c.score != null ? c.score : 0);
        map['평가' + idx + '_비고'] = c.note || '';
      });
    } else if (formId === 'council_minutes') {
      map['회의회차'] = draft.roundTitle || '';
      map['회의일시'] = draft.meetingDateTime || '';
      map['회의장소'] = draft.meetingPlace || '';
      map['도급인참석자'] = draft.hostAttendees || '';
      map['수급인참석자'] = draft.subAttendees || '';
      map['합동점검결과'] = draft.jointCheckResult || '';
      (draft.agendas || []).forEach(function (a, i) {
        const idx = i + 1;
        map['안건' + idx + '_제목'] = a.topic || '';
        map['안건' + idx + '_내용'] = a.detail || '';
        map['안건' + idx + '_담당'] = a.actionOwner || '';
      });
      (draft.signers || []).forEach(function (s, i) {
        const idx = i + 1;
        map['서명' + idx + '_구분'] = s.side || '';
        map['서명' + idx + '_업체'] = s.org || '';
        map['서명' + idx + '_성명'] = s.name || '';
      });
    }

    return map;
  }

  function getPlaceholderGuide(formId) {
    const common = [
      { tag: '{{사업장명}}', desc: '사업장(회사)명' },
      { tag: '{{현장명}}', desc: '현장/부서명' },
      { tag: '{{대표자}}', desc: '대표자/경영책임자' },
      { tag: '{{안전담당자}}', desc: '안전담당/작성자' },
      { tag: '{{작성일}}', desc: '기준 작성일' }
    ];
    if (formId === 'education') {
      return common.concat([
        { tag: '{{교육구분}}', desc: '정기/신규/특별 등' },
        { tag: '{{교육일시}}', desc: '교육 일시' },
        { tag: '{{교육장소}}', desc: '교육 장소' },
        { tag: '{{교육시간}}', desc: '인정 시간' },
        { tag: '{{강사}}', desc: '교육 강사' },
        { tag: '{{교육대상}}', desc: '교육 대상' },
        { tag: '{{교육내용}}', desc: '교육 내용 요약' },
        { tag: '{{참석자1_성명}}', desc: '1~N번 참석자 성명' },
        { tag: '{{참석자1_소속}}', desc: '1~N번 참석자 소속' }
      ]);
    }
    if (formId === 'tbm') {
      return common.concat([
        { tag: '{{작업일시}}', desc: '작업 일시' },
        { tag: '{{작업위치}}', desc: '작업 위치' },
        { tag: '{{작업반장}}', desc: '작업반장(리더)' },
        { tag: '{{작업내용}}', desc: '주요 작업 내용' },
        { tag: '{{보호구}}', desc: '착용 보호구 목록' },
        { tag: '{{건강확인}}', desc: '건강·음주 확인' },
        { tag: '{{위험1_요인}}', desc: '1~N번 위험요인' },
        { tag: '{{위험1_대책}}', desc: '1~N번 안전대책' },
        { tag: '{{작업자1_성명}}', desc: '1~N번 작업자' }
      ]);
    }
    if (formId === 'risk') {
      return common.concat([
        { tag: '{{평가구분}}', desc: '최초/정기/수시' },
        { tag: '{{평가기간}}', desc: '평가 기간' },
        { tag: '{{대상공정}}', desc: '대상 공정명' },
        { tag: '{{평가참여자}}', desc: '평가 참여자' },
        { tag: '{{항목1_작업}}', desc: '1~N번 단위작업' },
        { tag: '{{항목1_유해요인}}', desc: '1~N번 유해위험요인' },
        { tag: '{{항목1_빈도}}', desc: '가능성(빈도)' },
        { tag: '{{항목1_강도}}', desc: '중대성(강도)' },
        { tag: '{{항목1_위험성}}', desc: '위험성 수준' },
        { tag: '{{항목1_감소대책}}', desc: '감소대책' },
        { tag: '{{항목1_담당자}}', desc: '개선 담당자' }
      ]);
    }
    if (formId === 'sapa') {
      return common.concat([
        { tag: '{{점검반기}}', desc: '상·하반기 구분' },
        { tag: '{{점검일자}}', desc: '점검 일자' },
        { tag: '{{점검자}}', desc: '점검자 성명' },
        { tag: '{{점검1_판정}}', desc: '1~7호 판정(양호/미흡)' },
        { tag: '{{점검1_증빙}}', desc: '1~7호 증빙 서류' },
        { tag: '{{점검1_개선계획}}', desc: '1~7호 개선계획' },
        { tag: '{{경영책임자의견}}', desc: '대표자 확인 지시' }
      ]);
    }
    if (formId === 'permit') {
      return common.concat([
        { tag: '{{허가유형}}', desc: '정전/화기/위험작업' },
        { tag: '{{작업일시}}', desc: '작업 일시' },
        { tag: '{{작업장소}}', desc: '작업 장소' },
        { tag: '{{작업책임자}}', desc: '작업책임자' },
        { tag: '{{작업인원}}', desc: '작업 인원' },
        { tag: '{{작업절차}}', desc: '작업내용 및 절차' },
        { tag: '{{체크1_결과}}', desc: '1~N번 안전조치 확인' }
      ]);
    }
    if (formId === 'contractor_eval') {
      return common.concat([
        { tag: '{{수급업체명}}', desc: '평가 대상 업체명' },
        { tag: '{{수급인대표}}', desc: '수급인 대표자' },
        { tag: '{{도급작업명}}', desc: '도급·용역 작업명' },
        { tag: '{{총점}}', desc: '합산 점수 (100점)' },
        { tag: '{{평가등급}}', desc: 'S/A/B/C/D 등급' },
        { tag: '{{적격판정}}', desc: '적격/조건부/보류' },
        { tag: '{{평가1_점수}}', desc: '1~10번 항목 점수' },
        { tag: '{{종합의견}}', desc: '종합 평가 의견' }
      ]);
    }
    if (formId === 'council_minutes') {
      return common.concat([
        { tag: '{{회의회차}}', desc: '회의 회차' },
        { tag: '{{회의일시}}', desc: '회의 일시' },
        { tag: '{{회의장소}}', desc: '회의 장소' },
        { tag: '{{도급인참석자}}', desc: '원청 참석자' },
        { tag: '{{수급인참석자}}', desc: '협력사 참석자' },
        { tag: '{{합동점검결과}}', desc: '순회·합동점검 결과' },
        { tag: '{{안건1_내용}}', desc: '1~5번 안건 협의내용' },
        { tag: '{{서명1_성명}}', desc: '1~N번 참석자 성명' }
      ]);
    }
    return common.concat([
      { tag: '{{서류명}}', desc: '법정 서류명' },
      { tag: '{{법령근거}}', desc: '법적 근거 조항' },
      { tag: '{{점검주기}}', desc: '작성/점검 주기' },
      { tag: '{{보존기간}}', desc: '법적 보존기간' },
      { tag: '{{메모}}', desc: '우리 사업장 관리 메모' }
    ]);
  }

  function buildStarterTemplateDocModel(doc, formId) {
    const title = (doc && doc.title) || '안전보건서류';
    const baseFilename = title + '_치환용_샘플템플릿';

    if (formId === 'education') {
      return {
        filename: baseFilename,
        title: '안전보건교육 실시 일지 (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  {{교육구분}}',
        lawRef: '근거: 산업안전보건법 제29조 (이 파일을 한글에서 꾸민 뒤 다시 등록하세요)',
        approvalRoles: ['강사', '안전담당', '관리책임자'],
        metaPairs: [
          { label: '사업장명', value: '{{사업장명}}' },
          { label: '현장/부서', value: '{{현장명}}' },
          { label: '교육구분', value: '{{교육구분}}' },
          { label: '교육일시', value: '{{교육일시}}' },
          { label: '교육장소', value: '{{교육장소}}' },
          { label: '인정시간', value: '{{교육시간}}' },
          { label: '교육강사', value: '{{강사}}' },
          { label: '교육대상', value: '{{교육대상}}' }
        ],
        sections: [
          { heading: '1. 교육 내용', type: 'text', content: '{{교육내용}}', minHeight: 3600 },
          {
            heading: '2. 교육 참석자 명단',
            type: 'table',
            columns: ['연번', '성명', '소속 / 직책', '비고', '서명'],
            ratios: [10, 20, 30, 22, 18],
            aligns: ['center', 'center', 'left', 'left', 'center'],
            rows: [
              ['1', '{{참석자1_성명}}', '{{참석자1_소속}}', '{{참석자1_비고}}', '(서명)'],
              ['2', '{{참석자2_성명}}', '{{참석자2_소속}}', '{{참석자2_비고}}', '(서명)'],
              ['3', '{{참석자3_성명}}', '{{참석자3_소속}}', '{{참석자3_비고}}', '(서명)'],
              ['4', '{{참석자4_성명}}', '{{참석자4_소속}}', '{{참석자4_비고}}', '(서명)']
            ]
          }
        ],
        footerNote: '작성일: {{작성일}}  |  안전담당자: {{안전담당자}}'
      };
    }

    if (formId === 'tbm') {
      return {
        filename: baseFilename,
        title: 'TBM (작업 전 안전점검회의) 일지 (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  {{현장명}}',
        lawRef: '고용노동부 TBM 표준 가이드',
        approvalRoles: ['작업반장', '안전담당', '현장소장'],
        metaPairs: [
          { label: '사업장명', value: '{{사업장명}}' },
          { label: '작업일시', value: '{{작업일시}}' },
          { label: '작업위치', value: '{{작업위치}}' },
          { label: '작업반장', value: '{{작업반장}}' },
          { label: '착용 보호구', value: '{{보호구}}' },
          { label: '건강·음주확인', value: '{{건강확인}}' }
        ],
        sections: [
          { heading: '1. 금일 주요 작업 내용', type: 'text', content: '{{작업내용}}', minHeight: 2400 },
          {
            heading: '2. 예상 위험요인 및 안전대책',
            type: 'table',
            columns: ['No', '예상 위험요인', '핵심 안전조치 대책', '확인자'],
            ratios: [8, 38, 38, 16],
            aligns: ['center', 'left', 'left', 'center'],
            rows: [
              ['1', '{{위험1_요인}}', '{{위험1_대책}}', '{{위험1_담당}}'],
              ['2', '{{위험2_요인}}', '{{위험2_대책}}', '{{위험2_담당}}'],
              ['3', '{{위험3_요인}}', '{{위험3_대책}}', '{{위험3_담당}}']
            ]
          },
          {
            heading: '3. 참석 작업자 서명',
            type: 'table',
            columns: ['No', '성명', '담당 역할', '건강상태', '서명'],
            ratios: [10, 22, 26, 24, 18],
            aligns: ['center', 'center', 'left', 'center', 'center'],
            rows: [
              ['1', '{{작업자1_성명}}', '{{작업자1_역할}}', '{{작업자1_건강}}', '(서명)'],
              ['2', '{{작업자2_성명}}', '{{작업자2_역할}}', '{{작업자2_건강}}', '(서명)'],
              ['3', '{{작업자3_성명}}', '{{작업자3_역할}}', '{{작업자3_건강}}', '(서명)'],
              ['4', '{{작업자4_성명}}', '{{작업자4_역할}}', '{{작업자4_건강}}', '(서명)']
            ]
          }
        ],
        footerNote: '작성일: {{작성일}}  |  작성자: {{안전담당자}}'
      };
    }

    if (formId === 'risk') {
      return {
        filename: baseFilename,
        title: 'KOSHA 표준 위험성평가 실시 결과표 (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  {{평가구분}}',
        lawRef: '근거: 산업안전보건법 제36조',
        approvalRoles: ['평가담당', '안전책임자', '대표자'],
        metaPairs: [
          { label: '사업장명', value: '{{사업장명}}' },
          { label: '현장/부서', value: '{{현장명}}' },
          { label: '평가구분', value: '{{평가구분}}' },
          { label: '평가기간', value: '{{평가기간}}' },
          { label: '대상 공정', value: '{{대상공정}}' },
          { label: '평가 참여자', value: '{{평가참여자}}' }
        ],
        sections: [
          {
            heading: '1. 유해·위험요인 파악 및 감소대책',
            type: 'table',
            columns: ['단위작업', '유해·위험요인', '현재조치', '빈도', '강도', '위험성', '감소대책', '담당/기한'],
            ratios: [13, 20, 14, 7, 7, 8, 19, 12],
            aligns: ['left', 'left', 'left', 'center', 'center', 'center', 'left', 'center'],
            rows: [
              ['{{항목1_작업}}', '{{항목1_유해요인}}', '{{항목1_현재조치}}', '{{항목1_빈도}}', '{{항목1_강도}}', '{{항목1_위험성}}', '{{항목1_감소대책}}', '{{항목1_담당자}}'],
              ['{{항목2_작업}}', '{{항목2_유해요인}}', '{{항목2_현재조치}}', '{{항목2_빈도}}', '{{항목2_강도}}', '{{항목2_위험성}}', '{{항목2_감소대책}}', '{{항목2_담당자}}'],
              ['{{항목3_작업}}', '{{항목3_유해요인}}', '{{항목3_현재조치}}', '{{항목3_빈도}}', '{{항목3_강도}}', '{{항목3_위험성}}', '{{항목3_감소대책}}', '{{항목3_담당자}}']
            ]
          }
        ],
        footerNote: '작성일: {{작성일}}  |  대표자: {{대표자}}'
      };
    }

    if (formId === 'sapa') {
      return {
        filename: baseFilename,
        title: '중대재해처벌법 반기 이행점검 보고서 (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  {{점검반기}}',
        lawRef: '근거: 중대재해처벌법 시행령 제4조·제5조',
        approvalRoles: ['점검자', '안전책임자', '경영책임자'],
        metaPairs: [
          { label: '사업장명', value: '{{사업장명}}' },
          { label: '경영책임자', value: '{{대표자}}' },
          { label: '점검 반기', value: '{{점검반기}}' },
          { label: '점검 일자', value: '{{점검일자}}' },
          { label: '현장/대상', value: '{{현장명}}' },
          { label: '점검자', value: '{{점검자}}' }
        ],
        sections: [
          {
            heading: '1. 안전보건 확보의무 7대 항목 점검표',
            type: 'table',
            columns: ['No', '점검 항목', '판정', '확인 증빙 서류', '개선계획'],
            ratios: [7, 30, 10, 28, 25],
            aligns: ['center', 'left', 'center', 'left', 'left'],
            rows: SAPA_ITEMS.map(function (it, idx) {
              const n = idx + 1;
              return [it.no, it.title, '{{점검' + n + '_판정}}', '{{점검' + n + '_증빙}}', '{{점검' + n + '_개선계획}}'];
            })
          },
          { heading: '2. 경영책임자 확인 지시사항', type: 'text', content: '{{경영책임자의견}}', minHeight: 2600 }
        ],
        footerNote: '작성일: {{작성일}}  |  안전담당자: {{안전담당자}}'
      };
    }

    if (formId === 'permit') {
      return {
        filename: baseFilename,
        title: '{{허가유형}} (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  {{현장명}}',
        lawRef: '사전 안전조치 확인 및 작업 허가서',
        approvalRoles: ['작업책임자', '안전담당', '관리책임자'],
        metaPairs: [
          { label: '사업장명', value: '{{사업장명}}' },
          { label: '작업일시', value: '{{작업일시}}' },
          { label: '작업장소', value: '{{작업장소}}' },
          { label: '작업책임자', value: '{{작업책임자}}' },
          { label: '작업인원', value: '{{작업인원}}' },
          { label: '비상연락처', value: '{{비상연락처}}' }
        ],
        sections: [
          { heading: '1. 작업 내용 및 안전작업 절차', type: 'text', content: '{{작업절차}}', minHeight: 3000 },
          {
            heading: '2. 필수 안전조치 확인',
            type: 'table',
            columns: ['No', '확인 항목', '결과', '메모'],
            ratios: [8, 56, 12, 24],
            aligns: ['center', 'left', 'center', 'left'],
            rows: [
              ['1', '사전 점검 항목 1', '{{체크1_결과}}', '{{체크1_메모}}'],
              ['2', '사전 점검 항목 2', '{{체크2_결과}}', '{{체크2_메모}}'],
              ['3', '사전 점검 항목 3', '{{체크3_결과}}', '{{체크3_메모}}'],
              ['4', '사전 점검 항목 4', '{{체크4_결과}}', '{{체크4_메모}}'],
              ['5', '사전 점검 항목 5', '{{체크5_결과}}', '{{체크5_메모}}'],
              ['6', '사전 점검 항목 6', '{{체크6_결과}}', '{{체크6_메모}}']
            ]
          }
        ],
        footerNote: '작성일: {{작성일}}  |  안전담당자: {{안전담당자}}'
      };
    }

    if (formId === 'contractor_eval') {
      return {
        filename: baseFilename,
        title: '도급인 적격수급인 선정 평가표 (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  수급업체: {{수급업체명}}',
        lawRef: '근거: 산업안전보건법 제61조',
        approvalRoles: ['평가자', '안전책임자', '계약승인'],
        metaPairs: [
          { label: '도급인', value: '{{사업장명}}' },
          { label: '수급업체명', value: '{{수급업체명}}' },
          { label: '도급작업명', value: '{{도급작업명}}' },
          { label: '계약기간', value: '{{계약기간}}' },
          { label: '총점', value: '{{총점}}' },
          { label: '등급/판정', value: '{{평가등급}} / {{적격판정}}' }
        ],
        sections: [
          {
            heading: '1. 10대 안전보건 수준 평가 항목',
            type: 'table',
            columns: ['분야', '평가 항목', '배점', '득점', '비고'],
            ratios: [16, 42, 8, 8, 26],
            aligns: ['center', 'left', 'center', 'center', 'left'],
            rows: CONTRACTOR_CRITERIA_PRESET.map(function (c, i) {
              const n = i + 1;
              return [c.cat, c.item, String(c.max), '{{평가' + n + '_점수}}', '{{평가' + n + '_비고}}'];
            })
          },
          { heading: '2. 종합 평가 의견', type: 'text', content: '{{종합의견}}', minHeight: 2400 }
        ],
        footerNote: '평가일: {{평가일자}}  |  평가자: {{평가자}}'
      };
    }

    if (formId === 'council_minutes') {
      return {
        filename: baseFilename,
        title: '도급·수급인 안전보건협의체 회의록 (치환용 템플릿)',
        subtitle: '{{사업장명}}  |  {{회의회차}}',
        lawRef: '근거: 산업안전보건법 제64조·시행규칙 제79조',
        approvalRoles: ['작성자', '안전책임자', '현장소장'],
        metaPairs: [
          { label: '도급인', value: '{{사업장명}}' },
          { label: '회의회차', value: '{{회의회차}}' },
          { label: '회의일시', value: '{{회의일시}}' },
          { label: '회의장소', value: '{{회의장소}}' },
          { label: '도급인참석', value: '{{도급인참석자}}' },
          { label: '수급인참석', value: '{{수급인참석자}}' }
        ],
        sections: [
          { heading: '1. 순회·합동안전점검 결과', type: 'text', content: '{{합동점검결과}}', minHeight: 2200 },
          {
            heading: '2. 법정 협의 사항',
            type: 'table',
            columns: ['No', '협의 안건', '협의 내용', '담당'],
            ratios: [7, 25, 50, 18],
            aligns: ['center', 'left', 'left', 'center'],
            rows: COUNCIL_AGENDA_PRESET.map(function (a, i) {
              const n = i + 1;
              return [String(n), a.topic, '{{안건' + n + '_내용}}', '{{안건' + n + '_담당}}'];
            })
          }
        ],
        footerNote: '작성일: {{작성일}}  |  작성자: {{안전담당자}}'
      };
    }

    return {
      filename: baseFilename,
      title: '{{서류명}} 관리대장 (치환용 템플릿)',
      subtitle: '{{사업장명}}  |  {{현장명}}',
      lawRef: '근거: {{법령근거}}',
      approvalRoles: ['담당', '안전담당', '대표자'],
      metaPairs: [
        { label: '사업장명', value: '{{사업장명}}' },
        { label: '현장/부서', value: '{{현장명}}' },
        { label: '대표자', value: '{{대표자}}' },
        { label: '안전담당자', value: '{{안전담당자}}' },
        { label: '점검주기', value: '{{점검주기}}' },
        { label: '보존기간', value: '{{보존기간}}' }
      ],
      sections: [
        { heading: '우리 사업장 관리 메모 · 보관 위치', type: 'text', content: '{{메모}}', minHeight: 3400 }
      ],
      footerNote: '확인일: {{작성일}}'
    };
  }

  SafetyApp.FORMS = {
    PERMIT_PRESETS: PERMIT_PRESETS,
    computeRiskLevel: computeRiskLevel,
    computeContractorSummary: computeContractorSummary,
    createDefaultFormData: createDefaultFormData,
    fillSampleData: fillSampleData,
    buildDocModel: buildDocModel,
    buildGenericGuideDocModel: buildGenericGuideDocModel,
    buildPlaceholderMap: buildPlaceholderMap,
    getPlaceholderGuide: getPlaceholderGuide,
    buildStarterTemplateDocModel: buildStarterTemplateDocModel,
    renderPrintableHtml: renderPrintableHtml,
    renderFormEditorHtml: renderFormEditorHtml
  };
})(window);
