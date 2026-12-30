# 내 이름 간판 찾기

> [동네 성격 테스트](https://github.com/Go-Rong/dongne-test)에 합쳤습니다. 이 주소로 들어오면 새 화면으로 넘어갑니다.

이름을 넣으면 그 이름이 걸린 가게가 전국에 몇 곳인지, 어떤 장사를 많이 하는지 알려 주는 웹페이지입니다.

- **바로 써 보기:** https://go-rong.github.io/ganpan-name/
- **내 컴퓨터에서 열기:** `public/index.html`을 더블클릭합니다. 설치할 것은 없습니다.
- **데이터:** [소상공인시장진흥공단 상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do) 2026년 9월 기준

## 세는 방법

- 간판의 낱말이 그 이름으로 시작하면 셉니다. `김영희헤어`처럼 성 뒤에 이름과 업종이 오는 간판도 셉니다.
- `정수기`, `선미용실`(선 미용실)처럼 다른 말인 경우와, 수지구의 `수지○○`처럼 동네 이름을 딴 간판은 뺍니다.
- 규칙으로 고르기 때문에 이름이 아닌 간판이 조금 섞입니다.
- 순위는 `scripts/names.py`에 있는 흔한 이름끼리만 비교합니다.

## 데이터 갱신

```bash
python -I scripts/build.py 받은파일.zip
node --test tests/*.test.js
```

새 분기 자료를 쓰면 `scripts/build.py`의 `asOf`도 고칩니다.

## 배포

`main`에 푸시하면 테스트를 통과한 뒤 GitHub Pages에 자동으로 배포됩니다.
