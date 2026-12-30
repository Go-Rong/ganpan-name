// 화면 없이 테스트할 수 있는 계산만 모은다.
var Logic = (function () {
  var SUR = "김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허유남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용";
  var SUR2 = ["남궁", "황보", "제갈", "사공", "선우", "독고", "서문"];
  // 성을 떼고 두 글자 이름만 남긴다
  function parse(text) {
    var s = (text || "").normalize("NFC").replace(/\s/g, "");
    if (!s) return { error: "이름을 적어 주세요." };
    if (!/^[가-힣]+$/.test(s)) return { error: "한글 이름만 찾을 수 있어요." };
    if (s.length === 2) return { name: s };
    if (s.length === 3 && SUR.indexOf(s[0]) >= 0) return { name: s.slice(1), cut: s[0] };
    if (s.length === 4 && SUR2.indexOf(s.slice(0, 2)) >= 0) return { name: s.slice(2), cut: s.slice(0, 2) };
    return { error: "지금은 두 글자 이름만 찾을 수 있어요. 성을 빼고 적어 주세요." };
  }
  function shardOf(name, shards) { return name.charCodeAt(0) % shards; }
  function josa(word, withFinal, without) { return word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? withFinal : without); }
  function pairs(flat, names) { var out = []; for (var i = 0; i < flat.length; i += 2) out.push({ name: names[flat[i]], count: flat[i + 1] }); return out; }
  function unpack(name, raw, meta) {
    if (!raw) return { name: name, n: 0, cats: [], taste: null, sidos: [], shops: [] };
    return { name: name, n: raw[0], cats: pairs(raw[1], meta.cats), taste: raw[2] ? { name: meta.cats[raw[2][0]], count: raw[2][1], ratio: raw[2][2] } : null,
      sidos: pairs(raw[3], meta.sidos), shops: raw[4].map(function (s) { return { shop: s[0], cat: meta.cats[s[1]], sido: meta.sidos[s[2]] }; }) };
  }
  // 흔한 이름들 사이에서 몇 번째인지
  function place(name, n, rank) {
    var listed = rank.some(function (r) { return r[0] === name; });
    return { at: 1 + rank.filter(function (r) { return r[1] > n && r[0] !== name; }).length, of: rank.length, listed: listed };
  }
  function parseHash(hash) {
    var s = ""; try { s = decodeURIComponent((hash || "").slice(1)); } catch (e) { return []; }
    var names = s.normalize("NFC").split(",").filter(function (x) { return /^[가-힣]{2}$/.test(x); });
    return names[0] === names[1] ? names.slice(0, 1) : names.slice(0, 2);
  }
  return { parse: parse, shardOf: shardOf, josa: josa, unpack: unpack, place: place, parseHash: parseHash };
})();
if (typeof module !== "undefined") module.exports = Logic;
