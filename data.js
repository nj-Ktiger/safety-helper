(function (global) {
  'use strict';

  const SafetyApp = (global.SafetyApp = global.SafetyApp || {});

  const INDUSTRY_TREE = {
    construction: {
      id: 'construction',
      label: '건설업',
      scaleType: 'amount',
      scaleLabel: '총 공사금액',
      description: '공사금액 및 세부 공종에 따라 기술지도·안전관리자·유해위험방지계획서 기준이 달라집니다.',
      subIndustries: [
        {
          id: 'arch',
          label: '건축공사',
          defaultTags: ['high_risk', 'subcontract'],
          note: '가설구조물(비계·동바리), 고소·추락방지, 소규모/일반 안전관리계획서 및 도급 관리가 핵심입니다.'
        },
        {
          id: 'civil',
          label: '토목공사',
          defaultTags: ['high_risk', 'confined', 'subcontract'],
          note: '굴착·흙막이·중장비(차량계 건설기계) 작업계획서 및 토목 150억 원 이상 전담 안전관리자·산보위 기준이 적용됩니다.'
        },
        {
          id: 'elec',
          label: '전기·통신·소방공사',
          defaultTags: ['high_risk'],
          note: '단독 발주 전기·통신·소방공사는 건설기술진흥법 안전관리계획서 대상 제외(산안법 정전작업계획서 중심)'
        },
        {
          id: 'mech',
          label: '설비·기계공사',
          defaultTags: ['high_risk', 'machine', 'confined'],
          note: '중량물 취급 작업계획서, 화기작업 허가서, 고소작업대·크레인 점검 및 밀폐공간 관리가 핵심입니다.'
        }
      ]
    },
    manufacturing: {
      id: 'manufacturing',
      label: '제조업',
      scaleType: 'workers',
      scaleLabel: '상시근로자 수',
      description: '상시근로자 수(20인/50인/100인/300인) 및 13개 유해·위험방지계획서 업종 여부가 핵심입니다.',
      subIndustries: [
        {
          id: 'food',
          label: '식품제조업',
          defaultTags: ['machine', 'confined'],
          note: '유해·위험방지계획서 13개 대상 업종(계약전력 300kW↑) 및 안전검사 15종(혼합기·파쇄기·컨베이어) 중점 확인'
        },
        {
          id: 'chem',
          label: '화학·플라스틱',
          defaultTags: ['chemical', 'machine', 'confined'],
          note: '13개 업종 해당. MSDS·작업환경측정·특수건강진단 및 규정량 이상 시 PSM(공정안전보고서) 확인'
        },
        {
          id: 'metal',
          label: '기계·금속가공',
          defaultTags: ['machine', 'chemical', 'high_risk'],
          note: '13개 업종 해당. 프레스·전단기·크레인·국소배기장치 안전검사 및 소음·분진 측정 확인'
        },
        {
          id: 'elec_mfg',
          label: '전기·전자·반도체',
          defaultTags: ['chemical', 'machine'],
          note: '반도체·전자부품 13개 업종 해당. 국소배기장치 안전검사 및 MSDS 관리 확인'
        }
      ]
    },
    service: {
      id: 'service',
      label: '서비스·기타',
      scaleType: 'workers',
      scaleLabel: '상시근로자 수',
      description: '5인 이상 중대재해처벌법 반기 점검 및 정기교육, 도급·시설 위험요인 관리가 중심입니다.',
      subIndustries: [
        {
          id: 'office',
          label: '사무·IT',
          defaultTags: [],
          note: '정기교육(사무직 반기 6h), 일반건강진단, 위험성평가 및 5인 이상 반기 이행점검이 기본입니다.'
        },
        {
          id: 'logistics',
          label: '물류·창고',
          defaultTags: ['machine', 'high_risk'],
          note: '지게차·컨베이어·리프트 등 안전관리, 상·하차 작업계획서 및 50인 이상 안전관리자 선임 기준을 확인하세요.'
        },
        {
          id: 'facility',
          label: '시설관리·청소·경비',
          defaultTags: ['chemical', 'confined', 'subcontract'],
          note: '세정제 등 MSDS 관리, 저수조·정화조 밀폐공간 작업, 도급·위탁 합동점검 관리가 중요합니다.'
        }
      ]
    }
  };

  const SCALE_OPTIONS = {
    workers: [
      { id: 'lt5', label: '5인 미만', hint: '기본 위험성평가·건강진단' },
      { id: '5_19', label: '5~19인', hint: '교육·중대재해법 반기점검' },
      { id: '20_49', label: '20~49인', hint: '제조업 안전보건관리담당자' },
      { id: '50_99', label: '50~99인', hint: '제조·물류 안전관리자 / 산보위' },
      { id: '100_299', label: '100~299인', hint: '안전보건관리규정·산보위' },
      { id: '300_plus', label: '300인 이상', hint: '안전·보건관리자 전담' }
    ],
    amount: [
      { id: 'lt20m', label: '2천만 원 미만', hint: '기본 안전서류·TBM' },
      { id: '20m_100m', label: '2천만~1억 미만', hint: '산안비 계상 (건축허가 시 기술지도)' },
      { id: '100m_2b', label: '1억~20억 미만', hint: '재해예방 기술지도·관리감독자' },
      { id: '2b_5b', label: '20억~50억 미만', hint: '안전보건관리책임자 선임' },
      { id: '5b_12b', label: '50억~120억 미만', hint: '안전보건대장·안전관리자 (토목 150억 미만)' },
      { id: '12b_plus', label: '120억 이상', hint: '전담 안전관리자·산보위 (토목 150억 이상)' }
    ]
  };

  const RISK_TAGS = [
    {
      id: 'machine',
      label: '유해·위험기계 보유 (15종)',
      hint: '프레스·전단기·크레인·리프트·압력용기·곤돌라·국소배기장치·원심기·롤러기·사출성형기·차량탑재 고소작업대·컨베이어·산업용로봇·혼합기·파쇄/분쇄기'
    },
    {
      id: 'chemical',
      label: '화학물질 취급 (MSDS)',
      hint: '세척제·도료·유기용제·가스 등 물질안전보건자료 대상 물질 취급'
    },
    {
      id: 'confined',
      label: '밀폐공간 작업',
      hint: '맨홀·저수조·정화조·저장탱크·피트 등 산소결핍/질식 위험 장소'
    },
    {
      id: 'subcontract',
      label: '도급·협력업체(하청) 사용',
      hint: '외주·용역·하도급 업체가 사업장 내 작업을 수행하는 경우'
    },
    {
      id: 'high_risk',
      label: '고위험 작업 (화기·고소·정전·중량물·지게차)',
      hint: '용접/절단 화기, 2m↑ 고소작업, 정전/활선, 크레인·지게차 취급'
    },
    {
      id: 'asbestos',
      label: '석면 해체·제거',
      hint: '건축물·설비 석면 조사 또는 해체·제거 작업 포함 시'
    }
  ];

  const SPECIAL_FLAGS = [
    {
      id: 'buildingPermit',
      group: 'construction',
      label: '건축법상 건축허가 대상 공사',
      hint: '공사금액 1억 원 미만이라도 재해예방 기술지도 계약 의무 대상이 됩니다.'
    },
    {
      id: 'hazardPlanConst',
      group: 'construction',
      label: '대형·고위험 구조물 (지상 31m↑, 굴착 10m↑, 교량·터널·댐 등)',
      hint: '산업안전보건법 제42조 유해·위험방지계획서 공단 제출 대상(기술지도 면제).'
    },
    {
      id: 'ctpaPlan',
      group: 'construction',
      label: '건진법 안전관리계획서 대상 (1·2종 시설물, 10층↑ 또는 2~9층 일정 연면적↑)',
      hint: '단독 전기·통신·소방공사는 건진법 안전관리계획서 대상에서 제외됩니다.',
      hideForSub: ['elec']
    },
    {
      id: 'power300kw',
      group: 'manufacturing',
      label: '전기 계약용량 300kW 이상 (신설·이전·변경 시)',
      hint: '13개 제조업 업종 해당 시 작업 시작 15일 전 유해·위험방지계획서 제출(PSM 대상 제외).'
    }
  ];

  function getScaleOptions(industry, subIndustry) {
    if (industry !== 'construction') {
      return SCALE_OPTIONS.workers;
    }
    if (subIndustry === 'civil') {
      return [
        { id: 'lt20m', label: '2천만 원 미만', hint: '기본 안전서류·TBM' },
        { id: '20m_100m', label: '2천만~1억 미만', hint: '산안비 계상 (건축허가 시 기술지도)' },
        { id: '100m_2b', label: '1억~20억 미만', hint: '재해예방 기술지도·관리감독자' },
        { id: '2b_5b', label: '20억~50억 미만', hint: '안전보건관리책임자 선임' },
        { id: '5b_12b', label: '50억~150억 미만', hint: '토목 기준 안전보건대장·안전관리자' },
        { id: '12b_plus', label: '150억 이상', hint: '토목 기준 전담 안전관리자·산보위·기술지도 면제' }
      ];
    }
    return [
      { id: 'lt20m', label: '2천만 원 미만', hint: '기본 안전서류·TBM' },
      { id: '20m_100m', label: '2천만~1억 미만', hint: '산안비 계상 (건축허가 시 기술지도)' },
      { id: '100m_2b', label: '1억~20억 미만', hint: '재해예방 기술지도·관리감독자' },
      { id: '2b_5b', label: '20억~50억 미만', hint: '안전보건관리책임자 선임' },
      { id: '5b_12b', label: '50억~120억 미만', hint: '안전보건대장·안전관리자' },
      { id: '12b_plus', label: '120억 이상', hint: '전담 안전관리자·산보위·기술지도 면제' }
    ];
  }

  function hasTag(state, tag) {
    return state.tags.indexOf(tag) !== -1;
  }

  function hasFlag(state, flag) {
    return Boolean(state.flags && state.flags[flag]);
  }

  function isWorkersAtLeast(scale, minId) {
    const order = ['lt5', '5_19', '20_49', '50_99', '100_299', '300_plus'];
    return order.indexOf(scale) >= order.indexOf(minId);
  }

  function isAmountAtLeast(scale, minId) {
    const order = ['lt20m', '20m_100m', '100m_2b', '2b_5b', '5b_12b', '12b_plus'];
    return order.indexOf(scale) >= order.indexOf(minId);
  }

  const DOCUMENTS = [
    // === 5 Interactive Fillable Forms ===
    {
      id: 'education',
      formId: 'education',
      title: '안전보건교육일지',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '안전보건공단 안전보건교육일지 표준 양식',
      officialSourceHint: '안전보건공단(kosha.or.kr) 안전보건자료실 "안전보건교육일지" 검색',
      lawRef: '산업안전보건법 제29조·시행규칙 별표4·5',
      cycle: '매반기 (상·하반기) / 수시',
      cycleGroup: '반기',
      retention: '3년 (실무 5년 권장)',
      summary: '정기교육(사무·판매 반기 6h, 현장직 반기 12h), 관리감독자(연 16h), 신규채용·작업변경·특별교육 실시 증빙 일지입니다.',
      checkpoints: [
        '2023.9.27 시행규칙 개정으로 정기교육 주기가 매분기 → 매반기로 전환',
        '정기·채용 시 교육 내용에 "위험성평가에 관한 사항" 필수 포함',
        '참석자 자필 서명부 및 교육 사진(또는 위탁 수료증) 함께 편철',
        '과태료 부과 제척기간을 고려하여 실무상 최소 5년 보관 권장'
      ],
      icsRule: { type: 'semiannual', summary: '안전보건 정기교육 이수 및 교육일지 마감 확인', desc: '상반기(6/30)·하반기(12/31) 정기교육(사무 6h/현장 12h) 완료 및 위험성평가 교육 포함 여부 점검' },
      when: function (s) {
        return s.industry === 'construction' || isWorkersAtLeast(s.scale, '5_19');
      }
    },
    {
      id: 'tbm',
      formId: 'tbm',
      title: 'TBM(작업 전 안전점검회의) 일지',
      category: '실무 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '고용노동부·KOSHA 작업 전 안전점검회의(TBM) 표준 일지',
      officialSourceHint: '안전보건공단(kosha.or.kr) "TBM 실천 가이드" 표준 일지 참조',
      lawRef: '고용노동부 TBM 가이드 / 중대재해법 위험성 공유',
      cycle: '매일 / 작업 전',
      cycleGroup: '수시/작업전',
      retention: '3년 권장',
      summary: '작업 투입 직전 작업반장 주관으로 10분 내외 위험요인·안전대책·보호구·건강상태를 공유하고 서명하는 현장 핵심 일지입니다.',
      checkpoints: [
        '당일 작업 공정의 핵심 위험요인 2~3가지와 즉시 조치대책 기록',
        '개인보호구(안전모·안전화·안전대 등) 착용 상태 및 음주/건강 확인',
        '작업자 전원 자필 서명 또는 확인 기록 유지 (감독·점검 시 최우선 확인)'
      ],
      when: function (s) {
        return (
          s.industry === 'construction' ||
          s.industry === 'manufacturing' ||
          s.subIndustry === 'logistics' ||
          s.subIndustry === 'facility' ||
          hasTag(s, 'high_risk')
        );
      }
    },
    {
      id: 'risk',
      formId: 'risk',
      title: '위험성평가 실시 결과표',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: 'KOSHA 위험성평가(KRAS) 표준양식',
      officialSourceHint: '안전보건공단 위험성평가 지원시스템(kras.kosha.or.kr) 표준 서식',
      lawRef: '산업안전보건법 제36조·시행규칙 제37조',
      cycle: '최초 / 연 1회 정기 / 수시',
      cycleGroup: '연간/정기',
      retention: '3년',
      summary: '사업장 내 유해·위험요인을 파악하고 위험성 추정 및 감소대책을 수립·이행한 결과를 기록하는 안전보건관리의 중심 서류입니다.',
      checkpoints: [
        '근로자(현장 종사자) 참여 필수 — 참여자 명단/의견 반영 내역 기록',
        '개선 대책별 완료 기한·담당자 지정 및 개선 전·후 사진 증빙 보관',
        '중대재해 발생·설비 도입·공정 변경 시 반드시 수시평가 추가 실시'
      ],
      icsRule: { type: 'annual', month: 3, day: 15, summary: '연간 정기 위험성평가 실시 및 감소대책 이행', desc: '근로자 참여 기반 정기 위험성평가 실시 및 전년도 미개선 사항 완료 확인' },
      when: function () {
        return true;
      }
    },
    {
      id: 'sapa',
      formId: 'sapa',
      title: '중대재해처벌법 반기 이행점검표',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '고용노동부 중대재해처벌법 가이드북 반기점검표',
      officialSourceHint: '고용노동부(moel.go.kr) "중대재해처벌법 따라하기" 부록 점검표',
      lawRef: '중대재해처벌법 제4조·시행령 제4조·제5조',
      cycle: '매반기 1회 (상·하반기)',
      cycleGroup: '반기',
      retention: '5년 권장',
      summary: '5인 이상 사업장 경영책임자가 안전보건관리체계 구축·이행 7대 핵심 항목을 반기 1회 이상 점검하고 조치하는 필수 서류입니다.',
      checkpoints: [
        '상반기(1~6월) 1회, 하반기(7~12월) 1회 각각 기간 내 점검 완료',
        '체크표만 두지 말고 위험성평가·회의록·훈련사진 등 증빙 자료 별첨 편철',
        '미흡 사항 발견 시 개선 예정일·담당자·예산 계획 명시 및 경영책임자 서명 필수'
      ],
      icsRule: { type: 'semiannual', summary: '중대재해처벌법 반기 이행점검 및 대표자 보고', desc: '상·하반기 7대 의무 이행점검(위험성평가·종사자의견·비상훈련·도급점검·법정의무교육) 및 경영책임자 서명 완료' },
      when: function (s) {
        return s.industry === 'construction' || isWorkersAtLeast(s.scale, '5_19');
      }
    },
    {
      id: 'permit',
      formId: 'permit',
      title: '위험작업계획서 · 화기/정전작업 허가서',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: 'KOSHA 안전작업허가서·사전작업계획서 표준지침',
      officialSourceHint: '안전보건공단 KOSHA GUIDE(화기·정전·중량물 작업계획서 표준)',
      lawRef: '산업안전보건기준에 관한 규칙 제38조·제241조·제319조 등',
      cycle: '작업 전 (사전 승인)',
      cycleGroup: '수시/작업전',
      retention: '3년',
      summary: '정전(전기)작업, 화기(용접·용단)작업 및 중량물·지게차·고소·굴착 등 위험작업 착수 전 작업절차와 안전조치를 승인받는 서류입니다.',
      checkpoints: [
        '전기·통신공사: 정전범위·차단순서·잠금표지(LOTO)·검전·단락접지·재투입 절차 필수',
        '화기작업: 가연물 격리, 불티비산방지포, 소화기 비치, 가스농도 측정, 화기감시자 배치',
        '중량물·지게차·굴착 작업 시 운행경로·유도자 배치·전도방지 대책 사전 작성'
      ],
      when: function (s) {
        return (
          hasTag(s, 'high_risk') ||
          s.industry === 'construction' ||
          s.subIndustry === 'metal' ||
          s.subIndustry === 'logistics' ||
          s.subIndustry === 'elec'
        );
      }
    },

    // === Remaining Statutory & Practical Documents ===
    {
      id: 'accident_record',
      title: '산업재해 발생 기록 및 조사표',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제30호서식 (산업재해조사표)',
      officialSourceHint: '국가법령정보센터(law.go.kr) 산업안전보건법 시행규칙 별지 제30호 다운로드',
      lawRef: '산업안전보건법 제57조·제164조·시행규칙 제73조',
      cycle: '재해 발생 시 (1개월 이내 보고)',
      cycleGroup: '수시/작업전',
      retention: '3년',
      summary: '사망자 또는 3일 이상 휴업이 필요한 부상·질병 발생 시 관할 지방고용노동관서에 산업재해조사표를 제출하고 원인·재발방지대책을 기록·보존합니다.',
      checkpoints: [
        '발생 개요, 피해자 정보, 발생 원인 및 재발방지 계획 기록 필수',
        '중대재해 발생 시 지체 없이 전화·팩스 등으로 고용노동부 보고',
        '산재요양신청서 사본과 별도로 산업재해조사표 자체 보존(미보존·미보고 과태료)'
      ],
      when: function () {
        return true;
      }
    },
    {
      id: 'ppe_ledger',
      title: '보호구 지급대장 및 안전·보건조치 기록',
      category: '법정 필수',
      formKind: '실무 표준 양식',
      officialFormNo: 'KOSHA 보호구 지급·관리대장 권장 양식',
      officialSourceHint: '안전보건공단(kosha.or.kr) 안전보건자료실 보호구 지급대장 서식',
      lawRef: '산업안전보건법 제164조·안전보건규칙 제32조',
      cycle: '지급 시 / 수시',
      cycleGroup: '수시/작업전',
      retention: '3년',
      summary: '작업 조건에 맞는 안전인증(KCs) 보호구를 지급·착용시키고 수령 확인(서명) 및 안전조치 이력을 기록하는 서류입니다.',
      checkpoints: [
        '안전모·안전화·안전대·보안경·방진/방독마스크·절연장갑 등 품목별 수령 서명',
        '지급 보호구의 안전인증(KCs) 마크 및 사용기한 점검',
        '노후·훼손 보호구 즉시 교체 내역 기록'
      ],
      when: function (s) {
        return (
          s.industry !== 'service' ||
          s.subIndustry !== 'office' ||
          hasTag(s, 'machine') ||
          hasTag(s, 'chemical') ||
          hasTag(s, 'high_risk')
        );
      }
    },
    {
      id: 'health_general',
      title: '근로자 일반건강진단 결과표',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제85호서식 등 (건강진단 개인표·결과표)',
      officialSourceHint: '검진기관 통보 결과표 또는 국가법령정보센터(law.go.kr) 시행규칙 별지 확인',
      lawRef: '산업안전보건법 제129조·제164조',
      cycle: '연 1회 (비사무직) / 2년 1회 (사무직)',
      cycleGroup: '연간/정기',
      retention: '5년',
      summary: '상시 사용하는 근로자에 대한 정기 일반건강진단 실시 결과표 및 유소견자 사후관리(업무적합성 평가 등) 서류입니다.',
      checkpoints: [
        '사무직 근로자 2년에 1회, 그 외(현장직) 근로자 매년 1회 실시',
        '유소견자·질병유소견자 발생 시 의사의 사후관리 소견에 따른 조치 기록',
        '고시 발암성 등 특수 유해인자 관련 건강진단 결과는 30년 보존'
      ],
      icsRule: { type: 'annual', month: 9, day: 15, summary: '근로자 일반건강진단 미수검자 확인 및 완료', desc: '비사무직(매년)·사무직(2년 1회) 일반건강진단 수검 및 사후관리 소견 조치 확인' },
      when: function () {
        return true;
      }
    },
    {
      id: 'safety_officer_small',
      title: '안전보건관리담당자 선임 서류',
      category: '법정 필수',
      formKind: '실무 표준 양식',
      officialFormNo: '안전보건관리담당자 선임(지정)서 표준 양식',
      officialSourceHint: '고용노동부 소규모 사업장 안전보건관리담당자 선임 안내서',
      lawRef: '산업안전보건법 제19조·시행령 제24조',
      cycle: '선임·변경 시',
      cycleGroup: '선임/착공시',
      retention: '3년',
      summary: '상시근로자 20인 이상 50인 미만 제조업 등(5개 업종)에서 안전보건 업무를 보좌할 안전보건관리담당자를 선임한 증빙 서류입니다.',
      checkpoints: [
        '제조업·임업·하수폐수분뇨·폐기물·환경정화업 20~49인 사업장 필수',
        '안전/보건관리자 자격자 또는 공단 안전보건관리담당자 양성교육 이수자 지정',
        '선임서(지정서) 및 양성교육 수료증 비치(미선임 시 500만 원 이하 과태료)'
      ],
      when: function (s) {
        return s.industry === 'manufacturing' && s.scale === '20_49';
      }
    },
    {
      id: 'safety_manager',
      title: '안전관리자·보건관리자 선임 서류 및 직무평가',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제2호서식 (관리책임자·안전·보건관리자 선임보고서)',
      officialSourceHint: '국가법령정보센터(law.go.kr) 산업안전보건법 시행규칙 별지 제2호 다운로드',
      lawRef: '산업안전보건법 제17조·제18조·시행령 별표3·별표5',
      cycle: '선임 후 14일 이내 지방관서 보고',
      cycleGroup: '선임/착공시',
      retention: '3년',
      summary: '법정 규모 이상 사업장·건설현장에 안전·보건관리자를 선임(또는 대행 위탁)하고 지방고용노동관서에 선임 보고한 서류입니다.',
      checkpoints: [
        '제조·물류 50인↑(300인↑ 전담), 건설 50억↑(120억·토목 150억↑ 전담) 기준 확인',
        '선임일로부터 14일 이내 고용노동부 선임보고서 제출 및 접수증 보관',
        '중대재해처벌법 시행령 제4조 제5호에 따른 반기 1회 직무수행 평가표 작성'
      ],
      when: function (s) {
        if (s.industry === 'construction') {
          return isAmountAtLeast(s.scale, '5b_12b');
        }
        if (s.industry === 'manufacturing' || s.subIndustry === 'logistics') {
          return isWorkersAtLeast(s.scale, '50_99');
        }
        return s.scale === '300_plus';
      }
    },
    {
      id: 'safety_director',
      title: '안전보건관리책임자 선임 서류 및 직무평가',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제2호서식 (선임보고서) · 직무평가표',
      officialSourceHint: '국가법령정보센터(law.go.kr) 별지 제2호서식 및 중대재해법 직무평가 가이드',
      lawRef: '산업안전보건법 제15조·시행령 제14조',
      cycle: '선임 시 / 반기 1회 평가',
      cycleGroup: '선임/착공시',
      retention: '3년',
      summary: '사업장을 실질적으로 총괄 관리하는 사람(공장장·현장소장 등)을 안전보건관리책임자로 지정·비치하고 직무수행을 평가하는 서류입니다.',
      checkpoints: [
        '건설업 총공사금액 20억 원 이상, 일반 사업장 상시근로자 50인(일부 100인) 이상 필수',
        '자격 제한 없이 사업장 총괄 관리자를 선임하며 선임 사실 증빙 비치',
        '반기 1회 안전보건관리책임자 권한·예산 부여 및 업무수행 평가 기록'
      ],
      when: function (s) {
        if (s.industry === 'construction') {
          return isAmountAtLeast(s.scale, '2b_5b');
        }
        if (s.industry === 'manufacturing') {
          return isWorkersAtLeast(s.scale, '50_99');
        }
        return isWorkersAtLeast(s.scale, '100_299');
      }
    },
    {
      id: 'committee_minutes',
      title: '산업안전보건위원회 / 노사협의체 회의록',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '고용노동부·KOSHA 산업안전보건위원회 회의록 표준 양식',
      officialSourceHint: '안전보건공단(kosha.or.kr) 노사협의체·산보위 운영 매뉴얼 서식',
      lawRef: '산업안전보건법 제24조·제75조·제164조',
      cycle: '매분기 1회 (건설 노사협의체 격월)',
      cycleGroup: '분기',
      retention: '2년',
      summary: '근로자위원과 사용자위원이 동수로 참여하여 안전보건 중요 사항(규정, 산재예방계획, 교육 등)을 심의·의결하고 기록한 회의록입니다.',
      checkpoints: [
        '제조업 등 유해·위험업종 50인↑, 일반 업종 100인↑(일부 서비스 300인↑)',
        '건설업 120억(토목 150억) 이상 대상 (노사협의체 설치 시 격월 1회 개최)',
        '회의 결과 사업장 게시 또는 근로자 주지 및 위원 서명 보관 (보존 2년)'
      ],
      icsRule: { type: 'quarterly', summary: '산업안전보건위원회 정기회의 개최 및 회의록 작성', desc: '분기별 노사 동수 산업안전보건위원회 심의·의결 및 회의록 작성·게시(보존 2년)' },
      when: function (s) {
        if (s.industry === 'construction') {
          return s.scale === '12b_plus';
        }
        if (s.industry === 'manufacturing') {
          return isWorkersAtLeast(s.scale, '50_99');
        }
        return isWorkersAtLeast(s.scale, '100_299');
      }
    },
    {
      id: 'safety_regulation',
      title: '안전보건관리규정 (작성·게시·심의)',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '고용노동부 안전보건관리규정 표준안',
      officialSourceHint: '안전보건공단(kosha.or.kr) 업종별 안전보건관리규정 표준 예시',
      lawRef: '산업안전보건법 제25조·제26조·시행령 별표8',
      cycle: '작성·변경 시 (상시 게시)',
      cycleGroup: '선임/착공시',
      retention: '상시비치',
      summary: '상시근로자 100인 이상 사업장에서 조직·직무, 교육, 작업장 점검, 재해조사 등을 명문화하여 게시·비치하는 사내 안전규정입니다.',
      checkpoints: [
        '100인 이상 사업장 필수 작성 (단, 일부 사무·도소매 등 제외 업종은 별표8 확인)',
        '작성 또는 변경 시 산업안전보건위원회 심의·의결(또는 근로자대표 동의) 필수',
        '근로자가 쉽게 볼 수 있는 장소(게시판/사내망)에 상시 게시·비치'
      ],
      when: function (s) {
        return s.industry !== 'construction' && isWorkersAtLeast(s.scale, '100_299');
      }
    },
    {
      id: 'osh_budget',
      title: '산업안전보건관리비(산안비) 계상 및 사용내역서',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '고용노동부 고시 별지 제1호서식 (산업안전보건관리비 사용내역서)',
      officialSourceHint: '국가법령정보센터(law.go.kr) "건설업 산업안전보건관리비 계상 및 사용기준" 별지',
      lawRef: '산업안전보건법 제72조·건설업 산업안전보건관리비 계상 및 사용기준',
      cycle: '매월 정산 / 준공 시',
      cycleGroup: '월간',
      retention: '공사기간 / 3년',
      summary: '총공사금액 2천만 원 이상 건설공사에서 원가계산서에 계상한 산안비를 목적에 맞게 집행하고 세금계산서·사진 등 증빙을 편철하는 서류입니다.',
      checkpoints: [
        '안전관리자 인건비, 안전시설비, 보호구, 안전교육비 등 허용 항목 여부 확인',
        '매월 사용내역서 작성 및 발주자·감리단 확인 서명 보관',
        '목적 외 사용 또는 미사용 시 감액·과태료 대상이므로 증빙 사진 필수 첨부'
      ],
      icsRule: { type: 'monthly', day: 25, summary: '건설업 산업안전보건관리비 월간 사용내역 정산', desc: '당월 산안비 집행 세금계산서·거래명세서·현장 사진 취합 및 사용내역서 작성' },
      when: function (s) {
        return s.industry === 'construction' && isAmountAtLeast(s.scale, '20m_100m');
      }
    },
    {
      id: 'tech_guidance',
      title: '건설재해예방 기술지도 계약서 및 지도결과 보고서',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제38호서식 등 (기술지도 계약·결과보고서)',
      officialSourceHint: '국가법령정보센터(law.go.kr) 산안법 시행규칙 별지 및 건설재해예방지도기관 서식',
      lawRef: '산업안전보건법 제73조·시행령 제59조',
      cycle: '착공 전 계약 / 15일마다 1회 지도',
      cycleGroup: '월간',
      retention: '공사기간 / 3년',
      summary: '공사금액 1억~120억 미만(토목 150억 미만, 건축허가 공사는 1억 미만 포함) 현장에서 발주자가 전문지도기관과 계약하여 격주 기술지도를 받는 서류입니다.',
      checkpoints: [
        '착공 전날까지 발주자가 기술지도기관과 직접 계약 체결 및 공단 통지',
        '공사 중 15일마다 1회 방문 지도 결과보고서 보관 및 지적사항 개선 이행',
        '전담 안전관리자 선임, 유해위험방지계획서 대상, 1개월 미만, 도서지역은 제외'
      ],
      when: function (s) {
        if (s.industry !== 'construction') return false;
        if (hasFlag(s, 'hazardPlanConst')) return false;
        if (s.scale === '12b_plus') return false;
        if (isAmountAtLeast(s.scale, '100m_2b')) return true;
        return hasFlag(s, 'buildingPermit');
      }
    },
    {
      id: 'safety_ledger',
      title: '설계·시공 안전보건대장 및 안전보건조정자 지정서',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '고용노동부 고시 별지 제1~3호서식 (기본·설계·시공 안전보건대장)',
      officialSourceHint: '국가법령정보센터(law.go.kr) "건설공사 안전보건대장의 작성 등에 관한 고시" 별지',
      lawRef: '산업안전보건법 제67조·제68조·시행령 제55조·제56조',
      cycle: '설계·착공·시공 중 확인',
      cycleGroup: '선임/착공시',
      retention: '공사기간 / 3년',
      summary: '총공사금액 50억 원 이상 건설공사에서 발주자가 작성·제공하는 기본·설계·시공 안전보건대장 및 분리발주 시 안전보건조정자 선임 서류입니다.',
      checkpoints: [
        '기본안전보건대장(계획) → 설계안전보건대장(설계) → 시공안전보건대장(시공) 연계',
        '시공자는 설계안전보건대장을 반영한 안전보건 조치 이행계획 작성 및 매월/분기 이행확인',
        '전기·통신 등 2개 이상 건설공사가 같은 장소에서 분리발주될 경우 안전보건조정자 지정 필수'
      ],
      when: function (s) {
        return s.industry === 'construction' && isAmountAtLeast(s.scale, '5b_12b');
      }
    },
    {
      id: 'hazard_prevention_plan',
      title: '유해·위험방지계획서 (공단 심사·확인)',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제17~19호서식 (유해·위험방지계획서)',
      officialSourceHint: '국가법령정보센터(law.go.kr) 시행규칙 별지 제17~19호 및 공단 심사서식',
      lawRef: '산업안전보건법 제42조·시행령 제42조',
      cycle: '착공 전날(건설) / 작업 시작 15일 전(제조)',
      cycleGroup: '선임/착공시',
      retention: '공사/설치 완료 시까지',
      summary: '고위험 건설공사(높이 31m↑, 굴착 10m↑, 교량·터널 등) 또는 13개 제조업(계약전력 300kW↑) 설비 신설·이전·변경 시 공단 심사를 받는 서류입니다.',
      checkpoints: [
        '건설업: 착공 전날까지 안전보건공단 제출 (심사 완료 및 주기적 현장 확인)',
        '제조업 13개 업종(식품·화학·금속·전자반도체 등): 계약용량 300kW↑ 시 15일 전 제출',
        '공정안전보고서(PSM) 제출 대상 설비는 유해·위험방지계획서 면제'
      ],
      when: function (s) {
        if (s.industry === 'construction') return hasFlag(s, 'hazardPlanConst');
        if (s.industry === 'manufacturing') return hasFlag(s, 'power300kw');
        return false;
      }
    },
    {
      id: 'ctpa_plan',
      title: '안전관리계획서 / 소규모 안전관리계획서 (건진법)',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '건진법 시행규칙 별표7 · 소규모 안전관리계획서 표준안',
      officialSourceHint: '건설공사 안전관리 종합정보망(CSI, csi.go.kr) 표준서식 및 작성매뉴얼',
      lawRef: '건설기술 진흥법 제62조·제62조의2·시행령 제98조·제101조의5',
      cycle: '착공 전 발주청·인허가기관 승인',
      cycleGroup: '선임/착공시',
      retention: '준공 시까지',
      summary: '1·2종 시설물, 지하 10m↑ 굴착, 10층↑ 건축 등(일반) 또는 2~9층 일정 연면적 이상 건축물(소규모) 착공 전 승인을 받는 계획서입니다.',
      checkpoints: [
        '단독 발주 전기·통신·소방공사는 건진법 대상 제외(종합건설 부속 시 연계)',
        '소규모 안전관리계획서: 2~9층 근린생활·공장 1,000㎡↑(산단 2,000㎡↑), 창고 5,000㎡↑(지자체 조례 별도 확인)',
        '착공 전 국토안전관리원·인허가기관 적정성 검토 및 승인 완료 필수'
      ],
      when: function (s) {
        return s.industry === 'construction' && s.subIndustry !== 'elec' && hasFlag(s, 'ctpaPlan');
      }
    },
    {
      id: 'machine_inspection',
      title: '유해·위험기계(15종) 안전검사 결과서 · 자율안전확인 서류',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제47호·제49호서식 (안전검사 신청·합격증명서)',
      officialSourceHint: '국가법령정보센터(law.go.kr) 시행규칙 별지 및 KOSHA 안전검사기관 교부서류',
      lawRef: '산업안전보건법 제89조·제93조·제164조·시행령 제78조',
      cycle: '설치 후 3년 내 최초, 이후 2년마다',
      cycleGroup: '연간/정기',
      retention: '안전검사 3년 / 자율확인 2년',
      summary: '프레스·전단기·크레인(2톤↑)·리프트·압력용기·곤돌라·국소배기장치·원심기·롤러기·사출성형기·고소작업대·컨베이어·로봇·혼합기·파쇄/분쇄기 정기 안전검사 서류입니다.',
      checkpoints: [
        '신규 추가된 혼합기, 파쇄·분쇄기(식품·화학·재활용 현장 다수) 누락 여부 점검',
        '합격증명서 현장 기계 부착 및 검사결과서 3년 보관',
        '방호장치(광전자식·양수조작식·인터록·비상정지장치) 일상 점검표 병행 관리'
      ],
      icsRule: { type: 'annual', month: 5, day: 1, summary: '유해·위험기계(15종) 안전검사 유효기간 도래 점검', desc: '안전검사 합격증명서 만료일(2년 주기) 확인 및 안전검사기관 신청' },
      when: function (s) {
        return hasTag(s, 'machine');
      }
    },
    {
      id: 'msds',
      title: 'MSDS(물질안전보건자료) 비치·게시 및 교육일지',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: 'KOSHA MSDS 16개 항목 표준서식 및 교육일지',
      officialSourceHint: '안전보건공단 화학물질정보(msds.kosha.or.kr) MSDS 작성·제공 시스템',
      lawRef: '산업안전보건법 제110조~제115조·제164조',
      cycle: '취급·변경 시 수시',
      cycleGroup: '수시/작업전',
      retention: '3년 (상시 게시)',
      summary: '화학물질 취급 공정에 최신 MSDS(16개 항목)를 비치·게시하고 용기 경고표시 부착 및 취급 근로자 교육을 실시한 증빙 서류입니다.',
      checkpoints: [
        '취급 화학물질 전수 목록표(인벤토리) 및 최신 MSDS 파일 비치',
        '소분 용기 포함 모든 화학물질 용기에 경고표지(그림문자·신호어) 부착',
        '취급 근로자 대상 유해·위험성, 취급방법, 응급조치 교육 실시 및 일지 3년 보존'
      ],
      when: function (s) {
        return hasTag(s, 'chemical');
      }
    },
    {
      id: 'work_env_special_health',
      title: '작업환경측정 결과보고서 및 특수건강진단 결과표',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제84호·제85호서식 (작업환경측정·특수건강진단)',
      officialSourceHint: '측정기관·검진기관 결과보고서 또는 국가법령정보센터(law.go.kr) 별지 참조',
      lawRef: '산업안전보건법 제125조·제130조·제164조',
      cycle: '반기 1회 (작업환경측정) / 물질별 주기 (특검)',
      cycleGroup: '반기',
      retention: '5년 (고시 유해인자 30년)',
      summary: '화학물질·분진·소음 등 유해인자 노출 공정에 대해 지정 측정기관 작업환경측정 및 특수건강진단을 실시·보존하는 보건 서류입니다.',
      checkpoints: [
        '작업환경측정 원칙상 6개월에 1회 이상 실시 및 결과 근로자 설명·보고',
        '특수건강진단 대상 유해인자 취급 근로자 배치전·정기·수시 검진 실시',
        '고용노동부장관 고시 발암성·생식독성 등 물질 취급 기록은 반드시 30년 보존'
      ],
      icsRule: { type: 'semiannual', summary: '작업환경측정(반기 1회) 및 특수건강진단 일정 확인', desc: '유해인자 노출 공정 작업환경측정 실시·결과 설명 및 특수건강진단 대상자 수검 확인' },
      when: function (s) {
        return hasTag(s, 'chemical');
      }
    },
    {
      id: 'confined_space',
      title: '밀폐공간 작업 프로그램 및 산소·가스 측정 기록',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: 'KOSHA 밀폐공간 작업 프로그램·출입허가서 표준안',
      officialSourceHint: '안전보건공단(kosha.or.kr) "질식재해예방 밀폐공간 작업 프로그램" 표준서식',
      lawRef: '산업안전보건기준에 관한 규칙 제619조·제619조의2·별표18',
      cycle: '매 작업 전 측정 / 프로그램 상시',
      cycleGroup: '수시/작업전',
      retention: '3년',
      summary: '맨홀·저수조·정화조·저장탱크 등 밀폐공간 보유 시 작업 프로그램을 수립하고 작업 전 산소(18~23.5%)·유해가스 측정을 기록하는 서류입니다.',
      checkpoints: [
        '밀폐공간 위치 파악 및 출입금지 표지 부착, 작업허가서 발급 절차 수립',
        '작업 전·중 산소 및 황화수소·일산화탄소 등 가스농도 측정치 기록',
        '환기팬, 송기마스크/공기호흡기, 구명밧줄, 감시인 배치 및 비상구조 훈련'
      ],
      when: function (s) {
        return hasTag(s, 'confined');
      }
    },
    {
      id: 'contractor_eval',
      formId: 'contractor_eval',
      title: '도급인 적격수급인 선정 평가표',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '고용노동부·KOSHA 도급사업 안전보건수준 평가표',
      officialSourceHint: '안전보건공단(kosha.or.kr) "도급사업 안전보건관리 운영 매뉴얼" 별지 서식',
      lawRef: '산업안전보건법 제61조·중대재해법 시행령 제4조 제9호',
      cycle: '도급·용역·위탁 계약 체결 전',
      cycleGroup: '선임/착공시',
      retention: '3년',
      summary: '외부 협력업체(수급인) 계약 체결 전 안전보건관리체계·실행수준·운영관리·재해발생수준 10개 항목(100점 만점)을 평가해 적격 업체를 선정하는 서류입니다.',
      checkpoints: [
        '계약 체결 전에 평가 완료 (산재율 확인서, 안전관리계획서, 위험성평가 실적 등 증빙 확인)',
        '총점 등급(S 90↑ / A 80↑ / B 70↑ 적격, C 60↑ 조건부, D 60 미만 부적격) 판정 기록',
        '중대재해처벌법 반기 이행점검 시 5호 도급·용역·위탁 평가 증빙으로 편철'
      ],
      when: function (s) {
        return hasTag(s, 'subcontract');
      }
    },
    {
      id: 'council_minutes',
      formId: 'council_minutes',
      title: '도급·수급인 안전보건협의체 회의록 (합동점검 포함)',
      category: '법정 필수',
      formKind: 'KOSHA 표준 가이드',
      officialFormNo: '고용노동부·KOSHA 안전보건협의체 회의록 표준안',
      officialSourceHint: '안전보건공단(kosha.or.kr) "도급사업 안전보건관리 운영 매뉴얼" 별지 서식',
      lawRef: '산업안전보건법 제64조·시행규칙 제79조·중대재해법 시행령 제4조 제9호',
      cycle: '매월 1회 (합동점검 분기 / 건설 격월)',
      cycleGroup: '월간',
      retention: '3년',
      summary: '도급인과 수급인 대표가 매월 1회 회의를 열어 작업 시작·종료시간, 연락·대피방법, 위험성평가, 순회·합동점검 결과를 협의하고 기록하는 회의록입니다.',
      checkpoints: [
        '산안법 시행규칙 제79조 법정 협의사항 5가지(작업시간·연락·대피·위험성평가·안전점검) 필수 포함',
        '도급인 순회점검(건설 2일 1회 / 일반 주 1회) 및 합동안전점검(건설 2개월 1회 / 일반 분기 1회) 연계 기록',
        '도급인·수급인 참석자 전원 서명 후 3년간 보관'
      ],
      icsRule: { type: 'monthly', day: 20, summary: '도급·수급인 안전보건협의체 회의 및 순회·합동점검 확인', desc: '월 1회 안전보건협의체 회의록 작성 및 분기(건설 2개월) 합동점검 일정 점검' },
      when: function (s) {
        return hasTag(s, 'subcontract');
      }
    },
    {
      id: 'asbestos_docs',
      title: '석면조사 결과서 및 석면해체·제거 서류',
      category: '법정 필수',
      formKind: '법정 별지 서식',
      officialFormNo: '산안법 시행규칙 별지 제74~77호서식 (석면조사·해체제거 신고·기록)',
      officialSourceHint: '국가법령정보센터(law.go.kr) 산업안전보건법 시행규칙 별지 제74~77호 다운로드',
      lawRef: '산업안전보건법 제119조·제122조·제164조',
      cycle: '해체·제거 전 / 완료 시',
      cycleGroup: '선임/착공시',
      retention: '30년 (일반석면조사 해체 시까지)',
      summary: '일정 규모 이상 건축물·설비 해체 전 기관석면조사 결과서 및 석면해체·제거업자 작업 기록을 30년간 장기 보존하는 서류입니다.',
      checkpoints: [
        '연면적 50㎡↑(주택 200㎡↑) 철거·해체 시 기관석면조사 선행 여부 확인',
        '지정 면적(50㎡↑ 등) 초과 시 등록된 석면해체·제거업자를 통한 작업 및 신고',
        '기관석면조사 결과 및 해체·제거 관련 서류 30년 장기 보존 필수'
      ],
      when: function (s) {
        return hasTag(s, 'asbestos');
      }
    }
  ];

  function evaluateDocuments(state) {
    return DOCUMENTS.filter(function (doc) {
      try {
        return doc.when(state);
      } catch (e) {
        return false;
      }
    });
  }

  function getOfficialBadgeInfo(doc) {
    const kind = (doc && doc.formKind) || '실무 표준 양식';
    if (kind === '법정 별지 서식') {
      return { kind: kind, cls: 'badge-official-law', icon: '🏛️' };
    }
    if (kind === 'KOSHA 표준 가이드') {
      return { kind: kind, cls: 'badge-kosha', icon: '📘' };
    }
    return { kind: kind, cls: 'badge-ret', icon: '📋' };
  }

  SafetyApp.DATA = {
    INDUSTRY_TREE: INDUSTRY_TREE,
    SCALE_OPTIONS: SCALE_OPTIONS,
    getScaleOptions: getScaleOptions,
    RISK_TAGS: RISK_TAGS,
    SPECIAL_FLAGS: SPECIAL_FLAGS,
    DOCUMENTS: DOCUMENTS,
    evaluateDocuments: evaluateDocuments,
    getOfficialBadgeInfo: getOfficialBadgeInfo
  };
})(window);
