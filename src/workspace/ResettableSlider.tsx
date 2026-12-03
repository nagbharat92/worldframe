import { useRef, type ComponentPropsWithoutRef, type MouseEvent } from 'react';

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'defaultValue' | 'onChange'> & {
  resetValue: number;
  onValueChange: (value: number) => void;
};

function hitsThumb(event: MouseEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const { left, top, width, height } = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  const diameter = parseFloat(style.getPropertyValue('--range-thumb-size')) * width / input.offsetWidth;
  const radius = diameter / 2;
  const progress = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
  const x = left + radius + (width - diameter) * (style.direction === 'rtl' ? 1 - progress : progress);
  return Math.hypot(event.clientX - x, event.clientY - (top + height / 2)) <= radius + 1;
}

export function ResettableSlider({ resetValue, onValueChange, ...props }: Props) {
  const firstPressOnThumb = useRef(false);
  return (
    <input {...props} type="range"
      title="Double-click the knob or press Enter to reset."
      aria-keyshortcuts="Enter"
      onChange={event => onValueChange(event.currentTarget.valueAsNumber)}
      onMouseDown={event => {
        // The native input may move its thumb on a track click, before the double-click fires.
        if (event.detail === 1) firstPressOnThumb.current = event.button === 0 && hitsThumb(event);
      }}
      onDoubleClick={event => {
        if (firstPressOnThumb.current && hitsThumb(event)) onValueChange(resetValue);
        firstPressOnThumb.current = false;
      }}
      onKeyDown={event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        onValueChange(resetValue);
      }} />
  );
}
