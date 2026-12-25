import { Directive, input } from '@angular/core';

@Directive({
  selector: 'button[ocButton]',
  host: {
    class: 'oc-btn',
    '[class.secondary]': "variant()==='secondary'",
    '[class.ghost]': "variant()==='ghost'",
    '[class.danger]': "variant()==='danger'",
    '[class.icon]': '!!iconLabel()',
    '[attr.aria-label]': 'iconLabel() || null',
    '[attr.aria-busy]': 'loading()',
    '[disabled]': 'blocked() || loading()',
    '[attr.type]': 'kind()',
  },
})
export class Button {
  readonly variant = input<'primary' | 'secondary' | 'ghost' | 'danger'>('primary');
  readonly kind = input<'button' | 'submit' | 'reset'>('button');
  readonly blocked = input(false);
  readonly loading = input(false);
  readonly iconLabel = input('');
}

@Directive({
  selector: 'a[ocLink]',
  host: {
    class: 'oc-btn',
    '[class.ghost]': "variant()==='ghost'",
    '[class.secondary]': "variant()==='secondary'",
  },
})
export class Link {
  readonly variant = input<'primary' | 'secondary' | 'ghost'>('ghost');
}
