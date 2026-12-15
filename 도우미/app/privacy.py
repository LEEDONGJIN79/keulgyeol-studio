"""학생 개인정보 가리기. 이 파일은 컴퓨터 안에서만 돌고 아무것도 밖으로 보내지 않는다.

mask()는 개인정보를 [이름1] 같은 표시로 바꾸고, 되돌릴 짝(mapping)을 돌려준다.
짝은 이 컴퓨터에만 저장한다. assert_clean()은 AI에 보내기 직전의 마지막 확인이다.
"""
import re
import unicodedata

SURNAMES = "김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용"
# 이름처럼 보이지만 이름이 아닌 말
NOT_NAMES = {"우리반", "우리", "국어", "수학", "영어", "과학", "사회", "담임", "역사", "미술", "음악", "체육", "도덕",
             "한국사", "한문", "기술", "가정", "정보", "진로", "상담", "보건", "사서", "교장", "교감", "학교", "학원",
             "어떤", "모든", "여러", "다른", "친한", "좋은", "같은", "이런", "그런", "저런", "옆반", "주변", "소중한",
             "새로운", "오랜", "유일한", "진정한", "고마운", "착한", "남자", "여자", "중학교", "고등학교", "반에서"}
ROLE = r"(?:선생님|쌤|샘|교수님|형|누나|언니|오빠|군|양|씨|님)"
RELATION = r"(?:친구|동생|형|누나|언니|오빠|짝꿍|단짝|선배|후배|사촌)"

PATTERNS = [
    ("이메일", re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)+")),
    ("주소", re.compile(r"(?:https?://|www\.)[^\s\"'<>()\[\]{}“”‘’「」가-힣]+")),
    ("주민번호", re.compile(r"(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)")),
    ("전화", re.compile(r"(?<!\d)(?:\+82[\s\-.]?|0)\d{1,2}[\s\-.)·ㆍ・•∙‧~_/,–—‐‑−]{0,4}\d{3,4}[\s\-.·ㆍ・•∙‧~_/,–—‐‑−]{0,4}\d{4}(?!\d)")),
    ("계정", re.compile(r"(?<![\w@])@[A-Za-z0-9_.]{3,}")),
    ("학교", re.compile(r"[가-힣]{2,12}(?:초등학교|중학교|고등학교|대학교)")),
    ("학교", re.compile(r"(?<![가-힣])[가-힣]{2,10}\s(?:초등학교|중학교|고등학교|대학교)")),
    ("학교", re.compile(r"[가-힣]{2,6}(?:여중|여고|외고|과고|예고|공고|상고)(?![가-힣]{2})")),
    ("반", re.compile(r"\d{1,2}\s?학년\s?\d{1,2}\s?반(?:\s?\d{1,2}\s?번)?")),
    ("반", re.compile(r"(?<!\d)\d{1,2}\s?반\s?\d{1,2}\s?번(?!째)")),
    ("생일", re.compile(r"(?:\d{2,4}\s?년\s?)?\d{1,2}\s?월\s?\d{1,2}\s?일\s?(?:생(?!각|활|명|일)|에 태어)")),
    ("생일", re.compile(r"생일(?:은|이|인)?\s?\d{1,2}\s?월\s?\d{1,2}\s?일")),
    ("집주소", re.compile(r"[가-힣]{1,8}(?:시|도|군|구)\s[가-힣0-9 ]{0,12}?[가-힣0-9]{1,10}(?:로|길|동|읍|면|리)\s?\d+(?:-\d+)?(?:번지|번길|호|동)?(?:\s?\d+동)?(?:\s?\d+호)?")),
    ("집주소", re.compile(r"[가-힣A-Za-z0-9]{2,12}(?:아파트|빌라|오피스텔)\s?\d*\s?동?\s?\d*\s?호?")),
    ("집주소", re.compile(r"(?<!\d)\d{2,4}\s?동\s?\d{2,4}\s?호")),
]

# '우리 고등학교', '모집공고'처럼 학교 이름이 아닌 말
NOT_SCHOOL = re.compile(r"(?:우리|저희|인근|근처|주변|이웃|다른|모든|여러|전국|지역|일반|국내|남녀|인문계|특성화|자율|공립|사립|국립|요즘|지금|현재|대부분|이후|나중|그리고|하지만|그래서|.*[은는을를이가의도에서로와과랑게면고])\s(?:초등|중|고등|대)학교|.*(?:모집|채용|입찰|신문|게시|합격|행정|안내|결과|지원|대회|행사|선발|구인|수강|변경)공고")


