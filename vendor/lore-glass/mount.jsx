import { createRoot } from 'react-dom/client'
import { GlassButton } from '@/components/ui/glass-button'
import { GlassSurface } from '@/components/ui/glass-surface'
import {
  GlassPopover, GlassPopoverTrigger, GlassPopoverContent,
  GlassPopoverItem, GlassPopoverSeparator
} from '@/components/ui/glass-popover'

const paths = {
  shield: 'M12 2 3.5 5v6c0 5.5 4 9 8.5 11 4.5-2 8.5-5.5 8.5-11V5z M8.5 12l2.3 2.3 4.8-5',
  heart: 'M12 21 3.7 12.5C-1 7 5.4 0 11 5.4l1 1 1-1C18.6 0 25 7 20.3 12.5Z',
  sliders: 'M3 7h4m5 0h9M3 17h9m5 0h4 M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0'
}
function Icon({name}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21">
    <path d={paths[name]} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75"/>
  </svg>
}

function More({links, trigger}) {
  const ru = document.documentElement.lang === 'ru'
  const theme = document.documentElement.dataset.theme === 'sapphire' ? 'Sapphire' : 'Midnight'
  const [privacy, donate] = links.querySelectorAll('a')
  const settings = links.querySelector('.settings')
  return <GlassPopover modal={false}>
    <GlassPopoverTrigger render={<GlassButton className="lore-more" size={44} tint={.36} />}
      aria-label={trigger.getAttribute('aria-label')}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        {[5,12,19].map(x => <circle key={x} cx={x} cy="12" r="1.95"/>)}
      </svg>
    </GlassPopoverTrigger>
    <GlassPopoverContent className="lore-menu" align="end" sideOffset={9} tint={.68} tintColor="29,32,43">
      <GlassPopoverItem render={<a href={privacy.href}/>} label={privacy.textContent}
        sublabel={ru ? 'Данные и условия' : 'Data and terms'} icon={<Icon name="shield"/>}/>
      <GlassPopoverItem render={<a href={donate.href}/>} label={donate.textContent}
        sublabel={ru ? 'Поддержать hompkit' : 'Support hompkit'} icon={<Icon name="heart"/>}/>
      <GlassPopoverSeparator className="lore-rule"/>
      <GlassPopoverItem label={settings.textContent.trim()} icon={<Icon name="sliders"/>}
        sublabel={theme + ' · ' + (ru ? 'Русский' : 'English')}
        onClick={() => requestAnimationFrame(() => settings.click())}/>
    </GlassPopoverContent>
  </GlassPopover>
}

export function mountMenu(host, trigger, links) {
  const root = createRoot(host)
  const render = () => root.render(<More trigger={trigger} links={links}/>)
  render()
  document.addEventListener('languagechange', render)
  document.addEventListener('themechange', render)
  return () => {
    document.removeEventListener('languagechange', render)
    document.removeEventListener('themechange', render)
    root.unmount()
  }
}

// Keep the native dialog's focus management, form controls and saved preferences.
export function mount(host) {
  const root = createRoot(host)
  root.render(<GlassSurface className="lore-settings" radius={32} tint={.72}
    tintColor="29,32,43" blur={24} chroma={.35}/>)
  return () => root.unmount()
}
