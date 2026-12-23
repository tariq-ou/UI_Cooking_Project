import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { formatAmount, parseAmount } from '../../../utils/amounts';

/** Lets a text box edit a number as cooks write it, such as ½. An unreadable amount becomes NaN. */
@Directive({
  selector: 'input[appAmount]',
  host: {
    '(input)': 'onInput()',
    '(blur)': 'onBlur()',
  },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AmountInput), multi: true },
  ],
})
export class AmountInput implements ControlValueAccessor {
  private input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private onChange: (amount: number) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(amount: number | null): void {
    this.input.value = amount === null || Number.isNaN(amount) ? '' : formatAmount(amount);
  }

  registerOnChange(fn: (amount: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  onInput(): void {
    this.onChange(parseAmount(this.input.value) ?? NaN);
  }

  onBlur(): void {
    const amount = parseAmount(this.input.value);
    if (amount !== null) this.writeValue(amount);
    this.onTouched();
  }
}
