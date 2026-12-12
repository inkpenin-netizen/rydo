// Validate the MP4 container structure, rather than trusting the file extension.
export function isMp4(bytes: Buffer): boolean {
  let offset = 0;
  const boxes = new Set<string>();
  while (offset + 8 <= bytes.length) {
    let size = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    let header = 8;
    if (size === 1) {
      if (offset + 16 > bytes.length) return false;
      const extended = bytes.readBigUInt64BE(offset + 8);
      if (extended > BigInt(bytes.length)) return false;
      size = Number(extended);
      header = 16;
    } else if (size === 0) size = bytes.length - offset;
    if (size < header || offset + size > bytes.length) return false;
    if (offset === 0 && type !== "ftyp") return false;
    if (type === "ftyp" && size < header + 8) return false;
    boxes.add(type);
    offset += size;
  }
  return (
    offset === bytes.length &&
    ["ftyp", "moov", "mdat"].every((type) => boxes.has(type))
  );
}
