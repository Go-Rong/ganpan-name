"""상가(상권)정보 zip에서 이름으로 시작하는 간판을 세어 public/data/ 아래 파일로 나눠 쓴다.
사용: python -I scripts/build.py 원본.zip"""
import csv, io, json, re, sys, time, zipfile
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from names import NAMES

SHARDS = 128      # 첫 글자의 유니코드 값을 이 수로 나눈 나머지가 파일 번호 (logic.js와 같아야 한다)
SHOW = 9          # 보여 줄 간판 수
SURNAMES = "김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허남심노하"
# 성+이름은 뒤에 이런 말이 붙거나 그대로 끝날 때만 센다 ("김영희헤어"는 세고 "한정식당"은 세지 않는다)
JOBS = ("헤어", "미용실", "내과", "외과", "치과", "피부과", "안과", "이비인후과", "소아", "산부인과", "정형외과", "의원", "한의원", "약국", "동물병원",
        "세무", "법무사", "변호사", "법률", "회계", "행정사", "노무사", "건축사", "공인중개", "부동산", "학원", "수학", "영어", "음악", "미술", "피아노",
        "국어", "과학", "논술", "태권도", "무용", "댄스", "필라테스", "요가", "네일", "뷰티", "에스테틱", "스튜디오", "사진", "갤러리", "공방", "디자인",
        "한복", "웨딩", "플라워", "베이커리", "제과", "커피", "식당", "국수", "김밥", "떡", "족발", "치킨", "막창", "곱창", "횟집", "초밥", "안경", "의상실", "양복", "메이크업", "명장", "정신")
# 둘째 글자가 업종의 첫 글자인 경우: "선미용실"은 선미가 아니라 '선 미용실'
SECOND = ("미용", "미장", "수학", "수산", "수선", "정육", "정비", "정형", "정식", "한의", "한식", "주점", "주유", "식당", "약국", "치과", "치킨", "안경", "안과",
          "세탁", "세무", "세차", "노래", "마트", "부동", "인테", "건축", "건설", "공인", "공방", "상회", "상사", "슈퍼", "호텔", "호프", "성형", "소아", "영어", "영수")
# 이름으로 시작하지만 다른 말인 경우
WORDS = ("정수기", "진수성찬", "만수무강", "지혜의", "지혜로", "유나이", "보라카이", "보라매", "보라색", "덕수궁", "지아이", "용호동", "성수동", "성수역", "성수점",
         "한결같", "지원센", "영수전문", "영수교", "수지침", "경희대", "우성아파트", "정상", "지하상가", "성우회", "수정과", "정화조", "정화환경", "상민속", "지유소")

