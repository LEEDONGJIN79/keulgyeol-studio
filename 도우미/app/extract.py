"""파일에서 글 꺼내기 (hwp, hwpx, docx, xlsx, csv, txt, md, pdf, 사진). 모두 이 컴퓨터 안에서 처리한다."""
import csv
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET

import hwp

MAX_UNZIPPED = 60 * 1024 * 1024


class ExtractError(Exception):
    pass


def _xml(z, name):
    if z.getinfo(name).file_size > MAX_UNZIPPED:
        raise ExtractError("파일이 너무 큽니다.")
    data = z.read(name)
    if b"<!DOCTYPE" in data[:4000] or b"<!ENTITY" in data:
        raise ExtractError("읽을 수 없는 문서입니다.")
    return ET.fromstring(data)


def _ln(el):
    return el.tag.rsplit("}", 1)[-1] if isinstance(el.tag, str) else ""


def _blocks(node):
    """docx와 hwpx는 p/t/tbl/tr/tc 이름이 같아서 함께 읽는다."""
    lines, buf = [], []

    def flush():
        if buf:
            lines.append("".join(buf))
            buf.clear()

    def walk(el):
        n = _ln(el)
        if n == "tbl":
            flush()
            for tr in el:
                if _ln(tr) == "tr":
                    cells = [" ".join(x for x in _blocks(tc) if x.strip()) for tc in tr if _ln(tc) == "tc"]
                    lines.append(" | ".join(cells))
        elif n == "t":
            buf.append("".join(el.itertext()))
        elif n in ("tab",):
            buf.append(" ")
        elif n in ("br", "lineBreak"):
            buf.append("\n")
        elif n in ("instrText", "delText", "Fallback"):
            return
        else:
            for c in el:
                walk(c)
            if n == "p":
                if not buf:
                    lines.append("")
                flush()
    for c in node:
        walk(c)
    flush()
    return lines


def _xlsx(z):
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        shared = ["".join(t.text or "" for t in si.iter() if _ln(t) == "t") for si in _xml(z, "xl/sharedStrings.xml")]
    sheets = sorted(n for n in z.namelist() if re.match(r"xl/worksheets/sheet\d+\.xml$", n))
    sheets.sort(key=lambda n: int(re.search(r"\d+", n).group(0)))
    rows = []
    for row in (r for s in sheets[:10] for r in _xml(z, s).iter() if _ln(r) == "row"):
        out = {}
        for c in row:
            col = 0
            for ch in re.match(r"[A-Z]+", c.get("r", "A")).group(0):
                col = col * 26 + ord(ch) - 64
            v = "".join(t.text or "" for t in c.iter() if _ln(t) in ("v", "t"))
            if c.get("t") == "s" and v:
                v = shared[int(v)]
            out[col - 1] = v
        rows.append([out.get(i, "") for i in range(max(out) + 1)] if out else [])
    return rows


def decode(data):
    for enc in ("utf-8-sig", "cp949", "utf-16"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            pass
    raise ExtractError("글자를 읽을 수 없는 파일입니다.")


def table(filename, data):
    ext = os.path.splitext(filename.lower())[1]
    if ext == ".csv":
        return [r for r in csv.reader(io.StringIO(decode(data))) if any(c.strip() for c in r)]
    if ext == ".xlsx":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                return [r for r in _xlsx(z) if any(c.strip() for c in r)]
        except (zipfile.BadZipFile, KeyError, IndexError, ET.ParseError):
            raise ExtractError("엑셀 파일을 읽지 못했습니다.")
    raise ExtractError("CSV나 엑셀(.xlsx) 파일을 올려 주세요.")


IMAGES = (".png", ".jpg", ".jpeg", ".heic", ".webp", ".gif", ".bmp", ".tif", ".tiff")
# 맥에 들어 있는 글자 인식(Vision)을 쓴다. 사진은 컴퓨터 밖으로 나가지 않는다.
OCR = r"""
ObjC.import('Vision');ObjC.import('Quartz');ObjC.import('AppKit');
function read(h){const q=$.VNRecognizeTextRequest.alloc.init;q.recognitionLevel=0;q.usesLanguageCorrection=true;q.recognitionLanguages=$(['ko-KR','en-US']);
  h.performRequestsError($([q]),null);const r=q.results,o=[];
  for(let i=0;i<r.count;i++){const x=r.objectAtIndex(i),b=x.boundingBox;o.push([ObjC.unwrap(x.topCandidates(1).objectAtIndex(0).string),b.origin.x,1-b.origin.y-b.size.height,b.size.width,b.size.height])}return o}
function run(a){const u=$.NSURL.fileURLWithPath(a[0]),pages=[];
  if(a[1]!=='pdf')pages.push(read($.VNImageRequestHandler.alloc.initWithURLOptions(u,$({}))));
  else{const d=$.PDFDocument.alloc.initWithURL(u);if(!d.isNil())for(let i=0;i<Math.min(d.pageCount,6);i++){const p=d.pageAtIndex(i),s=p.boundsForBox(0).size,k=2200/Math.max(s.width,s.height);
    const im=p.thumbnailOfSizeForBox($.NSMakeSize(s.width*k,s.height*k),0);pages.push(read($.VNImageRequestHandler.alloc.initWithDataOptions(im.TIFFRepresentation,$({}))))}}
  return JSON.stringify(pages)}
"""


def _rows(items):
    """같은 높이에 있는 글자를 한 줄로 모으고, 떨어진 칸은 |로 나눈다."""
    rows = []
    for t, x, y, w, h in sorted(items, key=lambda i: i[2] + i[4] / 2):
        c = y + h / 2
        if rows and abs(c - rows[-1][0]) < min(h, rows[-1][1]) * 0.6:
            rows[-1][2].append((x, w, t))
        else:
            rows.append([c, h, [(x, w, t)]])
    out = []
    for _, h, cells in rows:
        line, end = "", None
        for x, w, t in sorted(cells):
            line += ("" if end is None else " | " if x - end > 0.012 else " ") + t
            end = x + w
        out.append(line)
    return out


def ocr(data, ext):
    if sys.platform != "darwin":
        raise ExtractError("사진 속 글자는 아직 맥에서만 읽을 수 있습니다. 글을 복사해 붙여넣어 주세요.")
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "in" + ext)
        with open(p, "wb") as f:
            f.write(data)
        try:
            r = subprocess.run(["/usr/bin/osascript", "-l", "JavaScript", "-e", OCR, p, ext[1:]], capture_output=True, timeout=120)
            pages = json.loads(r.stdout.decode("utf-8", "replace"))
        except (ValueError, subprocess.TimeoutExpired):
            raise ExtractError("사진 속 글자를 읽지 못했습니다. 더 밝고 반듯한 사진으로 다시 올려 주세요.")
    return "\n\n".join("\n".join(_rows(p)) for p in pages)


