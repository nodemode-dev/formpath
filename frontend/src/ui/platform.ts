export interface FormPlatform { os: string; form: 'desktop' | 'tablet' | 'phone' }

declare global {
  interface Window { __FORM_PLATFORM__?: FormPlatform }
}

export const onAndroid = (): boolean => window.__FORM_PLATFORM__?.os === 'android';