EASY = {
    "백반/한정식": "밥집", "카페": "카페", "미용실": "미용실", "부동산 중개/대리업": "부동산", "경양식": "경양식집", "요리 주점": "술집", "일반 유흥 주점": "유흥주점",
    "생맥주 전문": "호프집", "국/탕/찌개류": "국밥·찌개집", "돼지고기 구이/찜": "돼지고깃집", "소고기 구이/찜": "소고깃집", "닭/오리고기 구이/찜": "닭·오리집", "국수/칼국수": "국숫집",
    "냉면/밀면": "냉면집", "횟집": "횟집", "해산물 구이/찜": "해산물집", "곱창 전골/구이": "곱창집", "족발/보쌈": "족발·보쌈집", "김밥/만두/분식": "분식집", "치킨": "치킨집", "피자": "피자집",
    "빵/도넛": "빵집", "떡/한과": "떡집", "버거": "버거집", "중국집": "중국집", "일식 회/초밥": "초밥집", "슈퍼마켓": "슈퍼", "편의점": "편의점", "정육점": "정육점", "채소/과일 소매업": "과일·채소 가게",
    "수산물 소매업": "생선 가게", "반찬/식료품 소매업": "반찬 가게", "건강보조식품 소매업": "건강식품점", "건어물/젓갈 소매업": "건어물 가게", "곡물/곡분 소매업": "쌀가게", "여성 의류 소매업": "여성 옷가게",
    "남성 의류 소매업": "남성 옷가게", "기타 의류 소매업": "옷가게", "유아용 의류 소매업": "아기 옷가게", "한복 소매업": "한복집", "침구류/커튼 소매업": "이불·커튼집", "의류/이불 수선업": "수선집", "화장품 소매업": "화장품 가게",
    "약국": "약국", "안경렌즈 소매업": "안경점", "시계/귀금속 소매업": "금은방", "핸드폰 소매업": "휴대폰 가게", "철물/공구 소매업": "철물점", "꽃집": "꽃집", "서점": "서점", "문구/회화용품 소매업": "문구점", "가구 소매업": "가구점",
    "자동차 정비소": "카센터", "자동차 세차장": "세차장", "자동차 부품 소매업": "자동차 부품점", "주유소": "주유소", "세탁소": "세탁소", "네일숍": "네일숍", "피부 관리실": "피부 관리실", "목욕탕/사우나": "목욕탕", "마사지/안마": "안마원",
    "입시·교과학원": "공부 학원", "음악학원": "음악 학원", "미술학원": "미술 학원", "태권도/무술학원": "태권도장", "외국어학원": "외국어 학원", "요가/필라테스 학원": "요가·필라테스", "노래방": "노래방", "PC방": "PC방", "당구장": "당구장",
    "헬스장": "헬스장", "골프 연습장": "골프 연습장", "펜션": "펜션", "여관/모텔": "모텔·여관", "세무사": "세무사 사무소", "변호사": "변호사 사무소", "법무사": "법무사 사무소", "공인노무사": "노무사 사무소", "건축 설계 및 관련 서비스업": "건축사 사무소",
    "인테리어 디자인업": "인테리어 가게", "경영 컨설팅업": "컨설팅 회사", "광고 대행업": "광고 회사", "사진촬영업": "사진관", "시각 디자인업": "디자인 회사", "동물병원": "동물병원", "치과의원": "치과", "한의원": "한의원", "내과/소아과 의원": "내과·소아과",
    "가전제품 수리업": "가전 수리점", "벽지/장판/마루 소매업": "장판·벽지 가게", "건축물 일반 청소업": "청소 업체", "여행사": "여행사", "애완동물/애완용품 소매업": "반려동물 용품점", "명함/간판/광고물 제작": "간판집", "구내식당": "구내식당", "독서실/스터디 카페": "독서실",
    "그 외 기타 상품 전문 소매업": "잡화점", "중고 상품 소매업": "중고 가게", "주방/가정용품 소매업": "그릇 가게", "운동용품 소매업": "운동용품점", "고용 알선업": "직업소개소", "임시/일용 인력 공급업": "인력 사무소", "전기용품/조명장치 소매업": "조명 가게",
}
# 이름 주인이 언짢을 수 있어 "체질"로는 말하지 않는 업종
NO_TASTE = ("일반 유흥 주점", "무도 유흥 주점", "마사지/안마", "여관/모텔", "장례식장", "화장터/묘지/납골당")
SHORT = {"경상북도": "경북", "경상남도": "경남", "충청북도": "충북", "충청남도": "충남", "전북특별자치도": "전북", "전남광주통합특별시": "전남광주"}


def easy(name):
    if name in EASY:
        return EASY[name]
    return re.sub(r"(소매업|서비스업|대여업|수리업|업)$", "", name).strip().replace("/", "·").replace("그 외 기타 ", "기타 ")


def names_in(shop, places):
    """간판에서 이름 후보를 뽑는다. {두 글자: 간판 맨 앞에 성 없이 나오면 True}"""
    out = {}
    for i, t in enumerate(re.findall("[가-힣]+", shop)):
        if len(t) < 2 or t.startswith(WORDS):
            continue
        key = t[:2]
        # 용인 수지구의 "수지○○"처럼 자기 동네 이름을 딴 간판은 뺀다
        second = t[1:].startswith(SECOND) and not t[1:].startswith("수산업")
        # "정수경스킨케어"는 정수가 아니라 성+이름(정+수경)이다
        whole = t[0] in SURNAMES and t[3:].startswith(JOBS + ("스킨",)) and not t[2:].startswith(JOBS) and t[2] not in "네이"
        if not second and not whole and not any(p.startswith(key) for p in places):
            out[key] = out.get(key, False) or i == 0
        if len(t) >= 3 and t[0] in SURNAMES and (len(t) == 3 or t[3:].startswith(JOBS)) and len(shop) > 3:
            out.setdefault(t[1:3], False)
    return out


def count_file(args):
    path, name = args
    n, cat, sido, ex = Counter(), {}, {}, {}
    base = Counter()
    with zipfile.ZipFile(path).open(name) as f:
        r = csv.reader(io.TextIOWrapper(f, "utf-8-sig", newline=""))
        h = {c: i for i, c in enumerate(next(r))}
        a, c, s = h["상호명"], h["상권업종소분류명"], h["시도명"]
        g, d, l = h["시군구명"], h["행정동명"], h["법정동명"]
        for row in r:
            base[row[c]] += 1
            for k, front in names_in(row[a], row[g].split() + [row[d]] + row[l].split()).items():
                n[k] += 1
                cat.setdefault(k, Counter())[row[c]] += 1
                sido.setdefault(k, Counter())[row[s]] += 1
                shop = row[a].strip()
                # 보여 줄 간판은 이름으로 시작하고 성이 붙지 않은 짧은 것만
                if front and 3 <= len(shop) <= 11 and shop.startswith(k):
                    e = ex.setdefault(k, {})
                    if len(e) < 40:
                        e.setdefault(shop, (row[c], row[s]))
    return n, cat, sido, ex, base