def _pdf(data):
    if sys.platform != "darwin":
        raise ExtractError("PDF는 맥에서만 읽을 수 있습니다. 글을 복사해 붙여넣어 주세요.")
    js = ("ObjC.import('Quartz');function run(a){const d=$.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(a[0]));"
          "return d.isNil()?'':ObjC.unwrap(d.string)||''}")
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "in.pdf")
        with open(p, "wb") as f:
            f.write(data)
        try:
            r = subprocess.run(["/usr/bin/osascript", "-l", "JavaScript", "-e", js, p], capture_output=True, timeout=60)
        except subprocess.TimeoutExpired:
            raise ExtractError("PDF를 읽는 데 너무 오래 걸립니다. 글을 복사해 붙여넣어 주세요.")
    return r.stdout.decode("utf-8", "replace")


def text(filename, data):
    ext = os.path.splitext(filename.lower())[1]
    if ext in (".txt", ".md"):
        out = decode(data)
    elif ext in (".csv", ".xlsx"):
        out = "\n".join(" | ".join(c.strip() for c in r) for r in table(filename, data))
    elif ext == ".pdf":
        out = _pdf(data)
        # PDF에 든 글자는 표에서 순서가 뒤섞이기 쉬워 눈에 보이는 대로 읽는다. 여섯 쪽이 넘으면 든 글자를 쓴다
        seen = ocr(data, ".pdf")
        if len(re.sub(r"\s", "", seen)) >= 0.8 * len(re.sub(r"\s", "", out)):
            out = seen
    elif ext in IMAGES:
        out = ocr(data, ext)
    elif ext in (".docx", ".hwpx"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                names = ["word/document.xml"] if ext == ".docx" else sorted(
                    (n for n in z.namelist() if re.match(r"Contents/section\d+\.xml$", n)),
                    key=lambda n: int(re.search(r"\d+", n).group(0)))
                out = "\n".join("\n".join(_blocks(_xml(z, n))) for n in names)
        except (zipfile.BadZipFile, KeyError, ET.ParseError):
            raise ExtractError("문서를 읽지 못했습니다. 암호가 걸렸거나 손상된 파일일 수 있습니다.")
    elif ext == ".hwp":
        try:
            out = hwp.text(data)
        except hwp.HwpError as e:
            raise ExtractError(str(e))
    elif ext == ".xls":
        raise ExtractError("옛 엑셀 파일(.xls)은 .xlsx로 저장한 뒤 올려 주세요.")
    else:
        raise ExtractError("지원하지 않는 형식입니다. 사진, PDF, 엑셀(XLSX), CSV, HWP, HWPX, DOCX, TXT를 올려 주세요.")
    out = re.sub(r"\n{3,}", "\n\n", out.replace("\r\n", "\n").replace("\r", "\n")).strip()
    if not out:
        raise ExtractError("파일에서 글자를 찾지 못했습니다.")
    return out
