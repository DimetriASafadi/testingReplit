import { currentLanguage } from './i18n';
// Western digits in both languages; format instances are cached.
const integers = new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('ar-EG-u-nu-latn', { notation: 'compact', maximumFractionDigits: 1 });
const enInteger=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const enCompact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1});
export const formatNumber = (value: number) => (currentLanguage()==='en'?enInteger:integers).format(Math.floor(value));
export const formatCompactNumber = (value: number) => (currentLanguage()==='en'?enCompact:compact).format(value);
