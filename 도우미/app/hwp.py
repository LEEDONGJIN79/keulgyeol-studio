"""한글(.hwp 5.0) 파일에서 글과 표를 꺼낸다. 다른 프로그램 없이 이 컴퓨터 안에서 읽는다."""
import re
import struct
import zlib

FREE = 0xFFFFFFFA      # 이 값부터는 섹터 번호가 아니다
LIMIT = 40 * 1024 * 1024


class HwpError(Exception):
    pass


def streams(b):
    """OLE 복합 문서 안의 스트림을 이름별로 돌려준다."""
    if b[:8] != b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        raise HwpError("한글 5.0 이후의 HWP 파일이 아닙니다.")
    ss, ms = 1 << struct.unpack_from("<H", b, 30)[0], 1 << struct.unpack_from("<H", b, 32)[0]
    if ss not in (512, 4096) or ms != 64:
        raise HwpError("읽을 수 없는 HWP 파일입니다.")
    dir0, = struct.unpack_from("<I", b, 48)
    cutoff, mini0, _, difat0 = struct.unpack_from("<4I", b, 56)

    def sect(n):
        return b[(n + 1) * ss:(n + 2) * ss]

    def ints(x):
        return struct.unpack("<%dI" % (len(x) // 4), x[:len(x) // 4 * 4])
    fats, n, seen = list(struct.unpack_from("<109I", b, 76)), difat0, set()
    while n < FREE and n not in seen:
        seen.add(n)
        x = ints(sect(n))
        fats += x[:-1]
        n = x[-1]
    fat = [v for f in fats if f < FREE for v in ints(sect(f))]

    def chain(n, table, get):
        out, used = [], set()
        while n < FREE:
            if n in used or n >= len(table):
                raise HwpError("손상된 HWP 파일입니다.")
            used.add(n)
            out.append(get(n))
            n = table[n]
        return b"".join(out)
    d = chain(dir0, fat, sect)
    minifat = ints(chain(mini0, fat, sect)) if mini0 < FREE else ()
    root, out = b"", {}
    for i in range(0, len(d) - 127, 128):
        e = d[i:i + 128]
        ln, kind = struct.unpack_from("<H", e, 64)[0], e[66]
        name = e[:max(0, min(ln, 64) - 2)].decode("utf-16-le", "replace")
        start, size = struct.unpack_from("<II", e, 116)
        if kind == 5:
            root = chain(start, fat, sect) if start < FREE else b""
        elif kind == 2 and size and name not in out:
            data = chain(start, minifat, lambda k: root[k * 64:(k + 1) * 64]) if size < cutoff else chain(start, fat, sect)
            out[name] = data[:size]
    return out


def _chars(x):
    """문단 글자. 32보다 작은 값은 표와 그림 따위의 자리표시다."""
    out, i, n = [], 0, len(x) // 2
    u = struct.unpack("<%dH" % n, x[:n * 2])
    while i < n:
        c = u[i]
        if c >= 32:
            out.append(c)
            i += 1
        elif c in (0, 10, 13) or 24 <= c <= 31:
            if c == 10 or c >= 30:
                out.append(10 if c == 10 else 32)
            i += 1
        else:
            if c == 9:
                out.append(32)
            i += 8
    return struct.pack("<%dH" % len(out), *out).decode("utf-16-le", "ignore")


def _section(x):
    lines, cells, at, row, level, ready, p = [], [], None, None, 0, False, 0

    def flush():
        if cells:
            lines.append(" | ".join(" ".join(c).strip() for c in cells))
            cells.clear()
    while p + 4 <= len(x):
        h, = struct.unpack_from("<I", x, p)
        p += 4
        tag, lv, size = h & 0x3FF, h >> 10 & 0x3FF, h >> 20
        if size == 0xFFF:
            if p + 4 > len(x):
                break
            size, = struct.unpack_from("<I", x, p)
            p += 4
        data = x[p:p + size]
        p += size
        if at is not None and lv < level:      # 표가 끝났다
            flush()
            at = None
            ready = False
        if tag == 77 and at is None:
            ready, level = True, lv
        elif tag == 72 and ready and lv == level and len(data) >= 16:
            _, r = struct.unpack_from("<HH", data, 8)
            if at is not None and r != row:
                flush()
            at, row = True, r
            cells.append([])
        elif tag == 67:
            t = _chars(data)
            if at is None:
                lines.append(t)
            elif t.strip():
                cells[-1].append(t.strip())
    flush()
    return lines


def text(b):
    try:
        s = streams(b)
        head = s.get("FileHeader", b"")
        if not head.startswith(b"HWP Document File"):
            raise HwpError("한글 5.0 이후의 HWP 파일이 아닙니다.")
        flags, = struct.unpack_from("<I", head, 36)
        if flags & 2:
            raise HwpError("암호가 걸린 HWP 파일입니다. 암호를 풀고 저장한 뒤 올려 주세요.")
        if flags & 4:
            raise HwpError("배포용 HWP 문서는 읽을 수 없습니다. PDF로 저장한 뒤 올려 주세요.")
        out = []
        for n in sorted((k for k in s if re.fullmatch(r"Section\d+", k)), key=lambda k: int(k[7:])):
            x = s[n]
            if flags & 1:
                z = zlib.decompressobj(-15)
                x = z.decompress(x, LIMIT)
                if z.unconsumed_tail:
                    raise HwpError("파일이 너무 큽니다.")
            out += _section(x)
        return "\n".join(out)
    except (struct.error, zlib.error, IndexError):
        raise HwpError("손상되었거나 읽을 수 없는 HWP 파일입니다.")
