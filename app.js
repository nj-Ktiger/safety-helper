(function (global) {
  'use strict';

  const SafetyApp = global.SafetyApp;
  const DATA = SafetyApp.DATA;
  const FORMS = SafetyApp.FORMS;
  const HWPX = SafetyApp.HWPX;
  const ICS = SafetyApp.ICS;
  const STORAGE = SafetyApp.STORAGE;

  function todayIso() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  function makeDefaultProfile(siteName) {
    return {
      companyName: '(주)오크가끓인마녀국수',
      siteName: siteName || '제1사업장',
      ceoName: '홍길동',
      managerName: '김안전',
      docDate: todayIso()
    };
  }

  const workspace = STORAGE.loadWorkspace(function () {
    return STORAGE.createProject('기본 현장 (제1사업장)', {
      industry: 'manufacturing',
      subIndustry: 'food',
      scale: '20_49',
      tags: ['machine', 'confined'],
      presetTags: ['machine', 'confined'],
      profile: makeDefaultProfile('제1사업장')
    });
  });

  const uiState = {
    search: '',
    catFilter: 'all',
    cycleFilter: 'all',
    selectedDocId: 'education',
    activeTab: 'edit', // 'edit' | 'preview'
    stepsCollapsed: false,
    templateMetaMap: {}
  };

  const els = {};
  let toastTimer = null;

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 3000);
  }

  function getActiveProject() {
    for (let i = 0; i < workspace.projects.length; i++) {
      if (workspace.projects[i].id === workspace.activeProjectId) {
        return workspace.projects[i];
      }
    }
    workspace.activeProjectId = workspace.projects[0].id;
    return workspace.projects[0];
  }

  function persistWorkspace(showTimeOnly) {
    const proj = getActiveProject();
    proj.updatedAt = new Date().toISOString();
    STORAGE.saveWorkspace(workspace);
    renderProjectBar();
    if (!showTimeOnly) {
      // silent auto-save already updated timestamp
    }
  }

  function formatSavedTime(iso) {
    if (!iso) return '저장됨';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '저장됨';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return '저장: ' + hh + ':' + mm + ':' + ss;
  }

  function syncProfileInputsFromProject() {
    const proj = getActiveProject();
    const p = proj.profile || {};
    els.profileCompany.value = p.companyName || '';
    els.profileSite.value = p.siteName || '';
    els.profileCeo.value = p.ceoName || '';
    els.profileManager.value = p.managerName || '';
    els.profileDate.value = p.docDate || todayIso();
  }

  function renderProjectBar() {
    const active = getActiveProject();
    els.projectSelect.innerHTML = workspace.projects
      .map(function (p) {
        return (
          '<option value="' + p.id + '"' + (p.id === active.id ? ' selected' : '') + '>' +
          p.name.replace(/</g, '&lt;').replace(/>/g, '&gt;') +
          '</option>'
        );
      })
      .join('');
    els.projectSavedAt.textContent = formatSavedTime(active.updatedAt) + ' (총 ' + workspace.projects.length + '건)';
    els.deleteProjectBtn.disabled = workspace.projects.length <= 1;
  }

  function getSubIndustryObj() {
    const proj = getActiveProject();
    const group = DATA.INDUSTRY_TREE[proj.industry];
    for (let i = 0; i < group.subIndustries.length; i++) {
      if (group.subIndustries[i].id === proj.subIndustry) {
        return group.subIndustries[i];
      }
    }
    return group.subIndustries[0];
  }

  function findDocById(docId) {
    for (let i = 0; i < DATA.DOCUMENTS.length; i++) {
      if (DATA.DOCUMENTS[i].id === docId) return DATA.DOCUMENTS[i];
    }
    return null;
  }

  function getFormDraft(docId) {
    const proj = getActiveProject();
    if (!proj.drafts) proj.drafts = {};
    if (!proj.drafts[docId]) {
      const doc = findDocById(docId);
      if (doc && doc.formId) {
        proj.drafts[docId] = FORMS.createDefaultFormData(doc.formId, proj.profile);
      } else {
        proj.drafts[docId] = { memo: '' };
      }
    }
    return proj.drafts[docId];
  }

  function getEvaluatedDocs() {
    const proj = getActiveProject();
    return DATA.evaluateDocuments({
      industry: proj.industry,
      subIndustry: proj.subIndustry,
      scale: proj.scale,
      tags: proj.tags || [],
      flags: proj.flags || {}
    });
  }

  function getVisibleDocs(evaluated) {
    const q = uiState.search.trim().toLowerCase();
    return evaluated.filter(function (doc) {
      if (uiState.catFilter === 'formOnly' && !doc.formId) return false;
      if (uiState.catFilter === '법정 필수' && doc.category !== '법정 필수') return false;
      if (uiState.catFilter === '실무 필수' && doc.category !== '실무 필수') return false;
      if (uiState.cycleFilter !== 'all' && doc.cycleGroup !== uiState.cycleFilter) return false;
      if (q) {
        const hay = (doc.title + ' ' + doc.lawRef + ' ' + doc.summary + ' ' + (doc.officialFormNo || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function getCurrentDocModel() {
    const proj = getActiveProject();
    const doc = findDocById(uiState.selectedDocId) || DATA.DOCUMENTS[0];
    const draft = getFormDraft(doc.id);
    if (doc.formId) {
      return FORMS.buildDocModel(doc.formId, draft, proj.profile);
    }
    return FORMS.buildGenericGuideDocModel(doc, proj.profile, draft.memo || '');
  }

  // === Renderers ===
  function renderConfigurator() {
    const proj = getActiveProject();
    const group = DATA.INDUSTRY_TREE[proj.industry];
    const subObj = getSubIndustryObj();

    els.industryPrimary.innerHTML = Object.keys(DATA.INDUSTRY_TREE)
      .map(function (key) {
        const g = DATA.INDUSTRY_TREE[key];
        return (
          '<button type="button" class="pill-btn' +
          (proj.industry === g.id ? ' active' : '') +
          '" data-industry="' + g.id + '">' +
          g.label +
          '</button>'
        );
      })
      .join('');

    els.industrySub.innerHTML = group.subIndustries
      .map(function (sub) {
        return (
          '<button type="button" class="pill-btn sub' +
          (proj.subIndustry === sub.id ? ' active' : '') +
          '" data-sub="' + sub.id + '">' +
          sub.label +
          '</button>'
        );
      })
      .join('');

    els.industryNote.textContent = subObj.note || group.description;

    els.scaleStepTitle.textContent = group.scaleLabel + ' 선택';
    els.scaleStepSub.textContent =
      group.scaleType === 'amount'
        ? '건설업은 총 공사금액 구간에 따라 기술지도·안전관리자·안전보건대장 기준이 결정됩니다.'
        : '상시근로자 수(일용·파견 포함)에 따라 안전담당자·안전관리자·산보위·규정 기준이 달라집니다.';

    const scales = DATA.getScaleOptions(proj.industry, proj.subIndustry);
    els.scaleGrid.innerHTML = scales
      .map(function (sc) {
        return (
          '<button type="button" class="scale-card' +
          (proj.scale === sc.id ? ' active' : '') +
          '" data-scale="' + sc.id + '">' +
          '<strong>' + sc.label + '</strong>' +
          '<span>' + sc.hint + '</span>' +
          '</button>'
        );
      })
      .join('');

    els.riskTagGrid.innerHTML = DATA.RISK_TAGS.map(function (tag) {
      const checked = (proj.tags || []).indexOf(tag.id) !== -1;
      const isPreset = (proj.presetTags || []).indexOf(tag.id) !== -1;
      return (
        '<label class="tag-chip' + (checked ? ' active' : '') + '">' +
        '<input type="checkbox" data-risk-tag="' + tag.id + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="tag-chip-text">' +
        '<strong>' + tag.label + (isPreset ? ' <span class="preset-badge">업종 추천</span>' : '') + '</strong>' +
        '<small>' + tag.hint + '</small>' +
        '</span>' +
        '</label>'
      );
    }).join('');

    const activeFlags = DATA.SPECIAL_FLAGS.filter(function (fl) {
      if (fl.group !== proj.industry) return false;
      if (fl.hideForSub && fl.hideForSub.indexOf(proj.subIndustry) !== -1) return false;
      return true;
    });

    els.specialFlags.innerHTML = activeFlags
      .map(function (fl) {
        const checked = Boolean(proj.flags && proj.flags[fl.id]);
        return (
          '<label class="flag-check">' +
          '<input type="checkbox" data-flag="' + fl.id + '"' + (checked ? ' checked' : '') + '>' +
          '<span><strong>' + fl.label + '</strong><small>' + fl.hint + '</small></span>' +
          '</label>'
        );
      })
      .join('');

    // Live Step Summary Badges
    if (els.step1Badge) {
      els.step1Badge.textContent = group.label + ' › ' + subObj.label;
    }
    if (els.step2Badge) {
      let scaleLabel = proj.scale;
      for (let i = 0; i < scales.length; i++) {
        if (scales[i].id === proj.scale) {
          scaleLabel = scales[i].label;
          break;
        }
      }
      els.step2Badge.textContent = scaleLabel;
    }
    if (els.step3Badge) {
      const tagCnt = (proj.tags || []).length;
      const flagCnt = activeFlags.filter(function (fl) {
        return Boolean(proj.flags && proj.flags[fl.id]);
      }).length;
      els.step3Badge.textContent =
        '위험요인 ' + tagCnt + '개' + (flagCnt > 0 ? ' + 조건 ' + flagCnt + '개' : '');
    }
    if (els.stepsCompactSummary && els.step1Badge && els.step2Badge && els.step3Badge) {
      els.stepsCompactSummary.textContent =
        els.step1Badge.textContent + ' · ' + els.step2Badge.textContent + ' · ' + els.step3Badge.textContent;
    }
  }

  function renderDocList() {
    const proj = getActiveProject();
    const evaluated = getEvaluatedDocs();
    const visible = getVisibleDocs(evaluated);

    const stillExists = evaluated.some(function (d) {
      return d.id === uiState.selectedDocId;
    });
    if (!stillExists && evaluated.length > 0) {
      uiState.selectedDocId = evaluated[0].id;
    }

    const doneCount = evaluated.filter(function (d) {
      return Boolean(proj.doneMap && proj.doneMap[d.id]);
    }).length;
    const pct = evaluated.length ? Math.round((doneCount / evaluated.length) * 100) : 0;

    els.summaryStat.textContent = '필수 서류 ' + evaluated.length + '건';
    els.listCountText.textContent = visible.length + '건 표시 / 총 ' + evaluated.length + '건';
    els.progressText.textContent = doneCount + ' / ' + evaluated.length + ' 완료 (' + pct + '%)';
    els.progressFill.style.width = pct + '%';

    if (visible.length === 0) {
      els.docList.innerHTML = '<p class="muted" style="padding:12px;">조건에 맞는 서류가 없습니다. 검색어나 필터를 초기화해 보세요.</p>';
      return;
    }

    els.docList.innerHTML = visible
      .map(function (doc) {
        const selected = doc.id === uiState.selectedDocId;
        const done = Boolean(proj.doneMap && proj.doneMap[doc.id]);
        const catClass = doc.category === '법정 필수' ? 'badge-law' : 'badge-prac';
        const officialBadge = DATA.getOfficialBadgeInfo(doc);
        const hasTpl = Boolean(uiState.templateMetaMap[doc.id]);
        return (
          '<div class="doc-item' +
          (selected ? ' selected' : '') +
          (done ? ' done' : '') +
          '" data-doc-id="' + doc.id + '">' +
          '<input type="checkbox" class="doc-check" data-done-id="' + doc.id + '"' + (done ? ' checked' : '') + ' title="준비 완료 표시">' +
          '<div class="doc-item-body">' +
          '<div class="doc-item-top">' +
          '<span class="badge ' + catClass + '">' + doc.category + '</span>' +
          '<span class="badge ' + officialBadge.cls + '">' + officialBadge.icon + ' ' + officialBadge.kind + '</span>' +
          (doc.formId ? '<span class="badge badge-form">✍️ 양식작성</span>' : '') +
          (hasTpl ? '<span class="badge badge-tpl-ready">📎 공식HWPX</span>' : '') +
          '</div>' +
          '<div class="doc-item-title">' + doc.title + '</div>' +
          '<div class="doc-item-meta">' + doc.cycle + ' · 보존 ' + doc.retention + ' · ' + doc.lawRef + '</div>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderTemplateBox(doc) {
    const officialBadge = DATA.getOfficialBadgeInfo(doc);
    const tplMeta = uiState.templateMetaMap[doc.id];

    els.officialFormInfo.innerHTML =
      '<span class="badge ' + officialBadge.cls + '">' + officialBadge.icon + ' ' + officialBadge.kind + '</span>' +
      '<strong>' + (doc.officialFormNo || doc.title) + '</strong>' +
      (doc.officialSourceHint ? '<span class="muted">(' + doc.officialSourceHint + ')</span>' : '');

    if (tplMeta) {
      const tagCnt = (tplMeta.detectedTags || []).length;
      els.templateStatusText.innerHTML =
        '✅ 등록된 공식 HWPX 템플릿 적용 중: <strong>' +
        tplMeta.fileName.replace(/</g, '&lt;') +
        '</strong> (감지 태그 ' + tagCnt + '개 — 다운로드 시 이 원본 양식에 자동 주입됩니다)';
      els.removeTemplateBtn.style.display = 'inline-flex';
    } else {
      els.templateStatusText.textContent =
        '현재 기본 내장 양식 사용 중 · KOSHA/법정 별지 .hwpx 파일을 등록하면 공식 서식 그대로 내려받습니다.';
      els.removeTemplateBtn.style.display = 'none';
    }

    const guide = FORMS.getPlaceholderGuide(doc.formId || null);
    els.placeholderGuideList.innerHTML = guide
      .map(function (g) {
        return (
          '<button type="button" class="tag-copy-chip" data-copy-tag="' + g.tag + '" title="클릭하여 복사">' +
          '<code>' + g.tag + '</code>' +
          '<span>' + g.desc + '</span>' +
          '</button>'
        );
      })
      .join('');
  }

  function renderDetail() {
    const doc = findDocById(uiState.selectedDocId) || DATA.DOCUMENTS[0];
    const catClass = doc.category === '법정 필수' ? 'badge-law' : 'badge-prac';
    const officialBadge = DATA.getOfficialBadgeInfo(doc);

    els.detailBadges.innerHTML =
      '<span class="badge ' + catClass + '">' + doc.category + '</span>' +
      '<span class="badge ' + officialBadge.cls + '">' + officialBadge.icon + ' ' + officialBadge.kind + '</span>' +
      (doc.formId ? '<span class="badge badge-form">✍️ 바로 작성 + PDF/HWPX</span>' : '<span class="badge badge-ret">체크시트 PDF/HWPX</span>');

    els.detailTitle.textContent = doc.title;
    els.detailSummary.textContent = doc.summary;
    els.detailFacts.innerHTML =
      '<span><strong>근거 법령:</strong> ' + doc.lawRef + '</span>' +
      '<span><strong>작성/점검 주기:</strong> ' + doc.cycle + '</span>' +
      '<span><strong>법적 보존기간:</strong> ' + doc.retention + '</span>';

    els.checkpointsBox.innerHTML =
      '<h3>실무 필수 확인 체크포인트</h3>' +
      '<ul>' +
      (doc.checkpoints || [])
        .map(function (c) {
          return '<li>' + c + '</li>';
        })
        .join('') +
      '</ul>';

    renderTemplateBox(doc);

    els.tabEditBtn.classList.toggle('active', uiState.activeTab === 'edit');
    els.tabPreviewBtn.classList.toggle('active', uiState.activeTab === 'preview');
    if (els.editorPane.parentElement) {
      els.editorPane.parentElement.style.display = uiState.activeTab === 'edit' ? 'block' : 'none';
    }
    els.editorPane.style.display = uiState.activeTab === 'edit' ? 'flex' : 'none';
    els.previewPane.classList.toggle('hidden-screen', uiState.activeTab !== 'preview');
    els.fillSampleBtn.style.display = doc.formId ? 'inline-flex' : 'none';

    renderEditorOnly(doc);
    renderPreviewOnly();
  }

  function renderEditorOnly(doc) {
    const draft = getFormDraft(doc.id);
    if (doc.formId) {
      els.editorPane.innerHTML = FORMS.renderFormEditorHtml(doc.formId, draft);
    } else {
      const memoVal = draft.memo || '';
      els.editorPane.innerHTML =
        '<div class="info-banner">이 서류는 체크시트 형태로 <strong>PDF / HWPX(한글)</strong> 저장이 가능하며, 위에서 <strong>법정 별지 .hwpx 원본</strong>을 등록해 빈칸을 채워 내려받을 수도 있습니다.</div>' +
        '<div class="field"><label>우리 사업장 관리 메모 · 보관 위치 · 차기 예정일</label>' +
        '<textarea rows="5" id="genericMemoInput" placeholder="예: 사내 공유폴더(안전보건/2026) 보관 중. 차기 점검일 2026-09-15 예정.">' +
        memoVal.replace(/</g, '&lt;').replace(/>/g, '&gt;') +
        '</textarea></div>';
    }
  }

  function renderPreviewOnly() {
    const model = getCurrentDocModel();
    els.printSheet.innerHTML = FORMS.renderPrintableHtml(model);
  }

  function refreshAll() {
    renderProjectBar();
    syncProfileInputsFromProject();
    renderConfigurator();
    renderDocList();
    renderDetail();
  }

  // === Event Binding ===
  function bindEvents() {
    // Project Switch & CRUD
    els.projectSelect.addEventListener('change', function () {
      workspace.activeProjectId = els.projectSelect.value;
      STORAGE.saveWorkspace(workspace);
      refreshAll();
      showToast('"' + getActiveProject().name + '" 현장을 불러왔습니다.');
    });

    els.saveProjectBtn.addEventListener('click', function () {
      persistWorkspace();
      showToast('"' + getActiveProject().name + '" 변경사항을 브라우저에 저장했습니다.');
    });

    els.newProjectBtn.addEventListener('click', function () {
      const name = global.prompt('새로 관리할 공사/현장 이름을 입력하세요:', '신규 현장 ' + (workspace.projects.length + 1));
      if (!name || !name.trim()) return;
      const cur = getActiveProject();
      const created = STORAGE.createProject(name.trim(), {
        industry: cur.industry,
        subIndustry: cur.subIndustry,
        scale: cur.scale,
        tags: (cur.tags || []).slice(),
        presetTags: (cur.presetTags || []).slice(),
        profile: {
          companyName: cur.profile ? cur.profile.companyName : '',
          siteName: name.trim(),
          ceoName: cur.profile ? cur.profile.ceoName : '',
          managerName: cur.profile ? cur.profile.managerName : '',
          docDate: todayIso()
        }
      });
      workspace.projects.push(created);
      workspace.activeProjectId = created.id;
      STORAGE.saveWorkspace(workspace);
      refreshAll();
      showToast('새 현장 "' + created.name + '"을 추가했습니다.');
    });

    els.renameProjectBtn.addEventListener('click', function () {
      const cur = getActiveProject();
      const next = global.prompt('현장 이름을 변경하세요:', cur.name);
      if (!next || !next.trim()) return;
      cur.name = next.trim();
      persistWorkspace();
      renderProjectBar();
      showToast('현장 이름을 "' + cur.name + '"(으)로 변경했습니다.');
    });

    els.resetProjectBtn.addEventListener('click', function () {
      const cur = getActiveProject();
      if (!global.confirm('"' + cur.name + '" 현장의 작성 내용과 완료 체크를 모두 초기화할까요?')) return;
      STORAGE.resetProjectData(cur, makeDefaultProfile);
      STORAGE.saveWorkspace(workspace);
      refreshAll();
      showToast('"' + cur.name + '" 현장을 초기화했습니다.');
    });

    els.deleteProjectBtn.addEventListener('click', function () {
      if (workspace.projects.length <= 1) {
        showToast('최소 1개의 현장은 남아 있어야 합니다.');
        return;
      }
      const cur = getActiveProject();
      if (!global.confirm('"' + cur.name + '" 현장을 목록에서 완전히 삭제할까요?')) return;
      workspace.projects = workspace.projects.filter(function (p) {
        return p.id !== cur.id;
      });
      workspace.activeProjectId = workspace.projects[0].id;
      STORAGE.saveWorkspace(workspace);
      refreshAll();
      showToast('현장을 삭제했습니다.');
    });

    els.exportProjectBtn.addEventListener('click', function () {
      const cur = getActiveProject();
      STORAGE.exportProjectFile(cur);
      showToast('"' + cur.name + '" 백업 파일(.safety.json)을 내려받았습니다.');
    });

    els.importProjectBtn.addEventListener('click', function () {
      els.importProjectInput.value = '';
      els.importProjectInput.click();
    });

    els.importProjectInput.addEventListener('change', function () {
      const file = els.importProjectInput.files && els.importProjectInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const imported = STORAGE.parseImportedProject(reader.result);
          workspace.projects.push(imported);
          workspace.activeProjectId = imported.id;
          STORAGE.saveWorkspace(workspace);
          refreshAll();
          showToast('"' + imported.name + '" 현장을 성공적으로 불러왔습니다.');
        } catch (err) {
          showToast('불러오기 실패: ' + err.message);
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    // Profile inputs
    const profileMap = [
      ['profileCompany', 'companyName'],
      ['profileSite', 'siteName'],
      ['profileCeo', 'ceoName'],
      ['profileManager', 'managerName'],
      ['profileDate', 'docDate']
    ];
    profileMap.forEach(function (pair) {
      const el = els[pair[0]];
      const key = pair[1];
      el.addEventListener('input', function () {
        const proj = getActiveProject();
        proj.profile[key] = el.value;
        persistWorkspace(true);
        renderPreviewOnly();
      });
    });

    // Primary industry
    els.industryPrimary.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-industry]');
      if (!btn) return;
      const proj = getActiveProject();
      const newInd = btn.getAttribute('data-industry');
      if (newInd === proj.industry) return;
      proj.industry = newInd;
      const group = DATA.INDUSTRY_TREE[newInd];
      const firstSub = group.subIndustries[0];
      proj.subIndustry = firstSub.id;
      proj.scale = group.scaleType === 'amount' ? '100m_2b' : '20_49';
      proj.tags = firstSub.defaultTags.slice();
      proj.presetTags = firstSub.defaultTags.slice();
      persistWorkspace(true);
      renderConfigurator();
      renderDocList();
      renderDetail();
      if (firstSub.defaultTags.length) {
        showToast(firstSub.label + ' 대표 위험요인 ' + firstSub.defaultTags.length + '개가 자동 선택되었습니다.');
      }
    });

    // Sub industry
    els.industrySub.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-sub]');
      if (!btn) return;
      const proj = getActiveProject();
      proj.subIndustry = btn.getAttribute('data-sub');
      const subObj = getSubIndustryObj();
      proj.tags = subObj.defaultTags.slice();
      proj.presetTags = subObj.defaultTags.slice();
      persistWorkspace(true);
      renderConfigurator();
      renderDocList();
      renderDetail();
      if (subObj.defaultTags.length) {
        showToast(subObj.label + ' 대표 위험요인 ' + subObj.defaultTags.length + '개가 자동 선택되었습니다.');
      }
    });

    // Scale selection
    els.scaleGrid.addEventListener('click', function (e) {
      const card = e.target.closest('[data-scale]');
      if (!card) return;
      const proj = getActiveProject();
      proj.scale = card.getAttribute('data-scale');
      persistWorkspace(true);
      renderConfigurator();
      renderDocList();
      renderDetail();
    });

    // Risk tags
    els.riskTagGrid.addEventListener('change', function (e) {
      const cb = e.target.closest('[data-risk-tag]');
      if (!cb) return;
      const proj = getActiveProject();
      proj.tags = proj.tags || [];
      const tagId = cb.getAttribute('data-risk-tag');
      const idx = proj.tags.indexOf(tagId);
      if (cb.checked && idx === -1) proj.tags.push(tagId);
      if (!cb.checked && idx !== -1) proj.tags.splice(idx, 1);
      persistWorkspace(true);
      renderConfigurator();
      renderDocList();
      renderDetail();
    });

    // Special flags
    els.specialFlags.addEventListener('change', function (e) {
      const cb = e.target.closest('[data-flag]');
      if (!cb) return;
      const proj = getActiveProject();
      proj.flags = proj.flags || {};
      proj.flags[cb.getAttribute('data-flag')] = cb.checked;
      persistWorkspace(true);
      renderDocList();
      renderDetail();
    });

    // Search & Filters
    els.docSearch.addEventListener('input', function () {
      uiState.search = els.docSearch.value;
      renderDocList();
    });
    els.cycleFilter.addEventListener('change', function () {
      uiState.cycleFilter = els.cycleFilter.value;
      renderDocList();
    });
    els.categoryTabs.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      uiState.catFilter = btn.getAttribute('data-cat');
      const tabs = els.categoryTabs.querySelectorAll('.ftab');
      for (let i = 0; i < tabs.length; i++) {
        tabs[i].classList.toggle('active', tabs[i] === btn);
      }
      renderDocList();
    });

    // Doc selection & completion toggle
    els.docList.addEventListener('click', function (e) {
      const proj = getActiveProject();
      const doneCb = e.target.closest('[data-done-id]');
      if (doneCb) {
        const id = doneCb.getAttribute('data-done-id');
        proj.doneMap = proj.doneMap || {};
        proj.doneMap[id] = doneCb.checked;
        persistWorkspace(true);
        renderDocList();
        return;
      }
      const item = e.target.closest('[data-doc-id]');
      if (!item) return;
      uiState.selectedDocId = item.getAttribute('data-doc-id');
      renderDocList();
      renderDetail();
    });

    // Official Template Actions
    els.uploadTemplateBtn.addEventListener('click', function () {
      els.uploadTemplateInput.value = '';
      els.uploadTemplateInput.click();
    });

    els.uploadTemplateInput.addEventListener('change', function () {
      const file = els.uploadTemplateInput.files && els.uploadTemplateInput.files[0];
      if (!file) return;
      const doc = findDocById(uiState.selectedDocId);
      if (!doc) return;

      file.arrayBuffer().then(function (buf) {
        return HWPX.inspectHwpxTemplate(buf).then(function (info) {
          return STORAGE.saveTemplate(doc.id, {
            fileName: file.name,
            data: buf,
            detectedTags: info.detectedTags
          }).then(function (saved) {
            uiState.templateMetaMap[doc.id] = {
              docId: saved.docId,
              fileName: saved.fileName,
              detectedTags: saved.detectedTags,
              uploadedAt: saved.uploadedAt
            };
            renderDocList();
            renderTemplateBox(doc);
            if (info.detectedTags.length > 0) {
              showToast('공식 HWPX 등록 완료! 치환 태그 ' + info.detectedTags.length + '개가 감지되었습니다.');
            } else {
              showToast('HWPX 등록 완료! ({{사업장명}} 같은 태그를 넣으면 자동 치환됩니다)');
            }
          });
        });
      }).catch(function (err) {
        showToast('HWPX 등록 오류: ' + err.message);
      });
    });

    els.downloadStarterTemplateBtn.addEventListener('click', function () {
      const doc = findDocById(uiState.selectedDocId) || DATA.DOCUMENTS[0];
      const model = FORMS.buildStarterTemplateDocModel(doc, doc.formId || null);
      HWPX.downloadTemplateSampleHwpx(model, model.filename);
      showToast('치환 태그가 포함된 샘플 HWPX를 내려받았습니다. 한글에서 확인/수정 후 등록해 보세요!');
    });

    els.removeTemplateBtn.addEventListener('click', function () {
      const doc = findDocById(uiState.selectedDocId);
      if (!doc) return;
      STORAGE.deleteTemplate(doc.id).then(function () {
        delete uiState.templateMetaMap[doc.id];
        renderDocList();
        renderTemplateBox(doc);
        showToast('등록된 공식 HWPX 템플릿을 해제했습니다.');
      });
    });

    els.placeholderGuideList.addEventListener('click', function (e) {
      const chip = e.target.closest('[data-copy-tag]');
      if (!chip) return;
      const tag = chip.getAttribute('data-copy-tag');
      if (global.navigator && global.navigator.clipboard) {
        global.navigator.clipboard.writeText(tag).then(function () {
          showToast('태그 복사됨: ' + tag);
        }).catch(function () {
          showToast('태그: ' + tag);
        });
      } else {
        showToast('태그: ' + tag);
      }
    });

    // Tab switch
    els.tabEditBtn.addEventListener('click', function () {
      uiState.activeTab = 'edit';
      renderDetail();
    });
    els.tabPreviewBtn.addEventListener('click', function () {
      uiState.activeTab = 'preview';
      renderDetail();
    });

    // Fill sample
    els.fillSampleBtn.addEventListener('click', function () {
      const proj = getActiveProject();
      const doc = findDocById(uiState.selectedDocId);
      if (!doc || !doc.formId) return;
      proj.drafts = proj.drafts || {};
      proj.drafts[doc.id] = FORMS.fillSampleData(doc.formId, proj.profile);
      persistWorkspace(true);
      renderDetail();
      showToast('실무 예시 데이터를 채웠습니다. 미리보기·PDF·HWPX를 확인해 보세요!');
    });

    // Print PDF
    els.printPdfBtn.addEventListener('click', function () {
      renderPreviewOnly();
      global.print();
    });

    // Download HWPX (Official Template Injection OR Built-in Generator)
    els.downloadHwpxBtn.addEventListener('click', function () {
      const proj = getActiveProject();
      const doc = findDocById(uiState.selectedDocId) || DATA.DOCUMENTS[0];
      const draft = getFormDraft(doc.id);
      const model = getCurrentDocModel();

      STORAGE.getTemplate(doc.id).then(function (tpl) {
        if (tpl && tpl.data) {
          const valuesMap = FORMS.buildPlaceholderMap(doc, doc.formId || null, draft, proj.profile);
          return HWPX.injectHwpxTemplate(tpl.data, valuesMap).then(function (res) {
            HWPX.downloadBlob(res.blob, model.filename + '_공식양식');
            showToast('공식 HWPX(' + tpl.fileName + ')에 ' + res.replacedCount + '개 항목을 자동 입력해 내려받았습니다!');
          });
        }
        HWPX.downloadHwpx(model, model.filename);
        showToast('HWPX(한글) 파일이 다운로드되었습니다.');
      }).catch(function (err) {
        showToast('HWPX 생성 오류: ' + err.message);
      });
    });

    // Download ICS
    els.downloadIcsBtn.addEventListener('click', function () {
      const proj = getActiveProject();
      const docs = getEvaluatedDocs();
      const count = ICS.downloadIcs(docs, proj.profile);
      if (count > 0) {
        showToast('연간 안전 일정 ' + count + '건을 .ics 캘린더 파일로 내려받았습니다.');
      } else {
        showToast('현재 선택 조건에 해당하는 정기 캘린더 일정이 없습니다.');
      }
    });

    // Collapsible steps toggle
    if (els.toggleStepsBtn && els.stepsStack) {
      els.toggleStepsBtn.addEventListener('click', function () {
        uiState.stepsCollapsed = !uiState.stepsCollapsed;
        els.stepsStack.classList.toggle('collapsed', uiState.stepsCollapsed);
        els.toggleStepsBtn.textContent = uiState.stepsCollapsed ? '▼ 조건 설정 펼치기' : '▲ 조건 설정 접기';
      });
    }

    // Form editor delegation
    els.editorPane.addEventListener('input', handleEditorChange);
    els.editorPane.addEventListener('change', handleEditorChange);
    els.editorPane.addEventListener('click', handleEditorClick);
  }

  function handleEditorChange(e) {
    const proj = getActiveProject();
    const doc = findDocById(uiState.selectedDocId);
    if (!doc) return;
    const draft = getFormDraft(doc.id);
    const target = e.target;

    if (target.id === 'genericMemoInput') {
      draft.memo = target.value;
      persistWorkspace(true);
      renderPreviewOnly();
      return;
    }

    const ppe = target.getAttribute('data-ppe');
    if (ppe) {
      draft.ppeChecked = draft.ppeChecked || [];
      const idx = draft.ppeChecked.indexOf(ppe);
      if (target.checked && idx === -1) draft.ppeChecked.push(ppe);
      if (!target.checked && idx !== -1) draft.ppeChecked.splice(idx, 1);
      if (target.parentElement) {
        target.parentElement.classList.toggle('active', target.checked);
      }
      persistWorkspace(true);
      renderPreviewOnly();
      return;
    }

    const field = target.getAttribute('data-field');
    if (field) {
      draft[field] = target.type === 'checkbox' ? target.checked : target.value;
      persistWorkspace(true);
      renderPreviewOnly();
      return;
    }

    const listName = target.getAttribute('data-list');
    const rowIdx = Number(target.getAttribute('data-idx'));
    const key = target.getAttribute('data-key');
    if (listName && !isNaN(rowIdx) && key && draft[listName] && draft[listName][rowIdx]) {
      draft[listName][rowIdx][key] = key === 'score' ? Number(target.value) : target.value;

      if (doc.formId === 'risk' && listName === 'rows' && (key === 'frequency' || key === 'severity')) {
        const r = draft.rows[rowIdx];
        const calc = FORMS.computeRiskLevel(r.frequency || 3, r.severity || 2);
        r.level = calc.label;
        const badgeEl = els.editorPane.querySelector('[data-risk-badge="' + rowIdx + '"]');
        if (badgeEl) {
          badgeEl.textContent = calc.label;
          badgeEl.className = 'risk-level-pill ' + calc.cls;
        }
      }

      if (doc.formId === 'contractor_eval' && listName === 'criteria' && key === 'score') {
        const summary = FORMS.computeContractorSummary(draft.criteria);
        const sumEl = document.getElementById('contractorScoreSummary');
        if (sumEl) {
          sumEl.innerHTML =
            '<span>실시간 합산 점수: <strong>' + summary.total + ' / ' + summary.maxTotal + '점</strong></span>' +
            '<span>판정: <strong>' + summary.grade + ' · ' + summary.passText + '</strong></span>';
        }
      }

      persistWorkspace(true);
      renderPreviewOnly();
    }
  }

  function handleEditorClick(e) {
    const proj = getActiveProject();
    const doc = findDocById(uiState.selectedDocId);
    if (!doc || !doc.formId) return;
    const draft = getFormDraft(doc.id);

    const modeBtn = e.target.closest('[data-permit-mode]');
    if (modeBtn) {
      const mode = modeBtn.getAttribute('data-permit-mode');
      const preset = FORMS.PERMIT_PRESETS[mode];
      if (preset) {
        draft.mode = mode;
        draft.checks = preset.checks.map(function (c) {
          return { item: c, status: '적합', note: '' };
        });
        persistWorkspace(true);
        renderDetail();
      }
      return;
    }

    const actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    const action = actBtn.getAttribute('data-action');
    const listName = actBtn.getAttribute('data-list');

    if (action === 'add-row' && listName && Array.isArray(draft[listName])) {
      if (listName === 'attendees' && doc.formId === 'education') {
        draft.attendees.push({ name: '', dept: '', note: '' });
      } else if (listName === 'attendees' && doc.formId === 'tbm') {
        draft.attendees.push({ name: '', role: '작업자', health: '양호' });
      } else if (listName === 'hazards') {
        draft.hazards.push({ factor: '', measure: '', owner: proj.profile.managerName || '' });
      } else if (listName === 'rows') {
        const initCalc = FORMS.computeRiskLevel(3, 2);
        draft.rows.push({
          task: '',
          hazard: '',
          currentControl: '',
          frequency: '3',
          severity: '2',
          level: initCalc.label,
          reduction: '',
          dueDate: proj.profile.docDate || todayIso(),
          completedDate: '',
          owner: proj.profile.managerName || ''
        });
      } else if (listName === 'agendas') {
        draft.agendas.push({ topic: '', detail: '', actionOwner: '' });
      } else if (listName === 'signers') {
        draft.signers.push({ side: '수급인', org: '', name: '' });
      }
      persistWorkspace(true);
      renderDetail();
      return;
    }

    if (action === 'del-row' && listName && Array.isArray(draft[listName])) {
      const idx = Number(actBtn.getAttribute('data-idx'));
      if (draft[listName].length <= 1) {
        showToast('최소 1개 행은 유지되어야 합니다.');
        return;
      }
      draft[listName].splice(idx, 1);
      persistWorkspace(true);
      renderDetail();
    }
  }

  function cacheElements() {
    const ids = [
      'summaryStat',
      'downloadIcsBtn',
      'projectSelect',
      'projectSavedAt',
      'saveProjectBtn',
      'newProjectBtn',
      'renameProjectBtn',
      'resetProjectBtn',
      'deleteProjectBtn',
      'exportProjectBtn',
      'importProjectBtn',
      'importProjectInput',
      'profileCompany',
      'profileSite',
      'profileCeo',
      'profileManager',
      'profileDate',
      'industryPrimary',
      'industrySub',
      'industryNote',
      'stepsStack',
      'stepsCompactSummary',
      'toggleStepsBtn',
      'step1Badge',
      'step2Badge',
      'step3Badge',
      'scaleStepTitle',
      'scaleStepSub',
      'scaleGrid',
      'riskTagGrid',
      'specialFlags',
      'listCountText',
      'progressText',
      'progressFill',
      'docSearch',
      'cycleFilter',
      'categoryTabs',
      'docList',
      'detailBadges',
      'detailTitle',
      'detailSummary',
      'detailFacts',
      'checkpointsBox',
      'templateBox',
      'officialFormInfo',
      'templateStatusText',
      'uploadTemplateBtn',
      'uploadTemplateInput',
      'downloadStarterTemplateBtn',
      'removeTemplateBtn',
      'placeholderGuideList',
      'tabEditBtn',
      'tabPreviewBtn',
      'fillSampleBtn',
      'printPdfBtn',
      'downloadHwpxBtn',
      'editorPane',
      'previewPane',
      'print-sheet',
      'toast'
    ];
    ids.forEach(function (id) {
      const key = id === 'print-sheet' ? 'printSheet' : id;
      els[key] = document.getElementById(id);
    });
  }

  function applyQueryParams() {
    if (typeof URLSearchParams === 'undefined' || !global.location || !global.location.search) return;
    const params = new URLSearchParams(global.location.search);
    const ind = params.get('industry');
    const sub = params.get('sub');
    const docId = params.get('doc');
    const proj = getActiveProject();
    let changed = false;

    if (ind && DATA.INDUSTRY_TREE[ind]) {
      proj.industry = ind;
      const grp = DATA.INDUSTRY_TREE[ind];
      const subMatch = grp.subIndustries.filter(function (s) {
        return s.id === sub;
      })[0];
      const chosenSub = subMatch || grp.subIndustries[0];
      proj.subIndustry = chosenSub.id;
      proj.scale = grp.scaleType === 'amount' ? '100m_2b' : '20_49';
      proj.tags = chosenSub.defaultTags.slice();
      proj.presetTags = chosenSub.defaultTags.slice();
      changed = true;
    }
    if (docId && findDocById(docId)) {
      uiState.selectedDocId = docId;
      // Ensure tag-gated docs (e.g. permit/subcontract) are visible if linked directly
      if (docId === 'contractor_eval' || docId === 'council_minutes') {
        if ((proj.tags || []).indexOf('subcontract') === -1) {
          proj.tags.push('subcontract');
          changed = true;
        }
      }
    }
    if (changed) {
      STORAGE.saveWorkspace(workspace);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    cacheElements();
    applyQueryParams();
    bindEvents();
    refreshAll();
    STORAGE.listTemplateMeta().then(function (meta) {
      uiState.templateMetaMap = meta || {};
      renderDocList();
      renderTemplateBox(findDocById(uiState.selectedDocId) || DATA.DOCUMENTS[0]);
    });
  });
})(window);
