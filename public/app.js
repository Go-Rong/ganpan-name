(function () {
  var $ = function (id) { return document.getElementById(id); };
  var num = function (n) { return n.toLocaleString("ko-KR"); };
  var state = { a: null, b: null, asking: false }, ticket = 0;

  // 글자는 항상 textContent로 넣는다
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "on") n.addEventListener("click", attrs.on); else if (k === "style") n.style.cssText = attrs.style; else n.setAttribute(k, attrs[k]);
    });
    [].concat(kids == null ? [] : kids).forEach(function (c) { n.append(c); });
    return n;
  }
  function btn(text, on, cls) { return el("button", { type: "button", class: cls || "", on: on }, text); }

  // ---- 자료: 첫 글자에 맞는 파일만 받는다 (더블클릭으로 열어도 되도록 script로 읽는다)
  var shards = {}, waiting = {};
  window.SHARD = function (i, data) { shards[i] = data; };
  function lookup(name) {
    var i = Logic.shardOf(name, META.shards);
    if (!waiting[i]) waiting[i] = new Promise(function (ok, no) {
      var s = el("script", { src: "data/" + i + ".js" });
      s.onload = function () { shards[i] ? ok() : no(); };
      s.onerror = function () { delete waiting[i]; s.remove(); no(); };
      document.head.append(s);
    });
    return waiting[i].then(function () {
      return Logic.unpack(name, Object.prototype.hasOwnProperty.call(shards[i], name) ? shards[i][name] : null, META);
    });
  }

  // ---- 결과
  function bars(rows) {
    var max = rows[0].count;
    return el("ul", { class: "bars" }, rows.map(function (r) {
      return el("li", {}, [el("div", {}, [el("span", {}, r.name), el("span", {}, num(r.count) + "곳")]), el("i", { "aria-hidden": "true", style: "--w:" + r.count / max * 100 + "%" })]);
    }));
  }
  function street(shops, ghost) {
    return el("ul", { class: "street", "aria-label": ghost ? "상상으로 걸어 본 간판" : "실제 간판" }, shops.map(function (s, i) {
      return el("li", {}, [el("b", { class: "s" + (i + shops[0].shop.charCodeAt(1)) % 6 + (ghost ? " ghost" : "") }, s.shop), el("span", {}, ghost ? "상상 간판" : s.sido + ", " + s.cat)]);
    }));
  }
  function placeText(d) {
    var p = Logic.place(d.name, d.n, META.rank);
    return p.listed ? "흔한 이름 " + p.of + "개 중 " + p.at + "위예요." : "흔한 이름 " + p.of + "개와 겨루면 " + p.at + "위쯤이에요.";
  }
  function sayTaste(d) {
    if (d.taste) return Logic.josa(d.name, "은", "는") + " " + d.taste.name + " 체질! 이 이름으로 " + d.taste.name + "을(를) 여는 비율이 전국 평균의 " + d.taste.ratio + "배예요.";
    return "가장 많은 업종은 " + d.cats[0].name + "예요.";
  }
  function fixJosa(s) { return s.replace(/([가-힣])을\(를\)/, function (_, c) { return Logic.josa(c, "을", "를"); }).replace(/([가-힣])예요\.$/, function (m, c) { return c === "배" || c === "위" ? m : Logic.josa(c, "이에요.", "예요."); }); }

  function renderOne(d) {
    var msg = el("p", { class: "note", role: "status" });
    var foot = el("div", { class: "row" }, [btn("친구 이름과 대결하기", ask, "main-btn"), btn("간판 이미지 저장", function () { saveCard(d, msg); }), btn("링크 복사", function () { copyLink(msg); })]);
    if (!d.n) {
      $("result").replaceChildren(el("p", { class: "count" }, [el("em", {}, d.name), " 간판은 아직 없어요"]),
        el("p", { class: "say" }, "전국 간판 " + num(META.shops) + "개 중에 하나도 없는 이름이에요. 첫 번째 간판을 걸어 볼까요?"),
        street([d.name + "네 분식", d.name + "상회", "카페 " + d.name].map(function (s) { return { shop: s }; }), true), foot, msg);
      return;
    }
    $("result").replaceChildren.apply($("result"), [
      el("p", { class: "count" }, [el("em", {}, d.name), " 간판은 전국에 ", el("em", {}, num(d.n) + "곳")]),
      el("p", { class: "say" }, fixJosa(sayTaste(d))), el("p", { class: "say" }, placeText(d)),
      d.shops.length ? street(d.shops) : "",
      el("div", { class: "two" }, [el("section", {}, [el("h2", {}, "많이 하는 장사"), bars(d.cats)]), el("section", {}, [el("h2", {}, "많이 모인 곳"), bars(d.sidos)])]),
      foot, msg, el("p", { class: "note" }, "간판 글자만 보고 찾아서, 사장님 이름이 아니거나 다른 뜻으로 쓴 간판도 섞여 있어요."),
    ]);
  }
  function renderVs(a, b) {
    var msg = el("p", { class: "note", role: "status" });
    var head = a.n === b.n ? ["둘 다 " + num(a.n) + "곳, 비겼어요!"] : [el("em", {}, (a.n > b.n ? a : b).name), " 간판 승리!"];
    var side = function (d, o) {
      return el("div", d.n > o.n ? { class: "win" } : {}, [el("strong", {}, d.name), el("p", {}, "간판 " + num(d.n) + "곳"),
        el("p", {}, d.taste ? d.taste.name + " 체질" : d.n ? "주로 " + d.cats[0].name : "아직 간판이 없어요")]);
    };
    $("result").replaceChildren(el("p", { class: "count" }, head), el("div", { class: "duel" }, [side(a, b), side(b, a)]),
      street([].concat.apply([], [a, b].map(function (d) { return d.shops.slice(0, 3); }))),
      el("div", { class: "row" }, [btn("다른 이름과 대결", ask, "main-btn"), btn(a.name + " 결과 보기", function () { go(a.name); }), btn("링크 복사", function () { copyLink(msg); })]), msg);
    if (!a.shops.length && !b.shops.length) document.querySelector(".street").remove();
  }
  function ask() { state.asking = true; head(); $("name").value = ""; window.scrollTo(0, 0); $("name").focus(); }
  function head() {
    $("q").textContent = state.asking ? Logic.josa(state.a, "과", "와") + " 겨룰 이름은?" : state.a ? "다른 이름 찾기" : "내 이름 간판, 전국에 몇 개나 있을까?";
    document.body.classList.toggle("found", !!state.a);
  }

  function go(a, b) { state.a = a || null; state.b = b || null; state.asking = false; render(true); }
  function render(push) {
    var mine = ++ticket, names = [state.a, state.b].filter(Boolean);
    head(); $("help").textContent = ""; $("name").value = "";
    var h = names.length ? "#" + names.join(",") : "";
    if (push && decodeURIComponent(location.hash) !== h) history.pushState(null, "", h || location.pathname + location.search);
    document.title = (names.length ? names.join(" 대 ") + " | " : "") + "내 이름 간판 찾기";
    Array.prototype.forEach.call(document.querySelectorAll("#ranklist button"), function (b) { if (names.indexOf(b.dataset.name) >= 0) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    if (!names.length) { $("result").replaceChildren(); return; }
    Promise.all(names.map(lookup)).then(function (r) {
      if (mine !== ticket) return;
      if (r[1]) renderVs(r[0], r[1]); else renderOne(r[0]);
      if (push) window.scrollTo(0, 0);
    }, function () { if (mine === ticket) { $("result").replaceChildren(); $("help").textContent = "간판 자료를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 찾아 주세요."; } });
  }

  $("ask").addEventListener("submit", function (e) {
    e.preventDefault();
    var p = Logic.parse($("name").value);
    if (p.error) { $("help").textContent = p.error; $("name").focus(); return; }
    if (state.asking && p.name === state.a) { $("help").textContent = "같은 이름이에요. 다른 이름을 적어 주세요."; return; }
    $("name").blur();
    if (state.asking) go(state.a, p.name); else go(p.name);
    if (p.cut) $("help").textContent = "성은 빼고 '" + p.name + "' 이름으로 찾았어요.";
  });

  // ---- 순위
  var shownRank = 20;
  function drawRank() {
    $("ranklist").replaceChildren.apply($("ranklist"), META.rank.slice(0, shownRank).map(function (r, i) {
      var b = el("button", { type: "button", "data-name": r[0], on: function () { if (state.asking && r[0] !== state.a) go(state.a, r[0]); else go(r[0]); } }, [el("small", {}, i + 1 + "위"), r[0], el("small", {}, num(r[1]))]);
      if (r[0] === state.a || r[0] === state.b) b.setAttribute("aria-current", "true");
      return el("li", {}, b);
    }));
    $("more").hidden = shownRank >= META.rank.length;
  }
  $("more").addEventListener("click", function () { shownRank += 60; drawRank(); });

  // ---- 공유
  function copyLink(msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(
      function () { msg.textContent = "링크를 복사했어요."; }, function () { msg.textContent = "복사하지 못했어요. 주소창의 주소를 복사해 주세요."; });
  }
  function drawCard(d) {
    var c = el("canvas", { width: 1080, height: 1080 }), g = c.getContext("2d"), body = '"Noto Sans KR","Malgun Gothic",sans-serif', sign = '"Do Hyeon","Malgun Gothic",sans-serif';
    g.fillStyle = "#141d2e"; g.fillRect(0, 0, 1080, 1080);
    g.fillStyle = "#0c1320"; g.fillRect(250, 90, 14, 80); g.fillRect(816, 90, 14, 80);
    g.shadowColor = "rgba(255,233,168,.5)"; g.shadowBlur = 90; g.fillStyle = "#ffe9a8"; g.fillRect(90, 160, 900, 400); g.shadowBlur = 0;
    g.strokeStyle = "#1b2333"; g.lineWidth = 8; g.strokeRect(116, 186, 848, 348);
    g.textAlign = "center"; g.fillStyle = "#1b2333"; g.font = "400 260px " + sign; g.fillText(d.name, 540, 455, 800);
    g.fillStyle = "#ffe9a8"; g.font = "400 84px " + sign; g.fillText(d.n ? "전국에 " + num(d.n) + "곳" : "아직 전국에 없는 간판", 540, 725, 940);
    g.fillStyle = "#f4efe3"; g.font = "500 46px " + body;
    g.fillText(!d.n ? "첫 번째 간판의 주인공이 될 이름" : d.taste ? d.taste.name + " 체질, 전국 평균의 " + d.taste.ratio + "배" : "주로 " + d.cats[0].name, 540, 815, 940);
    if (d.n) g.fillText("가장 많이 모인 곳은 " + d.sidos[0].name, 540, 885, 940);
    g.fillStyle = "#aeb8c9"; g.font = "400 27px " + body; g.fillText("내 이름 간판 찾기 | 소상공인시장진흥공단 상가정보, " + META.asOf, 540, 1015);
    return c;
  }
  function saveCard(d, msg) {
    Promise.all([document.fonts.load('260px "Do Hyeon"', d.name + "전국에곳아직없는간판"), document.fonts.load('46px "Noto Sans KR"', "체질")]).catch(function () {}).then(function () {
      drawCard(d).toBlob(function (blob) {
        if (!blob) { msg.textContent = "이미지를 만들지 못했어요. 화면을 캡처해 주세요."; return; }
        var url = URL.createObjectURL(blob);
        el("a", { href: url, download: d.name + "_간판.png" }).click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        msg.textContent = "간판 이미지를 저장했어요.";
      }, "image/png");
    });
  }

  function fromHash() { var n = Logic.parseHash(location.hash); state.a = n[0] || null; state.b = n[1] || null; state.asking = false; render(false); }
  $("home").addEventListener("click", function (e) { e.preventDefault(); go(); window.scrollTo(0, 0); });
  window.addEventListener("popstate", fromHash);
  $("foot").textContent = "소상공인시장진흥공단 상가(상권)정보(" + META.asOf + " 기준, 간판 " + num(META.shops) + "개)에서 찾았어요. 적은 이름은 어디에도 보내거나 저장하지 않아요. 순위는 흔한 이름 " + META.rank.length + "개만 비교했어요.";
  drawRank(); fromHash();
  window.__card = function (n) { return lookup(n).then(drawCard); };
})();
