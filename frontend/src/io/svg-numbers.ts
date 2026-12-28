const TOKEN = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?:%|[a-z]+)?/gi;

export const lengthList = (s: string | null | undefined): string[] => (s ?? '').match(TOKEN) ?? [];
export const numberList = (s: string | null | undefined): number[] => lengthList(s).map(parseFloat);
