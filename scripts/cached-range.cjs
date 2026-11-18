// Supports the single byte ranges used by HTML video; no external dependencies.
function byteRange(header, length) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (
    !match ||
    (!match[1] && !match[2]) ||
    !Number.isSafeInteger(length) ||
    length <= 0
  )
    return null;
  let start, end;
  if (!match[1]) {
    const count = Number(match[2]);
    if (!Number.isSafeInteger(count) || count <= 0) return null;
    start = Math.max(0, length - count);
    end = length - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : length - 1;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start >= length ||
      end < start
    )
      return null;
    end = Math.min(end, length - 1);
  }
  return { start, end };
}
module.exports = { byteRange };
