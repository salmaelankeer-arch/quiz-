/* ===== بنك أسئلة البرمجة والذكاء الاصطناعي =====
   الأسئلة بتتحمّل من ملف questions.json جنب الملفات دي.
   شكل الملف:
   {
     "meta": { "title": "...", "chapters": { "1": "اسم الفصل", ... } },
     "questions": [
       { "id": 1, "chapter": 1, "page": 11, "question": "نص السؤال",
         "options": ["اختيار ١", "اختيار ٢", "اختيار ٣", "اختيار ٤"],
         "answer": 1 }   // answer = ترتيب الإجابة الصح في الاختيارات، يبدأ من 0
     ]
   }
*/

(function () {
  "use strict";

  var AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  var LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

  var SVG = {
    check: '<svg class="ico" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6.5L9.2 17.3 4 12.1"/></svg>',
    cross: '<svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    book: '<svg class="ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5h6a2 2 0 0 1 2 2v13a1.6 1.6 0 0 0-1.6-1.6H4z"/><path d="M20 4.5h-6a2 2 0 0 0-2 2v13a1.6 1.6 0 0 1 1.6-1.6H20z"/></svg>'
  };

  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }

  var state = {
    all: [],
    meta: {},
    chapters: {},      // {1: "اسم الفصل"}
    selectedChapter: "all",
    queue: [],
    index: 0,
    correct: 0,
    answers: [],       // {q, chosen, isCorrect}
    answered: false,
    reviewMode: false
  };

  // ===== عناصر الصفحة =====
  var el = {
    screens: {
      start: document.getElementById("screen-start"),
      quiz: document.getElementById("screen-quiz"),
      end: document.getElementById("screen-end")
    },
    chips: document.getElementById("chapter-chips"),
    startHint: document.getElementById("start-hint"),
    loadError: document.getElementById("load-error"),
    btnStart: document.getElementById("btn-start"),
    shuffleQ: document.getElementById("shuffle-q"),
    shuffleO: document.getElementById("shuffle-o"),
    counter: document.getElementById("q-counter"),
    scoreLive: document.getElementById("score-live"),
    bar: document.getElementById("bar-fill"),
    progressbar: document.getElementById("progressbar"),
    qTag: document.getElementById("q-tag"),
    qText: document.getElementById("q-text"),
    options: document.getElementById("options"),
    feedback: document.getElementById("feedback"),
    btnNext: document.getElementById("btn-next"),
    btnQuit: document.getElementById("btn-quit"),
    resultRing: document.getElementById("result-ring"),
    resultPercent: document.getElementById("result-percent"),
    resultTitle: document.getElementById("result-title"),
    resultLine: document.getElementById("result-line"),
    wrongCard: document.getElementById("wrong-card"),
    wrongList: document.getElementById("wrong-list"),
    btnReviewWrong: document.getElementById("btn-review-wrong"),
    btnRestart: document.getElementById("btn-restart"),
    footerNote: document.getElementById("footer-note"),
    appTitle: document.getElementById("app-title"),
    appSub: document.getElementById("app-sub")
  };

  // ===== أدوات =====
  function show(name) {
    Object.keys(el.screens).forEach(function (k) {
      el.screens[k].classList.toggle("is-active", k === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function chapterLabel(ch) {
    return state.chapters[String(ch)] || ("الفصل " + ar(ch));
  }

  function chapterShort(ch) {
    return "ف" + ar(ch);
  }

  // ===== تحميل الأسئلة =====
  function loadQuestions() {
    fetch("questions.json", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        var list = Array.isArray(data) ? data : (data.questions || []);
        if (!list.length) throw new Error("الملف فاضي");

        state.all = list.map(function (q, i) {
          return {
            id: q.id != null ? q.id : i + 1,
            chapter: q.chapter != null ? q.chapter : 1,
            page: q.page,
            question: q.question,
            options: (q.options || []).slice(),
            answer: typeof q.answer === "number" ? q.answer : 0
          };
        }).filter(function (q) {
          return q.question && q.options.length >= 2;
        });

        state.meta = data.meta || {};
        state.chapters = state.meta.chapters || {};
        if (!Object.keys(state.chapters).length) {
          state.all.forEach(function (q) {
            state.chapters[String(q.chapter)] = "الفصل " + ar(q.chapter);
          });
        }

        if (state.meta.title) {
          document.title = state.meta.title;
          if (el.appTitle) el.appTitle.textContent = state.meta.title;
        }
        if (state.meta.subtitle) {
          if (el.appSub) el.appSub.textContent = state.meta.subtitle;
          el.footerNote.textContent = state.meta.subtitle;
        }

        buildChips();
        el.btnStart.disabled = false;
        updateStartHint();
      })
      .catch(function (err) {
        el.btnStart.disabled = true;
        el.loadError.hidden = false;
        el.loadError.innerHTML =
          "مش قادر أحمّل ملف <b>questions.json</b>. لو بتفتحي الملف بالدبل كليك، المتصفح بيمنع التحميل. " +
          "شغّلي الموقع من Live Server في VS Code أو من استضافة، واتأكدي إن الملف في نفس فولدر index.html.<br>" +
          "<span style='font-size:12px;opacity:.75'>(" + String(err.message || err) + ")</span>";
      });
  }

  // ===== شرائح الفصول =====
  function buildChips() {
    var counts = { all: state.all.length };
    state.all.forEach(function (q) {
      counts[q.chapter] = (counts[q.chapter] || 0) + 1;
    });

    var keys = Object.keys(state.chapters).sort(function (a, b) { return a - b; });
    var html = "";

    html += chipHTML("all", "كل الفصول", counts.all);

    keys.forEach(function (k) {
      if (!counts[k]) return;
      html += chipHTML(k, chapterLabel(k), counts[k]);
    });

    el.chips.innerHTML = html;

    Array.prototype.forEach.call(el.chips.querySelectorAll(".chip"), function (btn) {
      btn.addEventListener("click", function () {
        state.selectedChapter = btn.dataset.ch;
        Array.prototype.forEach.call(el.chips.querySelectorAll(".chip"), function (b) {
          b.classList.toggle("is-selected", b === btn);
        });
        updateStartHint();
      });
    });

    var first = el.chips.querySelector('.chip[data-ch="all"]');
    if (first) first.classList.add("is-selected");
  }

  function chipHTML(value, label, count) {
    return '<button type="button" class="chip" data-ch="' + value + '">' +
      "<span>" + label + "</span>" +
      '<span class="chip-count">' + ar(count || 0) + "</span>" +
      "</button>";
  }

  function updateStartHint() {
    var n = state.selectedChapter === "all"
      ? state.all.length
      : state.all.filter(function (q) { return String(q.chapter) === String(state.selectedChapter); }).length;
    el.startHint.textContent = "عدد الأسئلة: " + ar(n);
  }

  // ===== بدء الاختبار =====
  function startQuiz(list) {
    var questions = list;

    if (!questions) {
      questions = state.selectedChapter === "all"
        ? state.all.slice()
        : state.all.filter(function (q) { return String(q.chapter) === String(state.selectedChapter); });
    }

    if (!questions.length) return;

    state.reviewMode = !!list;
    state.queue = (el.shuffleQ.checked && !list) ? shuffle(questions) : questions.slice();
    state.index = 0;
    state.correct = 0;
    state.answers = [];

    show("quiz");
    renderQuestion();
  }

  function renderQuestion() {
    var q = state.queue[state.index];
    if (!q) return finish();

    state.answered = false;

    el.counter.textContent = "سؤال " + ar(state.index + 1) + " من " + ar(state.queue.length);
    el.scoreLive.textContent = "صح " + ar(state.correct);
    setProgress(state.index / state.queue.length);

    el.qTag.innerHTML = '<span class="tag">' + chapterLabel(q.chapter) + "</span>";

    el.qText.textContent = q.question;

    // ترتيب الاختيارات
    var opts = q.options.map(function (text, i) {
      return { text: text, correct: i === q.answer };
    });
    if (el.shuffleO.checked) opts = shuffle(opts);
    q._shown = opts;

    el.options.innerHTML = "";
    opts.forEach(function (opt, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.innerHTML = '<span class="letter">' + LETTERS[i] + "</span><span>" + escapeHTML(opt.text) + "</span>";
      b.addEventListener("click", function () { choose(i, b); });
      el.options.appendChild(b);
    });

    el.feedback.hidden = true;
    el.feedback.className = "feedback";
    el.feedback.innerHTML = "";
    el.btnNext.hidden = true;
  }

  function choose(i, btn) {
    if (state.answered) return;
    state.answered = true;

    var q = state.queue[state.index];
    var opts = q._shown;
    var chosen = opts[i];
    var correctIndex = opts.findIndex(function (o) { return o.correct; });

    var buttons = el.options.querySelectorAll(".opt");
    Array.prototype.forEach.call(buttons, function (b, bi) {
      b.disabled = true;
      if (bi === correctIndex) b.classList.add("is-correct");
      else if (bi === i) b.classList.add("is-wrong");
      else b.classList.add("dim");
    });

    var isCorrect = !!chosen.correct;
    if (isCorrect) state.correct++;

    state.answers.push({ q: q, chosen: chosen.text, isCorrect: isCorrect });

    el.scoreLive.textContent = "صح " + ar(state.correct);

    var pageChip = q.page
      ? '<span class="fb-page">' + SVG.book + "ص " + ar(q.page) + "</span>"
      : "";

    el.feedback.className = "feedback " + (isCorrect ? "good" : "bad");
    el.feedback.innerHTML = isCorrect
      ? '<span class="fb-title">' + SVG.check + "إجابة صح</span>" + pageChip
      : '<span class="fb-title">' + SVG.cross + "إجابة غلط</span>" +
        '<p class="fb-answer">الإجابة الصح: <b>' + escapeHTML(opts[correctIndex].text) + "</b></p>" +
        pageChip;
    el.feedback.hidden = false;

    el.btnNext.hidden = false;
    el.btnNext.textContent = (state.index === state.queue.length - 1) ? "شوف النتيجة" : "السؤال التالي";
    el.btnNext.focus({ preventScroll: true });
  }

  function setProgress(ratio) {
    var pct = Math.max(0, Math.min(1, ratio)) * 100;
    el.bar.style.width = pct + "%";
    el.progressbar.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function next() {
    if (!state.answered) return;
    if (state.index >= state.queue.length - 1) { finish(); return; }
    state.index++;
    renderQuestion();
  }

  // ===== النتيجة =====
  function finish() {
    var total = state.answers.length;
    if (!total) { show("start"); return; }

    var percent = Math.round((state.correct / total) * 100);

    el.resultPercent.textContent = ar(percent) + "٪";
    el.resultRing.style.background =
      "conic-gradient(var(--primary) " + (percent * 3.6) + "deg, rgba(255,255,255,.2) 0deg)";

    var title;
    if (percent >= 90) title = "ممتاز، جاهزة للامتحان";
    else if (percent >= 75) title = "حلو جداً، باقي شوية";
    else if (percent >= 50) title = "محتاجة مراجعة";
    else title = "راجعي الفصل تاني";

    el.resultTitle.textContent = title;
    el.resultLine.innerHTML = "جاوبتي صح <b>" + ar(state.correct) + "</b> من <b>" + ar(total) +
      "</b> · " + ar(total - state.correct) + " غلط";

    // تفصيل بالفصول
    var byCh = {};
    state.answers.forEach(function (a) {
      var k = a.q.chapter;
      byCh[k] = byCh[k] || { ok: 0, all: 0 };
      byCh[k].all++;
      if (a.isCorrect) byCh[k].ok++;
    });
    var keys = Object.keys(byCh).sort(function (a, b) { return a - b; });
    if (keys.length > 1) {
      var parts = keys.map(function (k) {
        return chapterShort(k) + ": " + ar(byCh[k].ok) + " من " + ar(byCh[k].all);
      });
      el.resultLine.innerHTML += '<br><span style="font-size:13.5px">' +
        parts.join(" · ") + "</span>";
    }

    // الأخطاء
    var wrong = state.answers.filter(function (a) { return !a.isCorrect; });
    if (wrong.length) {
      el.wrongCard.hidden = false;
      el.wrongList.innerHTML = wrong.map(function (a, i) {
        var q = a.q;
        var correctText = q._shown
          ? (q._shown.find(function (o) { return o.correct; }) || {}).text
          : q.options[q.answer];
        return '<div class="wrong-item">' +
          '<p class="wi-q">' + ar(i + 1) + ". " + escapeHTML(q.question) + "</p>" +
          '<p class="wi-a">' + SVG.check + "<span>" + escapeHTML(correctText || "") + "</span>" +
          (q.page ? '<span class="wi-page">ص ' + ar(q.page) + "</span>" : "") +
          "</p></div>";
      }).join("");
      el.btnReviewWrong.hidden = false;
      el.btnReviewWrong.dataset.count = wrong.length;
      el.btnReviewWrong.textContent = "حلّي الأخطاء تاني (" + ar(wrong.length) + ")";
      el._wrongList = wrong.map(function (a) { return a.q; });
    } else {
      el.wrongCard.hidden = true;
      el.btnReviewWrong.hidden = true;
      el._wrongList = [];
    }

    setProgress(1);
    show("end");
  }

  function escapeHTML(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ===== الأحداث =====
  el.btnStart.addEventListener("click", function () { startQuiz(null); });

  el.btnNext.addEventListener("click", next);

  el.btnQuit.addEventListener("click", function () {
    if (state.answers.length) finish();
    else show("start");
  });

  el.btnRestart.addEventListener("click", function () {
    state.answers = [];
    state.correct = 0;
    show("start");
  });

  el.btnReviewWrong.addEventListener("click", function () {
    var list = el._wrongList || [];
    if (!list.length) return;
    // نبدأ من نفس الأسئلة اللي غلطت فيها
    var questions = list.map(function (q) {
      return {
        id: q.id, chapter: q.chapter, page: q.page,
        question: q.question, options: q.options.slice(), answer: q.answer
      };
    });
    startQuiz(questions);
  });

  document.addEventListener("keydown", function (e) {
    if (!el.screens.quiz.classList.contains("is-active")) return;

    if (e.key >= "1" && e.key <= "6") {
      var idx = +e.key - 1;
      var btns = el.options.querySelectorAll(".opt");
      if (btns[idx] && !btns[idx].disabled) btns[idx].click();
    } else if (e.key === "Enter" || e.key === " ") {
      if (!el.btnNext.hidden) { e.preventDefault(); next(); }
    }
  });

  loadQuestions();
})();
