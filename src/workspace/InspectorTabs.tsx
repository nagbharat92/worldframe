import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface InspectorTab {
  id: string;
  label: string;
  content: ReactNode;
}

export function InspectorTabs({ tabs, children, notice, footer, activeId, onSelect }: {
  tabs: readonly InspectorTab[]; children: ReactNode; notice?: ReactNode; footer?: ReactNode;
  activeId?: string; onSelect?: (id: string) => void;
}) {
  const instance = useId();
  const [localActive, setActive] = useState(0);
  const active = activeId ? Math.max(0, tabs.findIndex(tab => tab.id === activeId)) : localActive;
  const scroll = useRef<HTMLDivElement>(null);

  function activate(index: number) {
    if (active !== index && scroll.current) scroll.current.scrollTop = 0;
    if (onSelect) onSelect(tabs[index].id);
    else setActive(index);
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let target: number;
    switch (event.key) {
      case 'ArrowLeft': target = (index + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': target = (index + 1) % tabs.length; break;
      case 'Home': target = 0; break;
      case 'End': target = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus();
    activate(target);
  }

  return (
    <>
      <div>
        <div className="inspector-tabs" role="tablist" aria-label="Inspector properties">
          {tabs.map(({ id, label }, index) => (
            <button type="button" className="panel-button" role="tab" key={id}
              id={`${instance}-${id}-tab`} aria-controls={`${instance}-${id}-panel`}
              aria-selected={index === active} tabIndex={index === active ? 0 : -1}
              onClick={() => activate(index)} onKeyDown={event => move(event, index)}>{label}</button>
          ))}
        </div>
        {notice}
      </div>
      <div className="inspector-body" ref={scroll}>
        {children}
        {tabs.map(({ id, content }, index) => (
          <div className="inspector-tab-panel" role="tabpanel" key={id}
            id={`${instance}-${id}-panel`} aria-labelledby={`${instance}-${id}-tab`}
            hidden={index !== active} tabIndex={0}>{content}</div>
        ))}
        {footer}
      </div>
    </>
  );
}