def is_school(v):
    return not NOT_SCHOOL.fullmatch(v)


SENSITIVE = {
    "학생 안전": ["자해", "자살", "죽고 싶", "죽고싶", "학교폭력", "왕따", "때렸", "때린", "맞았", "학대", "성폭력", "성추행"],
    "건강": ["우울증", "공황", "정신과", "항암", "수술", "장애", "ADHD", "약을 먹", "병원에 입원"],
    "가정 사정": ["이혼", "별거", "기초생활", "빚", "돌아가셨", "가정폭력", "한부모", "재혼"],
    "신념": ["교회", "성당", "절에 다니", "신앙"],
}


def nfc(s):
    return unicodedata.normalize("NFC", s or "")


def _spaced(word):
    """'남가상'이 '남 가상'로 적혀 있어도 찾는다."""
    return r"\s?".join(re.escape(c) for c in word)


def name_terms(names):
    """학생 이름에서 찾을 말. 성과 이름을 함께 쓴 꼴과 이름만 쓴 꼴."""
    full, given = set(), set()
    for n in names:
        n = re.sub(r"\s+", "", nfc(n))
        if len(n) < 2:
            continue
        full.add(n)
        if re.fullmatch(r"[가-힣]{3,4}", n):
            given.add(n[-2:])
    return full, given - full


def _given_rx(word):
    """성을 뺀 이름은 낱말 첫머리에 있을 때만 찾는다. '이상이다' 속의 '상이'는 이름이 아니다."""
    return re.compile(r"(?<![가-힣])" + re.escape(word))


def _given_inside(word):
    """다른 글자 뒤에 붙어 있는 이름 글자. 가리지 않고 선생님께 살펴보라고 알린다."""
    return re.compile(r"(?<=[가-힣])" + re.escape(word))


class Masker:
    """과제 하나의 학생 명단과 선생님이 더한 낱말로 글을 가린다."""

    def __init__(self, names=(), ids=(), hide=(), allow=()):
        self.full, self.given = name_terms(names)
        self.ids = {nfc(str(i)).strip() for i in ids if len(str(i).strip()) >= 4}
        self.hide = {nfc(h).strip() for h in hide if len(nfc(h).strip()) >= 1}
        # 학교 이름을 적어 주면 줄임말도 함께 가린다: 가나고등학교 → 가나고
        self.hide |= {m.group(1) + m.group(2) for m in (re.fullmatch(r"([가-힣]{2,})(초|중|고|대)(?:등학교|등|학교|교)", h) for h in set(self.hide)) if m}
        # 성까지 붙은 학생 이름과 학번은 어떤 경우에도 풀어 주지 않는다
        self.allow = {nfc(a).strip() for a in allow if nfc(a).strip()} - self.full - self.ids
        self.mapping = {}      # 표시 -> 원래 말
        self._reverse = {}
        self._count = {}

    def _token(self, kind, value):
        key = (kind, re.sub(r"\s+", "", value))
        if key not in self._reverse:
            self._count[kind] = self._count.get(kind, 0) + 1
            tok = "[%s%d]" % (kind, self._count[kind])
            self._reverse[key] = tok
            self.mapping[tok] = value
        return self._reverse[key]

    def _sub(self, rx, kind, text, group=0, check=None):
        def rep(m):
            v = m.group(group)
            if v in self.allow or (check and not check(v)):
                return m.group(0)
            tok = self._token(kind, v)
            s, e = m.start(group) - m.start(0), m.end(group) - m.start(0)
            return m.group(0)[:s] + tok + m.group(0)[e:]
        # 이미 바꾼 [표시] 안쪽은 건드리지 않는다
        parts = re.split(r"(\[[가-힣]+\d+\])", text)
        return "".join(p if i % 2 else rx.sub(rep, p) for i, p in enumerate(parts))

    def mask(self, text):
        t = nfc(text)
        # 선생님이 고른 말은 허용 목록보다 먼저, 긴 것부터
        for w in sorted(self.hide - self.allow, key=len, reverse=True):
            t = self._sub(re.compile(re.escape(w)), "가림", t)
        for kind, rx in PATTERNS[:5]:
            t = self._sub(rx, kind, t)
        for w in sorted(self.full, key=len, reverse=True):
            t = self._sub(re.compile(_spaced(w)), "이름", t)
        for w in sorted(self.ids, key=len, reverse=True):
            t = self._sub(re.compile(r"(?<!\d)%s(?!\d)" % re.escape(w)), "학번", t)
        for kind, rx in PATTERNS[5:]:
            t = self._sub(rx, kind, t, 0, is_school if kind == "학교" else None)
        for w in sorted(self.given, key=len, reverse=True):
            t = self._sub(_given_rx(w), "이름", t)

        def looks_like_name(v):
            return v not in NOT_NAMES and v[0] in SURNAMES
        # 명단에 없는 사람: '박민수 선생님', '친구 이보기'
        t = self._sub(re.compile(r"(?<![가-힣])([가-힣]{3})(?=\s?%s(?![가-힣]{2}))" % ROLE), "사람", t, 1, looks_like_name)
        t = self._sub(re.compile(r"%s(?:인|이었던|였던)?\s([가-힣]{3})(?=(?:이가|이는|이랑|이와|이에게|이의|이를|이도|이나|이하고|이한테|이|가|는|은|와|과|랑|의|를|을|에게|한테|하고|께서|께|부터|까지|처럼|나|도|만)?(?![가-힣]))" % RELATION), "사람", t, 1, looks_like_name)
        return t

    def unmask(self, text):
        return re.sub(r"\[[가-힣]+\d+\]", lambda m: self.mapping.get(m.group(0), m.group(0)), text or "")


