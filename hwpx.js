(function (global) {
  'use strict';

  const SafetyApp = (global.SafetyApp = global.SafetyApp || {});

  const CONTENT_WIDTH = 42520; // A4 59528 - left 8504 - right 8504 (hwpunit)

  // === Pure-JS CRC-32 & ZIP Store Builder ===
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let code = str.charCodeAt(i);
      if (code < 0x80) {
        out.push(code);
      } else if (code < 0x800) {
        out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else {
        out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return new Uint8Array(out);
  }

  function decodeUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      out += String.fromCharCode(bytes[i]);
    }
    return out;
  }

  function currentDosDateTime() {
    const now = new Date();
    const dosTime =
      ((now.getHours() & 0x1f) << 11) |
      ((now.getMinutes() & 0x3f) << 5) |
      ((now.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
      (((now.getMonth() + 1) & 0x0f) << 5) |
      (now.getDate() & 0x1f);
    return { dosTime: dosTime, dosDate: dosDate };
  }

  function buildZipMixed(entries) {
    const dt = currentDosDateTime();
    const ordered = entries.slice().sort(function (a, b) {
      if (a.name === 'mimetype') return -1;
      if (b.name === 'mimetype') return 1;
      return 0;
    });

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (let i = 0; i < ordered.length; i++) {
      const entry = ordered[i];
      const nameBytes = encodeUtf8(entry.name);
      const isPassthrough = Boolean(entry.passthrough);

      let method = 0;
      let flags = 0x0800;
      let dosTime = dt.dosTime;
      let dosDate = dt.dosDate;
      let crc = 0;
      let compSize = 0;
      let uncompSize = 0;
      let payloadBytes = null;

      if (isPassthrough) {
        method = entry.method || 0;
        flags = (entry.flags != null ? entry.flags : 0x0800) & ~0x0008; // strip data descriptor bit
        dosTime = entry.dosTime != null ? entry.dosTime : dt.dosTime;
        dosDate = entry.dosDate != null ? entry.dosDate : dt.dosDate;
        crc = entry.crc >>> 0;
        payloadBytes = entry.rawBytes;
        compSize = payloadBytes.length;
        uncompSize = entry.uncompressedSize != null ? entry.uncompressedSize : compSize;
      } else {
        payloadBytes =
          entry.data instanceof Uint8Array ? entry.data : encodeUtf8(String(entry.data || ''));
        crc = crc32(payloadBytes);
        compSize = payloadBytes.length;
        uncompSize = payloadBytes.length;
      }

      // Local File Header (30 bytes + name)
      const localHeader = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(localHeader);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, flags, true);
      lv.setUint16(8, method, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, compSize, true);
      lv.setUint32(22, uncompSize, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(localHeader, 30).set(nameBytes);

      localParts.push(new Uint8Array(localHeader), payloadBytes);

      // Central Directory Header (46 bytes + name)
      const centralHeader = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(centralHeader);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, flags, true);
      cv.setUint16(10, method, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, compSize, true);
      cv.setUint32(24, uncompSize, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(centralHeader, 46).set(nameBytes);

      centralParts.push(new Uint8Array(centralHeader));
      offset += 30 + nameBytes.length + compSize;
    }

    let centralSize = 0;
    for (let i = 0; i < centralParts.length; i++) {
      centralSize += centralParts[i].length;
    }

    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, ordered.length, true);
    ev.setUint16(10, ordered.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalSize = offset + centralSize + 22;
    const result = new Uint8Array(totalSize);
    let ptr = 0;
    for (let i = 0; i < localParts.length; i++) {
      result.set(localParts[i], ptr);
      ptr += localParts[i].length;
    }
    for (let i = 0; i < centralParts.length; i++) {
      result.set(centralParts[i], ptr);
      ptr += centralParts[i].length;
    }
    result.set(new Uint8Array(eocd), ptr);
    return result;
  }

  function buildZip(entries) {
    return buildZipMixed(entries);
  }

  // === Full ZIP Reader & Deflate Decompression ===
  function parseZip(arrayBuffer) {
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    let eocdPos = -1;
    const minPos = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocdPos = i;
        break;
      }
    }
    if (eocdPos === -1) {
      throw new Error('올바른 ZIP/HWPX 패키지 구조(EOCD)를 찾을 수 없습니다.');
    }

    const cdCount = dv.getUint16(eocdPos + 10, true);
    let cdPos = dv.getUint32(eocdPos + 16, true);
    const entries = [];

    for (let i = 0; i < cdCount; i++) {
      if (cdPos + 46 > bytes.length || dv.getUint32(cdPos, true) !== 0x02014b50) {
        throw new Error('HWPX 중앙 디렉터리 헤더가 손상되었습니다.');
      }
      const flags = dv.getUint16(cdPos + 8, true);
      const method = dv.getUint16(cdPos + 10, true);
      const dosTime = dv.getUint16(cdPos + 12, true);
      const dosDate = dv.getUint16(cdPos + 14, true);
      const crc = dv.getUint32(cdPos + 16, true);
      const compSize = dv.getUint32(cdPos + 20, true);
      const uncompSize = dv.getUint32(cdPos + 24, true);
      const nameLen = dv.getUint16(cdPos + 28, true);
      const extraLen = dv.getUint16(cdPos + 30, true);
      const commentLen = dv.getUint16(cdPos + 32, true);
      const localOffset = dv.getUint32(cdPos + 42, true);

      const name = decodeUtf8(bytes.slice(cdPos + 46, cdPos + 46 + nameLen));
      cdPos += 46 + nameLen + extraLen + commentLen;

      if (localOffset + 30 > bytes.length || dv.getUint32(localOffset, true) !== 0x04034b50) {
        throw new Error('HWPX 로컬 파일 헤더를 읽을 수 없습니다: ' + name);
      }
      const lfhNameLen = dv.getUint16(localOffset + 26, true);
      const lfhExtraLen = dv.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lfhNameLen + lfhExtraLen;
      const rawBytes = bytes.slice(dataStart, dataStart + compSize);

      entries.push({
        name: name,
        flags: flags,
        method: method,
        dosTime: dosTime,
        dosDate: dosDate,
        crc: crc,
        compressedSize: compSize,
        uncompressedSize: uncompSize,
        rawBytes: rawBytes
      });
    }

    return entries;
  }

  function decompressEntry(entry) {
    if (entry.method === 0) {
      return Promise.resolve(entry.rawBytes);
    }
    if (entry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        return Promise.reject(
          new Error('현재 브라우저가 Deflate 압축 해제를 지원하지 않습니다. 최신 Chrome/Edge를 사용해 주세요.')
        );
      }
      const stream = new Blob([entry.rawBytes])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(stream).arrayBuffer().then(function (buf) {
        return new Uint8Array(buf);
      });
    }
    return Promise.reject(new Error('지원하지 않는 ZIP 압축 방식입니다 (method ' + entry.method + ').'));
  }

  function decodeXmlEntities(str) {
    return String(str || '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  function escapeXmlWithLineBreaks(val) {
    const parts = String(val == null ? '' : val).split(/\r?\n/);
    return parts
      .map(function (line) {
        return escapeXml(line);
      })
      .join('<hp:lineBreak/>');
  }

  // === Namespace-Safe Split-Run Placeholder Engine ===
  function groupParagraphTextSpans(xml) {
    const tRegex = /<hp:t(?:\s+[^>]*)?>([\s\S]*?)<\/hp:t>/g;
    const boundaryRegex = /<\/?hp:p\b|<\/?hp:tbl\b|<\/?hp:tc\b|<\/?hp:subList\b/;
    const groups = [];
    let currentGroup = [];
    let prevEnd = 0;
    let match;

    while ((match = tRegex.exec(xml)) !== null) {
      const fullStart = match.index;
      const fullEnd = fullStart + match[0].length;
      const openEnd = xml.indexOf('>', fullStart) + 1;
      const closeStart = fullEnd - '</hp:t>'.length;
      const between = xml.slice(prevEnd, fullStart);

      if (currentGroup.length > 0 && boundaryRegex.test(between)) {
        groups.push(currentGroup);
        currentGroup = [];
      }

      const rawInner = match[1].replace(/<hp:lineBreak\s*\/>/g, '\n');
      currentGroup.push({
        innerStart: openEnd,
        innerEnd: closeStart,
        text: decodeXmlEntities(rawInner)
      });
      prevEnd = fullEnd;
    }

    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }
    return groups;
  }

  function detectPlaceholdersInSectionXml(xml) {
    const groups = groupParagraphTextSpans(xml);
    const seen = {};
    const list = [];
    const phRegex = /\{\{([^{}]+)\}\}/g;

    for (let i = 0; i < groups.length; i++) {
      const combined = groups[i]
        .map(function (s) {
          return s.text;
        })
        .join('');
      let m;
      phRegex.lastIndex = 0;
      while ((m = phRegex.exec(combined)) !== null) {
        const key = m[1].trim();
        if (key && !seen[key]) {
          seen[key] = true;
          list.push(key);
        }
      }
    }
    return list;
  }

  function replacePlaceholdersInSectionXml(xml, valuesMap) {
    const groups = groupParagraphTextSpans(xml);
    const spanReplacements = [];
    let replacedCount = 0;
    const phRegex = /\{\{([^{}]+)\}\}/g;

    for (let g = 0; g < groups.length; g++) {
      const spans = groups[g];
      const offsets = [];
      let cursor = 0;
      for (let i = 0; i < spans.length; i++) {
        const len = spans[i].text.length;
        offsets.push({ start: cursor, end: cursor + len });
        cursor += len;
      }

      const combined = spans
        .map(function (s) {
          return s.text;
        })
        .join('');

      const matches = [];
      let m;
      phRegex.lastIndex = 0;
      while ((m = phRegex.exec(combined)) !== null) {
        const key = m[1].trim();
        if (Object.prototype.hasOwnProperty.call(valuesMap, key)) {
          const rawVal = valuesMap[key] == null ? '' : String(valuesMap[key]);
          matches.push({
            start: m.index,
            end: m.index + m[0].length,
            val: rawVal
          });
        }
      }

      if (matches.length === 0) continue;
      replacedCount += matches.length;

      // Map matched intervals across possibly split <hp:t> spans
      for (let i = 0; i < spans.length; i++) {
        const spStart = offsets[i].start;
        const spEnd = offsets[i].end;
        const origText = spans[i].text;
        let out = '';
        let pos = spStart;

        for (let k = 0; k < matches.length; k++) {
          const mt = matches[k];
          if (mt.end <= spStart || mt.start >= spEnd) continue;

          if (mt.start > pos) {
            out += origText.slice(pos - spStart, mt.start - spStart);
          }
          // Insert replacement value once, inside the span where the match begins
          if (mt.start >= spStart && mt.start < spEnd) {
            out += mt.val;
          }
          pos = Math.min(spEnd, mt.end);
        }
        if (pos < spEnd) {
          out += origText.slice(pos - spStart);
        }

        if (out !== origText) {
          spanReplacements.push({
            start: spans[i].innerStart,
            end: spans[i].innerEnd,
            xmlText: escapeXmlWithLineBreaks(out)
          });
        }
      }
    }

    if (spanReplacements.length === 0) {
      return { xml: xml, replacedCount: 0 };
    }

    spanReplacements.sort(function (a, b) {
      return a.start - b.start;
    });

    let outXml = '';
    let lastIdx = 0;
    for (let r = 0; r < spanReplacements.length; r++) {
      const rep = spanReplacements[r];
      outXml += xml.slice(lastIdx, rep.start) + rep.xmlText;
      lastIdx = rep.end;
    }
    outXml += xml.slice(lastIdx);

    return { xml: outXml, replacedCount: replacedCount };
  }

  function inspectHwpxTemplate(arrayBuffer) {
    const entries = parseZip(arrayBuffer);
    const hasMime = entries.some(function (e) {
      return e.name === 'mimetype';
    });
    const sectionEntries = entries.filter(function (e) {
      return /^Contents\/section\d+\.xml$/i.test(e.name);
    });
    if (!hasMime || sectionEntries.length === 0) {
      return Promise.reject(
        new Error('유효한 HWPX 파일이 아닙니다 (한컴오피스에서 ".hwpx" 형식으로 저장해 주세요).')
      );
    }

    return Promise.all(
      sectionEntries.map(function (entry) {
        return decompressEntry(entry).then(function (bytes) {
          return detectPlaceholdersInSectionXml(decodeUtf8(bytes));
        });
      })
    ).then(function (tagLists) {
      const seen = {};
      const detectedTags = [];
      tagLists.forEach(function (list) {
        list.forEach(function (tag) {
          if (!seen[tag]) {
            seen[tag] = true;
            detectedTags.push(tag);
          }
        });
      });
      return {
        valid: true,
        entryCount: entries.length,
        sectionCount: sectionEntries.length,
        detectedTags: detectedTags
      };
    });
  }

  function injectHwpxTemplate(arrayBuffer, valuesMap) {
    const entries = parseZip(arrayBuffer);
    let totalReplaced = 0;

    const tasks = entries.map(function (entry) {
      if (/^Contents\/section\d+\.xml$/i.test(entry.name)) {
        return decompressEntry(entry).then(function (bytes) {
          const origXml = decodeUtf8(bytes);
          const res = replacePlaceholdersInSectionXml(origXml, valuesMap || {});
          totalReplaced += res.replacedCount;
          if (res.replacedCount > 0) {
            return { name: entry.name, data: res.xml };
          }
          return Object.assign({ passthrough: true }, entry);
        });
      }
      if (entry.name === 'mimetype') {
        return decompressEntry(entry).then(function (bytes) {
          return { name: 'mimetype', data: bytes };
        });
      }
      return Promise.resolve(Object.assign({ passthrough: true }, entry));
    });

    return Promise.all(tasks).then(function (rebuiltEntries) {
      const zipBytes = buildZipMixed(rebuiltEntries);
      return {
        blob: new Blob([zipBytes], { type: 'application/hwp+zip' }),
        replacedCount: totalReplaced
      };
    });
  }

  // === XML Utilities ===
  function escapeXml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function buildVersionXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" ' +
      'tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="1" buildNumber="0" ' +
      'os="1" xmlVersion="1.4" application="Hancom Office Hangul" appVersion="12.0.0.0"/>'
    );
  }

  function buildContainerXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" ' +
      'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf">' +
      '<ocf:rootfiles>' +
      '<ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/>' +
      '</ocf:rootfiles>' +
      '</ocf:container>'
    );
  }

  function buildManifestXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>'
    );
  }

  function buildSettingsXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" ' +
      'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0">' +
      '<ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/>' +
      '</ha:HWPApplicationSetting>'
    );
  }

  function buildContentHpf(title) {
    const nowIso = new Date().toISOString().slice(0, 19) + 'Z';
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<opf:package xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" ' +
      'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" ' +
      'xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" ' +
      'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" ' +
      'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" ' +
      'xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" ' +
      'xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" ' +
      'xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" ' +
      'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
      'xmlns:opf="http://www.idpf.org/2007/opf/" ' +
      'xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart" ' +
      'xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar" ' +
      'xmlns:epub="http://www.idpf.org/2007/ops" ' +
      'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0" ' +
      'version="" unique-identifier="" id="">' +
      '<opf:metadata>' +
      '<opf:title>' + escapeXml(title || '안전보건서류') + '</opf:title>' +
      '<opf:language>ko</opf:language>' +
      '<opf:meta name="creator" content="text">SafetyDocHelper</opf:meta>' +
      '<opf:meta name="CreatedDate" content="text">' + escapeXml(nowIso) + '</opf:meta>' +
      '<opf:meta name="ModifiedDate" content="text">' + escapeXml(nowIso) + '</opf:meta>' +
      '</opf:metadata>' +
      '<opf:manifest>' +
      '<opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>' +
      '<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/>' +
      '<opf:item id="settings" href="settings.xml" media-type="application/xml"/>' +
      '</opf:manifest>' +
      '<opf:spine>' +
      '<opf:itemref idref="header" linear="yes"/>' +
      '<opf:itemref idref="section0" linear="yes"/>' +
      '</opf:spine>' +
      '</opf:package>'
    );
  }

  function buildHeaderXml() {
    const langs = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'];
    const fontfacesXml = langs
      .map(function (lang) {
        return (
          '<hh:fontface lang="' + lang + '" fontCnt="2">' +
          '<hh:font id="0" face="함초롬돋움" type="TTF" isEmbedded="0"/>' +
          '<hh:font id="1" face="맑은 고딕" type="TTF" isEmbedded="0"/>' +
          '</hh:fontface>'
        );
      })
      .join('');

    const charProps = [
      { id: 0, height: 950, color: '#111827', bold: false }, // body 9.5pt
      { id: 1, height: 950, color: '#0F172A', bold: true }, // table header bold 9.5pt
      { id: 2, height: 1600, color: '#0F172A', bold: true }, // document title 16pt
      { id: 3, height: 1100, color: '#1D3557', bold: true }, // section heading 11pt
      { id: 4, height: 850, color: '#475569', bold: false } // subtitle / note 8.5pt
    ];

    const charPropsXml = charProps
      .map(function (cp) {
        return (
          '<hh:charPr id="' + cp.id + '" height="' + cp.height + '" textColor="' + cp.color + '" ' +
          'shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="1">' +
          '<hh:fontRef hangul="1" latin="1" hanja="1" japanese="1" other="1" symbol="1" user="1"/>' +
          '<hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>' +
          '<hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>' +
          '<hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>' +
          '<hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>' +
          (cp.bold ? '<hh:bold/>' : '') +
          '<hh:underline type="NONE" shape="SOLID" color="#000000"/>' +
          '<hh:strikeout shape="NONE" color="#000000"/>' +
          '<hh:outline type="NONE"/>' +
          '<hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/>' +
          '</hh:charPr>'
        );
      })
      .join('');

    const paraAligns = [
      { id: 0, align: 'LEFT' },
      { id: 1, align: 'CENTER' },
      { id: 2, align: 'RIGHT' }
    ];

    const paraPropsXml = paraAligns
      .map(function (pp) {
        return (
          '<hh:paraPr id="' + pp.id + '" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" ' +
          'suppressLineNumbers="0" checked="0">' +
          '<hh:align horizontal="' + pp.align + '" vertical="BASELINE"/>' +
          '<hh:heading type="NONE" idRef="0" level="0"/>' +
          '<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="1" widowOrphan="0" keepWithNext="0" ' +
          'keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>' +
          '<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>' +
          '<hh:margin>' +
          '<hc:intent value="0" unit="HWPUNIT"/>' +
          '<hc:left value="0" unit="HWPUNIT"/>' +
          '<hc:right value="0" unit="HWPUNIT"/>' +
          '<hc:prev value="0" unit="HWPUNIT"/>' +
          '<hc:next value="120" unit="HWPUNIT"/>' +
          '</hh:margin>' +
          '<hh:lineSpacing type="PERCENT" value="145" unit="HWPUNIT"/>' +
          '<hh:border borderFillIDRef="1" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/>' +
          '</hh:paraPr>'
        );
      })
      .join('');

    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<hh:head xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" ' +
      'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" ' +
      'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" ' +
      'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" ' +
      'version="1.4" secCnt="1">' +
      '<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/>' +
      '<hh:refList>' +
      '<hh:fontfaces itemCnt="' + langs.length + '">' + fontfacesXml + '</hh:fontfaces>' +
      '<hh:borderFills itemCnt="3">' +
      '<hh:borderFill id="1" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">' +
      '<hh:slash type="NONE" Crooked="0" isCounter="0"/>' +
      '<hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' +
      '<hh:leftBorder type="NONE" width="0.1 mm" color="#000000"/>' +
      '<hh:rightBorder type="NONE" width="0.1 mm" color="#000000"/>' +
      '<hh:topBorder type="NONE" width="0.1 mm" color="#000000"/>' +
      '<hh:bottomBorder type="NONE" width="0.1 mm" color="#000000"/>' +
      '<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>' +
      '</hh:borderFill>' +
      '<hh:borderFill id="2" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">' +
      '<hh:slash type="NONE" Crooked="0" isCounter="0"/>' +
      '<hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' +
      '<hh:leftBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:rightBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:topBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:bottomBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:diagonal type="SOLID" width="0.1 mm" color="#334155"/>' +
      '<hc:fillBrush><hc:winBrush faceColor="#FFFFFF" hatchColor="#999999" alpha="0"/></hc:fillBrush>' +
      '</hh:borderFill>' +
      '<hh:borderFill id="3" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">' +
      '<hh:slash type="NONE" Crooked="0" isCounter="0"/>' +
      '<hh:backSlash type="NONE" Crooked="0" isCounter="0"/>' +
      '<hh:leftBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:rightBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:topBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:bottomBorder type="SOLID" width="0.12 mm" color="#334155"/>' +
      '<hh:diagonal type="SOLID" width="0.1 mm" color="#334155"/>' +
      '<hc:fillBrush><hc:winBrush faceColor="#EEF2F7" hatchColor="#999999" alpha="0"/></hc:fillBrush>' +
      '</hh:borderFill>' +
      '</hh:borderFills>' +
      '<hh:charProperties itemCnt="' + charProps.length + '">' + charPropsXml + '</hh:charProperties>' +
      '<hh:tabProperties itemCnt="1">' +
      '<hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/>' +
      '</hh:tabProperties>' +
      '<hh:numberings itemCnt="1">' +
      '<hh:numbering id="1" start="0">' +
      '<hh:paraHead start="1" level="1" align="LEFT" useInstWidth="1" autoIndent="1" widthAdjust="0" textOffsetType="PERCENT" textOffset="50" numFormat="DIGIT" charPrIDRef="4294967295" checkable="0">^1.</hh:paraHead>' +
      '</hh:numbering>' +
      '</hh:numberings>' +
      '<hh:paraProperties itemCnt="' + paraAligns.length + '">' + paraPropsXml + '</hh:paraProperties>' +
      '<hh:styles itemCnt="1">' +
      '<hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/>' +
      '</hh:styles>' +
      '</hh:refList>' +
      '<hh:compatibleDocument targetProgram="HWP201X"><hh:layoutCompatibility/></hh:compatibleDocument>' +
      '<hh:docOption><hh:linkinfo path="" pageInherit="0" footnoteInherit="0"/></hh:docOption>' +
      '<hh:trackchageConfig flags="56"/>' +
      '</hh:head>'
    );
  }

  // === Section0 Builder ===
  function makePara(id, text, charPrId, paraPrId, extraRunPrefix) {
    const lines = String(text == null ? '' : text).split(/\r?\n/);
    if (lines.length === 1) {
      return (
        '<hp:p id="' + id + '" paraPrIDRef="' + paraPrId + '" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">' +
        '<hp:run charPrIDRef="' + charPrId + '">' +
        (extraRunPrefix || '') +
        '<hp:t>' + escapeXml(lines[0]) + '</hp:t>' +
        '</hp:run>' +
        '</hp:p>'
      );
    }
    return lines
      .map(function (line, idx) {
        return (
          '<hp:p id="' + (id + idx) + '" paraPrIDRef="' + paraPrId + '" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">' +
          '<hp:run charPrIDRef="' + charPrId + '">' +
          (idx === 0 && extraRunPrefix ? extraRunPrefix : '') +
          '<hp:t>' + escapeXml(line) + '</hp:t>' +
          '</hp:run>' +
          '</hp:p>'
        );
      })
      .join('');
  }

  function distributeWidths(ratios, totalWidth) {
    const sum = ratios.reduce(function (acc, r) {
      return acc + r;
    }, 0);
    const widths = [];
    let used = 0;
    for (let i = 0; i < ratios.length; i++) {
      if (i === ratios.length - 1) {
        widths.push(totalWidth - used);
      } else {
        const w = Math.floor((totalWidth * ratios[i]) / sum);
        widths.push(w);
        used += w;
      }
    }
    return widths;
  }

  function makeTable(tblId, rows, colRatios, options) {
    const opts = options || {};
    const colWidths = distributeWidths(colRatios, CONTENT_WIDTH);
    const rowCnt = rows.length;
    const colCnt = colWidths.length;
    const rowHeight = opts.rowHeight || 2200;
    const totalHeight = rowCnt * rowHeight;

    let rowsXml = '';
    for (let r = 0; r < rowCnt; r++) {
      const row = rows[r];
      let cellsXml = '';
      for (let c = 0; c < colCnt; c++) {
        const cell = row[c] || {};
        const isHeader = Boolean(cell.header);
        const charPr = cell.charPr != null ? cell.charPr : (isHeader ? 1 : 0);
        const paraPr = cell.align === 'center' ? 1 : cell.align === 'right' ? 2 : (isHeader ? 1 : 0);
        const borderFill = isHeader ? 3 : 2;
        const cellH = cell.height || rowHeight;

        const lines = String(cell.text == null ? '' : cell.text).split(/\r?\n/);
        let cellParas = '';
        for (let li = 0; li < lines.length; li++) {
          cellParas +=
            '<hp:p id="0" paraPrIDRef="' + paraPr + '" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">' +
            '<hp:run charPrIDRef="' + charPr + '"><hp:t>' + escapeXml(lines[li]) + '</hp:t></hp:run>' +
            '</hp:p>';
        }

        cellsXml +=
          '<hp:tc name="" header="' + (isHeader ? 1 : 0) + '" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="' + borderFill + '">' +
          '<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">' +
          cellParas +
          '</hp:subList>' +
          '<hp:cellAddr colAddr="' + c + '" rowAddr="' + r + '"/>' +
          '<hp:cellSpan colSpan="1" rowSpan="1"/>' +
          '<hp:cellSz width="' + colWidths[c] + '" height="' + cellH + '"/>' +
          '<hp:cellMargin left="140" right="140" top="90" bottom="90"/>' +
          '</hp:tc>';
      }
      rowsXml += '<hp:tr>' + cellsXml + '</hp:tr>';
    }

    return (
      '<hp:p id="0" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">' +
      '<hp:run charPrIDRef="0">' +
      '<hp:tbl id="' + tblId + '" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" ' +
      'lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="' + rowCnt + '" colCnt="' + colCnt + '" ' +
      'cellSpacing="0" borderFillIDRef="2" noAdjust="0">' +
      '<hp:sz width="' + CONTENT_WIDTH + '" widthRelTo="ABSOLUTE" height="' + totalHeight + '" heightRelTo="ABSOLUTE" protect="0"/>' +
      '<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" ' +
      'vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>' +
      '<hp:outMargin left="0" right="0" top="100" bottom="140"/>' +
      '<hp:inMargin left="140" right="140" top="90" bottom="90"/>' +
      rowsXml +
      '</hp:tbl>' +
      '<hp:t/>' +
      '</hp:run>' +
      '</hp:p>'
    );
  }

  function buildSection0Xml(docModel) {
    const secPrXml =
      '<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" ' +
      'tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="1" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">' +
      '<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>' +
      '<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>' +
      '<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>' +
      '<hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/>' +
      '<hp:pagePr landscape="WIDELY" width="59528" height="84188" gutterType="LEFT_ONLY">' +
      '<hp:margin header="4252" footer="4252" gutter="0" left="8504" right="8504" top="5668" bottom="5668"/>' +
      '</hp:pagePr>' +
      '<hp:footNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="-1" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="EACH_COLUMN" beneathText="0"/></hp:footNotePr>' +
      '<hp:endNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="14692344" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="0" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="END_OF_DOCUMENT" beneathText="0"/></hp:endNotePr>' +
      '<hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>' +
      '<hp:pageBorderFill type="EVEN" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>' +
      '<hp:pageBorderFill type="ODD" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>' +
      '</hp:secPr>' +
      '<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl>';

    let body = '';
    let tblCounter = 100;

    // 1. Title & Subtitle (secPr attached to first paragraph)
    body += makePara(1, docModel.title || '안전보건서류', 2, 1, secPrXml);
    const subParts = [docModel.subtitle, docModel.lawRef].filter(Boolean).join('  |  ');
    if (subParts) {
      body += makePara(2, subParts, 4, 1);
    }

    // 2. Approval Box (Right-aligned summary table)
    const roles = docModel.approvalRoles && docModel.approvalRoles.length
      ? docModel.approvalRoles
      : ['담당', '검토', '승인(대표)'];
    const approvalHeaderRow = [{ text: '결재란', header: true, align: 'center' }].concat(
      roles.map(function (r) {
        return { text: r, header: true, align: 'center' };
      })
    );
    const approvalSignRow = [{ text: '서명 / 일자', header: true, align: 'center', height: 2800 }].concat(
      roles.map(function () {
        return { text: '\n(서명)', align: 'center', height: 2800 };
      })
    );
    const approvalRatios = [30].concat(
      roles.map(function () {
        return Math.floor(70 / roles.length);
      })
    );
    body += makeTable(++tblCounter, [approvalHeaderRow, approvalSignRow], approvalRatios, {
      rowHeight: 1900
    });

    // 3. Metadata 4-column table
    const pairs = docModel.metaPairs || [];
    if (pairs.length > 0) {
      const metaRows = [];
      for (let i = 0; i < pairs.length; i += 2) {
        const left = pairs[i];
        const right = pairs[i + 1] || { label: '', value: '' };
        metaRows.push([
          { text: left.label, header: true, align: 'center' },
          { text: left.value || '-', align: 'left' },
          { text: right.label || '', header: true, align: 'center' },
          { text: right.value || '', align: 'left' }
        ]);
      }
      body += makeTable(++tblCounter, metaRows, [18, 32, 18, 32], { rowHeight: 2100 });
    }

    // 4. Sections
    const sections = docModel.sections || [];
    for (let s = 0; s < sections.length; s++) {
      const sec = sections[s];
      body += makePara(10 + s * 10, sec.heading, 3, 0);

      if (sec.type === 'text') {
        const textRows = [
          [{ text: sec.content || '(기재 내용 없음)', align: 'left', height: sec.minHeight || 3600 }]
        ];
        body += makeTable(++tblCounter, textRows, [100], { rowHeight: sec.minHeight || 3600 });
      } else if (sec.type === 'table') {
        const cols = sec.columns || [];
        const ratios = sec.ratios || cols.map(function () {
          return 1;
        });
        const tableRows = [];
        tableRows.push(
          cols.map(function (colName) {
            return { text: colName, header: true, align: 'center' };
          })
        );
        const dataRows = sec.rows && sec.rows.length ? sec.rows : [cols.map(function () { return '-'; })];
        for (let r = 0; r < dataRows.length; r++) {
          const rowVals = dataRows[r];
          tableRows.push(
            cols.map(function (_, cIdx) {
              const cellAlign = sec.aligns && sec.aligns[cIdx] ? sec.aligns[cIdx] : 'left';
              return { text: rowVals[cIdx] != null ? String(rowVals[cIdx]) : '', align: cellAlign };
            })
          );
        }
        body += makeTable(++tblCounter, tableRows, ratios, { rowHeight: 2200 });
      }
    }

    if (docModel.footerNote) {
      body += makePara(900, docModel.footerNote, 4, 0);
    }

    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      '<hs:sec xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" ' +
      'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" ' +
      'xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" ' +
      'xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" ' +
      'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" ' +
      'xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" ' +
      'xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" ' +
      'xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" ' +
      'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
      'xmlns:opf="http://www.idpf.org/2007/opf/" ' +
      'xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart" ' +
      'xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar" ' +
      'xmlns:epub="http://www.idpf.org/2007/ops" ' +
      'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0">' +
      body +
      '</hs:sec>'
    );
  }

  function generateHwpxEntries(docModel) {
    // Strictly keep mimetype as Entry #0 (uncompressed Store)
    return [
      { name: 'mimetype', data: 'application/hwp+zip' },
      { name: 'version.xml', data: buildVersionXml() },
      { name: 'META-INF/container.xml', data: buildContainerXml() },
      { name: 'META-INF/manifest.xml', data: buildManifestXml() },
      { name: 'settings.xml', data: buildSettingsXml() },
      { name: 'Contents/content.hpf', data: buildContentHpf(docModel.title) },
      { name: 'Contents/header.xml', data: buildHeaderXml() },
      { name: 'Contents/section0.xml', data: buildSection0Xml(docModel) }
    ];
  }

  function generateHwpxBlob(docModel) {
    const entries = generateHwpxEntries(docModel);
    const bytes = buildZip(entries);
    return new Blob([bytes], { type: 'application/hwp+zip' });
  }

  function downloadBlob(blob, filename) {
    const safeName = String(filename || '안전서류')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\.hwpx$/i, '');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName + '.hwpx';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function downloadHwpx(docModel, filename) {
    const blob = generateHwpxBlob(docModel);
    downloadBlob(blob, filename || docModel.filename || docModel.title);
  }

  function downloadTemplateSampleHwpx(docModel, filename) {
    const blob = generateHwpxBlob(docModel);
    downloadBlob(blob, filename || docModel.filename || '치환용_샘플_템플릿');
  }

  SafetyApp.HWPX = {
    CONTENT_WIDTH: CONTENT_WIDTH,
    generateHwpxEntries: generateHwpxEntries,
    generateHwpxBlob: generateHwpxBlob,
    downloadBlob: downloadBlob,
    downloadHwpx: downloadHwpx,
    downloadTemplateSampleHwpx: downloadTemplateSampleHwpx,
    parseZip: parseZip,
    inspectHwpxTemplate: inspectHwpxTemplate,
    injectHwpxTemplate: injectHwpxTemplate,
    detectPlaceholdersInSectionXml: detectPlaceholdersInSectionXml,
    replacePlaceholdersInSectionXml: replacePlaceholdersInSectionXml
  };
})(window);
