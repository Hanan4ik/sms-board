export function documentReference(kind, id) {
  const encoded = encodeURIComponent(id).replace(/\(/g, '%28').replace(/\)/g, '%29');
  return 'sms:' + kind + ':' + encoded;
}

export function parseDocumentReference(url) {
  const match = /^sms:(readme|contract):(.+)$/.exec(url ?? '');
  if (!match) return null;
  try {
    return { kind: match[1], id: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}
