(function (global) {
  'use strict';

  const SafetyApp = (global.SafetyApp = global.SafetyApp || {});

  const WORKSPACE_KEY = 'safetyApp_projects_v1';
  const LEGACY_KEYS = {
    profile: 'safetyApp_profile',
    done: 'safetyApp_done',
    drafts: 'safetyApp_drafts'
  };

  const DB_NAME = 'SafetyDocTemplatesDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'templates';
  const memoryTemplates = new Map();

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function lsGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function lsSet(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, value);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function makeProjectId() {
    return 'proj_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
  }

  function createProject(name, templateState) {
    const base = cloneDeep(templateState || {});
    const cleanName = String(name || '').trim() || '새 공사/사업장';
    const profile = Object.assign(
      {
        companyName: '(주)오크가끓인마녀국수',
        siteName: cleanName,
        ceoName: '홍길동',
        managerName: '김안전',
        docDate: new Date().toISOString().slice(0, 10)
      },
      base.profile || {}
    );
    if (!base.profile || !base.profile.siteName) {
      profile.siteName = cleanName;
    }
    return {
      id: makeProjectId(),
      name: cleanName,
      updatedAt: nowIso(),
      industry: base.industry || 'manufacturing',
      subIndustry: base.subIndustry || 'food',
      scale: base.scale || '20_49',
      tags: Array.isArray(base.tags) ? base.tags.slice() : ['machine', 'confined'],
      presetTags: Array.isArray(base.presetTags) ? base.presetTags.slice() : ['machine', 'confined'],
      flags: Object.assign(
        {
          buildingPermit: false,
          hazardPlanConst: false,
          ctpaPlan: false,
          power300kw: false
        },
        base.flags || {}
      ),
      profile: profile,
      doneMap: base.doneMap && typeof base.doneMap === 'object' ? cloneDeep(base.doneMap) : {},
      drafts: base.drafts && typeof base.drafts === 'object' ? cloneDeep(base.drafts) : {}
    };
  }

  function loadWorkspace(createDefaultProjectFn) {
    const raw = lsGet(WORKSPACE_KEY);
    const parsed = safeJsonParse(raw, null);
    if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
      let migrated = false;
      parsed.projects.forEach(function (p) {
        if (p && p.profile && (p.profile.companyName === '(주)한빛안전식품' || p.profile.companyName === '(주)한빛안전')) {
          p.profile.companyName = '(주)오크가끓인마녀국수';
          migrated = true;
        }
      });
      if (migrated) {
        saveWorkspace(parsed);
      }
      const hasActive = parsed.projects.some(function (p) {
        return p.id === parsed.activeProjectId;
      });
      return {
        activeProjectId: hasActive ? parsed.activeProjectId : parsed.projects[0].id,
        projects: parsed.projects
      };
    }

    // Migrate legacy v0 data if present
    const legacyProfile = safeJsonParse(lsGet(LEGACY_KEYS.profile), null);
    const legacyDone = safeJsonParse(lsGet(LEGACY_KEYS.done), {});
    const legacyDrafts = safeJsonParse(lsGet(LEGACY_KEYS.drafts), {});

    const baseProject =
      typeof createDefaultProjectFn === 'function'
        ? createDefaultProjectFn()
        : createProject('기본 현장 (제1사업장)', {});

    if (legacyProfile && typeof legacyProfile === 'object') {
      baseProject.profile = Object.assign({}, baseProject.profile, legacyProfile);
      if (legacyProfile.siteName && String(legacyProfile.siteName).trim()) {
        baseProject.name = String(legacyProfile.siteName).trim();
      }
    }
    if (legacyDone && typeof legacyDone === 'object') {
      baseProject.doneMap = legacyDone;
    }
    if (legacyDrafts && typeof legacyDrafts === 'object') {
      baseProject.drafts = legacyDrafts;
    }

    const ws = {
      activeProjectId: baseProject.id,
      projects: [baseProject]
    };
    saveWorkspace(ws);
    return ws;
  }

  function saveWorkspace(ws) {
    if (!ws || !Array.isArray(ws.projects)) return false;
    return lsSet(WORKSPACE_KEY, JSON.stringify(ws));
  }

  function resetProjectData(project, defaultProfileFn) {
    if (!project) return project;
    const baseProfile =
      typeof defaultProfileFn === 'function'
        ? defaultProfileFn(project.name)
        : {
            companyName: '',
            siteName: project.name,
            ceoName: '',
            managerName: '',
            docDate: new Date().toISOString().slice(0, 10)
          };
    project.doneMap = {};
    project.drafts = {};
    project.flags = {
      buildingPermit: false,
      hazardPlanConst: false,
      ctpaPlan: false,
      power300kw: false
    };
    project.profile = baseProfile;
    project.updatedAt = nowIso();
    return project;
  }

  function exportProjectFile(project) {
    if (!project) return;
    const payload = {
      format: 'SafetyDocHelperProject',
      version: 1,
      exportedAt: nowIso(),
      project: cloneDeep(project)
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    const safeName = String(project.name || '안전서류_현장')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim() || '안전서류_현장';
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName + '.safety.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function parseImportedProject(jsonText) {
    const parsed = JSON.parse(String(jsonText || ''));
    const src = parsed && parsed.project ? parsed.project : parsed;
    if (!src || typeof src !== 'object' || !src.industry || !src.profile) {
      throw new Error('올바른 현장 백업(.safety.json) 파일이 아닙니다.');
    }
    const cloned = createProject(src.name || src.profile.siteName || '불러온 현장', src);
    cloned.updatedAt = nowIso();
    return cloned;
  }

  // === IndexedDB Template Storage ===
  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      try {
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (e) {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'docId' });
          }
        };
        req.onsuccess = function (e) {
          resolve(e.target.result);
        };
        req.onerror = function (e) {
          reject(e.target.error || new Error('IndexedDB open failed'));
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  function saveTemplate(docId, record) {
    const payload = {
      docId: docId,
      fileName: record.fileName,
      data: record.data,
      detectedTags: Array.isArray(record.detectedTags) ? record.detectedTags.slice() : [],
      uploadedAt: record.uploadedAt || nowIso()
    };
    memoryTemplates.set(docId, payload);
    return openDb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.put(payload);
          req.onsuccess = function () {
            resolve(payload);
          };
          req.onerror = function (e) {
            reject(e.target.error);
          };
        });
      })
      .catch(function () {
        return payload;
      });
  }

  function getTemplate(docId) {
    return openDb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(docId);
          req.onsuccess = function (e) {
            resolve(e.target.result || memoryTemplates.get(docId) || null);
          };
          req.onerror = function (e) {
            reject(e.target.error);
          };
        });
      })
      .catch(function () {
        return memoryTemplates.get(docId) || null;
      });
  }

  function deleteTemplate(docId) {
    memoryTemplates.delete(docId);
    return openDb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.delete(docId);
          req.onsuccess = function () {
            resolve(true);
          };
          req.onerror = function (e) {
            reject(e.target.error);
          };
        });
      })
      .catch(function () {
        return true;
      });
  }

  function listTemplateMeta() {
    return openDb()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.getAll();
          req.onsuccess = function (e) {
            const rows = e.target.result || [];
            const meta = {};
            rows.forEach(function (r) {
              meta[r.docId] = {
                docId: r.docId,
                fileName: r.fileName,
                detectedTags: r.detectedTags || [],
                uploadedAt: r.uploadedAt
              };
            });
            resolve(meta);
          };
          req.onerror = function (e) {
            reject(e.target.error);
          };
        });
      })
      .catch(function () {
        const meta = {};
        memoryTemplates.forEach(function (r, k) {
          meta[k] = {
            docId: r.docId,
            fileName: r.fileName,
            detectedTags: r.detectedTags || [],
            uploadedAt: r.uploadedAt
          };
        });
        return meta;
      });
  }

  SafetyApp.STORAGE = {
    loadWorkspace: loadWorkspace,
    saveWorkspace: saveWorkspace,
    createProject: createProject,
    resetProjectData: resetProjectData,
    exportProjectFile: exportProjectFile,
    parseImportedProject: parseImportedProject,
    saveTemplate: saveTemplate,
    getTemplate: getTemplate,
    deleteTemplate: deleteTemplate,
    listTemplateMeta: listTemplateMeta
  };
})(window);