def unmask(text, mapping):
    return re.sub(r"\[[가-힣]+\d+\]", lambda m: mapping.get(m.group(0), m.group(0)), text or "")


def warnings(masked, names=()):
    """가리지 않았지만 선생님이 봐야 할 대목."""
    out = []
    # 띄어 쓰지 않아 낱말 안에 든 이름 글자: '친구상이가'. 평범한 낱말('이상이다')일 수도 있어 가리지 않고 알린다
    inside = set()
    for w in name_terms(names)[1]:
        for m in _given_inside(w).finditer(masked):
            s = masked.rfind(" ", 0, m.start()) + 1
            e = masked.find(" ", m.end())
            inside.add(re.sub(r"[^가-힣\[\]0-9]", "", masked[s:e if e >= 0 else len(masked)])[:12])
    if inside:
        out.append({"kind": "이름 글자가 든 낱말", "words": sorted(inside)[:20]})
    for kind, words in SENSITIVE.items():
        found = [w for w in words if w in masked]
        if found:
            out.append({"kind": kind, "words": found})
    sus = set()
    for m in re.finditer(r"(?<![가-힣])([가-힣]{3})(?:이가|이는|이랑|이와|이에게|이의|이를|이도)(?![가-힣])", masked):
        w = m.group(1)
        if w[0] in SURNAMES and w not in NOT_NAMES:
            sus.add(w)
    # 명단에 없는 친구: '라누별이랑'처럼 성씨 목록에 없는 이름도 살펴보게 한다
    for m in re.finditer(r"(?<![가-힣])([가-힣]{3})(?:이랑|이하고)(?![가-힣])", masked):
        if m.group(1) not in NOT_NAMES and not re.search(r"(?:들|생님|학생|책상|동생|친)$", m.group(1)):
            sus.add(m.group(1))
    school = {m.group(1) for m in re.finditer(r"(?<![가-힣])([가-힣]{2,6}[고중])(?=\s?(?:학생|재학|\d\s?학년|에\s?다니|를?\s?다니|도서관))", masked) if not re.search(r"(?:하고|되고|있고|없고|보고|그리고|도중|나중)$|^.{0,2}[크작많좋싶같이가오읽쓰]고$", m.group(1))}
    if school:
        out.append({"kind": "학교 이름일 수 있는 말", "words": sorted(school)})
    if sus:
        out.append({"kind": "이름일 수 있는 말", "words": sorted(sus)})
    return out


class PrivacyError(Exception):
    pass


def assert_clean(prompt, names=(), ids=(), allow=()):
    """AI에 보내기 직전의 마지막 문. 하나라도 남았으면 보내지 않는다."""
    p = nfc(prompt)
    allow = {nfc(a).strip() for a in allow}
    full, given = name_terms(names)
    allow -= full | {nfc(str(i)).strip() for i in ids}
    left = [w for w in (full | given) - allow if (re.search(_spaced(w), p) if w in full else _given_rx(w).search(p))]
    left += [i for i in map(lambda x: nfc(str(x)).strip(), ids)
             if len(i) >= 4 and i not in allow and re.search(r"(?<!\d)%s(?!\d)" % re.escape(i), p)]
    for kind, rx in PATTERNS[:4]:
        left += [m.group(0) for m in rx.finditer(p) if m.group(0) not in allow]
    if left:
        raise PrivacyError("개인정보로 보이는 말이 %d곳 남아 있어 보내지 않았습니다." % len(left))
