export function claimFileName(name: string, used: Set<string>): string {
  const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
  let out = name;
  for (let n = 2; used.has(out.toLowerCase()); n++) out = `${stem} ${n}${ext}`;
  used.add(out.toLowerCase());
  return out;
}
