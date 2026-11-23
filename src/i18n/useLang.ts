import { useParams } from 'react-router';
import { DEFAULT_LANG, isLang } from '@/lib/locale';
import type { Lang } from '@/types/domain';

/** The language from the /:lang URL prefix. */
export function useLang(): Lang {
  const { lang } = useParams();
  return isLang(lang) ? lang : DEFAULT_LANG;
}