def pick(cands):
    """업종과 지역이 골고루 섞이게 고른다. "○○네", "○○이네"처럼 이름인 게 분명한 간판을 먼저 쓴다"""
    left = sorted(cands.items(), key=lambda x: (not x[0][2:].startswith(("네", "이네")) or x[0][2:].startswith("네일"), x[0]))
    out, cats, sidos = [], Counter(), Counter()
    while left and len(out) < SHOW:
        i = min(range(len(left)), key=lambda i: (cats[left[i][1][0]] * 2 + sidos[left[i][1][1]], i))
        shop, (c, s) = left.pop(i)
        cats[c] += 1; sidos[s] += 1
        out.append((shop, c, s))
    return out


def main():
    sys.stdout.reconfigure(encoding="utf8")
    t0 = time.time()
    src = sys.argv[1]
    files = [i.filename for i in sorted(zipfile.ZipFile(src).infolist(), key=lambda i: -i.file_size) if i.filename.endswith(".csv")]
    n, cat, sido, ex, base = Counter(), {}, {}, {}, Counter()
    with ProcessPoolExecutor(4) as pool:
        for a, b, c, d, e in pool.map(count_file, [(src, f) for f in files]):
            n.update(a); base.update(e)
            for k, v in b.items(): cat.setdefault(k, Counter()).update(v)
            for k, v in c.items(): sido.setdefault(k, Counter()).update(v)
            for k, v in d.items():
                for shop, x in list(v.items())[:12]: ex.setdefault(k, {}).setdefault(shop, x)
    allshops = sum(base.values())
    cats, sidos = sorted(base), sorted({s for v in sido.values() for s in v})
    ci, si = {c: i for i, c in enumerate(cats)}, {s: i for i, s in enumerate(sidos)}
    shards = [{} for _ in range(SHARDS)]
    for k, total in n.items():
        # 이 이름이 유난히 많이 쓰인 업종 (우연을 줄이려고 기댓값 대비 표준화한다)
        best = None
        if total >= 10:
            for c, m in cat[k].items():
                if c in NO_TASTE:
                    continue
                e = total * base[c] / allshops
                if m >= 3 and m / e >= 1.3:
                    score = (m - e) / (e + 1) ** 0.5
                    if best is None or score > best[0]:
                        best = (score, ci[c], m, round(m / e, 1))
        shards[ord(k[0]) % SHARDS][k] = [
            total, [x for c, m in cat[k].most_common(4) for x in (ci[c], m)], list(best[1:]) if best else 0,
            [x for s, m in sido[k].most_common(3) for x in (si[s], m)], [[shop, ci[c], si[s]] for shop, c, s in pick(ex.get(k, {}))]]
    out = ROOT / "public/data"
    out.mkdir(parents=True, exist_ok=True)
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    size = 0
    for i, s in enumerate(shards):
        p = out / f"{i}.js"
        p.write_text(f"SHARD({i},{dump(s)});\n", encoding="utf8", newline="\n")
        size += p.stat().st_size
    rank = sorted(((k, n[k]) for k in NAMES), key=lambda x: -x[1])
    meta = {"asOf": "2026년 9월", "shops": allshops, "shards": SHARDS, "cats": [easy(c) for c in cats], "sidos": [SHORT.get(s, s[:2]) for s in sidos], "rank": rank}
    (out / "meta.js").write_text(f"// scripts/build.py가 만든 파일\nvar META={dump(meta)};\n", encoding="utf8", newline="\n")
    print(f"{len(n):,}개 이름 후보, {size/1e6:.1f}MB, 가장 큰 파일 {max((out/f'{i}.js').stat().st_size for i in range(SHARDS))/1e3:.0f}KB, {time.time()-t0:.0f}초")
    if "-v" in sys.argv:
        print(rank[:30], rank[-10:])
        for q in "영희 철수 민수 수지 성재 은주 순자 도윤 선미 정수 지현 춘자".split():
            v = shards[ord(q[0]) % SHARDS][q]
            print(q, v[0], [(easy(cats[v[1][i]]), v[1][i + 1]) for i in range(0, len(v[1]), 2)], v[2] and (easy(cats[v[2][0]]), v[2][1:]), [x[0] for x in v[4]])


if __name__ == "__main__":
    main()
