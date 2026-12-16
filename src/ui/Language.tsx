import { Languages } from 'lucide-react'
import { language, setLanguage, tr, type Language } from '../locale'

export function LanguagePicker() {
  return (
    <label className="languagePicker" title={tr('Language')}>
      <Languages aria-hidden size={16} />
      <span aria-hidden lang={language()}>
        {language() === 'zh-TW' ? '繁中' : 'EN'}
      </span>
      <select
        aria-label={tr('Language')}
        value={language()}
        onChange={(e) => setLanguage(e.target.value as Language)}
      >
        <option lang="en" value="en">
          English
        </option>
        <option lang="zh-TW" value="zh-TW">
          繁體中文
        </option>
      </select>
    </label>
  )
}
