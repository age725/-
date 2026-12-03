/**
 * 急診健保申覆小幫手 — 前端核心邏輯
 * 特色：免 API、純本機瀏覽器運算、不儲存任何病歷、自動去識別化、一鍵打包 Prompt、A4 正式列印
 */

(function () {
  "use strict";

  // DOM 參照
  const elDeniedItem = document.getElementById("denied-item");
  const elDenialReason = document.getElementById("denial-reason");
  const elToneStyle = document.getElementById("tone-style");
  const elOutputFormat = document.getElementById("output-format");
  const elOptUrgency = document.getElementById("opt-urgency");
  const elOptEbm = document.getElementById("opt-ebm");
  const elOptHindsight = document.getElementById("opt-hindsight");
  const elOptNhi = document.getElementById("opt-nhi");

  const elOptRedact = document.getElementById("opt-redact");
  const elRedactStatus = document.getElementById("redact-status");
  const elBtnApplyRedact = document.getElementById("btn-apply-redact");
  const elBtnTogglePreview = document.getElementById("btn-toggle-preview");
  const elPreviewBox = document.getElementById("redacted-preview-box");
  const elPreviewText = document.getElementById("redacted-preview-text");

  const elPdfDropzone = document.getElementById("pdf-dropzone");
  const elPdfFileInput = document.getElementById("pdf-file-input");
  const elPdfStatus = document.getElementById("pdf-status");

  const elClinicalNote = document.getElementById("clinical-note");
  const elPromptOutput = document.getElementById("prompt-output");
  const elPromptCharCount = document.getElementById("prompt-char-count");

  const elAppealReply = document.getElementById("appeal-reply");
  const elReplyCharCount = document.getElementById("reply-char-count");

  const elMetaDept = document.getElementById("meta-dept");
  const elMetaCase = document.getElementById("meta-case");
  const elMetaDoctor = document.getElementById("meta-doctor");

  const elBtnCopyPrompt = document.getElementById("btn-copy-prompt");
  const elBtnCleanMd = document.getElementById("btn-clean-md");
  const elBtnCopyReply = document.getElementById("btn-copy-reply");
  const elBtnPrint = document.getElementById("btn-print");
  const elBtnClearAll = document.getElementById("btn-clear-all");
  const elBtnLoadSample = document.getElementById("btn-load-sample");
  const elToast = document.getElementById("toast");

  // 列印區塊參照
  const elPrintDept = document.getElementById("print-dept");
  const elPrintDate = document.getElementById("print-date");
  const elPrintCaseWrap = document.getElementById("print-case-wrap");
  const elPrintCase = document.getElementById("print-case");
  const elPrintItem = document.getElementById("print-item");
  const elPrintReasonWrap = document.getElementById("print-reason-wrap");
  const elPrintReason = document.getElementById("print-reason");
  const elPrintBody = document.getElementById("print-body");
  const elPrintDoctor = document.getElementById("print-doctor");

  let toastTimer = null;

  /**
   * 顯示右下角 Toast 提示
   */
  function showToast(message) {
    elToast.textContent = message;
    elToast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      elToast.classList.remove("show");
    }, 2600);
  }

  /**
   * 將偵測到的出生日期（支援西元年或民國年）換算為約略年齡，兼顧個資保護與臨床風險評估
   * @param {string} yearStr
   * @param {string} monthStr
   * @param {string} dayStr
   * @returns {string}
   */
  function birthDateToApproxAge(yearStr, monthStr, dayStr) {
    let year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const day = parseInt(dayStr, 10);

    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
      return "[生日已遮罩]";
    }

    // 若為 2~3 位數視為民國年（例如 47 -> 1958, 105 -> 2016）
    if (year < 1900) {
      year += 1911;
    }

    const now = new Date();
    let age = now.getFullYear() - year;
    const monthDiff = now.getMonth() + 1 - month;
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) {
      age -= 1;
    }

    if (age >= 0 && age <= 125) {
      return `[生日已遮罩，約 ${age} 歲]`;
    }
    return "[生日已遮罩]";
  }

  /**
   * 台灣醫療病歷個資自動去識別化引擎（純本機 Regex）
   * 原則：
   *  1. 支援台灣醫院 HIS 表格「無冒號」與「跨行換行」格式（例如 病歷號\n12345678、出生\n日期\n民國49年\n01月25日）
   *  2. 刻意保留「年齡」與「性別」及「到院日期」，以利急診臨床決策與申覆評估
   *  3. 出生年月日自動換算為「[生日已遮罩，約 X 歲]」
   * @param {string} rawText
   * @returns {{ text: string, count: number }}
   */
  function redactPHI(rawText) {
    if (!rawText) return { text: "", count: 0 };

    let text = rawText;
    let count = 0;

    // 1A. 帶標籤之出生日期 / DOB（支援跨行與無冒號，例如：出生\n日期\n民國49年\n01月25日）
    const dobLabeledRegex =
      /((?:出生\s*日期|出生\s*年月日|生日|DOB|Birth\s*Date)\s*[:：]?\s*)(?:民國\s*)?(\d{2,4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/gi;
    text = text.replace(dobLabeledRegex, (_match, prefix, y, m, d) => {
      count += 1;
      return `${prefix}${birthDateToApproxAge(y, m, d)}`;
    });

    // 1B. 獨立出現之過去民國出生日期（例如「民國49年\n01月25日」，排除當年度到院日期）
    const currentRocYear = new Date().getFullYear() - 1911;
    const dobRocStandaloneRegex = /民國\s*(\d{1,3})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/g;
    text = text.replace(dobRocStandaloneRegex, (match, y, m, d) => {
      const rocYear = parseInt(y, 10);
      if (!Number.isNaN(rocYear) && rocYear > 0 && rocYear <= currentRocYear - 1) {
        count += 1;
        return birthDateToApproxAge(y, m, d);
      }
      return match;
    });

    // 2. 病人姓名（支援跨行與無冒號；避免誤遮欄位名稱或性別／年齡）
    const nonNameKeywords = /^(?:性別|年齡|出生|日期|病歷|身分證|字號|到院|男|女|Male|Female|無|不詳)$/i;
    const nameRegex =
      /((?:病人\s*姓名|病患\s*姓名|患者\s*姓名|姓名|Patient\s*Name|Name)\s*[:：]?\s*)([\u4e00-\u9fa5·]{2,4}|[A-Za-z][A-Za-z\s,.'-]{2,28})(?=\s|$|[，。,；;（(]|性別|年齡|病歷|身分證)/gi;
    text = text.replace(nameRegex, (match, prefix, candidate) => {
      if (nonNameKeywords.test(candidate.trim())) {
        return match;
      }
      count += 1;
      return `${prefix}[姓名已遮罩]`;
    });

    const rules = [
      // 3. 台灣身分證字號 / 新舊式居留證號（支援如 Q121305915）
      {
        regex: /\b[A-Za-z][1289ABCDabcd]\d{8}\b/g,
        replace: "[身分證字號已遮罩]",
      },
      // 4. 病歷號 / Chart No / MRN / Patient ID（支援跨行與無冒號）
      {
        regex: /((?:病歷\s*號(?:碼)?|病患\s*編號|Chart\s*No\.?|Chart\s*#|MRN|Patient\s*ID)\s*[:：#]?\s*)[A-Za-z0-9\-]{4,14}/gi,
        replace: "$1[病歷號已遮罩]",
      },
      // 5. 台灣手機號碼
      {
        regex: /\b09\d{2}[-\s]?\d{3}[-\s]?\d{3}\b/g,
        replace: "[手機已遮罩]",
      },
      // 6. 聯絡電話（帶標籤，支援跨行與無冒號）
      {
        regex: /((?:聯絡\s*電話|連絡\s*電話|電話|市話|Tel|Phone)\s*[:：]?\s*)[\d\-()+\s]{7,15}/gi,
        replace: "$1[電話已遮罩]",
      },
      // 7. 電子郵件
      {
        regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
        replace: "[Email已遮罩]",
      },
      // 8. 聯絡地址（帶標籤，支援跨行與無冒號）
      {
        regex: /((?:聯絡\s*地址|連絡\s*地址|戶籍\s*地址|住址|地址|Address)\s*[:：]?\s*)[^\n\r]{5,45}/gi,
        replace: "$1[地址已遮罩]",
      },
    ];

    for (const rule of rules) {
      text = text.replace(rule.regex, (...args) => {
        count += 1;
        // 支援 $1 捕獲群組替換
        if (rule.replace.includes("$1") && typeof args[1] === "string") {
          return rule.replace.replace("$1", () => args[1]);
        }
        return rule.replace;
      });
    }

    return { text, count };
  }

  /**
   * 依據表單內容即時組裝急診健保申覆專家 Prompt
   */
  function buildPrompt() {
    const deniedItem = elDeniedItem.value.trim();
    const denialReason = elDenialReason.value.trim();
    const rawNote = elClinicalNote.value.trim();
    const shouldRedact = elOptRedact.checked;

    const redacted = shouldRedact
      ? redactPHI(rawNote)
      : { text: rawNote, count: 0 };

    // 更新去識別化狀態徽章
    if (!rawNote) {
      elRedactStatus.textContent = "尚未輸入病歷";
      elRedactStatus.className = "status-badge status-neutral";
    } else if (!shouldRedact) {
      elRedactStatus.textContent = "⚠️ 自動遮罩已關閉，請自行確認無個資";
      elRedactStatus.className = "status-badge status-warn";
    } else if (redacted.count > 0) {
      elRedactStatus.textContent = `🛡️ 已自動遮罩 ${redacted.count} 項個資`;
      elRedactStatus.className = "status-badge status-safe";
    } else {
      elRedactStatus.textContent = "✅ 未偵測到常見個資";
      elRedactStatus.className = "status-badge status-safe";
    }

    elPreviewText.textContent =
      redacted.text || "（尚未輸入病歷內容，貼上後此處將顯示遮罩預覽）";

    // 風格設定指令
    const toneMap = {
      standard:
        "語氣須客氣禮貌、尊重審查委員之專業審查，但立場堅定、論理嚴密且具備強烈臨床與醫學實證說服力，不卑不亢，字數約 500–800 字。",
      concise:
        "語氣客氣堅定、直指臨床重點，採用精簡條列式結構，控制總字數在 300–450 字內，方便直接貼入有字數限制之健保申覆系統。",
      academic:
        "語氣專業嚴謹、高度學術實證導向，針對高價影像或高階用藥，詳盡引用國際急診權威臨床指引、風險分層分數（Clinical Decision Rules）與台灣健保給付邏輯，字數約 700–1000 字。",
    };

    // 輸出結構指令
    const formatMap = {
      both: [
        "請同時提供以下兩個版本，方便我依系統需求直接複製：",
        "【版本一：正式完整申覆版】依「一、臨床情境與急迫性」「二、客觀病歷與檢查佐證」「三、醫學實證與指引依據」「四、結語」結構撰寫。",
        "【版本二：精簡純文字版（可直接貼入 HIS / 健保 VPN 系統）】約 250–350 字，不使用 Markdown 星號或井字號，一段式流暢陳述。",
      ].join("\n"),
      formal:
        "請產出【正式完整申覆版】，依「一、臨床情境與急迫性」「二、客觀病歷與檢查佐證」「三、醫學實證與指引依據」「四、結語」條理分明撰寫，避免過度使用 Markdown 符號。",
      plain:
        "請產出【純文字一段式申覆文】，完全不要使用 Markdown 符號（如 **、###、條列星號），以流暢正式之繁體中文段落呈現，方便直接複製貼上健保申覆系統。",
    };

    // 強化論點清單
    const focusPoints = [];
    if (elOptUrgency.checked) {
      focusPoints.push(
        "明確呈現急診當下之時間壓力、病情不確定性，以及必須優先排除之高致命／高致殘鑑別診斷（Rule out life-threatening conditions）。"
      );
    }
    if (elOptEbm.checked) {
      focusPoints.push(
        "結合病歷中之客觀徵象，主動引用適用之國際急診醫學實證指引（如 ACEP Clinical Policies、AHA/ACC、Surviving Sepsis Campaign、UpToDate 等）與臨床決策工具／風險評分（如 HEART、Wells、PERC、Canadian CT Head Rule、NEXUS、qSOFA、NEWS2、CURB-65 等，僅引用確實符合本案情境者）。"
      );
    }
    if (elOptHindsight.checked) {
      focusPoints.push(
        "若該項檢查最終結果為陰性或非典型，請委婉而堅定地指出急診醫療決策係基於「事前（ex-ante）臨床風險評估」，陰性結果正是成功排除致命診斷之必要醫療處置，不應以事後結果（後見之明偏誤）否定事前開立之臨床必要性。"
      );
    }
    if (elOptNhi.checked) {
      focusPoints.push(
        "呼應台灣全民健康保險醫療服務給付項目及支付標準、藥品給付規定或醫學中心急診診療常規，強調該處置屬合理且必要之醫療行為，絕非浮濫檢查或重複醫療。"
      );
    }

    const promptLines = [
      "你是一位任職於台灣醫學中心急診醫學部的資深主治醫師，同時精通台灣全民健康保險（健保署）醫療費用專業審查與爭議審議（申覆）實務。",
      "",
      "請根據下方提供的【申覆項目】與【急診病歷及檢查結果】，幫我撰寫一份回覆給「健保醫療費用審查委員」的申覆理由說明書，為臨床合理性強力爭取不予核減（維持原給付）。",
      "",
      "=== 申覆基本資訊 ===",
      `• 申覆項目／醫令：${deniedItem || "（請依下方病歷指出擬申覆之核刪項目）"}`,
      `• 原核刪理由／核減代碼：${denialReason || "未註明（請依急診常見核刪爭點：臨床必要性、適應症與病歷佐證充分性進行全面防禦）"}`,
      "",
      "=== 寫作原則與臨床策略 ===",
      `1. 語氣與篇幅：${toneMap[elToneStyle.value]}`,
      "2. 嚴禁情緒化字眼：以「敬致審查委員」、「謹說明如下」、「懇請委員體察急診臨床實務，惠予維持原給付」等專業同儕溝通語氣呈現。",
      "3. 嚴格忠於病歷事實（極重要）：所有症狀、生命徵象、理學檢查與檢驗數值**必須完全依據下方病歷內容**，絕對不可捏造未出現的數據或症狀。若病歷中尚有可再補充以強化說服力之項目，請在申覆文最後另外附上【給醫師的補件小提醒】。",
      ...focusPoints.map((pt, idx) => `${idx + 4}. ${pt}`),
      "",
      "=== 輸出格式要求 ===",
      formatMap[elOutputFormat.value],
      "",
      "=== 病人急診病歷與檢查結果（已去識別化） ===",
      redacted.text || "（請於左側欄位貼上急診病歷與檢驗／影像結果）",
    ];

    const finalPrompt = promptLines.join("\n");
    elPromptOutput.value = finalPrompt;
    elPromptCharCount.textContent = `${finalPrompt.length.toLocaleString()} 字`;
  }

  /**
   * 複製文字到剪貼簿（相容舊版瀏覽器與醫院內網環境）
   */
  async function copyToClipboard(text, successMsg) {
    if (!text || !text.trim()) {
      showToast("⚠️ 目前沒有可複製的內容");
      return;
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const temp = document.createElement("textarea");
        temp.value = text;
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.focus();
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      showToast(successMsg);
    } catch (err) {
      showToast("❌ 複製失敗，請手動全選複製");
    }
  }

  /**
   * 清除 AI 回覆中常見的 Markdown 符號，轉成適合醫院申覆系統的乾淨純文字
   */
  function stripMarkdown(mdText) {
    return mdText
      .replace(/^#{1,6}\s*/gm, "") // 移除 ### 標題符號
      .replace(/\*\*(.*?)\*\*/g, "$1") // 移除 **粗體**
      .replace(/\*(.*?)\*/g, "$1") // 移除 *斜體*
      .replace(/`([^`]+)`/g, "$1") // 移除 `行內程式碼`
      .replace(/^\s*[-*+]\s+/gm, "・") // 將無序清單符號轉為中文全形間隔號
      .replace(/^>\s?/gm, "") // 移除引言符號
      .replace(/\n{3,}/g, "\n\n") // 壓縮過多空行
      .trim();
  }

  /**
   * 更新申覆文字數統計
   */
  function updateReplyCount() {
    const len = elAppealReply.value.trim().length;
    elReplyCharCount.textContent = `${len.toLocaleString()} 字`;
  }

  /**
   * 準備並列印 A4 正式申覆單
   */
  function handlePrint() {
    const replyText = elAppealReply.value.trim();
    if (!replyText) {
      showToast("⚠️ 請先在步驟 3 貼入 AI 產出的申覆文再進行列印");
      elAppealReply.focus();
      return;
    }

    const now = new Date();
    const rocYear = now.getFullYear() - 1911;
    const formattedDate = `中華民國 ${rocYear} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日`;

    elPrintDept.textContent = elMetaDept.value.trim() || "急診醫學部";
    elPrintDate.textContent = formattedDate;

    const caseNo = elMetaCase.value.trim();
    if (caseNo) {
      elPrintCase.textContent = caseNo;
      elPrintCaseWrap.classList.remove("hidden");
    } else {
      elPrintCaseWrap.classList.add("hidden");
    }

    elPrintItem.textContent = elDeniedItem.value.trim() || "詳如申覆內文";

    const reason = elDenialReason.value.trim();
    if (reason) {
      elPrintReason.textContent = reason;
      elPrintReasonWrap.classList.remove("hidden");
    } else {
      elPrintReasonWrap.classList.add("hidden");
    }

    // 列印時自動去除多餘 Markdown 星號，保持正式公文質感
    elPrintBody.textContent = stripMarkdown(replyText);
    elPrintDoctor.textContent = elMetaDoctor.value.trim();

    window.print();
  }

  /**
   * 更新 PDF 匯入狀態列
   */
  function setPdfStatus(message, type = "info") {
    if (!message) {
      elPdfStatus.textContent = "";
      elPdfStatus.className = "pdf-status hidden";
      return;
    }
    elPdfStatus.textContent = message;
    elPdfStatus.className = "pdf-status";
    if (type === "error") elPdfStatus.classList.add("is-error");
    if (type === "warn") elPdfStatus.classList.add("is-warn");
  }

  /**
   * 純本機使用內建 PDF.js 解析單一 PDF 檔案並依 Y 座標智慧還原換行
   * 採用同源 lib/pdf.worker.min.js，徹底解決 GitHub Pages 跨網域 Worker 被擋問題
   * @param {File} file
   * @param {(page: number, total: number) => void} onProgress
   * @returns {Promise<{ text: string, numPages: number }>}
   */
  async function extractTextFromPdf(file, onProgress) {
    if (!window.pdfjsLib) {
      throw new Error("PDF_LIB_MISSING");
    }

    const pdfjsLib = window.pdfjsLib;
    // 若頁面已透過 <script src="lib/pdf.worker.min.js"> 載入 window.pdfjsWorker，
    // PDF.js 可直接於主執行緒安全執行（相容 GitHub Pages、醫院防火牆與 file://）；
    // 否則退回同源相對路徑 workerSrc。
    if (!window.pdfjsWorker && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "./lib/pdf.worker.min.js";
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBytes = new Uint8Array(arrayBuffer);

    let pdf;
    try {
      // 優先啟用繁體中文 CMap 以支援醫院 HIS 常見 CID 中文字型
      pdf = await pdfjsLib.getDocument({
        data: rawBytes.slice(),
        cMapUrl: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/",
        cMapPacked: true,
        isEvalSupported: false,
      }).promise;
    } catch (firstErr) {
      if (firstErr && firstErr.name === "PasswordException") {
        throw firstErr;
      }
      // 若醫院網路封鎖外部 CDN CMap，自動改以純離線模式重新解析
      pdf = await pdfjsLib.getDocument({
        data: rawBytes.slice(),
        isEvalSupported: false,
      }).promise;
    }

    const pageTexts = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
      if (onProgress) onProgress(pageNum, pdf.numPages);
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      // 依 Y 座標變化智慧還原行結構，避免表格或病歷段落黏成單行
      let lines = [];
      let currentLine = "";
      let lastY = null;

      for (const item of textContent.items) {
        const str = item.str;
        if (str === undefined) continue;
        const y = item.transform ? Math.round(item.transform[5]) : null;

        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) {
            lines.push(currentLine.trimEnd());
          }
          currentLine = str;
        } else {
          if (currentLine && str && !currentLine.endsWith(" ") && !str.startsWith(" ")) {
            // 中文字相鄰不額外補空格；英數字相鄰補空格避免黏字
            const prevChar = currentLine.slice(-1);
            const nextChar = str[0];
            const isAsciiJoin = /[A-Za-z0-9.,:;)\]]/.test(prevChar) && /[A-Za-z0-9([]/.test(nextChar);
            currentLine += isAsciiJoin ? ` ${str}` : str;
          } else {
            currentLine += str;
          }
        }

        if (item.hasEOL) {
          if (currentLine.trim()) {
            lines.push(currentLine.trimEnd());
          }
          currentLine = "";
          lastY = null;
        } else if (y !== null) {
          lastY = y;
        }
      }

      if (currentLine.trim()) {
        lines.push(currentLine.trimEnd());
      }

      const cleanedPage = lines.join("\n").trim();
      if (cleanedPage) {
        pageTexts.push(cleanedPage);
      }
    }

    return {
      text: pageTexts.join("\n\n"),
      numPages: pdf.numPages,
    };
  }

  /**
   * 處理使用者選取或拖曳進來的 PDF 檔案（支援多檔）
   * @param {FileList | File[]} fileList
   */
  async function handlePdfFiles(fileList) {
    const files = Array.from(fileList || []).filter(
      (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
    );

    if (files.length === 0) {
      showToast("⚠️ 請選擇副檔名為 .pdf 的檔案");
      return;
    }

    if (!window.pdfjsLib) {
      setPdfStatus(
        "❌ PDF 解析引擎尚未載入（可能為離線或醫院網路封鎖 CDN），請改用複製貼上病歷文字。",
        "error"
      );
      showToast("❌ 無法載入 PDF 解析元件，請直接複製貼上文字");
      return;
    }

    let totalPagesImported = 0;
    let importedFilesCount = 0;
    const scannedFiles = [];
    const extractedBlocks = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setPdfStatus(`⏳ 正在本機解析「${file.name}」(${i + 1}/${files.length})...`);

        const { text, numPages } = await extractTextFromPdf(file, (p, total) => {
          setPdfStatus(`⏳ 正在本機解析「${file.name}」第 ${p}/${total} 頁...`);
        });

        if (!text || text.replace(/\s+/g, "").length < 10) {
          scannedFiles.push(file.name);
        } else {
          const header = files.length > 1 ? `=== 匯入檔案：${file.name}（共 ${numPages} 頁）===\n` : "";
          extractedBlocks.push(`${header}${text}`);
          totalPagesImported += numPages;
          importedFilesCount += 1;
        }
      }

      if (extractedBlocks.length > 0) {
        const existing = elClinicalNote.value.trim();
        let combined = extractedBlocks.join("\n\n");
        let redactedCount = 0;

        // 若已勾選自動去識別化，匯入 PDF 時直接就地遮罩個資（保留年齡與性別），畫面立即呈現去識別化結果
        if (elOptRedact.checked) {
          const result = redactPHI(combined);
          combined = result.text;
          redactedCount = result.count;
        }

        elClinicalNote.value = existing ? `${existing}\n\n${combined}` : combined;
        buildPrompt();

        if (redactedCount > 0) {
          elRedactStatus.textContent = `🛡️ 已於匯入時直接遮罩 ${redactedCount} 項個資（保留年齡與性別）`;
          elRedactStatus.className = "status-badge status-safe";
        }
      }

      if (scannedFiles.length > 0 && importedFilesCount === 0) {
        setPdfStatus(
          `⚠️「${scannedFiles.join("、")}」偵測不到可選取文字（可能為掃描圖片型 PDF），請改由 HIS 匯出文字型 PDF 或直接複製貼上。`,
          "warn"
        );
        showToast("⚠️ 掃描圖片型 PDF 無法直接擷取文字");
      } else if (scannedFiles.length > 0) {
        setPdfStatus(
          `✅ 已匯入 ${importedFilesCount} 份 PDF（共 ${totalPagesImported} 頁）並自動去識別化；另 ${scannedFiles.length} 份為圖片型 PDF 未擷取文字。`,
          "warn"
        );
        showToast(`✅ 已匯入 ${importedFilesCount} 份 PDF 病歷`);
      } else {
        setPdfStatus(
          `✅ 已於本機完成匯入 ${importedFilesCount} 份 PDF（共 ${totalPagesImported} 頁），並已自動套用個資去識別化！`
        );
        showToast(`✅ 成功匯入 ${totalPagesImported} 頁 PDF 病歷！`);
      }
    } catch (err) {
      if (err && err.name === "PasswordException") {
        setPdfStatus("❌ 此 PDF 設有密碼保護，請先解除密碼後再匯入。", "error");
        showToast("❌ PDF 有密碼保護，無法解析");
      } else {
        console.error("PDF parse error:", err);
        setPdfStatus("❌ PDF 解析失敗，請確認檔案未損毀，或直接從 PDF 複製文字貼上。", "error");
        showToast("❌ PDF 解析失敗，請改用複製貼上");
      }
    } finally {
      // 解析後立刻清空 file input，避免留存檔案參照
      elPdfFileInput.value = "";
    }
  }

  /**
   * 一鍵清除全部病歷、項目與申覆文（公用電腦離開前防護）
   */
  function handleClearAll() {
    const hasContent =
      elDeniedItem.value.trim() ||
      elDenialReason.value.trim() ||
      elClinicalNote.value.trim() ||
      elAppealReply.value.trim();

    if (hasContent && !window.confirm("確定要立即清除所有病歷、核刪項目與申覆內容嗎？")) {
      return;
    }

    elDeniedItem.value = "";
    elDenialReason.value = "";
    elClinicalNote.value = "";
    elAppealReply.value = "";
    elMetaCase.value = "";
    elMetaDoctor.value = "";
    elPdfFileInput.value = "";
    setPdfStatus("");
    elPreviewBox.classList.add("hidden");
    elBtnTogglePreview.textContent = "👁️ 檢視遮罩結果";

    buildPrompt();
    updateReplyCount();
    showToast("🧹 已徹底清除全部病歷與申覆資料！");
  }

  /**
   * 載入急診範例病歷（含模擬個資，方便測試自動遮罩與 Prompt 生成）
   */
  function loadSampleCase() {
    elDeniedItem.value = "Chest CT Angiography (胸主動脈／肺動脈血管攝影 CT) 及 D-dimer";
    elDenialReason.value = "影像檢查結果為陰性，疑似非必要之高階影像檢查";
    elClinicalNote.value = [
      "姓名：王大明  性別：男  年齡：68歲  身分證字號：A123456789  病歷號：88765432",
      "出生日期：1958/05/12  聯絡電話：0912-345-678",
      "68 y/o male, history of HTN, DM, recent knee arthroscopy 10 days ago.",
      "CC: Sudden onset chest tightness and dyspnea for 2 hours.",
      "VS: T 36.8°C, HR 114 bpm, RR 24/min, BP 162/94 mmHg, SpO2 93% under room air.",
      "PE: Alert, mild tachypnea, bilateral breathing sound clear, mild right calf tenderness and swelling (+1).",
      "EKG: Sinus tachycardia, no significant ST-T elevation.",
      "Lab: WBC 9,800/uL, Hb 13.2 g/dL, Cr 1.0 mg/dL, hs-Troponin I: 8.5 ng/L (negative), D-dimer: 2,450 ng/mL FEU (elevated).",
      "CXR: No active lung lesion or pneumothorax.",
      "ED Course: Due to acute dyspnea, tachycardia, hypoxemia, recent orthopedic surgery within 4 weeks, and elevated D-dimer (Wells score for PE = 6.0, moderate-to-high probability), Chest CTA was arranged emergently to rule out acute pulmonary embolism and aortic dissection. CTA showed no definite filling defect in pulmonary arteries and no aortic dissection. Symptoms improved after supportive O2 therapy and analgesia.",
    ].join("\n");

    buildPrompt();
    elPreviewBox.classList.remove("hidden");
    elBtnTogglePreview.textContent = "🙈 隱藏遮罩結果";
    showToast("🧪 已載入急診範例病歷（注意上方已自動遮罩模擬個資）");
  }

  // ==========================================================
  // 事件監聽綁定
  // ==========================================================

  // 表單即時更新 Prompt
  const reactiveInputs = [
    elDeniedItem,
    elDenialReason,
    elToneStyle,
    elOutputFormat,
    elOptUrgency,
    elOptEbm,
    elOptHindsight,
    elOptNhi,
    elOptRedact,
    elClinicalNote,
  ];

  reactiveInputs.forEach((el) => {
    el.addEventListener("input", buildPrompt);
    el.addEventListener("change", buildPrompt);
  });

  // 確保在醫院各式瀏覽器右鍵貼上病歷時也必定即時觸發去識別化與 Prompt 更新
  elClinicalNote.addEventListener("paste", () => {
    setTimeout(buildPrompt, 0);
  });
  elClinicalNote.addEventListener("keyup", buildPrompt);

  // 一鍵直接就地遮罩上方病歷輸入框的個資（保留年齡與性別）
  elBtnApplyRedact.addEventListener("click", () => {
    const raw = elClinicalNote.value;
    if (!raw.trim()) {
      showToast("⚠️ 尚未輸入病歷內容");
      return;
    }
    const { text, count } = redactPHI(raw);
    if (count === 0) {
      showToast("✅ 目前病歷中未偵測到待遮罩個資（年齡與性別已保留）");
      return;
    }
    elClinicalNote.value = text;
    buildPrompt();
    elRedactStatus.textContent = `🛡️ 已就地遮罩 ${count} 項個資（保留年齡與性別）`;
    elRedactStatus.className = "status-badge status-safe";
    showToast(`🛡️ 已將病歷框內 ${count} 項個資直接遮罩（年齡與性別已保留）`);
  });

  // 快選「核刪項目」Chips
  document.querySelectorAll(".chip[data-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-item");
      const current = elDeniedItem.value.trim();
      if (!current) {
        elDeniedItem.value = val;
      } else if (!current.includes(val)) {
        elDeniedItem.value = `${current}、${val}`;
      }
      buildPrompt();
      elDeniedItem.focus();
    });
  });

  // 快選「核刪理由」Chips
  document.querySelectorAll(".chip[data-reason]").forEach((btn) => {
    btn.addEventListener("click", () => {
      elDenialReason.value = btn.getAttribute("data-reason");
      buildPrompt();
      elDenialReason.focus();
    });
  });

  // 切換去識別化預覽
  elBtnTogglePreview.addEventListener("click", () => {
    const isHidden = elPreviewBox.classList.toggle("hidden");
    elBtnTogglePreview.textContent = isHidden ? "👁️ 檢視遮罩結果" : "🙈 隱藏遮罩結果";
  });

  // 一鍵複製 Prompt
  elBtnCopyPrompt.addEventListener("click", () => {
    if (!elClinicalNote.value.trim()) {
      showToast("⚠️ 尚未貼上急診病歷，請先在步驟 1B 貼上病歷內容");
      elClinicalNote.focus();
      return;
    }
    copyToClipboard(
      elPromptOutput.value,
      "✅ 已複製完整專家 Prompt！請直接貼給 Gemini / ChatGPT"
    );
  });

  // Step 3 申覆文字數更新
  elAppealReply.addEventListener("input", updateReplyCount);

  // 一鍵清除 Markdown 符號
  elBtnCleanMd.addEventListener("click", () => {
    if (!elAppealReply.value.trim()) {
      showToast("⚠️ 請先貼上 AI 產出的申覆文");
      return;
    }
    elAppealReply.value = stripMarkdown(elAppealReply.value);
    updateReplyCount();
    showToast("✨ 已清除 Markdown 符號，轉為乾淨純文字");
  });

  // 一鍵複製申覆純文字（貼回醫院系統）
  elBtnCopyReply.addEventListener("click", () => {
    const cleaned = stripMarkdown(elAppealReply.value);
    copyToClipboard(cleaned, "✅ 已複製乾淨純文字！可直接貼入醫院申覆系統");
  });

  // 一鍵列印 A4
  elBtnPrint.addEventListener("click", handlePrint);

  // 一鍵清除全部資料
  elBtnClearAll.addEventListener("click", handleClearAll);

  // PDF 本機匯入（點選、鍵盤與拖曳）
  elPdfDropzone.addEventListener("click", () => {
    elPdfFileInput.click();
  });

  elPdfDropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      elPdfFileInput.click();
    }
  });

  elPdfFileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handlePdfFiles(e.target.files);
    }
  });

  ["dragenter", "dragover"].forEach((evtName) => {
    elPdfDropzone.addEventListener(evtName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      elPdfDropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((evtName) => {
    elPdfDropzone.addEventListener(evtName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      elPdfDropzone.classList.remove("dragover");
    });
  });

  elPdfDropzone.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handlePdfFiles(e.dataTransfer.files);
    }
  });

  // 載入範例病歷
  elBtnLoadSample.addEventListener("click", loadSampleCase);

  // 初始化
  buildPrompt();
  updateReplyCount();
})();
